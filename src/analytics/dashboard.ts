import { B_BUCKETS, bucketOf, factKey, isLeafCategory, tagProblem } from '../core/categories';
import type { Attempt, DeviceType, Op, Session } from '../core/types';
import { OPS } from '../core/types';
import { classicShare } from './classicDist';
import { cappedMean, median, quantile, rollingMean } from './stats';

export const solveTime = (a: Attempt): number | null => (a.finished ? a.timeToCorrectMs : null);
export const hadError = (a: Attempt): boolean => a.wrongPrefixEvents > 0;

// ---------- Score trend ----------
export interface TrendPoint {
  i: number;
  t: number;
  score: number;
  avg10: number;
  best: number;
  device: DeviceType;
}

export function scoreTrend(sessions: readonly Session[], device?: DeviceType): TrendPoint[] {
  const s = sessions
    .filter((x) => x.mode === 'classic' && !x.aborted && (!device || x.device === device))
    .sort((a, b) => a.startedAt - b.startedAt);
  const avg = rollingMean(s.map((x) => x.score), 10);
  let best = -Infinity;
  return s.map((x, i) => {
    best = Math.max(best, x.score);
    return { i, t: x.startedAt, score: x.score, avg10: avg[i], best, device: x.device };
  });
}

// ---------- Operation breakdown ----------
export interface TimeStats {
  n: number;
  /** Attempts with a finished time. */
  nTimed: number;
  median: number;
  p90: number;
  mean: number;
  errorRate: number;
  hesitationMedian: number;
  executionMedian: number;
}

export function timeStats(attempts: readonly Attempt[]): TimeStats {
  const times: number[] = [];
  const hes: number[] = [];
  const exe: number[] = [];
  let errors = 0;
  for (const a of attempts) {
    if (hadError(a)) errors++;
    const t = solveTime(a);
    if (t === null) continue;
    times.push(t);
    if (a.timeToFirstKeyMs !== null) {
      hes.push(a.timeToFirstKeyMs);
      exe.push(t - a.timeToFirstKeyMs);
    }
  }
  const med = median(times);
  return {
    n: attempts.length,
    nTimed: times.length,
    median: med,
    p90: quantile(times, 0.9),
    mean: cappedMean(times, med * 4),
    errorRate: attempts.length ? errors / attempts.length : NaN,
    hesitationMedian: median(hes),
    executionMedian: median(exe),
  };
}

export function opBreakdown(attempts: readonly Attempt[]): Record<Op | 'all', TimeStats> {
  const by: Record<Op, Attempt[]> = { add: [], sub: [], mul: [], div: [] };
  for (const a of attempts) by[a.op].push(a);
  return {
    add: timeStats(by.add),
    sub: timeStats(by.sub),
    mul: timeStats(by.mul),
    div: timeStats(by.div),
    all: timeStats(attempts),
  };
}

// ---------- Heatmaps ----------
export interface Cell {
  median: number;
  n: number;
}

/** Rows: small factor / divisor 2–12. Cols: B_BUCKETS of the large factor / quotient. */
export function bucketHeatmap(attempts: readonly Attempt[], op: 'mul' | 'div'): Cell[][] {
  const grid: number[][][] = Array.from({ length: 11 }, () => B_BUCKETS.map(() => []));
  for (const a of attempts) {
    if (a.op !== op || a.a < 2 || a.a > 12) continue;
    const t = solveTime(a);
    if (t === null) continue;
    const col = B_BUCKETS.findIndex((b) => b.key === bucketOf(a.b));
    if (col >= 0) grid[a.a - 2][col].push(t);
  }
  return grid.map((row) => row.map((ts) => ({ median: median(ts), n: ts.length })));
}

/**
 * Full 2–12 × 2–20 grid. For multiplication the cell (r, c) collects r×c and c×r (same fact).
 * For division the row is the divisor and the column the quotient.
 */
export function fullHeatmap(attempts: readonly Attempt[], op: 'mul' | 'div'): Cell[][] {
  const grid: number[][][] = Array.from({ length: 11 }, () => Array.from({ length: 19 }, () => []));
  const put = (r: number, c: number, t: number) => {
    if (r >= 2 && r <= 12 && c >= 2 && c <= 20) grid[r - 2][c - 2].push(t);
  };
  for (const a of attempts) {
    if (a.op !== op) continue;
    const t = solveTime(a);
    if (t === null) continue;
    if (op === 'mul') {
      put(a.a, a.b, t);
      if (a.a !== a.b && a.b <= 12 && a.a <= 20) put(a.b, a.a, t);
    } else {
      put(a.a, a.b, t);
    }
  }
  return grid.map((row) => row.map((ts) => ({ median: median(ts), n: ts.length })));
}

