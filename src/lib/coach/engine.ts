/**
 * Picks at most one Coach Mode line for the current moment.
 * Rules come from the founder's "Coach Rules" sheet:
 *  - at most 1 line every 90 s; 5/2/1-minute and submit warnings skip the gap
 *  - if two fire together, the higher priority wins and the other is dropped (not queued)
 *  - at most 1 question-type line per question
 *  - question-type lines show the first 2 times per section, after that only when slow
 *  - in the final 60 s only the blank warnings (U-21, U-23)
 *  - lines fade over tests: test 1 all, tests 2–3 no Low, test 4+ High only
 */
import { TARGET_SEC } from './pace';
import { COACH_PROMPTS, fadeAllows, type CoachContext, type CoachPrompt, type Priority } from './prompts';

export const COOLDOWN_SEC = 90;
const LAST_MINUTE_IDS = new Set(['U-21', 'U-23']);
const PRIORITY_RANK: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

export interface ShownLine {
  id: string;
  key: string;
  group?: string;
  kind: CoachPrompt['kind'];
  qid: string;
  atSec: number;
  text: string;
}

export interface PickedLine {
  prompt: CoachPrompt;
  key: string;
  text: string;
}

function onceKey(p: CoachPrompt, c: CoachContext): string | null {
  if (typeof p.once === 'function') return p.once(c);
  if (p.once === 'section') return p.id;
  if (p.once === 'passage') return `${p.id}:${c.q.passageId ?? c.q.passageNumber}`;
  return `${p.id}:${c.q.id}`;
}

export function fillLine(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function selectLine(
  c: CoachContext,
  shown: ShownLine[],
  opts: { testNumber: number; rng?: () => number; prompts?: CoachPrompt[] },
): PickedLine | null {
  const prompts = opts.prompts ?? COACH_PROMPTS;
  const rng = opts.rng ?? Math.random;
  const last = shown.length ? shown[shown.length - 1] : null;
  const inCooldown = !!last && c.elapsedSec - last.atSec < COOLDOWN_SEC;
  const lastMinute = c.timeLeftSec <= 60;
  const target = TARGET_SEC[c.section];

  const questionLineShownHere = shown.some((s) => s.kind === 'question' && s.qid === c.q.id);

  const candidates: Array<{ p: CoachPrompt; key: string; vars: Record<string, string | number>; order: number }> = [];

  prompts.forEach((p, order) => {
    if (p.sections !== 'all' && !p.sections.includes(c.section)) return;
    if (!fadeAllows(p.priority, opts.testNumber)) return;
    if (lastMinute && !LAST_MINUTE_IDS.has(p.id)) return;
    if (inCooldown && !p.urgent) return;
    if (p.kind === 'submit' && c.event !== 'submit') return;
    if (p.kind !== 'submit' && c.event === 'submit') return;

    const key = onceKey(p, c);
    if (!key) return;
    if (shown.some((s) => s.key === key)) return;
    if (p.group && shown.some((s) => s.group === p.group)) return;

    const timesShown = shown.filter((s) => s.id === p.id).length;
    if (p.kind === 'question') {
      if (c.answered || questionLineShownHere) return;
      const max = p.max ?? 2;
      const slow = c.timeOnQuestionSec > 1.5 * target;
      if (timesShown >= max && !(slow && timesShown < 4)) return;
    } else {
      const max = p.max ?? (p.once === 'section' ? 1 : 2);
      if (timesShown >= max) return;
    }

    const res = p.when(c);
    if (!res) return;
    candidates.push({ p, key, vars: typeof res === 'object' ? res : {}, order });
  });

  if (!candidates.length) return null;

  candidates.sort((a, b) => {
    if (!!a.p.urgent !== !!b.p.urgent) return a.p.urgent ? -1 : 1;
    const pr = PRIORITY_RANK[a.p.priority] - PRIORITY_RANK[b.p.priority];
    if (pr !== 0) return pr;
    const aSpecific = a.p.sections === 'all' ? 1 : 0;
    const bSpecific = b.p.sections === 'all' ? 1 : 0;
    if (aSpecific !== bSpecific) return aSpecific - bSpecific;
    return a.order - b.order;
  });

  const { p, key, vars } = candidates[0];
  const template = p.lines[Math.floor(rng() * p.lines.length) % p.lines.length];
  const text = fillLine(template, {
    blank_count: c.blanks,
    minutes_left: Math.floor(c.timeLeftSec / 60),
    letter: c.letter ?? 'A letter',
    ...vars,
  });
  return { prompt: p, key, text };
}

/** How long a line stays before it fades: 6 s, 8 s for longer lines (Coach Rules: 6–8 s). */
export function lineDurationMs(text: string): number {
  return text.split(/\s+/).length > 8 ? 8000 : 6000;
}
