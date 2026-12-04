import { describe, it, expect } from 'vitest';
import { selectLine, type ShownLine, COOLDOWN_SEC } from './engine';
import {
  COACH_PROMPTS, START_PLAN, fadeAllows, type CoachContext, type CoachQuestion,
  clearlyShortest, differOnlyInPunctuation, choicesHaveVariables, choicesAllNumeric, mixesUnits,
} from './prompts';
import { expectedAnswered } from './pace';
import { buildPointsReport, formatClock, type ReportQuestion } from './pointsReport';

const q = (over: Partial<CoachQuestion> = {}): CoachQuestion => ({
  id: 'q1', ord: 5, question: 'What is the value of y?', choices: ['A thing', 'Another', 'Third one', 'Fourth one'],
  hasImage: false, firstOfPassage: false, passageNumber: 1, lastPassage: false, calculatorAllowed: true, ...over,
});

const ctx = (over: Partial<CoachContext> = {}): CoachContext => ({
  section: 'MATH', elapsedSec: 400, totalSec: 3000, timeLeftSec: 2600, index: 4, total: 45,
  q: q(), answered: false, answeredCount: 4, blanks: 41, flaggedCount: 0, timeOnQuestionSec: 0, idleSec: 0,
  crossedOutHere: 0, changesHere: 0, recentAnswerSecs: [], noChangeStreak: 0, calculatorOpenedHere: false,
  pass: 'quick', letter: 'B', event: null, flaggedUnanswered: 0, ...over,
});

const pick = (c: CoachContext, shown: ShownLine[] = [], testNumber = 1) =>
  selectLine(c, shown, { testNumber, rng: () => 0 });