// ---------- Categories ----------
export interface CategoryRow extends TimeStats {
  key: string;
}

export function categoryStats(attempts: readonly Attempt[], prefix?: string): CategoryRow[] {
  const by = new Map<string, Attempt[]>();
  for (const a of attempts) {
    for (const t of tagProblem(a)) {
      if (prefix && !t.startsWith(prefix)) continue;
      let arr = by.get(t);
      if (!arr) by.set(t, (arr = []));
      arr.push(a);
    }
  }
  return [...by].map(([key, list]) => ({ key, ...timeStats(list) }));
}

// ---------- Slowest facts ----------
export interface FactRow {
  key: string;
  op: Op;
  seen: number;
  avgMs: number;
  medianMs: number;
  errors: number;
}

export function slowestFacts(attempts: readonly Attempt[], minSeen = 2, top = 25): FactRow[] {
  const by = new Map<string, { op: Op; times: number[]; seen: number; errors: number }>();
  for (const a of attempts) {
    const k = factKey(a);
    let e = by.get(k);
    if (!e) by.set(k, (e = { op: a.op, times: [], seen: 0, errors: 0 }));
    e.seen++;
    if (hadError(a)) e.errors++;
    const t = solveTime(a);
    if (t !== null) e.times.push(t);
  }
  const rows: FactRow[] = [];
  for (const [key, e] of by) {
    if (e.times.length < minSeen) continue;
    rows.push({
      key,
      op: e.op,
      seen: e.seen,
      avgMs: e.times.reduce((x, y) => x + y, 0) / e.times.length,
      medianMs: median(e.times),
      errors: e.errors,
    });
  }
  return rows.sort((a, b) => b.avgMs - a.avgMs).slice(0, top);
}

// ---------- Projection ----------
export interface Projection {
  durationSec: number;
  /** Expected seconds per Classic problem (mean over the uniform op mix). */
  meanMsPerProblem: number;
  projectedScore: number;
  overallMedianMs: number;
  perOp: Record<Op, { mean: number; median: number; n: number }>;
  opportunities: Opportunity[];
}

export interface Opportunity {
  key: string;
  share: number;
  medianMs: number;
  n: number;
  /** Extra Classic points if this category's median dropped to the overall median. */
  points: number;
}

/**
 * Expected Classic score ≈ duration / E[time per problem] (renewal argument). E[time] is the average
 * of the per-op capped *means* — using medians would overestimate the score because solve times are
 * right-skewed. "Points left on the table" shifts one category's median down to the overall median and
 * recomputes: points = T/(μ − share·Δ) − T/μ.
 */
export function projectScore(attempts: readonly Attempt[], durationSec = 120, minN = 5): Projection | null {
  const byOp = opBreakdown(attempts);
  const overallMedianMs = byOp.all.median;
  const perOp = {} as Projection['perOp'];
  let sum = 0;
  for (const op of OPS) {
    const s = byOp[op];
    if (s.nTimed < 3) return null;
    perOp[op] = { mean: s.mean, median: s.median, n: s.nTimed };
    sum += s.mean;
  }
  const mu = sum / 4;
  const T = durationSec * 1000;
  const projectedScore = T / mu;

  const opportunities: Opportunity[] = [];
  for (const row of categoryStats(attempts)) {
    if (row.key.startsWith('op:') || row.nTimed < minN) continue;
    const share = classicShare(row.key);
    if (share <= 0) continue;
    const delta = row.median - overallMedianMs;
    if (delta <= 0) continue;
    const points = T / (mu - share * delta) - projectedScore;
    opportunities.push({ key: row.key, share, medianMs: row.median, n: row.nTimed, points });
  }
  opportunities.sort((a, b) => b.points - a.points);
  return { durationSec, meanMsPerProblem: mu, projectedScore, overallMedianMs, perOp, opportunities };
}

/** Leaf categories only (no rollups) — the useful drill targets. */
export function leafOpportunities(p: Projection): Opportunity[] {
  return p.opportunities.filter((o) => isLeafCategory(o.key));
}
