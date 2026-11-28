/**
 * Coach Mode prompt master list.
 *
 * Source of truth for wording and priority: the founder's
 * "Preppit Coach Mode – Prompt Master List" sheet (Prompts tab, "Self-talk version" column).
 * In-test lines are the student's own self-talk: no "you", no exclamation points.
 * Lines shown before the timer starts live in START_PLAN and may talk to the student.
 */
import { CHECKPOINTS, READING_PASSAGE_ALLOWANCE_SEC, STANDARD_COUNT, TARGET_SEC, type CoachSection } from './pace';

export type Priority = 'High' | 'Medium' | 'Low';
export type CoachEvent = 'first_flag' | 'answer' | 'answer_change' | 'submit' | 'pass_two' | 'reached_last';

export interface CoachQuestion {
  id: string;
  ord: number;
  question: string;
  choices: string[];
  underlinedText?: string | null;
  skillCode?: string | null;
  difficulty?: string | null;
  hasImage: boolean;
  passageId?: string | null;
  passageTitle?: string | null;
  firstOfPassage: boolean;
  passageNumber: number;
  lastPassage: boolean;
  calculatorAllowed: boolean;
}

export interface CoachContext {
  section: CoachSection;
  elapsedSec: number;
  totalSec: number;
  timeLeftSec: number;
  index: number;
  total: number;
  q: CoachQuestion;
  answered: boolean;
  answeredCount: number;
  blanks: number;
  flaggedCount: number;
  /** Seconds on this question during the current visit. */
  timeOnQuestionSec: number;
  /** Seconds since the last tap, key press or scroll. */
  idleSec: number;
  crossedOutHere: number;
  changesHere: number;
  /** Seconds each recent answer took, oldest first. */
  recentAnswerSecs: number[];
  noChangeStreak: number;
  calculatorOpenedHere: boolean;
  pass: 'quick' | 'deep';
  /** Letter of the day, already formatted for the section (e.g. "B" or "B/G"). */
  letter: string | null;
  event: CoachEvent | null;
  /** Flagged questions not yet answered, for the pass-two sink rule. */
  flaggedUnanswered: number;
  /** Extended time (1, 1.5 or 2). Every "too long on this question" threshold scales by it. */
  timeMultiplier?: number;
}

type Vars = Record<string, string | number>;

export interface CoachPrompt {
  id: string;
  sections: CoachSection[] | 'all';
  priority: Priority;
  /** question = depends on what this question looks like. At most one per question. */
  kind: 'pace' | 'behavior' | 'question' | 'submit';
  /** Skips the 90 s cooldown (5-, 2-, 1-minute and submit warnings). */
  urgent?: boolean;
  /** How often it may show: once per section, once per question, once per passage, or a custom key. */
  once: 'section' | 'question' | 'passage' | ((c: CoachContext) => string | null);
  /** Most times per section (default 1 for section scope, 2 otherwise). */
  max?: number;
  /** Only one prompt of a group shows per section. */
  group?: string;
  strategy: string;
  lines: string[];
  when: (c: CoachContext) => boolean | Vars;
}

/* ---------------------------------------------------------------- helpers */

/** Seconds, scaled for extended time. */
const sec = (c: CoachContext, n: number) => n * (c.timeMultiplier ?? 1);
const target = (c: CoachContext) => sec(c, TARGET_SEC[c.section]);
const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** "Four minutes", "Six minutes": the scaled threshold, said the way the sheet says it. */
const minutesWord = (c: CoachContext, baseSec: number) => {
  const m = Math.round(sec(c, baseSec) / 60);
  return `${WORDS[m] ?? m} minutes`;
};
/** "90 seconds" at standard time, whole minutes once extended time pushes it past two minutes. */
const durationLabel = (c: CoachContext, baseSec: number) => {
  const t = sec(c, baseSec);
  return t < 120 ? `${Math.round(t)} seconds` : `${Math.round(t / 60)} minutes`;
};
const frac = (c: CoachContext) => (c.totalSec > 0 ? c.elapsedSec / c.totalSec : 0);
/** Time on question, minus the Reading passage allowance on a passage's first question. */
const stuckSec = (c: CoachContext) =>
  c.timeOnQuestionSec - (c.section === 'RD' && c.q.firstOfPassage ? sec(c, READING_PASSAGE_ALLOWANCE_SEC) : 0);
