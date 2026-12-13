import { useMemo, useState } from 'react';
import type { TrendPoint } from '../../analytics/dashboard';
import { fmtDate } from '../format';

const W = 760;
const H = 260;
const M = { l: 36, r: 56, t: 12, b: 26 };

/** Score per Classic run (dots), rolling 10-run average (line), personal best (step line). */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const geo = useMemo(() => {
    const n = points.length;
    const scores = points.map((p) => p.score);
    const lo = Math.max(0, Math.floor((Math.min(...scores) - 5) / 10) * 10);
    const hi = Math.ceil((Math.max(...scores) + 5) / 10) * 10;
    const x = (i: number) => M.l + (n <= 1 ? (W - M.l - M.r) / 2 : (i / (n - 1)) * (W - M.l - M.r));
    const y = (v: number) => M.t + (1 - (v - lo) / (hi - lo || 1)) * (H - M.t - M.b);
    const ticks: number[] = [];
    const step = hi - lo > 60 ? 20 : 10;
    for (let v = lo; v <= hi; v += step) ticks.push(v);
    const avgPath = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.avg10).toFixed(1)}`).join('');
    const bestPath = points
      .map((p, i) => (i === 0 ? `M${x(0)},${y(p.best)}` : `H${x(i).toFixed(1)}V${y(p.best).toFixed(1)}`))
      .join('');
    return { x, y, ticks, avgPath, bestPath };
  }, [points]);

  if (!points.length) return <p className="muted">No Classic runs yet for this filter.</p>;
  const last = points[points.length - 1];
  const hp = hover !== null ? points[hover] : null;

  return (
    <div className="chart-wrap">
      <div className="legend">
        <span><i className="sw sw-dot" /> score</span>
        <span><i className="sw sw-avg" /> 10-run average</span>
        <span><i className="sw sw-best" /> personal best</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart"
        role="img"
        aria-label={`Classic score trend: ${points.length} runs, best ${last.best}, 10-run average ${last.avg10.toFixed(1)}`}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const n = points.length;
          const i = n <= 1 ? 0 : Math.round(((px - M.l) / (W - M.l - M.r)) * (n - 1));
          setHover(Math.max(0, Math.min(n - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        {geo.ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={geo.y(t)} y2={geo.y(t)} className="grid" />
            <text x={M.l - 6} y={geo.y(t) + 4} className="axis" textAnchor="end">{t}</text>
          </g>
        ))}
        <path d={geo.bestPath} className="line-best" />
        <path d={geo.avgPath} className="line-avg" />
        {points.map((p, i) => (
          <circle key={i} cx={geo.x(i)} cy={geo.y(p.score)} r={points.length > 150 ? 2.5 : 4} className="dot-score" />
        ))}
        <text x={W - M.r + 6} y={geo.y(last.avg10) + 4} className="label">{last.avg10.toFixed(1)}</text>
        <text x={W - M.r + 6} y={geo.y(last.best) - 4} className="label">PB {last.best}</text>
        {hp && hover !== null && (
          <g>
            <line x1={geo.x(hover)} x2={geo.x(hover)} y1={M.t} y2={H - M.b} className="crosshair" />
            <circle cx={geo.x(hover)} cy={geo.y(hp.score)} r={6} className="dot-hover" />
          </g>
        )}
        <text x={M.l} y={H - 6} className="axis">{fmtDate(points[0].t)}</text>
        <text x={W - M.r} y={H - 6} className="axis" textAnchor="end">{fmtDate(last.t)}</text>
      </svg>
      {hp && (
        <div className="tooltip">
          Run #{hp.i + 1} · {new Date(hp.t).toLocaleString()} · <b>{hp.score}</b> · avg10 {hp.avg10.toFixed(1)} · PB {hp.best} · {hp.device}
        </div>
      )}
    </div>
  );
}
