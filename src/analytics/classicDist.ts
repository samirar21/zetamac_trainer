import { tagProblem } from '../core/categories';
import { CLASSIC_SETTINGS } from '../core/settings';
import type { GameSettings, Op } from '../core/types';
import { OPS } from '../core/types';

/**
 * Exact enumeration of the Classic problem space. Gives:
 *  - share(tag): probability that a Classic problem carries `tag`
 *  - pairs(tag): every (op, a, b) in that tag, so drills can sample a category with exactly the Classic
 *    conditional distribution (uniform over the pairs).
 */
export interface Pair {
  op: Op;
  a: number;
  b: number;
}

interface Dist {
  share: Map<string, number>;
  pairs: Map<string, Pair[]>;
}

let cached: Dist | null = null;

export function buildDist(s: GameSettings = CLASSIC_SETTINGS): Dist {
  const share = new Map<string, number>();
  const pairs = new Map<string, Pair[]>();
  const ops = OPS.filter((o) => s.ops[o]);
  for (const op of ops) {
    const [ra, rb] = op === 'add' || op === 'sub' ? [s.addA, s.addB] : [s.mulA, s.mulB];
    const count = (ra.max - ra.min + 1) * (rb.max - rb.min + 1);
    const p = 1 / ops.length / count;
    for (let a = ra.min; a <= ra.max; a++) {
      for (let b = rb.min; b <= rb.max; b++) {
        const pair = { op, a, b };
        for (const t of tagProblem(pair)) {
          share.set(t, (share.get(t) ?? 0) + p);
          let arr = pairs.get(t);
          if (!arr) pairs.set(t, (arr = []));
          arr.push(pair);
        }
      }
    }
  }
  return { share, pairs };
}

export function classicDist(): Dist {
  return (cached ??= buildDist());
}

export function classicShare(tag: string): number {
  return classicDist().share.get(tag) ?? 0;
}

export function classicPairs(tag: string): Pair[] {
  return classicDist().pairs.get(tag) ?? [];
}

export function allClassicTags(): string[] {
  return [...classicDist().share.keys()];
}
