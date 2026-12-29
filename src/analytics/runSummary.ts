import type { Attempt } from '../core/types';
import { OP_SYMBOL } from '../core/types';
import { factKey } from '../core/categories';

export function attemptText(a: Pick<Attempt, 'op' | 'left' | 'right'>): string {
  return `${a.left} ${OP_SYMBOL[a.op]} ${a.right}`;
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
