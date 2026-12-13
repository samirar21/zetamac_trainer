import { useMemo, useState } from 'react';
import type { TrendPoint } from '../../analytics/dashboard';
import { fmtDate } from '../format';

const W = 860;
const H = 300;
const M = { l: 40, r: 64, t: 16, b: 30 };
const GOAL = 100;

/** Score per Classic run (dots), rolling 10-run average (glow line + area), personal best (step line), goal line. */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const geo = useMemo(() => {
    const n = points.length;
    const scores = points.map((p) => p.score);
    const maxS = Math.max(...scores);
    const showGoal = maxS >= 70;
    const lo = Math.max(0, Math.floor((Math.min(...scores) - 5) / 10) * 10);
    const hi = Math.ceil((Math.max(maxS + 5, showGoal ? GOAL + 5 : 0)) / 10) * 10;
    const x = (i: number) => M.l + (n <= 1 ? (W - M.l - M.r) / 2 : (i / (n - 1)) * (W - M.l - M.r));
    const y = (v: number) => M.t + (1 - (v - lo) / (hi - lo || 1)) * (H - M.t - M.b);
    const ticks: number[] = [];
    const step = hi - lo > 60 ? 20 : 10;
    for (let v = lo; v <= hi; v += step) ticks.push(v);
    const avgPath = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.avg10).toFixed(1)}`).join('');
    const areaPath = n > 1 ? `${avgPath}L${x(n - 1).toFixed(1)},${H - M.b}L${x(0).toFixed(1)},${H - M.b}Z` : '';
    const bestPath = points.map((p, i) => (i === 0 ? `M${x(0)},${y(p.best)}` : `H${x(i).toFixed(1)}V${y(p.best).toFixed(1)}`)).join('');
    return { x, y, ticks, avgPath, areaPath, bestPath, showGoal };
  }, [points]);

  if (!points.length) return <p className="card-note">No Classic runs yet for this filter.</p>;
  const last = points[points.length - 1];
  const hp = hover !== null ? points[hover] : null;

  return (
    <div className="chart-wrap">
      <div className="legend">
        <span><i className="sw sw-dot" /> run score</span>
        <span><i className="sw sw-avg" /> 10-run average</span>
        <span><i className="sw sw-best" /> personal best</span>
        {geo.showGoal && <span><i className="sw sw-goal" /> goal {GOAL}</span>}
      </div>
      <div style={{ position: 'relative' }}>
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
        <defs>
          <linearGradient id="trend-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5cc8ff" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#5cc8ff" stopOpacity="0" />
          </linearGradient>
          <filter id="glow" x="-10%" y="-30%" width="120%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {geo.ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={geo.y(t)} y2={geo.y(t)} className="grid-line" />
            <text x={M.l - 8} y={geo.y(t) + 4} className="axis" textAnchor="end">{t}</text>
          </g>
        ))}
        {geo.showGoal && (
          <g>
            <line x1={M.l} x2={W - M.r} y1={geo.y(GOAL)} y2={geo.y(GOAL)} className="goal" />
            <text x={W - M.r + 8} y={geo.y(GOAL) + 4} className="label-goal">GOAL</text>
          </g>
        )}
        <g className="plot-reveal">
        {geo.areaPath && <path d={geo.areaPath} fill="url(#trend-area)" />}
        <path d={geo.bestPath} className="line-best" />
        <path d={geo.avgPath} className="line-avg" />
        {points.map((p, i) => (
          <circle key={i} cx={geo.x(i)} cy={geo.y(p.score)} r={points.length > 150 ? 2.25 : 3.5} className="dot-score" />
        ))}
        </g>
        <g className="plot-labels">
          <text x={W - M.r + 8} y={geo.y(last.avg10) + 4} className="label">{last.avg10.toFixed(1)}</text>
          <text x={W - M.r + 8} y={geo.y(last.best) - 6} className="label">PB {last.best}</text>
        </g>
        {hp && hover !== null && (
          <g>
            <line x1={geo.x(hover)} x2={geo.x(hover)} y1={M.t} y2={H - M.b} className="crosshair" />
            <circle cx={geo.x(hover)} cy={geo.y(hp.score)} r={6} className="dot-hover" />
          </g>
        )}
        <text x={M.l} y={H - 8} className="axis">{fmtDate(points[0].t)}</text>
        <text x={W - M.r} y={H - 8} className="axis" textAnchor="end">{fmtDate(last.t)}</text>
      </svg>
      {hp && hover !== null && (
        <div
          className="tooltip-card"
          style={{ left: `${(geo.x(hover) / W) * 100}%`, top: `${(geo.y(hp.score) / H) * 100}%` }}
        >
          <b>{hp.score}</b>
          RUN #{hp.i + 1} · {fmtDate(hp.t)}
          <br />
          AVG10 {hp.avg10.toFixed(1)} · PB {hp.best}
        </div>
      )}
      </div>
    </div>
  );
}
