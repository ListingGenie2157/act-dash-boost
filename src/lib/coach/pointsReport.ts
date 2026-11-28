/**
 * "Where your points are hidden": an after-test breakdown built from the student's
 * own speed and accuracy on this test. Every number is an estimate and is labeled so.
 */
import { TARGET_SEC, type CoachSection } from './pace';

export interface ReportQuestion {
  id: string;
  number: number;
  difficulty?: string | null;
  /** Total seconds spent across every visit. */
  timeSec: number;
  answered: boolean;
  correct: boolean;
  flagged: boolean;
  answeredOnPassTwo: boolean;
}

export interface PointsReport {
  section: CoachSection;
  targetSec: number;
  sinks: Array<{ number: number; difficulty: string; timeSec: number; correct: boolean }>;
  sinkExtraSec: number;
  myPaceSec: number;
  myAccuracy: number;
  couldBuy: number;
  blanks: number;
  blankPoints: number;
  quickMisses: Array<{ number: number; timeSec: number }>;
  passTwoFlagged: number;
  passTwoEarned: number;
  bottomLine: number;
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const isEasyOrMedium = (d?: string | null) => ['easy', 'medium'].includes((d ?? '').toLowerCase());

export function buildPointsReport(section: CoachSection, questions: ReportQuestion[], timeMultiplier = 1): PointsReport {
  const targetSec = Math.round(TARGET_SEC[section] * timeMultiplier);

  const sinkPool = questions
    .filter((q) => q.timeSec > 2 * targetSec)
    .sort((a, b) => b.timeSec - a.timeSec);
  const sinks = sinkPool.slice(0, 3).map((q) => ({
    number: q.number,
    difficulty: q.difficulty ?? 'Unrated',
    timeSec: Math.round(q.timeSec),
    correct: q.correct,
  }));
  // Only the time beyond normal pace counts as "lost" to a sink.
  const sinkExtraSec = Math.round(sinkPool.slice(0, 3).reduce((s, q) => s + (q.timeSec - targetSec), 0));

  const em = questions.filter((q) => isEasyOrMedium(q.difficulty) && q.answered);
  const emCorrectTimes = em.filter((q) => q.correct).map((q) => q.timeSec);
  const myPaceSec = Math.max(10, Math.round(median(emCorrectTimes) || targetSec));
  const myAccuracy = em.length ? em.filter((q) => q.correct).length / em.length : 0.75;

  const couldBuy = Math.floor(sinkExtraSec / myPaceSec);

  const blanks = questions.filter((q) => !q.answered).length;
  const blankPoints = blanks * 0.25;

  const quickMisses = questions
    .filter((q) => q.answered && !q.correct && isEasyOrMedium(q.difficulty) && q.timeSec < 0.5 * targetSec)
    .map((q) => ({ number: q.number, timeSec: Math.round(q.timeSec) }));

  const passTwoFlagged = questions.filter((q) => q.flagged).length;
  const passTwoEarned = questions.filter((q) => q.answeredOnPassTwo && q.correct).length;

  // Time only helps where there was something left to earn: blanks and rushed misses.
  const opportunities = blanks + quickMisses.length;
  const usedByTime = Math.min(couldBuy, opportunities);
  const fromTime = usedByTime * myAccuracy;
  const blanksLeft = Math.max(0, blanks - usedByTime);
  const bottomLine = Math.floor(fromTime + blanksLeft * 0.25);

  return {
    section, targetSec, sinks, sinkExtraSec, myPaceSec, myAccuracy, couldBuy,
    blanks, blankPoints, quickMisses, passTwoFlagged, passTwoEarned, bottomLine,
  };
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