const skill = (c: CoachContext, ...prefixes: string[]) => {
  const s = c.q.skillCode ?? '';
  return prefixes.some((p) => s === p || s.startsWith(`${p}.`) || (p.endsWith('.') && s.startsWith(p)));
};
const qText = (c: CoachContext) => c.q.question ?? '';
const choices = (c: CoachContext) => c.q.choices.filter((s) => typeof s === 'string' && s.trim().length > 0);
const isNoChange = (s: string) => /^\s*no change\s*$/i.test(s);
const lettersLeftFormat = (c: CoachContext) => c.letter ?? 'A letter';

export function hasDeleteChoice(choiceList: string[]): boolean {
  return choiceList.some((s) => /^\s*(delete|omit)\b/i.test(s));
}

export function clearlyShortest(choiceList: string[]): boolean {
  const lens = choiceList.filter((s) => !isNoChange(s)).map((s) => s.trim().length).sort((a, b) => a - b);
  if (lens.length < 3) return false;
  return lens[1] >= 15 && lens[0] <= lens[1] * 0.6;
}

export function differOnlyInPunctuation(choiceList: string[], underlined?: string | null): boolean {
  const pool = choiceList.filter((s) => !isNoChange(s));
  if (underlined) pool.push(underlined);
  if (pool.length < 2) return false;
  const strip = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  const first = strip(pool[0]);
  if (!first) return false;
  const same = pool.every((s) => strip(s) === first);
  const distinct = new Set(pool.map((s) => s.trim())).size > 1;
  return same && distinct;
}

export function choicesHaveVariables(choiceList: string[]): boolean {
  let withVar = 0;
  for (const s of choiceList) {
    const words = s.match(/[A-Za-z]+/g) ?? [];
    if (words.length === 0) continue;
    if (words.some((w) => w.length > 3)) return false; // prose answer, not algebra
    if (words.some((w) => w.length === 1)) withVar++;
  }
  return withVar >= 3;
}

export function choicesAllNumeric(choiceList: string[]): boolean {
  if (choiceList.length < 4) return false;
  return choiceList.every((s) => /\d/.test(s) && /^[\s$€−\-+\d.,/√π()%°:]+$/.test(s.trim()));
}

const UNIT_FAMILIES: RegExp[][] = [
  [/\binch(es)?\b/i, /\bf(ee|oo)t\b/i, /\byards?\b/i, /\bmiles?\b/i],
  [/\bseconds?\b/i, /\bminutes?\b/i, /\bhours?\b/i, /\bdays?\b/i],
  [/\bcentimeters?\b/i, /\bmillimeters?\b/i, /\bmeters?\b/i, /\bkilometers?\b/i],
  [/\bounces?\b/i, /\bpounds?\b/i, /\btons?\b/i],
  [/\bgrams?\b/i, /\bkilograms?\b/i, /\bmilligrams?\b/i],
  [/\bcups?\b/i, /\bpints?\b/i, /\bquarts?\b/i, /\bgallons?\b/i],
];
export function mixesUnits(text: string): boolean {
  return UNIT_FAMILIES.some((family) => family.filter((re) => re.test(text)).length >= 2);
}

