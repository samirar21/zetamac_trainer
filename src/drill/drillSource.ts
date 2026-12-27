import type { ProblemSource, SourcedProblem } from '../core/engine';
import { factKey, parseFactKey } from '../core/categories';
import { generateProblem, makeProblem } from '../core/generator';
import { type Rng, defaultRng } from '../core/rng';
import { CLASSIC_SETTINGS } from '../core/settings';
import type { Attempt } from '../core/types';
import { classicPairs, type Pair } from '../analytics/classicDist';
import type { WeaknessResult } from '../analytics/weakness';
import type { SlowType } from '../analytics/slowest';
import { SpacedQueue } from './spaced';

export interface Weighted<T> {
  item: T;
  weight: number;
}

export function pickWeighted<T>(list: readonly Weighted<T>[], rng: Rng): T | null {
  let total = 0;
  for (const x of list) total += x.weight;
  if (total <= 0) return null;
  let r = rng() * total;
  for (const x of list) {
    r -= x.weight;
    if (r < 0) return x.item;
  }
  return list[list.length - 1].item;
}

/** Sampling weight from how many times slower than average something is: 1.0 ≈ 0.04, 1.5 ≈ 0.49, 2 ≈ 1.44. */
export const slowWeight = (ratio: number): number => Math.max(ratio - 0.8, 0.05) ** 2;

export interface DrillPlan {
  categories: Weighted<string>[];
  facts: Weighted<string>[];
}

/** What a drill asks: the types of the shared ranking (analytics/slowest.ts), plus single problems known to be slow. */
export function buildDrillPlan(slow: { overallMs: number; types: readonly SlowType[] }, w: WeaknessResult): DrillPlan {
  const categories = slow.types.map((t) => ({ item: t.key, weight: slowWeight(t.medianMs / slow.overallMs) }));
  const facts = w.facts
    .filter((f) => f.n >= 2 && f.weakness > 1.2 && f.medianMs > slow.overallMs && !f.graduated && parseFactKey(f.key))
    .slice(0, 60)
    .map((f) => ({ item: f.key, weight: slowWeight(f.weakness) }));
  return { categories, facts };
}

export interface DrillSourceOptions {
  /** Fraction of problems drawn from weaknesses / the focus pool (rest = plain Classic). */
  weakShare: number;
  /** Fraction of weakness draws that target specific slow facts rather than categories. */
  factShare: number;
  /** Answers slower than this count as "slow" for spaced repetition. */
  slowMs: number;
  rng?: Rng;
}

/**
 * Problem source for Drill and Focus modes.
 * Order of precedence per problem: due spaced-repetition review → weakness/focus sample (weakShare) → Classic.
 */
export class DrillSource implements ProblemSource {
  readonly queue = new SpacedQueue();
  private last = '';
  private rng: Rng;

  constructor(
    private readonly sampleWeak: (rng: Rng) => Pair | null,
    private readonly opts: DrillSourceOptions,
  ) {
    this.rng = opts.rng ?? defaultRng;
  }

  next(): SourcedProblem {
    const due = this.queue.nextDue();
    if (due) {
      const p = parseFactKey(due);
      if (p) {
        this.last = due;
        return { ...makeProblem(p.op, p.a, p.b, this.rng), isReview: true };
      }
    }
    for (let tries = 0; tries < 6; tries++) {
      let pr: SourcedProblem | null = null;
      if (this.rng() < this.opts.weakShare) {
        const pair = this.sampleWeak(this.rng);
        if (pair) pr = makeProblem(pair.op, pair.a, pair.b, this.rng);
      }
      pr ??= generateProblem(CLASSIC_SETTINGS, this.rng);
      const k = factKey(pr);
      if (k !== this.last || tries === 5) {
        this.last = k;
        return pr;
      }
    }
    return generateProblem(CLASSIC_SETTINGS, this.rng);
  }

  onResult(a: Attempt): void {
    const ok = a.finished && a.wrongPrefixEvents === 0 && (a.timeToCorrectMs ?? Infinity) <= this.opts.slowMs;
    // An unfinished final problem only counts as a miss if it was already slow.
    if (!a.finished && a.elapsedMs < this.opts.slowMs) return;
    this.queue.record(factKey(a), ok);
  }
}

/** Weakness-weighted sampler: pick a fact (factShare) or a category, then a uniform Classic pair within it. */
export function weaknessSampler(plan: DrillPlan, factShare: number): (rng: Rng) => Pair | null {
  return (rng) => {
    if (plan.facts.length && rng() < factShare) {
      const k = pickWeighted(plan.facts, rng);
      const p = k ? parseFactKey(k) : null;
      if (p) return p;
    }
    const cat = pickWeighted(plan.categories, rng);
    if (!cat) return null;
    const pairs = classicPairs(cat);
    return pairs.length ? pairs[Math.floor(rng() * pairs.length)] : null;
  };
}

export function poolSampler(pool: Pair[]): (rng: Rng) => Pair | null {
  return (rng) => (pool.length ? pool[Math.floor(rng() * pool.length)] : null);
}
