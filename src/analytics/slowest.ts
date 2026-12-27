import { categoryLabel, isLeafCategory } from '../core/categories';
import type { Attempt } from '../core/types';
import { categoryStats, solveTime } from './dashboard';
import { MIN_ANSWERS, median } from './stats';
import { plainLabel } from './verdict';

export interface SlowType {
  key: string;
  medianMs: number;
  /** Correct answers behind the median. */
  n: number;
}

/**
 * The one answer to "what am I slowest on", used by the scoreboard, drills, Progress and the report. Plain
 * median time to a correct answer, slowest first; only types with enough answers that are slower than the
 * player's overall median. Mistakes need no extra weight: fixing them is already in the time.
 */
export function slowTypes(attempts: readonly Attempt[]): { overallMs: number; types: SlowType[] } {
  const overallMs = median(attempts.map(solveTime).filter((t) => t !== null));
  const types = categoryStats(attempts)
    .filter((r) => isLeafCategory(r.key) && r.nTimed >= MIN_ANSWERS && r.median > overallMs)
    .map((r) => ({ key: r.key, medianMs: r.median, n: r.nTimed }))
    .sort((a, b) => b.medianMs - a.medianMs || b.n - a.n);
  return { overallMs, types };
}

/** A type's name where space is short: "÷5 with answers 2–12", "×7 with 21–50". */
export const slowName = (key: string) => plainLabel(key, categoryLabel).replace(', answers', ' with answers');
