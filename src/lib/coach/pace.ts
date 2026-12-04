/**
 * Pacing numbers for Coach Mode, from the founder's "Pace Checkpoints" sheet
 * (Enhanced ACT: English 50/35, Math 45/50, Reading 36/40, Science 40/40).
 */
export type CoachSection = 'EN' | 'MATH' | 'RD' | 'SCI';

export function toCoachSection(section: string): CoachSection | null {
  const s = section.toUpperCase();
  if (s === 'EN' || s === 'ENGLISH') return 'EN';
  if (s === 'MATH' || s === 'MA') return 'MATH';
  if (s === 'RD' || s === 'READING') return 'RD';
  if (s === 'SCI' || s === 'SC' || s === 'SCIENCE') return 'SCI';
  return null;
}

/** Target seconds per question. Used by the 2x / 3x "stuck" rules. */
export const TARGET_SEC: Record<CoachSection, number> = { EN: 42, MATH: 67, RD: 67, SCI: 60 };

export const STANDARD_COUNT: Record<CoachSection, number> = { EN: 50, MATH: 45, RD: 36, SCI: 40 };

/**
 * Where a student should be (questions answered) at each point of the section.
 * Reading is "start passage 2 / 3 / 4" at 25 / 50 / 75%, i.e. 9 / 18 / 27 answered.
 * Math is front-loaded: early questions go faster.
 */
export const CHECKPOINTS: Record<CoachSection, { q25: number; q50: number; q75: number; fiveLeft: number }> = {
  EN: { q25: 13, q50: 25, q75: 38, fiveLeft: 43 },
  MATH: { q25: 14, q50: 25, q75: 35, fiveLeft: 41 },
  RD: { q25: 9, q50: 18, q75: 27, fiveLeft: 32 },
  SCI: { q25: 10, q50: 20, q75: 30, fiveLeft: 35 },
};

/** Extra seconds the first question of a Reading passage gets, because that time goes to reading. */
export const READING_PASSAGE_ALLOWANCE_SEC = 180;

/**
 * How many questions should be done after `elapsedSec` of `totalSec`.
 * Interpolates between the sheet's checkpoints and scales to the form's length.
 */
export function expectedAnswered(section: CoachSection, elapsedSec: number, totalSec: number, totalQuestions: number): number {
  if (totalSec <= 0) return 0;
  const cp = CHECKPOINTS[section];
  const std = STANDARD_COUNT[section];
  const fiveLeftFrac = Math.max(0.76, (totalSec - 300) / totalSec);
  const points: Array<[number, number]> = [
    [0, 0], [0.25, cp.q25], [0.5, cp.q50], [0.75, cp.q75], [fiveLeftFrac, cp.fiveLeft], [1, std],
  ];
  const f = Math.min(1, Math.max(0, elapsedSec / totalSec));
  let q = std;
  for (let i = 1; i < points.length; i++) {
    const [f0, q0] = points[i - 1];
    const [f1, q1] = points[i];
    if (f <= f1) {
      q = q0 + ((q1 - q0) * (f - f0)) / (f1 - f0 || 1);
      break;
    }
  }
  return Math.round((q * totalQuestions) / std);
}