const LINE_REF = /\b(lines?\s+\d+|paragraphs?\s+\d+|\(lines?\b|in line\s+\d+)/i;

/* ---------------------------------------------------------------- prompts */

export const COACH_PROMPTS: CoachPrompt[] = [
  // ---------- Universal (in test) ----------
  {
    id: 'U-05', sections: 'all', priority: 'High', kind: 'behavior', once: 'question', max: 99,
    strategy: 'Move on when stuck', lines: ['Eating the clock. Guess, flag, next.'],
    when: (c) => !c.answered && stuckSec(c) >= 2 * target(c) && stuckSec(c) < 3 * target(c),
  },
  {
    id: 'U-06', sections: 'all', priority: 'High', kind: 'behavior', once: 'question', max: 99,
    strategy: 'Move on when stuck', lines: ["One question isn't worth three. Guess, flag, next."],
    when: (c) => !c.answered && stuckSec(c) >= 3 * target(c),
  },
  {
    id: 'U-07', sections: 'all', priority: 'Medium', kind: 'behavior', once: 'section',
    strategy: 'Two-pass strategy (reinforce)', lines: ['Flagged. Back to it on pass two.'],
    when: (c) => c.event === 'first_flag',
  },
  {
    id: 'U-08', sections: 'all', priority: 'Medium', kind: 'behavior', once: 'question', max: 2,
    strategy: 'Eliminate wrong answers', lines: ['Cross out one first. Then guess.'],
    when: (c) => !c.answered && c.crossedOutHere === 0 && stuckSec(c) >= 1.5 * target(c) && stuckSec(c) < 2 * target(c),
  },
  {
    id: 'U-09', sections: 'all', priority: 'Medium', kind: 'behavior', once: 'section',
    strategy: 'Eliminate wrong answers', lines: ['Knock out the wrong ones first.'],
    when: (c) =>
      !c.answered && c.crossedOutHere === 0 && c.timeOnQuestionSec >= 20 && stuckSec(c) < 1.5 * target(c) &&
      ((c.q.difficulty ?? '').toLowerCase() === 'hard' || qText(c).length > 300),
  },
  {
    id: 'U-10', sections: ['EN', 'MATH', 'SCI'], priority: 'Medium', kind: 'behavior', once: 'question', max: 2,
    strategy: 'Switch only with a reason', lines: ['Only switch with a reason from the question.'],
    when: (c) => c.event === 'answer_change' && c.changesHere >= 2,
  },
  {
    id: 'U-11', sections: 'all', priority: 'Low', kind: 'behavior', once: 'question', max: 2,
    strategy: 'Read carefully', lines: ['Fast run. Read every word of the question.'],
    when: (c) => {
      const last = c.recentAnswerSecs.slice(-3);
      return c.event === 'answer' && c.timeLeftSec > 300 && last.length === 3 && last.every((s) => s < 0.25 * target(c));
    },
  },
  {
    id: 'U-12', sections: 'all', priority: 'Medium', kind: 'behavior', once: 'question', max: 2,
    strategy: 'Stay calm and reset', lines: ['Rough patch. One breath, reset.'],
    when: (c) => {
      const last = c.recentAnswerSecs.slice(-3);
      return c.event === 'answer' && last.length === 3 && last.every((s) => s > 1.5 * target(c));
    },
  },
  {
    id: 'U-13', sections: 'all', priority: 'Medium', kind: 'behavior', once: 'question', max: 2,
    strategy: 'Refocus', lines: ['Reread the question. What is it asking for?'],
    when: (c) => !c.answered && c.idleSec >= 90 && !(c.q.firstOfPassage && c.section !== 'MATH'),
  },
  {
    id: 'U-14', sections: ['EN', 'MATH'], priority: 'Medium', kind: 'pace', once: 'section',
    strategy: 'Pacing', lines: ['Quarter mark. Aim for question {target_q}.'],
    when: (c) => frac(c) >= 0.25 && frac(c) < 0.4 && {
      target_q: Math.round((CHECKPOINTS[c.section].q25 * c.total) / STANDARD_COUNT[c.section]),
    },
  },
  {
    id: 'U-15', sections: ['EN', 'MATH'], priority: 'Medium', kind: 'pace', once: 'section', group: 'half',
    strategy: 'Pacing', lines: ['Halfway. On pace.'],
    when: (c) => {
      const t = Math.round((CHECKPOINTS[c.section].q50 * c.total) / STANDARD_COUNT[c.section]);
      return frac(c) >= 0.5 && frac(c) < 0.6 && Math.abs(c.answeredCount - t) <= 2;
    },
  },
  {
    id: 'U-16', sections: ['EN', 'MATH'], priority: 'High', kind: 'pace', once: 'section', group: 'half',
    strategy: 'Pacing / skip hard ones', lines: ['Behind. Skip the long ones, grab quick points.'],
    when: (c) => {
      const t = Math.round((CHECKPOINTS[c.section].q50 * c.total) / STANDARD_COUNT[c.section]);
      return frac(c) >= 0.5 && frac(c) < 0.6 && c.answeredCount <= t - 3;
    },
  },
  {
    id: 'U-17', sections: ['EN', 'MATH'], priority: 'Low', kind: 'pace', once: 'section', group: 'half',
    strategy: 'Pacing', lines: ['Ahead. Use the time to check, not to slow down.'],
    when: (c) => {
      const t = Math.round((CHECKPOINTS[c.section].q50 * c.total) / STANDARD_COUNT[c.section]);
      return frac(c) >= 0.5 && frac(c) < 0.6 && c.answeredCount >= t + 3;
    },
  },
  {
    id: 'M-14', sections: ['MATH'], priority: 'High', kind: 'pace', urgent: true, once: 'section', group: 'five_min',
    strategy: 'Endgame', lines: ['Five minutes. Easiest flagged ones first.'],
    when: (c) => c.timeLeftSec <= 300 && c.timeLeftSec > 120 && c.flaggedCount > 0,
  },
  {
    id: 'U-19', sections: 'all', priority: 'High', kind: 'pace', urgent: true, once: 'section', group: 'five_min',
    strategy: 'Endgame', lines: ['Five minutes. Finish this one, then the flagged ones.'],
    when: (c) => c.timeLeftSec <= 300 && c.timeLeftSec > 120,
  },
  {
    id: 'U-20', sections: 'all', priority: 'High', kind: 'pace', urgent: true, once: 'section',
    strategy: 'Never leave a blank', lines: ['Two minutes. {letter} in every blank.'],
    when: (c) => c.timeLeftSec <= 120 && c.timeLeftSec > 60 && c.blanks > 0 && { letter: lettersLeftFormat(c) },
  },
  {
    id: 'U-21', sections: 'all', priority: 'High', kind: 'pace', urgent: true, once: 'section',
    strategy: 'Never leave a blank', lines: ['One minute. {blank_count} blank. {letter} in each.'],
    when: (c) => c.timeLeftSec <= 60 && c.timeLeftSec > 0 && c.blanks > 0 && { letter: lettersLeftFormat(c) },
  },
  {
    id: 'U-22', sections: 'all', priority: 'High', kind: 'behavior', once: 'section',
    strategy: 'Two-pass strategy', lines: ['End reached. Flagged ones now, easiest first.'],
    when: (c) => (c.event === 'reached_last' || c.event === 'pass_two') && c.flaggedCount > 0,
  },
  {
    id: 'X-01', sections: 'all', priority: 'High', kind: 'behavior', once: 'question', max: 3,
    strategy: 'Pass-two triage', lines: ["This one's eating pass two. Guess and go."],
    when: (c) =>
      c.pass === 'deep' && !c.answered && c.flaggedUnanswered > 0 &&
      c.timeOnQuestionSec > 60 && c.timeOnQuestionSec > c.timeLeftSec / c.flaggedUnanswered,
  },
  {
    id: 'U-23', sections: 'all', priority: 'High', kind: 'submit', urgent: true, once: 'section',
    strategy: 'Never leave a blank', lines: ['{blank_count} blank. Guess first, then submit.'],
    when: (c) => c.event === 'submit' && c.blanks > 0,
  },
  {
    id: 'U-24', sections: 'all', priority: 'High', kind: 'submit', urgent: true, once: 'section',
    strategy: 'Use all your time', lines: ['{minutes_left} minutes left. {check}'],
    when: (c) => c.event === 'submit' && c.blanks === 0 && c.timeLeftSec >= 180 && {
      check: c.flaggedCount > 0 ? 'Check the flagged ones.' : 'Recheck the hardest ones.',
    },
  },

  // ---------- English ----------
  {
    id: 'E-03', sections: ['EN'], priority: 'Low', kind: 'pace', once: 'passage', max: 5,
    strategy: 'Answer as you go', lines: ['Answer while reading. Stop at each underlined part.'],
    when: (c) => c.q.firstOfPassage && c.timeOnQuestionSec >= 5,
  },
  {
    id: 'E-04', sections: ['EN'], priority: 'High', kind: 'question', once: 'question',
    strategy: 'Shortest is best', lines: ['Shortest correct choice usually wins.'],
    when: (c) => c.timeOnQuestionSec >= 10 && (hasDeleteChoice(choices(c)) || clearlyShortest(choices(c))),
  },
  {
    id: 'E-05', sections: ['EN'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Spot the difference', lines: ["What's different in the choices? That's the rule being tested."],
    when: (c) => c.timeOnQuestionSec >= 10 && differOnlyInPunctuation(choices(c), c.q.underlinedText),
  },
  {
    id: 'E-06', sections: ['EN'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Punctuation rules', lines: ['Semicolon: a full sentence on each side?'],
    when: (c) => c.timeOnQuestionSec >= 10 && choices(c).some((s) => s.includes(';')),
  },
  {
    id: 'E-07', sections: ['EN'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Apostrophes', lines: ['Say it as "it is" or "they are." Still makes sense?'],
    when: (c) => {
      if (c.timeOnQuestionSec < 10) return false;
      if (skill(c, 'E2.E')) return true;
      const ch = choices(c);
      const its = ch.filter((s) => /\bit[’']?s\b/i.test(s)).length;
      const their = ch.filter((s) => /\b(their|there|they[’']re)\b/i.test(s)).length;
      return its >= 2 || their >= 2;
    },
  },
  {
    id: 'E-08', sections: ['EN'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Transitions', lines: ['Before and after: same direction or a contrast?'],
    when: (c) => c.timeOnQuestionSec >= 10 && skill(c, 'E6.B'),
  },
  {
    id: 'E-09', sections: ['EN'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Agreement', lines: ['Skip the extra words. Do subject and verb match?'],
    when: (c) => c.timeOnQuestionSec >= 10 && skill(c, 'E1.A'),
  },
  {
    id: 'E-10', sections: ['EN'], priority: 'Low', kind: 'question', once: 'question',
    strategy: 'Verb tense', lines: ['Match the tense of the verbs around it.'],
    when: (c) => c.timeOnQuestionSec >= 10 && skill(c, 'E1.B'),
  },
  {
    id: 'E-11', sections: ['EN'], priority: 'High', kind: 'question', once: 'question',
    strategy: 'Answer the question asked', lines: ['Reread the goal. Pick the choice that does that job.'],
    when: (c) =>
      c.timeOnQuestionSec >= 10 &&
      /which choice|most effectively|best (accomplish|achieve|support|introduce|conclude|maintain)|writer[’']?s? (goal|purpose|intend|want)/i.test(qText(c)),
  },
  {
    id: 'E-12', sections: ['EN'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Relevance', lines: ['On topic? If it wanders, it goes.'],
    when: (c) =>
      c.timeOnQuestionSec >= 10 &&
      /\b(add|added|delete|deleted|addition|deletion)\b/i.test(qText(c)) && /\b(sentence|phrase|clause)\b/i.test(qText(c)),
  },
  {
    id: 'E-13', sections: ['EN'], priority: 'Low', kind: 'behavior', once: 'question', max: 2,
    strategy: 'Check NO CHANGE', lines: ['NO CHANGE three times. Check for a real error.'],
    when: (c) => c.event === 'answer' && c.noChangeStreak >= 3,
  },
  {
    id: 'E-16', sections: ['EN'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'NO CHANGE is a real answer', lines: ['Could it already be right? Test NO CHANGE.'],
    when: (c) => c.timeOnQuestionSec >= 25 && choices(c).some(isNoChange),
  },
  {
    id: 'E-14', sections: ['EN'], priority: 'High', kind: 'behavior', once: 'question', max: 99,
    strategy: 'Move on when stuck', lines: ['Two sound right? Shorter one. Move on.'],
    when: (c) => !c.answered && c.timeOnQuestionSec >= sec(c, 60) && c.timeOnQuestionSec < 2 * target(c),
  },
  {
    id: 'E-15', sections: ['EN'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Big picture', lines: ["Whole passage. What's the main point?"],
    when: (c) =>
      c.timeOnQuestionSec >= 10 &&
      /(essay|passage) as a whole|whole essay|primary purpose|main (idea|purpose)|suppose the writer/i.test(qText(c)),
  },

  // ---------- Math ----------
  {
    id: 'M-03', sections: ['MATH'], priority: 'Medium', kind: 'behavior', once: 'question', max: 3,
    strategy: "Don't overthink", lines: ['Early question, over {duration}. Overthinking?'],
    when: (c) => c.q.ord <= 15 && !c.answered && c.timeOnQuestionSec > sec(c, 90) && c.timeOnQuestionSec < 2 * target(c) && {
      duration: durationLabel(c, 90),
    },
  },
  {
    id: 'M-04', sections: ['MATH'], priority: 'High', kind: 'question', once: 'question',
    strategy: 'Pick your own numbers', lines: ['Variables in the choices? Plug in 2 or 3.'],
    when: (c) => c.timeOnQuestionSec >= 20 && choicesHaveVariables(choices(c)),
  },
  {
    id: 'M-05', sections: ['MATH'], priority: 'High', kind: 'question', once: 'question',
    strategy: 'Backsolve', lines: ['Numbers in the choices? Try the middle one.'],
    when: (c) => c.timeOnQuestionSec >= 30 && choicesAllNumeric(choices(c)),
  },
  {
    id: 'M-06', sections: ['MATH'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Draw it', lines: ['No picture? Sketch it.'],
    when: (c) => c.timeOnQuestionSec >= 15 && skill(c, 'M6') && !c.q.hasImage,
  },
  {
    id: 'M-07', sections: ['MATH'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Answer the question asked', lines: ["What's it asking for? Maybe not x."],
    when: (c) => c.timeOnQuestionSec >= 20 && qText(c).length > 180,
  },
  {
    id: 'M-08', sections: ['MATH'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Units trap', lines: ['Check the units.'],
    when: (c) => c.timeOnQuestionSec >= 10 && (skill(c, 'M1.E') || mixesUnits(qText(c))),
  },
  {
    id: 'M-09', sections: ['MATH'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Read carefully', lines: ['{trap}'],
    when: (c) => {
      if (c.timeOnQuestionSec < 5) return false;
      const m = qText(c).match(/\b(NOT|EXCEPT|LEAST)\b/);
      if (!m) return false;
      return { trap: m[1] === 'LEAST' ? 'LEAST, not most. Read it twice.' : `${m[1]} question. Find the odd one out.` };
    },
  },
  {
    id: 'M-10', sections: ['MATH'], priority: 'Low', kind: 'question', once: 'question',
    strategy: 'Formula recall', lines: ['SOH-CAH-TOA. Label the sides first.'],
    when: (c) => c.timeOnQuestionSec >= 10 && (skill(c, 'M8.A', 'M8.C', 'M8.D') || /\b(sin|cos|tan)\b/.test(qText(c))),
  },
  {
    id: 'M-11', sections: ['MATH'], priority: 'High', kind: 'pace', once: 'section',
    strategy: 'Skip hard ones', lines: ['Harder stretch. Same points each. Skip freely.'],
    when: (c) => c.pass === 'quick' && c.q.ord >= 35 && c.timeOnQuestionSec >= 3,
  },
  {
    id: 'M-12', sections: ['MATH'], priority: 'Medium', kind: 'behavior', once: 'question', max: 2,
    strategy: 'Trap answers', lines: ['Late question, fast answer. Check for a trap.'],
    when: (c) => c.event === 'answer' && c.q.ord >= 35 && (c.recentAnswerSecs.at(-1) ?? 999) < sec(c, 20),
  },
  {
    id: 'M-13', sections: ['MATH'], priority: 'Low', kind: 'behavior', once: 'question', max: 2,
    strategy: 'Use your tools', lines: ['Calculator for the arithmetic. Brain for the thinking.'],
    when: (c) =>
      c.q.calculatorAllowed && !c.calculatorOpenedHere && !c.answered && c.timeOnQuestionSec >= sec(c, 45) &&
      /\d{3,}|\d\.\d|\d\s*[×x*]\s*\d/.test(qText(c)),
  },

  // ---------- Reading ----------
  {
    id: 'R-03', sections: ['RD'], priority: 'Medium', kind: 'pace', once: 'passage', max: 4,
    strategy: 'Skim', lines: ['Main idea of each paragraph. Skip the details.'],
    when: (c) => c.q.firstOfPassage && c.timeOnQuestionSec >= 5,
  },
  {
    id: 'R-04', sections: ['RD'], priority: 'High', kind: 'behavior', once: 'passage', max: 4,
    strategy: "Don't over-read", lines: ['{minutes} reading. Start the questions.'],
    when: (c) => c.q.firstOfPassage && !c.answered && c.timeOnQuestionSec >= sec(c, 240) && { minutes: minutesWord(c, 240) },
  },
  {
    id: 'R-05', sections: ['RD'], priority: 'High', kind: 'question', once: 'question',
    strategy: 'Find evidence', lines: ['Go back to those lines. Prove it.'],
    when: (c) => c.timeOnQuestionSec >= 10 && LINE_REF.test(qText(c)),
  },
  {
    id: 'R-06', sections: ['RD'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Extreme answers', lines: ['Always, never, only? Extreme usually loses.'],
    when: (c) =>
      c.timeOnQuestionSec >= 15 && choices(c).some((s) => /\b(always|never|only|none|every|completely|entirely)\b/i.test(s)),
  },
  {
    id: 'R-15', sections: ['RD'], priority: 'Medium', kind: 'question', once: 'question', max: 2,
    strategy: 'Big picture last', lines: ['Big-picture question. Save it for last on this passage.'],
    when: (c) =>
      c.pass === 'quick' && c.timeOnQuestionSec >= 5 && skill(c, 'R1.A') &&
      /main (idea|point|purpose)|primarily|as a whole|central/i.test(qText(c)) && c.q.firstOfPassage,
  },
  {
    id: 'R-07', sections: ['RD'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Big picture', lines: ['Main idea fits the whole passage.'],
    when: (c) => c.timeOnQuestionSec >= 10 && skill(c, 'R1.A'),
  },
  {
    id: 'R-08', sections: ['RD'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Evidence over opinion', lines: ['What does the passage support, not what sounds smart?'],
    when: (c) => c.timeOnQuestionSec >= 20 && skill(c, 'R1.C'),
  },
  {
    id: 'R-09', sections: ['RD'], priority: 'Low', kind: 'question', once: 'question',
    strategy: 'Vocab in context', lines: ['Plug each choice into the sentence.'],
    when: (c) => c.timeOnQuestionSec >= 10 && (skill(c, 'R1.E') || /as it is used/i.test(qText(c))),
  },
  {
    id: 'R-10', sections: ['RD'], priority: 'Medium', kind: 'pace', once: 'passage', max: 1,
    strategy: 'Paired passages', lines: ['Passage A first, then B, then both.'],
    when: (c) => c.q.firstOfPassage && (skill(c, 'R3.C') || /passage a|paired/i.test(c.q.passageTitle ?? '')),
  },
  {
    id: 'R-11', sections: ['RD'], priority: 'Medium', kind: 'pace', max: 3,
    once: (c) => {
      const k = Math.floor(frac(c) * 4);
      return k >= 1 && k <= 3 && frac(c) - k / 4 < 0.05 ? `R-11:${k}` : null;
    },
    strategy: 'Pacing', lines: ['Should be starting passage {target_passage} now.'],
    when: (c) => {
      const k = Math.floor(frac(c) * 4);
      if (k < 1 || k > 3 || c.q.passageNumber >= k + 1) return false;
      return { target_passage: k + 1 };
    },
  },
  {
    id: 'R-12', sections: ['RD'], priority: 'High', kind: 'pace', once: 'section',
    strategy: 'Triage', lines: ['Short on time. Line-reference questions first.'],
    when: (c) => c.q.lastPassage && c.q.firstOfPassage && c.timeLeftSec < 420,
  },
  {
    id: 'R-13', sections: ['RD'], priority: 'Medium', kind: 'behavior', once: 'question', max: 2,
    strategy: 'Find evidence', lines: ['Which words prove it? No proof, no pick.'],
    when: (c) => c.event === 'answer_change' && c.changesHere >= 2,
  },
  {
    id: 'R-14', sections: ['RD'], priority: 'Low', kind: 'pace', once: 'passage', max: 2,
    strategy: 'No outside knowledge', lines: ["Only what's in the passage."],
    when: (c) => c.q.firstOfPassage && c.timeOnQuestionSec >= 10 && /^(natural|social) science/i.test(c.q.passageTitle ?? ''),
  },

  // ---------- Science ----------
  {
    id: 'S-03', sections: ['SCI'], priority: 'High', kind: 'pace', once: 'passage', max: 7,
    strategy: 'Read the visuals', lines: ['Titles, axes, units first. Then questions.'],
    when: (c) => c.q.firstOfPassage && c.timeOnQuestionSec >= 3,
  },
  {
    id: 'S-04', sections: ['SCI'], priority: 'High', kind: 'behavior', once: 'passage', max: 7,
    strategy: 'Questions first', lines: ['{minutes} reading. Jump to the questions.'],
    when: (c) => c.q.firstOfPassage && !c.answered && c.timeOnQuestionSec >= sec(c, 120) && { minutes: minutesWord(c, 120) },
  },
  {
    id: 'S-05', sections: ['SCI'], priority: 'Medium', kind: 'pace', once: 'passage', max: 1,
    strategy: 'Conflicting viewpoints', lines: ["One line per scientist. That's enough."],
    when: (c) => c.q.firstOfPassage && (skill(c, 'S3.A') || /viewpoints?|scientists?|students? \d/i.test(c.q.passageTitle ?? '')),
  },
  {
    id: 'S-06', sections: ['SCI'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Trends', lines: ['Follow the line: up, down or flat?'],
    when: (c) => c.timeOnQuestionSec >= 10 && (skill(c, 'S1.C') || /\b(increases?|decreases?)\b/i.test(qText(c))),
  },
  {
    id: 'S-07', sections: ['SCI'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Extrapolate', lines: ['Past the edge of the graph? Keep the pattern going.'],
    when: (c) =>
      c.timeOnQuestionSec >= 10 && /\d/.test(qText(c)) &&
      /\b(predict(ed)?|would most likely|expected to be|extrapolat)/i.test(qText(c)),
  },
  {
    id: 'S-08', sections: ['SCI'], priority: 'Low', kind: 'question', once: 'question',
    strategy: 'Read carefully', lines: ['Right figure?'],
    when: (c) => c.timeOnQuestionSec >= 15 && /\b(Figure|Table)\s+\d/.test(qText(c)),
  },
  {
    id: 'S-09', sections: ['SCI'], priority: 'Medium', kind: 'question', once: 'question',
    strategy: 'Variables', lines: ['What did they change on purpose?'],
    when: (c) => c.timeOnQuestionSec >= 10 && skill(c, 'S2.A'),
  },
  {
    id: 'S-10', sections: ['SCI'], priority: 'Medium', kind: 'pace', max: 3,
    once: (c) => {
      const k = Math.floor(frac(c) * 4);
      return k >= 1 && k <= 3 && frac(c) - k / 4 < 0.05 ? `S-10:${k}` : null;
    },
    strategy: 'Pacing', lines: ['Pace check: near question {target_q}.'],
    when: (c) => {
      const k = Math.floor(frac(c) * 4);
      if (k < 1 || k > 3) return false;
      const cp = CHECKPOINTS.SCI;
      const t = Math.round(([cp.q25, cp.q50, cp.q75][k - 1] * c.total) / STANDARD_COUNT.SCI);
      if (c.answeredCount >= t) return false;
      return { target_q: t };
    },
  },
];

/**
 * Lines shown on the start screen, before the timer runs. These may talk to the student.
 * Fading applies here too (see fadeAllows).
 */
export interface StartLine { id: string; priority: Priority; text: string; }
export const START_PLAN: Record<CoachSection | 'all', StartLine[]> = {
  all: [
    { id: 'U-01', priority: 'High', text: "Short reminders will show by the timer. By test day, they'll be your own voice." },
    { id: 'U-03', priority: 'High', text: 'The plan: easy ones first, flag the hard ones, come back later.' },
    { id: 'U-04', priority: 'High', text: "No blanks. Wrong answers don't cost points, so every question gets an answer." },
  ],
  EN: [
    { id: 'E-01', priority: 'High', text: 'About 7 minutes per passage, roughly 40 seconds a question.' },
    { id: 'E-02', priority: 'High', text: 'Read the whole sentence, not just the underlined part. The clue is often right next to it.' },
  ],
  MATH: [
    { id: 'M-01', priority: 'High', text: "Questions get harder as you go. Bank the early points, but don't rush them." },
    { id: 'M-02', priority: 'Medium', text: "Only 4 choices. Cross out one and you've got a 1-in-3 shot." },
  ],
  RD: [
    { id: 'R-01', priority: 'High', text: 'About 10 minutes per passage. Check the clock each time you start a new one.' },
    { id: 'R-02', priority: 'High', text: 'Pick one method and stick with it: skim the passage first, or peek at the questions first.' },
  ],
  SCI: [
    { id: 'S-01', priority: 'High', text: "Science is mostly reading charts. You don't need to memorize science facts." },
    { id: 'S-02', priority: 'High', text: "About a minute per question. Don't get stuck reading the text." },
  ],
};

/** After the section, on the results page (U-25). */
export const SECTION_END_LINE = "Section done. Let it go, it's behind you. The next one is a fresh start.";

/** Practice test 1: everything. Tests 2–3: drop Low. Test 4+: High only. */
export function fadeAllows(priority: Priority, testNumber: number): boolean {
  if (testNumber <= 1) return true;
  if (testNumber <= 3) return priority !== 'Low';
  return priority === 'High';
}

/** Prompts whose point is "move on": the debrief log checks whether the student did within 15 s. */
export const MOVE_ON_PROMPTS = new Set(['U-05', 'U-06', 'E-14', 'M-03', 'R-04', 'S-04', 'X-01']);
