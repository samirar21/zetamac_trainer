/** Small, allocation-light statistics helpers. All inputs may be unsorted. */

/** Correct answers a type or a times-table cell needs before its time counts for anything. */
export const MIN_ANSWERS = 3;

export function quantile(values: readonly number[], q: number): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

export const median = (v: readonly number[]) => quantile(v, 0.5);

export function mean(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  let t = 0;
  for (const v of values) t += v;
  return t / values.length;
}

/** Weighted median: smallest value where cumulative weight reaches half the total. */
export function weightedMedian(values: readonly number[], weights: readonly number[]): number {
  const n = values.length;
  if (n === 0) return NaN;
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => values[a] - values[b]);
  let total = 0;
  for (const w of weights) total += w;
  let acc = 0;
  for (let k = 0; k < n; k++) {
    const i = idx[k];
    acc += weights[i];
    if (acc >= total / 2) {
      // exact half: average with next value, like an unweighted even-length median
      if (Math.abs(acc - total / 2) < 1e-12 && k + 1 < n) return (values[i] + values[idx[k + 1]]) / 2;
      return values[i];
    }
  }
  return values[idx[n - 1]];
}

/** Mean after capping values at `cap` (limits the effect of the occasional distraction). */
export function cappedMean(values: readonly number[], cap: number): number {
  if (values.length === 0) return NaN;
  let t = 0;
  for (const v of values) t += Math.min(v, cap);
  return t / values.length;
}

export function rollingMean(values: readonly number[], window: number): number[] {
  const out: number[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= window) sum -= values[i - window];
    out.push(sum / Math.min(i + 1, window));
  }
  return out;
}
