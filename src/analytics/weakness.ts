import { bucketOf, factKey, tagProblem } from '../core/categories';
import type { Attempt } from '../core/types';
import { weightedMedian } from './stats';

/**
 * Weakness scoring.
 *
 * For every category tag and every specific fact we compute, over the most recent `window` attempts
 * with exponential decay (half-life `halfLife` attempts, newest = weight 1):
 *   - weighted median solve time
 *   - weighted error rate (any wrong-prefix event or backspace)
 *   - effective sample size nEff = Σ weights
 *
 * Sparse keys are shrunk toward their parent (fact → category cell → ×a / op → global) so that
 * one slow attempt doesn't dominate:  est = (nEff·raw + K·parent) / (nEff + K).
 *
 *   weakness = (timeEst / globalMedian) · (1 + E·errEst) / (1 + E·globalErr)
 *
 * 1.0 = exactly average; 1.5 = 50% worse than your average problem.
 */
export interface WeaknessOptions {
  window: number;
  halfLife: number;
  /** Prior strength (pseudo-attempts) for shrinkage. */
  priorK: number;
  /** Error weight E. */
  errorWeight: number;
  /** Graduation threshold in ms; default = global median. */
  targetMs?: number;
}

export const DEFAULT_WEAKNESS_OPTIONS: WeaknessOptions = {
  window: 3000,
  halfLife: 500,
  priorK: 3,
  errorWeight: 2,
};

export interface WeaknessEntry {
  key: string;
  kind: 'category' | 'fact';
  /** Raw attempt count in window. */
  n: number;
  nEff: number;
  /** Raw weighted median (ms) — NaN if no finished samples. */
  medianMs: number;
  /** Shrunk time estimate (ms). */
  estMs: number;
  errorRate: number;
  weakness: number;
  graduated: boolean;
}

export interface WeaknessResult {
  globalMedianMs: number;
  globalErrorRate: number;
  targetMs: number;
  byKey: Map<string, WeaknessEntry>;
  categories: WeaknessEntry[];
  facts: WeaknessEntry[];
}

interface Acc {
  times: number[];
  tw: number[];
  errW: number;
  wSum: number;
  n: number;
}

const newAcc = (): Acc => ({ times: [], tw: [], errW: 0, wSum: 0, n: 0 });

function isError(a: Attempt) {
  return a.wrongPrefixEvents > 0 || a.backspaces > 0;
}

/** Parent key used as the shrinkage prior. */
export function parentKey(key: string): string | null {
  if (key.startsWith('op:')) return null;
  let m = /^(mul:×\d+):b/.exec(key);
  if (m) return m[1];
  m = /^(div:÷\d+):q/.exec(key);
  if (m) return m[1];
  m = /^(add|sub|mul|div):/.exec(key);
  if (m) return `op:${m[1]}`;
  // facts
  m = /^(\d+)×(\d+)$/.exec(key);
  if (m) {
    const lo = +m[1], hi = +m[2];
    return `mul:×${lo}:b${bucketOf(hi)}`;
  }
  m = /^(\d+)÷(\d+)$/.exec(key);
  if (m) return `div:÷${m[2]}:q${bucketOf(+m[1] / +m[2])}`;
  if (key.includes('+')) return 'op:add';
  if (key.includes('−')) return 'op:sub';
  return null;
}

