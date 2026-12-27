import { useMemo, useState, type KeyboardEvent } from 'react';
import type { TrendPoint } from '../../analytics/dashboard';
import { fmtDate } from '../format';
import { useWidth } from '../kit/kit';

/** Classic scores (dots), the 10-round average (the player's line), and the best so far (dashed). */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const [wrap, W] = useWidth<HTMLDivElement>(900);
  const H = W < 600 ? 230 : 300;
  const m = { l: 36, r: W < 600 ? 104 : 120, t: 16, b: 32 };
  const [active, setActive] = useState<number | null>(null);

  const g = useMemo(() => {
    const n = points.length;
    const vals = points.flatMap((p) => [p.score, p.avg10, p.best]);
    const lo = Math.max(0, Math.floor((Math.min(...vals) - 4) / 10) * 10);
    const hi = Math.ceil((Math.max(...vals) + 4) / 10) * 10;
    const x = (i: number) => m.l + 8 + (n <= 1 ? 0 : (i / (n - 1)) * (W - m.r - m.l - 8));
    const y = (v: number) => m.t + (1 - (v - lo) / (hi - lo || 1)) * (H - m.t - m.b);
    const step = hi - lo > 60 ? 20 : 10;
    const ticks: number[] = [];
    for (let v = lo; v <= hi; v += step) ticks.push(v);
    const avg = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.avg10).toFixed(1)}`).join('');
    const best = points.map((p, i) => (i ? `H${x(i).toFixed(1)}V${y(p.best).toFixed(1)}` : `M${x(0).toFixed(1)},${y(p.best).toFixed(1)}`)).join('') + `H${(x(n - 1) + 8).toFixed(1)}`;
    return { n, x, y, ticks, avg, best };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, W, H]);

  const last = points[points.length - 1];
  // End labels, nudged apart so they never overlap.
  const labels = [
    { key: 'best', y: g.y(last.best), text: `Best ${last.best}`, own: false },
    { key: 'avg', y: g.y(last.avg10), text: `Average ${Math.round(last.avg10)}`, own: true },
  ].sort((a, b) => a.y - b.y);
  if (labels[1].y - labels[0].y < 20) labels[1].y = labels[0].y + 20;

  const ap = active !== null ? points[active] : null;
  const onKey = (e: KeyboardEvent) => {
    const cur = active ?? g.n - 1;
    const next = e.key === 'ArrowLeft' ? cur - 1 : e.key === 'ArrowRight' ? cur + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? g.n - 1 : null;
    if (next === null) return;
    e.preventDefault();
    setActive(Math.max(0, Math.min(g.n - 1, next)));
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
        aria-label={`Classic scores over ${g.n} rounds. Latest ${last.score}, 10-round average ${last.avg10.toFixed(1)}, best ${last.best}. Use the arrow keys to read each round.`}
        onKeyDown={onKey}
        onFocus={() => active === null && setActive(g.n - 1)}
        onBlur={() => setActive(null)}
        onPointerMove={(e) => {
          const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
          let near = 0;
          for (let i = 1; i < g.n; i++) if (Math.abs(g.x(i) - px) < Math.abs(g.x(near) - px)) near = i;
          setActive(near);
        }}
        onPointerLeave={() => setActive(null)}
      >
        {g.ticks.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - m.r + 8} y1={g.y(v)} y2={g.y(v)} className="tc-grid" />
            <text x={0} y={g.y(v) + 5} className="tc-axis">
              {v}
            </text>
          </g>
        ))}
        {ap && <line x1={g.x(active!)} x2={g.x(active!)} y1={m.t} y2={H - m.b} className="tc-cross" />}
        <path d={g.best} className="tc-best" />
        {points.map((p, i) => (
          <circle key={i} cx={g.x(i)} cy={g.y(p.score)} r={active === i ? 5 : 3} className={`tc-dot ${active === i ? 'is-on' : ''}`} />
        ))}
        <path d={g.avg} className="tc-avg" />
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
