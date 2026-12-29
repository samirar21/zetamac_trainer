import { isLeafCategory } from '../core/categories';
import type { Attempt } from '../core/types';
import { categoryStats, solveTime } from '../analytics/dashboard';
import { MIN_ANSWERS, median } from '../analytics/stats';

export interface DrillSummary {
  /** Median time to a correct answer in this drill; NaN when nothing was solved. */
  medianMs: number;
  targetMs: number;
  /** Types answered at least 5% faster than before the drill, most improved first. */
  improved: { key: string; /** Share of the earlier median, below 1. */ ratio: number }[];
}

/** The plain median of every type with enough correct answers, measured as in analytics/slowest.ts. */
const typeMedians = (attempts: readonly Attempt[]) =>
  new Map(categoryStats(attempts).filter((r) => isLeafCategory(r.key) && r.nTimed >= MIN_ANSWERS).map((r) => [r.key, r.median]));

/**
 * What a drill changed: its median per type against the median of the attempts before it. Both sides are plain
 * medians, so only a real difference counts; a type with too few answers on either side is left out.
 */
export function summarizeDrill(attempts: readonly Attempt[], history: readonly Attempt[], targetMs: number): DrillSummary {
  const before = typeMedians(history);
  const improved = [...typeMedians(attempts)]
    .map(([key, ms]) => ({ key, ratio: ms / (before.get(key) ?? NaN) }))
    .filter((r) => r.ratio <= 0.95)
    .sort((a, b) => a.ratio - b.ratio);
  return { medianMs: median(attempts.map(solveTime).filter((t) => t !== null)), targetMs, improved };
}