export function computeWeakness(attempts: readonly Attempt[], opts: Partial<WeaknessOptions> = {}): WeaknessResult {
  const o = { ...DEFAULT_WEAKNESS_OPTIONS, ...opts };
  const recent = attempts.slice(-o.window);
  const N = recent.length;
  const accs = new Map<string, Acc>();
  const gT: number[] = [];
  const gW: number[] = [];
  let gErr = 0;
  let gWsum = 0;
  const decay = Math.LN2 / o.halfLife;

  // First pass: global median (needed to decide whether a timed-out problem is a meaningful sample).
  const finishedTimes: number[] = [];
  const finishedW: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = recent[i];
    if (a.finished && a.timeToCorrectMs !== null) {
      finishedTimes.push(a.timeToCorrectMs);
      finishedW.push(Math.exp(-decay * (N - 1 - i)));
    }
  }
  const globalMedianRaw = weightedMedian(finishedTimes, finishedW);

  for (let i = 0; i < N; i++) {
    const a = recent[i];
    const w = Math.exp(-decay * (N - 1 - i));
    // Unfinished problems (cut off by the timer) are right-censored: only informative when already slow.
    let t: number | null = null;
    if (a.finished && a.timeToCorrectMs !== null) t = a.timeToCorrectMs;
    else if (!a.finished && a.elapsedMs > globalMedianRaw) t = a.elapsedMs;
    const err = isError(a) ? 1 : 0;
    if (t === null && err === 0) continue;
    if (t !== null) {
      gT.push(t);
      gW.push(w);
    }
    gErr += err * w;
    gWsum += w;
    const keys = tagProblem(a);
    keys.push(factKey(a));
    for (const k of keys) {
      let acc = accs.get(k);
      if (!acc) accs.set(k, (acc = newAcc()));
      if (t !== null) {
        acc.times.push(t);
        acc.tw.push(w);
      }
      acc.errW += err * w;
      acc.wSum += w;
      acc.n++;
    }
  }

  const globalMedianMs = gT.length ? weightedMedian(gT, gW) : NaN;
  const globalErrorRate = gWsum > 0 ? gErr / gWsum : 0;
  const targetMs = o.targetMs ?? globalMedianMs;
  const byKey = new Map<string, WeaknessEntry>();
  const est = new Map<string, { t: number; e: number }>();

  const resolve = (key: string): { t: number; e: number } => {
    const hit = est.get(key);
    if (hit) return hit;
    const pk = parentKey(key);
    const prior = pk ? resolve(pk) : { t: globalMedianMs, e: globalErrorRate };
    const acc = accs.get(key);
    let r = prior;
    if (acc && acc.wSum > 0) {
      let tw = 0;
      for (const w of acc.tw) tw += w;
      const med = acc.times.length ? weightedMedian(acc.times, acc.tw) : prior.t;
      const k = o.priorK;
      r = {
        t: (tw * med + k * prior.t) / (tw + k),
        e: (acc.errW + k * prior.e) / (acc.wSum + k),
      };
    }
    est.set(key, r);
    return r;
  };

  const E = o.errorWeight;
  for (const [key, acc] of accs) {
    const r = resolve(key);
    const kind = /^\d/.test(key) ? 'fact' : 'category';
    let tw = 0;
    for (const w of acc.tw) tw += w;
    const medianMs = acc.times.length ? weightedMedian(acc.times, acc.tw) : NaN;
    const weakness = (r.t / globalMedianMs) * ((1 + E * r.e) / (1 + E * globalErrorRate));
    byKey.set(key, {
      key,
      kind,
      n: acc.n,
      nEff: acc.wSum,
      medianMs,
      estMs: r.t,
      errorRate: r.e,
      weakness,
      // Graduate on the shrunk estimate with at least a few real samples.
      graduated: acc.times.length >= 3 && tw >= 2 && r.t < targetMs,
    });
  }

  const all = [...byKey.values()].sort((x, y) => y.weakness - x.weakness);
  return {
    globalMedianMs,
    globalErrorRate,
    targetMs,
    byKey,
    categories: all.filter((e) => e.kind === 'category'),
    facts: all.filter((e) => e.kind === 'fact'),
  };
}

/** Weakness for a key with no data: inherit from the nearest ancestor that has data. */
export function weaknessOf(res: WeaknessResult, key: string): number {
  let k: string | null = key;
  while (k) {
    const e = res.byKey.get(k);
    if (e) return e.weakness;
    k = parentKey(k);
  }
  return 1;
}