describe('in-test voice', () => {
  it('every in-test line is short self-talk: no "you", no "!"', () => {
    for (const p of COACH_PROMPTS) {
      for (const line of p.lines) {
        expect(line, p.id).not.toMatch(/\byou('re|r)?\b/i);
        expect(line, p.id).not.toContain('!');
        expect(line.split(/\s+/).length, p.id).toBeLessThanOrEqual(12);
      }
    }
  });

  it('ids are unique', () => {
    const ids = COACH_PROMPTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every section has a start plan', () => {
    (['EN', 'MATH', 'RD', 'SCI'] as const).forEach((s) => expect(START_PLAN[s].length).toBeGreaterThan(0));
  });
});

describe('stuck rules', () => {
  it('2x target fires U-05, 3x fires U-06', () => {
    expect(pick(ctx({ timeOnQuestionSec: 140 }))?.prompt.id).toBe('U-05');
    expect(pick(ctx({ timeOnQuestionSec: 205 }))?.prompt.id).toBe('U-06');
  });

  it('does not fire once the question is answered', () => {
    expect(pick(ctx({ timeOnQuestionSec: 205, answered: true }))?.prompt.id).not.toBe('U-06');
  });

  it('Reading gets 3 extra minutes on the first question of a passage', () => {
    const base = { section: 'RD' as const, total: 36, totalSec: 2400, timeLeftSec: 2000 };
    const first = ctx({ ...base, q: q({ firstOfPassage: true }), timeOnQuestionSec: 140 });
    expect(pick(first, [{ id: 'R-03', key: 'R-03:1', kind: 'pace', qid: 'q1', atSec: 0, text: '' }])?.prompt.id).not.toBe('U-05');
    const later = ctx({ ...base, timeOnQuestionSec: 140 });
    expect(pick(later)?.prompt.id).toBe('U-05');
  });

  it('extended time scales the stuck thresholds', () => {
    const ext = { totalSec: 4500, timeLeftSec: 4000, timeMultiplier: 1.5 };
    // 140 s is past 2x target at standard time, but not at 1.5x (2 x 67 x 1.5 = 201 s)
    expect(pick(ctx({ ...ext, timeOnQuestionSec: 140 }))?.prompt.id).not.toBe('U-05');
    expect(pick(ctx({ ...ext, timeOnQuestionSec: 205 }))?.prompt.id).toBe('U-05');
    expect(pick(ctx({ ...ext, timeOnQuestionSec: 305 }))?.prompt.id).toBe('U-06');
  });

  it('extended time keeps the spoken minutes true', () => {
    const sci = { section: 'SCI' as const, total: 40, totalSec: 3600, timeLeftSec: 3000, q: q({ firstOfPassage: true }) };
    const seen: ShownLine[] = [{ id: 'S-03', key: 'S-03:1', kind: 'pace', qid: 'q1', atSec: 0, text: '' }];
    expect(pick(ctx({ ...sci, timeMultiplier: 1.5, timeOnQuestionSec: 181 }), seen)?.text).toBe('Three minutes reading. Jump to the questions.');
    expect(pick(ctx({ ...sci, timeMultiplier: 1, timeOnQuestionSec: 121 }), seen)?.text).toBe('Two minutes reading. Jump to the questions.');
  });

  it('points report uses the extended-time target', () => {
    const rq = (n: number, timeSec: number): ReportQuestion => ({
      id: `q${n}`, number: n, difficulty: 'Medium', timeSec, answered: true, correct: true, flagged: false, answeredOnPassTwo: false,
    });
    const qs = [rq(1, 160), rq(2, 50), rq(3, 50)];
    expect(buildPointsReport('MATH', qs).sinks.map((s) => s.number)).toEqual([1]);
    expect(buildPointsReport('MATH', qs, 1.5).sinks).toEqual([]);
  });

  it('English nudges at 60 s with E-14', () => {
    expect(pick(ctx({ section: 'EN', total: 50, totalSec: 2100, timeLeftSec: 1700, timeOnQuestionSec: 61 }))?.prompt.id).toBe('E-14');
  });
});

describe('global limits', () => {
  const recent: ShownLine[] = [{ id: 'M-04', key: 'M-04:qx', kind: 'question', qid: 'qx', atSec: 380, text: '' }];

  it('90 s cooldown blocks normal lines', () => {
    expect(pick(ctx({ timeOnQuestionSec: 140 }), recent)).toBeNull();
    expect(pick(ctx({ timeOnQuestionSec: 140, elapsedSec: 380 + COOLDOWN_SEC }), recent)?.prompt.id).toBe('U-05');
  });

  it('urgent lines skip the cooldown', () => {
    expect(pick(ctx({ timeLeftSec: 250 }), recent)?.prompt.id).toBe('U-19');
  });

  it('Math 5-minute line wins over the general one when questions are flagged, and only one shows', () => {
    const first = pick(ctx({ timeLeftSec: 250, flaggedCount: 3 }));
    expect(first?.prompt.id).toBe('M-14');
    const shown: ShownLine[] = [{ id: 'M-14', key: 'M-14', group: 'five_min', kind: 'pace', qid: 'q1', atSec: 400, text: '' }];
    expect(pick(ctx({ timeLeftSec: 240, flaggedCount: 3 }), shown)).toBeNull();
  });

  it('last minute shows only the blank warning', () => {
    const r = pick(ctx({ timeLeftSec: 50, blanks: 3, timeOnQuestionSec: 300 }));
    expect(r?.prompt.id).toBe('U-21');
    expect(r?.text).toBe('One minute. 3 blank. B in each.');
    expect(pick(ctx({ timeLeftSec: 50, blanks: 0, timeOnQuestionSec: 300 }))).toBeNull();
  });

  it('only one question-type line per question', () => {
    const c = ctx({ timeOnQuestionSec: 35, q: q({ choices: ['2x', '3x + 1', 'x - 4', '5x'] }) });
    expect(pick(c)?.prompt.id).toBe('M-04');
    const shown: ShownLine[] = [{ id: 'M-04', key: 'M-04:q1', kind: 'question', qid: 'q1', atSec: 0, text: '' }];
    expect(pick({ ...c, elapsedSec: 400 }, shown)).toBeNull();
  });

  it('fades over tests', () => {
    expect(fadeAllows('Low', 1)).toBe(true);
    expect(fadeAllows('Low', 2)).toBe(false);
    expect(fadeAllows('Medium', 3)).toBe(true);
    expect(fadeAllows('Medium', 4)).toBe(false);
    expect(fadeAllows('High', 9)).toBe(true);
  });
});

describe('submit warnings', () => {
  it('warns about blanks before submitting', () => {
    expect(pick(ctx({ event: 'submit', blanks: 4 }))?.text).toBe('4 blank. Guess first, then submit.');
  });
  it('warns about time left', () => {
    expect(pick(ctx({ event: 'submit', blanks: 0, timeLeftSec: 400, flaggedCount: 2 }))?.text).toBe('6 minutes left. Check the flagged ones.');
  });
  it('lets a finished, late submit through', () => {
    expect(pick(ctx({ event: 'submit', blanks: 0, timeLeftSec: 100 }))).toBeNull();
  });
});

describe('question detectors', () => {
  it('shortest / punctuation / variables / numbers / units', () => {
    expect(clearlyShortest(['NO CHANGE', 'because of the fact that it rained', 'since it rained heavily outside', 'as it rained'])).toBe(true);
    expect(differOnlyInPunctuation(['NO CHANGE', 'dogs, which', 'dogs which', 'dogs; which'], 'dogs—which')).toBe(true);
    expect(differOnlyInPunctuation(['NO CHANGE', 'dogs that', 'cats which', 'dogs; which'])).toBe(false);
    expect(choicesHaveVariables(['2x + 1', '3x', 'x^2 - 1', '4'])).toBe(true);
    expect(choicesHaveVariables(['The value doubles', 'It halves', 'Stays the same', 'None'])).toBe(false);
    expect(choicesAllNumeric(['12', '15.5', '3/4', '√2'])).toBe(true);
    expect(choicesAllNumeric(['12', 'x', '3', '4'])).toBe(false);
    expect(mixesUnits('A board is 6 feet long. How many inches?')).toBe(true);
  });

  it('Reading line references', () => {
    const c = ctx({ section: 'RD', total: 36, totalSec: 2400, timeLeftSec: 2000, timeOnQuestionSec: 12,
      q: q({ question: 'As it is used in line 14, the word "plain" most nearly means:' }) });
    expect(pick(c)?.prompt.id).toBe('R-05');
  });
});

describe('pace', () => {
  it('follows the sheet checkpoints', () => {
    expect(expectedAnswered('EN', 1050, 2100, 50)).toBe(25);
    expect(expectedAnswered('MATH', 750, 3000, 45)).toBe(14);
    expect(expectedAnswered('MATH', 0, 3000, 45)).toBe(0);
  });
});

describe('where your points are hidden', () => {
  const mk = (n: number, over: Partial<ReportQuestion> = {}): ReportQuestion => ({
    id: `q${n}`, number: n, difficulty: 'Easy', timeSec: 40, answered: true, correct: true, flagged: false, answeredOnPassTwo: false, ...over,
  });

  it('finds sinks, blanks, quick misses and a bottom line', () => {
    const qs: ReportQuestion[] = [
      ...Array.from({ length: 10 }, (_, i) => mk(i + 1)),
      mk(38, { difficulty: 'Hard', timeSec: 190, correct: false }),
      mk(40, { difficulty: 'Hard', timeSec: 160, correct: false }),
      mk(11, { timeSec: 15, correct: false }),
      mk(43, { answered: false, correct: false, timeSec: 0 }),
      mk(44, { answered: false, correct: false, timeSec: 0 }),
      mk(20, { flagged: true, answeredOnPassTwo: true, difficulty: 'Medium' }),
    ];
    const r = buildPointsReport('MATH', qs);
    expect(r.sinks.map((s) => s.number)).toEqual([38, 40]);
    expect(r.sinkExtraSec).toBe(190 - 67 + 160 - 67);
    expect(r.myPaceSec).toBe(40);
    expect(r.couldBuy).toBe(5);
    expect(r.blanks).toBe(2);
    expect(r.quickMisses.map((m) => m.number)).toEqual([11]);
    expect(r.passTwoEarned).toBe(1);
    // 3 opportunities (2 blanks + 1 quick miss), all affordable, at the student's easy/medium accuracy (11/12)
    expect(r.bottomLine).toBe(2);
  });

  it('formats clock times', () => {
    expect(formatClock(190)).toBe('3:10');
    expect(formatClock(5)).toBe('0:05');
  });
});
