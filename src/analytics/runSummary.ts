import type { Attempt, Op } from '../core/types';
import { OPS, OP_SYMBOL } from '../core/types';
import { factKey } from '../core/categories';

/** Presentation-only summary of a single run, built from that run's own attempt log. */
export interface RunSummary {
  /** Seconds from run start at which each correct answer landed, in order. */
  correctTimes: number[];
  /** Gaps between correct answers longer than `stallThreshold` (seconds from run start). */
  stalls: { start: number; end: number; problem: string }[];
  stallThreshold: number;
  /** Seconds actually played (equals the duration unless the run was stopped early). */
  elapsedSec: number;
  ops: Record<Op, { n: number; medianMs: number }>;
  slowest: { problem: string; answer: number; ms: number }[];
}

export const STALL_MIN_SEC = 2.5;

export function median(xs: readonly number[]): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function attemptText(a: Pick<Attempt, 'op' | 'left' | 'right'>): string {
  return `${a.left} ${OP_SYMBOL[a.op]} ${a.right}`;
}

export function summarizeRun(attempts: readonly Attempt[], slowN = 3): RunSummary {
  const ordered = [...attempts].sort((a, b) => a.seq - b.seq);
  const correctTimes: number[] = [];
  const gaps: { start: number; end: number; problem: string }[] = [];
  let t = 0;
  let lastCorrect = 0;
  for (const a of ordered) {
    t += a.elapsedMs;
    if (a.finished) {
      const at = t / 1000;
      correctTimes.push(at);
      gaps.push({ start: lastCorrect, end: at, problem: attemptText(a) });
      lastCorrect = at;
    }
  }
  const medGap = median(gaps.map((g) => g.end - g.start));
  const stallThreshold = Math.max(STALL_MIN_SEC, Number.isFinite(medGap) ? medGap * 2 : STALL_MIN_SEC);
  const ops = {} as RunSummary['ops'];
  for (const op of OPS) {
    const times = ordered.filter((a) => a.op === op && a.finished && a.timeToCorrectMs !== null).map((a) => a.timeToCorrectMs!);
    ops[op] = { n: times.length, medianMs: median(times) };
  }
  const slowest = ordered
    .filter((a) => a.finished && a.timeToCorrectMs !== null)
    .sort((a, b) => b.timeToCorrectMs! - a.timeToCorrectMs! || a.seq - b.seq)
    .slice(0, slowN)
    .map((a) => ({ problem: attemptText(a), answer: a.answer, ms: a.timeToCorrectMs! }));
  return {
    correctTimes,
    stalls: gaps.filter((g) => g.end - g.start > stallThreshold),
    stallThreshold,
    elapsedSec: t / 1000,
    ops,
    slowest,
  };
}

/** The slowest different problems of a round (7 × 8 and 8 × 7 are the same one), with the key a drill needs. */
export function slowestProblems(attempts: readonly Attempt[], n = 3): { key: string; problem: string; ms: number }[] {
  const by = new Map<string, { key: string; problem: string; ms: number }>();
  for (const a of attempts) {
    if (!a.finished || a.timeToCorrectMs === null) continue;
    const key = factKey(a);
    const cur = by.get(key);
    if (!cur || a.timeToCorrectMs > cur.ms) by.set(key, { key, problem: attemptText(a), ms: a.timeToCorrectMs });
  }
  return [...by.values()].sort((x, y) => y.ms - x.ms).slice(0, n);
}
