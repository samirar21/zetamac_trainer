import { useMemo, useState, type KeyboardEvent } from 'react';
import type { TrendPoint } from '../../analytics/dashboard';
import { fmtDate } from '../format';
import { useWidth } from '../kit/kit';

interface Props {
  points: TrendPoint[];
  /** Projected Classic score from current solve times, drawn as a dotted extension past the last run. */
  projected?: number;
  /** Dimmed sample rendering for empty states (no interaction, no labels). */
  ghost?: boolean;
}

const M = { l: 36, r: 132, t: 16, b: 28 };

/** Classic runs (dots), the 10-run average (the main line), personal best (dashed lume step), projection (dotted). */
export function TrendChart({ points, projected, ghost }: Props) {
  const [wrap, W] = useWidth<HTMLDivElement>(900);
  const H = W < 600 ? 220 : 300;
  const narrow = W < 600;
  const m = narrow ? { ...M, r: 92, l: 30 } : M;
  const [active, setActive] = useState<number | null>(null);

  const g = useMemo(() => {
    const n = points.length;
    const vals = points.flatMap((p) => [p.score, p.avg10, p.best]);
    if (Number.isFinite(projected)) vals.push(projected!);
    const lo = Math.max(0, Math.floor((Math.min(...vals) - 4) / 10) * 10);
    const hi = Math.ceil((Math.max(...vals) + 4) / 10) * 10;
    const projX = W - m.r + (narrow ? 20 : 36);
    const plotR = Number.isFinite(projected) ? projX - (narrow ? 22 : 40) : W - m.r;
    const x = (i: number) => m.l + (n <= 1 ? (plotR - m.l) / 2 : (i / (n - 1)) * (plotR - m.l));
    const y = (v: number) => m.t + (1 - (v - lo) / (hi - lo || 1)) * (H - m.t - m.b);
    const step = hi - lo > 60 ? 20 : 10;
    const ticks: number[] = [];
    for (let v = lo; v <= hi; v += step) ticks.push(v);
    const avg = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.avg10).toFixed(1)}`).join('');
    const best = points.map((p, i) => (i ? `H${x(i).toFixed(1)}V${y(p.best).toFixed(1)}` : `M${x(0).toFixed(1)},${y(p.best).toFixed(1)}`)).join('') + (n ? `H${(x(n - 1) + 8).toFixed(1)}` : '');
    return { n, x, y, ticks, avg, best, projX, lo, hi };
  }, [points, projected, W, H, m, narrow]);

  if (!points.length) return null;
  const last = points[points.length - 1];

  // Right-edge labels, nudged apart so they never overlap.
  const labels = [
    { key: 'best', y: g.y(last.best), text: `Best ${last.best}`, cls: 'tc-lab up' },
    { key: 'avg', y: g.y(last.avg10), text: `Avg ${last.avg10.toFixed(1)}`, cls: 'tc-lab' },
    ...(Number.isFinite(projected) ? [{ key: 'proj', y: g.y(projected!), text: `${Math.round(projected!)} projected`, cls: 'tc-lab' }] : []),
  ].sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 16) labels[i].y = labels[i - 1].y + 16;
  const labelX = (k: string) => (k === 'proj' ? g.projX + 9 : g.x(g.n - 1) + 12);

  const ap = active !== null ? points[active] : null;
  const onKey = (e: KeyboardEvent) => {
    const cur = active ?? g.n - 1;
    const next = e.key === 'ArrowLeft' ? cur - 1 : e.key === 'ArrowRight' ? cur + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? g.n - 1 : null;
    if (next === null) return;
    e.preventDefault();
    setActive(Math.max(0, Math.min(g.n - 1, next)));
  };

  return (
    <div ref={wrap} className={`tc ${ghost ? 'is-ghost' : ''}`}>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="tc-svg"
        role="img"
        tabIndex={ghost ? -1 : 0}
        aria-label={
          ghost
            ? 'Sample trend'
            : `Classic scores over ${g.n} runs. Latest ${last.score}, 10-run average ${last.avg10.toFixed(1)}, best ${last.best}` +
              (Number.isFinite(projected) ? `, projected ${Math.round(projected!)}.` : '.') +
              ' Use the arrow keys to read each run.'
        }
        onKeyDown={ghost ? undefined : onKey}
        onFocus={() => !ghost && active === null && setActive(g.n - 1)}
        onBlur={() => setActive(null)}
        onPointerMove={(e) => {
          if (ghost) return;
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = e.clientX - r.left;
          let best = 0;
          for (let i = 1; i < g.n; i++) if (Math.abs(g.x(i) - px) < Math.abs(g.x(best) - px)) best = i;
          setActive(best);
        }}
        onPointerLeave={() => setActive(null)}
      >
        {g.ticks.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - 8} y1={g.y(v)} y2={g.y(v)} className="tc-grid" />
            <text x={m.l - 8} y={g.y(v) + 4} className="tc-axis" textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {ap && <line x1={g.x(active!)} x2={g.x(active!)} y1={m.t} y2={H - m.b} className="tc-cross" />}
        <g className="tc-plot">
          {points.map((p, i) => (
            <circle key={i} cx={g.x(i)} cy={g.y(p.score)} r={active === i ? 4 : 2.5} className={active === i ? 'tc-dot is-on' : 'tc-dot'} />
          ))}
          <path d={g.best} className="tc-best" />
          <path d={g.avg} className="tc-avg" />
        </g>
        <g className="tc-after">
        {Number.isFinite(projected) && (
          <>
            <path d={`M${g.x(g.n - 1).toFixed(1)},${g.y(last.avg10).toFixed(1)}L${g.projX.toFixed(1)},${g.y(projected!).toFixed(1)}`} className="tc-proj" />
            <circle cx={g.projX} cy={g.y(projected!)} r={4.5} className="tc-proj-ring" />
          </>
        )}
        {!ghost &&
          labels.map((l) => (
            <text key={l.key} x={labelX(l.key)} y={l.y + 4} className={l.cls}>
              {l.text}
            </text>
          ))}
        </g>
        {!ghost && (
          <>
            <text x={m.l} y={H - 8} className="tc-axis">
              {fmtDate(points[0].t)}
            </text>
            <text x={g.x(g.n - 1)} y={H - 8} className="tc-axis" textAnchor="end">
              {fmtDate(last.t)}
            </text>
          </>
        )}
      </svg>
      {ap && (
        <div className="tip tc-tip" style={{ left: Math.min(Math.max(g.x(active!), 90), W - 90), top: g.y(ap.score) - 12 }} role="status">
          <b>{ap.score}</b> on {fmtDate(ap.t)}, run {active! + 1}
          <br />
          10-run average {ap.avg10.toFixed(1)}, best {ap.best}
        </div>
      )}
    </div>
  );
}
