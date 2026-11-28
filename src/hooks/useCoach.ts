/**
 * Coach Mode in a practice test: watches the clock and the student's moves,
 * picks at most one self-talk line at a time (see src/lib/coach), and keeps a
 * debrief log for the results page.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { selectLine, lineDurationMs, type ShownLine } from '@/lib/coach/engine';
import { MOVE_ON_PROMPTS, type CoachContext, type CoachEvent, type CoachQuestion } from '@/lib/coach/prompts';
import { toCoachSection } from '@/lib/coach/pace';

export interface CoachRawQuestion {
  id: string;
  ord?: number;
  question: string;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
  passage_id?: string | null;
  image_url?: string | null;
  underlined_text?: string | null;
  calculator_allowed?: boolean | null;
  skill_code?: string | null;
  difficulty?: string | null;
}

export interface DebriefEntry {
  id: string;
  text: string;
  questionNumber: number;
  atSec: number;
  /** For "move on" lines: did the student answer or move within 15 s? null for other lines. */
  followed: boolean | null;
}

interface UseCoachParams {
  enabled: boolean;
  section: string;
  questions: CoachRawQuestion[];
  passages: Record<string, { title?: string | null }>;
  currentIndex: number;
  answers: Record<string, string>;
  flagged: Set<string>;
  crossedOut: Record<string, string[]>;
  deadlineMs: number | null;
  totalSec: number;
  /** Extended time: 1, 1.5 or 2. */
  timeMultiplier?: number;
  pass: 'quick' | 'deep';
  letter: string | null;
}

const EN_EVEN: Record<string, string> = { A: 'F', B: 'G', C: 'H', D: 'J' };

export function formatLetter(letter: string | null, section: string): string | null {
  if (!letter) return null;
  return toCoachSection(section) === 'EN' ? `${letter}/${EN_EVEN[letter] ?? letter}` : letter;
}

/**
 * 1 for the student's first finished Coach Mode test in this section, 2 for the next, and so on.
 * Falls back to 1 (show everything) if it can't be read.
 */
export async function fetchCoachTestNumber(section: string): Promise<number> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return 1;
    const { count } = await supabase
      .from('sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', session.user.id)
      .eq('coached', true)
      .eq('section', section)
      .not('ended_at', 'is', null);
    return typeof count === 'number' ? count + 1 : 1;
  } catch {
    return 1;
  }
}

export function buildCoachQuestions(
  questions: CoachRawQuestion[],
  passages: Record<string, { title?: string | null }>,
): CoachQuestion[] {
  const passageOrder: string[] = [];
  questions.forEach((q) => {
    if (q.passage_id && !passageOrder.includes(q.passage_id)) passageOrder.push(q.passage_id);
  });
  return questions.map((q, i) => {
    const prev = questions[i - 1];
    const pIdx = q.passage_id ? passageOrder.indexOf(q.passage_id) : -1;
    return {
      id: q.id,
      ord: q.ord ?? i + 1,
      question: q.question ?? '',
      choices: [q.choice_a, q.choice_b, q.choice_c, q.choice_d],
      underlinedText: q.underlined_text,
      skillCode: q.skill_code,
      difficulty: q.difficulty,
      hasImage: !!q.image_url,
      passageId: q.passage_id ?? null,
      passageTitle: q.passage_id ? passages[q.passage_id]?.title ?? null : null,
      firstOfPassage: !!q.passage_id && (!prev || prev.passage_id !== q.passage_id),
      passageNumber: pIdx + 1,
      lastPassage: pIdx >= 0 && pIdx === passageOrder.length - 1,
      calculatorAllowed: q.calculator_allowed !== false,
    };
  });
}

