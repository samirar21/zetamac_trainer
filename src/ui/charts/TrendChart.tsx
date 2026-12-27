import { useId, useLayoutEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent } from 'react';
import type { TrendPoint } from '../../analytics/dashboard';
import { fmtDate } from '../format';
import { useWidth } from '../kit/kit';
import { D, calm, ease } from '../motion';

/** Everything the chart draws, as plain numbers, so one data set can move into another. */
interface Shape {
  score: number[];
  avg: number[];
  best: number[];
  lo: number;
  hi: number;
}

function shapeOf(points: TrendPoint[]): Shape {
  const vals = points.flatMap((p) => [p.score, p.avg10, p.best]);
  return {
    score: points.map((p) => p.score),
    avg: points.map((p) => p.avg10),
    best: points.map((p) => p.best),
    lo: Math.max(0, Math.floor((Math.min(...vals) - 4) / 10) * 10),
    hi: Math.ceil((Math.max(...vals) + 4) / 10) * 10,
  };
}

/** The same line read at `n` evenly spaced places, for data sets of different lengths. */
function resample(v: number[], n: number): number[] {
  if (v.length === n) return v;
  return Array.from({ length: n }, (_, i) => {
    const at = n === 1 ? v.length - 1 : (i / (n - 1)) * (v.length - 1);
    const a = Math.floor(at);
    return v[a] + ((v[a + 1] ?? v[a]) - v[a]) * (at - a);
  });
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Moves from whatever is on screen to `target` in 300ms; a new target mid-way starts from there. */
function useMoving(target: Shape): Shape {
  const shown = useRef(target);
  const [, draw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    if (shown.current === target) return;
    if (calm()) {
      shown.current = target;
      return draw();
    }
    const n = target.score.length;
    const o = shown.current;
    const from = { ...o, score: resample(o.score, n), avg: resample(o.avg, n), best: resample(o.best, n) };
    let raf = 0;
    const t0 = performance.now();
    const at = (t: number): Shape => {
      const line = (k: 'score' | 'avg' | 'best') => from[k].map((v, i) => mix(v, target[k][i], t));
      return t >= 1 ? target : { score: line('score'), avg: line('avg'), best: line('best'), lo: mix(from.lo, target.lo, t), hi: mix(from.hi, target.hi, t) };
    };
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / D.data));
      shown.current = at(ease(t));
      draw();
      if (t < 1) raf = requestAnimationFrame(step);
    };
    shown.current = at(0);
    draw();
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return shown.current;
}

/** Classic scores (dots), the 10-round average (the player's line), and the best so far (dashed). */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const [wrap, W] = useWidth<HTMLDivElement>(900);
  const H = W < 600 ? 230 : 300;
  const m = { l: 36, r: W < 600 ? 104 : 120, t: 16, b: 32 };
  const [active, setActive] = useState<number | null>(null);

  const target = useMemo(() => shapeOf(points), [points]);
  const now = useMoving(target);
  const clip = useId();
  const n = now.score.length;
  const x = (i: number) => m.l + 8 + (n <= 1 ? 0 : (i / (n - 1)) * (W - m.r - m.l - 8));
  const y = (v: number) => m.t + (1 - (v - now.lo) / (now.hi - now.lo || 1)) * (H - m.t - m.b);
  const step = target.hi - target.lo > 60 ? 20 : 10;
  const ticks: number[] = [];
  for (let v = target.lo; v <= target.hi; v += step) ticks.push(v);
  const avgPath = now.avg.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const bestPath = now.best.map((v, i) => (i ? `H${x(i).toFixed(1)}V${y(v).toFixed(1)}` : `M${x(0).toFixed(1)},${y(v).toFixed(1)}`)).join('') + `H${(x(n - 1) + 8).toFixed(1)}`;

  const last = points[points.length - 1];
  // End labels, nudged apart so they never overlap.
  const labels = [
    { key: 'best', y: y(now.best[n - 1]), text: `Best ${Math.round(now.best[n - 1])}`, own: false },
    { key: 'avg', y: y(now.avg[n - 1]), text: `Average ${Math.round(now.avg[n - 1])}`, own: true },
  ].sort((a, b) => a.y - b.y);
  if (labels[1].y - labels[0].y < 20) labels[1].y = labels[0].y + 20;

  const ap = active !== null ? (points[active] ?? null) : null;
  const onKey = (e: KeyboardEvent) => {
    const cur = active ?? points.length - 1;
    const next = e.key === 'ArrowLeft' ? cur - 1 : e.key === 'ArrowRight' ? cur + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? points.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    setActive(Math.max(0, Math.min(points.length - 1, next)));
  };

  return (
    <div ref={wrap} className="tc">
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="tc-svg"
        role="img"
        tabIndex={0}
        aria-label={`Classic scores over ${points.length} rounds. Latest ${last.score}, 10-round average ${last.avg10.toFixed(1)}, best ${last.best}. Use the arrow keys to read each round.`}
        onKeyDown={onKey}
        onFocus={() => active === null && setActive(points.length - 1)}
        onBlur={() => setActive(null)}
        onPointerMove={(e) => {
          const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
          let near = 0;
          for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(near) - px)) near = i;
          setActive(near);
        }}
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - m.r + 8} y1={y(v)} y2={y(v)} className="tc-grid" />
            <text x={0} y={y(v) + 5} className="tc-axis">
              {v}
            </text>
          </g>
        ))}
        {ap && <line x1={x(active!)} x2={x(active!)} y1={m.t} y2={H - m.b} className="tc-cross" />}
        <clipPath id={clip}>
          <rect className="tc-wipe" x="0" y="-10" width={W} height={H + 20} />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <path d={bestPath} className="tc-best" />
          {now.score.map((v, i) => (
            <circle key={i} cx={x(i)} cy={y(v)} r={active === i ? 5 : 3} className={`tc-dot ${active === i ? 'is-on' : ''}`} />
          ))}
          <path d={avgPath} className="tc-avg" />
        </g>
        {labels.map((l) => (
          <text key={l.key} x={W - m.r + 14} y={l.y + 5} className={`tc-lab ${l.own ? 'is-own' : ''}`}>
            {l.text}
          </text>
        ))}
        <text x={m.l} y={H - 6} className="tc-axis">
          {fmtDate(points[0].t)}
        </text>
        <text x={W - m.r + 8} y={H - 6} className="tc-axis" textAnchor="end">
          {fmtDate(last.t)}
        </text>
      </svg>
      <p className="tc-read note" role="status">
        {ap && `Round ${active! + 1}, ${fmtDate(ap.t)}: ${ap.score}. Average then ${ap.avg10.toFixed(1)}, best ${ap.best}.`}
      </p>
    </div>
  );
}
