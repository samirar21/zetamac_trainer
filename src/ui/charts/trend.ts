import type { TrendPoint } from '../../analytics/dashboard';
import { TIERS } from '../tiers';

/** Everything the score chart draws, as plain numbers, so one view can move into another. */
export interface Shape {
  score: number[];
  avg: number[];
  best: number[];
  lo: number;
  hi: number;
  /** Index at the left edge. The rounds before it are still there, just out of view. */
  from: number;
}

/** A tier line this close above the player's scores is worth showing as something to reach. */
const REACH = 15;

export function shapeOf(points: readonly TrendPoint[], from: number): Shape {
  const vals = points.slice(from).flatMap((p) => [p.score, p.avg10, p.best]);
  const max = Math.max(...vals);
  const next = TIERS.find((t) => t.from > max && t.from - max <= REACH)?.from ?? max;
  return {
    score: points.map((p) => p.score),
    avg: points.map((p) => p.avg10),
    best: points.map((p) => p.best),
    lo: Math.max(0, Math.floor((Math.min(...vals) - 4) / 10) * 10),
    hi: Math.ceil((Math.max(max, next) + 4) / 10) * 10,
    from,
  };
}

/** The same line read at `n` evenly spaced places, for data sets of different lengths. */
function resample(v: readonly number[], n: number): number[] {
  if (v.length === n) return [...v];
  return Array.from({ length: n }, (_, i) => {
    const at = n === 1 ? v.length - 1 : (i / (n - 1)) * (v.length - 1);
    const a = Math.floor(at);
    return v[a] + ((v[a + 1] ?? v[a]) - v[a]) * (at - a);
  });
}

/** Moves from one view to another: returns the picture at 0…1. A change of range slides; a change of data morphs. */
export function between(old: Shape, target: Shape): (t: number) => Shape {
  const n = target.score.length;
  const o = { score: resample(old.score, n), avg: resample(old.avg, n), best: resample(old.best, n) };
  const from = old.score.length === n ? old.from : (old.from / Math.max(1, old.score.length - 1)) * (n - 1);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  return (t) =>
    t >= 1
      ? target
      : {
          score: target.score.map((v, i) => mix(o.score[i], v, t)),
          avg: target.avg.map((v, i) => mix(o.avg[i], v, t)),
          best: target.best.map((v, i) => mix(o.best[i], v, t)),
          lo: mix(old.lo, target.lo, t),
          hi: mix(old.hi, target.hi, t),
          from: mix(from, target.from, t),
        };
}

/** "6 more than the round before" */
export function changeText(points: readonly TrendPoint[], i: number): { text: string; better: boolean } {
  if (i === 0) return { text: 'Your first round here', better: false };
  const d = points[i].score - points[i - 1].score;
  return { text: d === 0 ? 'Same as the round before' : `${Math.abs(d)} ${d > 0 ? 'more' : 'less'} than the round before`, better: d > 0 };
}

/** Spreads labels that share a column so none are closer than `gap`, moving each as little as possible. */
export function spread<T extends { y: number }>(labels: readonly T[], gap: number): T[] {
  const out = labels.map((l) => ({ ...l })).sort((a, b) => a.y - b.y);
  for (let pass = 0; pass < 20; pass++) {
    for (let i = 1; i < out.length; i++) {
      const short = gap - (out[i].y - out[i - 1].y);
      if (short <= 0) continue;
      out[i - 1].y -= short / 2;
      out[i].y += short / 2;
    }
  }
  return out;
}

/** The emptiest of four places for a line's name inside the plot: either end, above or below the line. */
export function quietSpot(lineY: number, width: number, left: number, right: number, marks: readonly { x: number; y: number }[]): { end: boolean; y: number } {
  const spots = [false, true].flatMap((end) => [lineY - 6, lineY + 17].map((y) => ({ end, y })));
  const room = (s: { end: boolean; y: number }) => {
    const x0 = s.end ? right - width : left;
    const near = marks.filter((m) => m.x > x0 - 6 && m.x < x0 + width + 6).map((m) => Math.abs(m.y - (s.y - 5)));
    return Math.min(30, ...near);
  };
  return spots.reduce((a, b) => (room(b) > room(a) + 1 ? b : a));
}