export function useCoach(p: UseCoachParams) {
  const section = toCoachSection(p.section);
  const active = p.enabled && !!section && p.questions.length > 0 && !!p.deadlineMs;
  const coachQuestions = useMemo(() => buildCoachQuestions(p.questions, p.passages), [p.questions, p.passages]);

  const [line, setLine] = useState<{ text: string; key: number } | null>(null);
  const [log, setLog] = useState<DebriefEntry[]>([]);
  const [testNumber, setTestNumber] = useState(1);

  const latest = useRef(p);
  latest.current = p;
  const shown = useRef<ShownLine[]>([]);
  const startedAt = useRef<number>(Date.now());
  const visitStart = useRef<number>(Date.now());
  const lastActivity = useRef<number>(Date.now());
  const changes = useRef<Record<string, number>>({});
  const recentAnswerSecs = useRef<number[]>([]);
  const noChangeStreak = useRef(0);
  const calcOpened = useRef<Set<string>>(new Set());
  const prevAnswers = useRef<Record<string, string> | null>(null);
  const hadFlag = useRef(false);
  const submitBlockedAt = useRef<number | null>(null);
  const pending = useRef<Array<{ logIndex: number; qid: string; at: number }>>([]);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>();
  const lineKey = useRef(0);
  const logLength = useRef(0);

  // Which Coach Mode test is this for the student, in this section? Drives the fade-out.
  useEffect(() => {
    if (!p.enabled || !section) return;
    let cancelled = false;
    fetchCoachTestNumber(p.section).then((n) => { if (!cancelled) setTestNumber(n); });
    return () => { cancelled = true; };
  }, [p.enabled, p.section, section]);

  // Activity (for "still with me?")
  useEffect(() => {
    if (!active) return;
    const bump = () => { lastActivity.current = Date.now(); };
    const evs: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true, capture: true }));
    window.addEventListener('scroll', bump, { passive: true, capture: true });
    return () => {
      evs.forEach((e) => window.removeEventListener(e, bump, { capture: true }));
      window.removeEventListener('scroll', bump, { capture: true });
    };
  }, [active]);

  const buildContext = useCallback((event: CoachEvent | null, qIndex?: number): CoachContext | null => {
    const cur = latest.current;
    const s = toCoachSection(cur.section);
    if (!s || !cur.deadlineMs) return null;
    const idx = qIndex ?? cur.currentIndex;
    const q = coachQuestions[idx];
    if (!q) return null;
    const now = Date.now();
    const timeLeftSec = Math.max(0, (cur.deadlineMs - now) / 1000);
    const answeredCount = coachQuestions.filter((x) => !!cur.answers[x.id]).length;
    const flaggedUnanswered = coachQuestions.filter((x) => cur.flagged.has(x.id) && !cur.answers[x.id]).length;
    return {
      section: s,
      elapsedSec: Math.max(0, cur.totalSec - timeLeftSec),
      totalSec: cur.totalSec,
      timeLeftSec,
      index: idx,
      total: coachQuestions.length,
      q,
      answered: !!cur.answers[q.id],
      answeredCount,
      blanks: coachQuestions.length - answeredCount,
      flaggedCount: cur.flagged.size,
      timeOnQuestionSec: (now - visitStart.current) / 1000,
      idleSec: (now - lastActivity.current) / 1000,
      crossedOutHere: cur.crossedOut[q.id]?.length ?? 0,
      changesHere: changes.current[q.id] ?? 0,
      recentAnswerSecs: recentAnswerSecs.current,
      noChangeStreak: noChangeStreak.current,
      calculatorOpenedHere: calcOpened.current.has(q.id),
      pass: cur.pass,
      letter: formatLetter(cur.letter, cur.section),
      event,
      flaggedUnanswered,
      timeMultiplier: cur.timeMultiplier ?? 1,
    };
  }, [coachQuestions]);

  const show = useCallback((text: string) => {
    lineKey.current += 1;
    setLine({ text, key: lineKey.current });
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setLine(null), lineDurationMs(text));
  }, []);

  const evaluate = useCallback((event: CoachEvent | null, qIndex?: number) => {
    if (!latest.current.enabled) return null;
    const c = buildContext(event, qIndex);
    if (!c) return null;
    const picked = selectLine(c, shown.current, { testNumber });
    if (!picked) return null;
    shown.current = [...shown.current, {
      id: picked.prompt.id, key: picked.key, group: picked.prompt.group, kind: picked.prompt.kind,
      qid: c.q.id, atSec: c.elapsedSec, text: picked.text,
    }];
    show(picked.text);
    const followed = MOVE_ON_PROMPTS.has(picked.prompt.id) ? false : null;
    const entry: DebriefEntry = { id: picked.prompt.id, text: picked.text, questionNumber: c.index + 1, atSec: Math.round(c.elapsedSec), followed };
    if (followed === false) pending.current.push({ logIndex: logLength.current, qid: c.q.id, at: Date.now() });
    logLength.current += 1;
    setLog((prev) => [...prev, entry]);
    return picked;
  }, [buildContext, show, testNumber]);

  const resolvePending = useCallback((qid: string | null) => {
    const now = Date.now();
    const hits: number[] = [];
    pending.current = pending.current.filter((pd) => {
      if (now - pd.at > 15000) return false; // stays "not followed"
      if (qid === null || pd.qid === qid) { hits.push(pd.logIndex); return false; }
      return true;
    });
    if (hits.length) setLog((prev) => prev.map((e, i) => (hits.includes(i) ? { ...e, followed: true } : e)));
  }, []);

  // Reset per-section state when a new test starts
  useEffect(() => {
    shown.current = [];
    startedAt.current = Date.now();
    visitStart.current = Date.now();
    changes.current = {};
    recentAnswerSecs.current = [];
    noChangeStreak.current = 0;
    calcOpened.current = new Set();
    prevAnswers.current = null;
    hadFlag.current = false;
    pending.current = [];
    logLength.current = 0;
    setLog([]);
    setLine(null);
  }, [p.deadlineMs]);

  // New question visit
  const prevIndex = useRef(p.currentIndex);
  useEffect(() => {
    if (prevIndex.current !== p.currentIndex) {
      resolvePending(null);
      prevIndex.current = p.currentIndex;
    }
    visitStart.current = Date.now();
    if (active && p.currentIndex === p.questions.length - 1 && p.pass === 'quick') evaluate('reached_last');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.currentIndex]);

  // Answers: first answer vs. a change
  useEffect(() => {
    if (!active) { prevAnswers.current = p.answers; return; }
    const prev = prevAnswers.current;
    prevAnswers.current = p.answers;
    if (!prev) return;
    const changed = Object.entries(p.answers).filter(([qid, letter]) => prev[qid] !== letter);
    if (changed.length > 2) return; // answers restored after a refresh, not new moves
    for (const [qid, letter] of changed) {
      if (prev[qid] === letter) continue;
      const qIndex = coachQuestions.findIndex((q) => q.id === qid);
      if (qIndex < 0) continue;
      const q = coachQuestions[qIndex];
      const choiceText = q.choices['ABCD'.indexOf(letter)] ?? '';
      noChangeStreak.current = /^\s*no change\s*$/i.test(choiceText) ? noChangeStreak.current + 1 : 0;
      resolvePending(qid);
      if (prev[qid] === undefined) {
        const secs = (Date.now() - visitStart.current) / 1000;
        recentAnswerSecs.current = [...recentAnswerSecs.current, secs].slice(-5);
        evaluate('answer', qIndex);
      } else {
        changes.current[qid] = (changes.current[qid] ?? 0) + 1;
        evaluate('answer_change', qIndex);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.answers, active]);

  // First flag of the section
  useEffect(() => {
    if (active && p.flagged.size > 0 && !hadFlag.current) {
      hadFlag.current = true;
      evaluate('first_flag');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.flagged, active]);

  // Pass two begins
  useEffect(() => {
    if (active && p.pass === 'deep') evaluate('pass_two');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.pass, active]);

  // The clock
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => {
      resolvePending('__none__');
      evaluate(null);
    }, 1000);
    return () => clearInterval(t);
  }, [active, evaluate, resolvePending]);

  useEffect(() => () => { if (hideTimer.current) clearTimeout(hideTimer.current); }, []);

  /** Call before submitting. Returns false the first time a warning shows; a second tap goes through. */
  const requestSubmit = useCallback((): boolean => {
    if (!active) return true;
    if (submitBlockedAt.current && Date.now() - submitBlockedAt.current < 20000) return true;
    const picked = evaluate('submit');
    if (picked) { submitBlockedAt.current = Date.now(); return false; }
    return true;
  }, [active, evaluate]);

  const markCalculatorOpened = useCallback(() => {
    const q = coachQuestions[latest.current.currentIndex];
    if (q) calcOpened.current.add(q.id);
  }, [coachQuestions]);

  return { line: active ? line : null, log, testNumber, requestSubmit, markCalculatorOpened };
}
