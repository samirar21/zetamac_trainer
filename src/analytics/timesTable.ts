import { B_BUCKETS, bucketOf } from '../core/categories';
import type { Attempt } from '../core/types';

/** Rows and columns of the times table. */
export const FACTORS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
/** Larger numbers are grouped: a single problem such as 7 × 63 comes up too rarely to have its own cell. */
export const RANGES = B_BUCKETS.slice(1);

export interface TimesCell {
  /** Average ms from the problem appearing to the correct answer. NaN when n is 0. */
  avgMs: number;
  /** Correct answers behind the average. */
  n: number;
}

export interface TimesTable {
  /** facts[row][col] for FACTORS × FACTORS. Division: row = divisor, col = answer. */
  facts: TimesCell[][];
  /** ranges[row][i] for FACTORS × RANGES. */
  ranges: TimesCell[][];
}

/**
 * Average speed per times-table problem, built from the attempts already stored. For multiplication
 * 7 × 8 and 8 × 7 are the same problem, so both cells show the same average.
 */
export function timesTable(attempts: readonly Attempt[], op: 'mul' | 'div'): TimesTable {
  const sums = (cols: number) => FACTORS.map(() => Array.from({ length: cols }, () => ({ t: 0, n: 0 })));
  const facts = sums(FACTORS.length);
  const ranges = sums(RANGES.length);
  const add = (c: { t: number; n: number }, t: number) => {
    c.t += t;
    c.n++;
  };
  for (const a of attempts) {
    if (a.op !== op || !a.finished || a.timeToCorrectMs === null) continue;
    const row = op === 'mul' ? Math.min(a.a, a.b) : a.a;
    const col = op === 'mul' ? Math.max(a.a, a.b) : a.b;
    if (row < 2 || row > 12 || col < 2) continue;
    if (col <= 12) {
      add(facts[row - 2][col - 2], a.timeToCorrectMs);
      if (op === 'mul' && row !== col) add(facts[col - 2][row - 2], a.timeToCorrectMs);
    } else {
      const i = RANGES.findIndex((r) => r.key === bucketOf(col));
      if (i >= 0) add(ranges[row - 2][i], a.timeToCorrectMs);
    }
  }
  const finish = (g: { t: number; n: number }[][]) => g.map((r) => r.map((c) => ({ avgMs: c.n ? c.t / c.n : NaN, n: c.n })));
  return { facts: finish(facts), ranges: finish(ranges) };
}
