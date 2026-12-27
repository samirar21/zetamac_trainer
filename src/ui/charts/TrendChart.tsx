import { useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { TrendPoint } from '../../analytics/dashboard';
import { fmtDate, fmtMoment } from '../format';
import { useWidth } from '../kit/kit';
import { D, calm, ease } from '../motion';
import { TIERS } from '../tiers';
import { between, changeText, quietSpot, shapeOf, spread, type Shape } from './trend';

/** Moves from whatever is on screen to `target`; a new target mid-way starts from there. */
function useMoving(target: Shape): Shape {
  const shown = useRef(target);
  const [, draw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    if (shown.current === target) return;
    if (calm()) {
      shown.current = target;
      return draw();
    }
    const at = between(shown.current, target);
    const ms = shown.current.score.length === target.score.length ? D.zoom : D.data;
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms));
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

const TIP_W = 248;

interface Props {
  points: TrendPoint[];
  /** Index of the first round in view. */
  from: number;
  /** The round whose problems are open below, if any. */
  open: string | null;
  onOpen: (id: string, byKey: boolean) => void;
}

/**
 * Classic scores (dots), the 10-round average (the player's line), the best so far (dashed) and the score tiers.
 * The nearest round is read out at its own point. Click, tap or Enter opens it.
 */
export function TrendChart({ points, from, open, onOpen }: Props) {
  const [wrap, W] = useWidth<HTMLDivElement>(900);
  const small = W < 600;
  const H = small ? 280 : 360;
  const m = { l: small ? 30 : 36, r: small ? 12 : 136, t: 28, b: 32 };
  const [active, setActive] = useState<number | null>(null);

  const target = useMemo(() => shapeOf(points, from), [points, from]);
  const now = useMoving(target);
  const clip = useId();
  const n = now.score.length;
  const left = m.l + 10;
  const right = W - m.r - 6;
  const x = (i: number) => left + ((i - now.from) / Math.max(1e-6, n - 1 - now.from)) * (right - left);
  const y = (v: number) => m.t + (1 - (v - now.lo) / (now.hi - now.lo || 1)) * (H - m.t - m.b);
  const step = target.hi - target.lo > 60 ? 20 : 10;
  const ticks: number[] = [];
  for (let v = target.lo; v <= target.hi; v += step) ticks.push(v);
  const avgPath = now.avg.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const bestPath = now.best.map((v, i) => (i ? `H${x(i).toFixed(1)}V${y(v).toFixed(1)}` : `M${x(0).toFixed(1)},${y(v).toFixed(1)}`)).join('');

  const last = points[points.length - 1];
  const bestAt = points.findIndex((p) => p.score === last.best);
  const bestInView = bestAt >= from;
  const tiers = TIERS.filter((t) => t.from > target.lo && t.from < target.hi).map((t) => ({ key: t.name, y: y(t.from), text: `${t.name} ${t.from}+`, own: false }));
  const own = [{ key: 'avg', y: y(now.avg[n - 1]), text: `Average ${Math.round(now.avg[n - 1])}`, own: true }];
  if (!bestInView) own.push({ key: 'best', y: y(now.best[n - 1]), text: `Best ${last.best}`, own: true });
  // Names stand in the right margin. Phones have none, so there each goes where the plot is emptiest.
  const marks = small ? now.score.flatMap((v, i) => (i >= now.from - 1 ? [{ x: x(i), y: y(v) }, { x: x(i), y: y(now.avg[i]) }, { x: x(i), y: y(now.best[i]) }] : [])) : [];
  const ownSpots = own.map((l) => ({ ...l, x: right, y: l.y - 12, end: true }));
  for (const l of small ? ownSpots : []) for (let dx = 0; dx < 90; dx += 15) marks.push({ x: right - dx, y: l.y - 5 });
  const labels = small
    ? [...tiers.map((l) => ({ ...l, ...quietSpot(l.y, l.text.length * 7.4, m.l + 4, right, marks) })).map((l) => ({ ...l, x: l.end ? right : m.l + 4 })), ...ownSpots]
    : spread([...tiers, ...own], 20).map((l) => ({ ...l, y: l.y + 5, x: W - m.r + 8, end: false }));

  const ap = active !== null && active >= from ? (points[active] ?? null) : null;
  const nearest = (clientX: number, el: Element) => {
    const at = target.from + ((clientX - el.getBoundingClientRect().left - left) / (right - left)) * (points.length - 1 - target.from);
    return Math.max(from, Math.min(points.length - 1, Math.round(at)));
  };
  const onKey = (e: KeyboardEvent) => {
    const cur = active ?? points.length - 1;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      return onOpen(points[cur].id, true);
    }
    const next = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: from, End: points.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(Math.max(from, Math.min(points.length - 1, next)));
  };
  // A finger leaves the readout where it was; touching anywhere else puts it away.
  useEffect(() => {
    if (active === null) return;
    const away = (e: Event) => !wrap.current?.contains(e.target as Node) && setActive(null);
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [active, wrap]);

  const read = (i: number) => `Round ${i + 1} of ${points.length}: ${points[i].score}. ${fmtMoment(points[i].t)}, Classic. ${changeText(points, i).text}.`;
  const change = ap && changeText(points, active!);
  const tipX = ap ? Math.max(0, Math.min(W - TIP_W, x(active!) - TIP_W / 2)) : 0;
  const below = ap ? y(ap.score) < 150 : false;

  return (
    <div ref={wrap} className="tc">
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="tc-svg"
        role="slider"
        tabIndex={0}
        aria-label={`Classic scores, ${points.length - from} rounds. 10-round average ${last.avg10.toFixed(1)}, best ${last.best}. Arrow keys read each round, Enter opens its problems.`}
        aria-valuemin={from + 1}
        aria-valuemax={points.length}
        aria-valuenow={(ap ? active! : points.length - 1) + 1}
        aria-valuetext={read(ap ? active! : points.length - 1)}
        onKeyDown={onKey}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && active === null && setActive(points.length - 1)}
        onBlur={() => setActive(null)}
        onMouseDown={(e) => e.preventDefault()} // a click is not a reason to show the focus ring
        onPointerDown={(e) => setActive(nearest(e.clientX, e.currentTarget))}
        onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget))}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
        onClick={(e: MouseEvent) => onOpen(points[nearest(e.clientX, e.currentTarget)].id, false)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} className="tc-grid" />
            <text x={0} y={y(v) + 5} className="tc-axis">
              {v}
            </text>
          </g>
        ))}
        {tiers.map((t) => (
          <line key={t.key} x1={m.l} x2={W - m.r} y1={t.y} y2={t.y} className="tc-tier" />
        ))}
        {ap && <line x1={x(active!)} x2={x(active!)} y1={m.t - 8} y2={H - m.b} className="tc-cross" />}
        <clipPath id={clip}>
          <rect className="tc-wipe" x={m.l} y="-20" width={Math.max(0, W - m.l)} height={H + 40} />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <path d={bestPath} className="tc-best" />
          {now.score.map((v, i) => (
            <circle key={i} cx={x(i)} cy={y(v)} r={n - now.from > 90 ? 2.5 : 3.5} className="tc-dot" />
          ))}
          <path d={avgPath} className="tc-avg" />
          {/* The personal best: the one round with a ring and its score beside it. */}
          <circle cx={x(bestAt)} cy={y(now.score[bestAt])} r={6} className="tc-pb" />
          {bestInView && (
            <text x={Math.min(x(bestAt), W - (small ? 40 : 60))} y={y(now.score[bestAt]) - 14} className="tc-lab is-own" textAnchor="middle">
              Best {last.best}
            </text>
          )}
          {points.map((p, i) => p.id === open && <circle key={p.id} cx={x(i)} cy={y(now.score[i])} r={9} className="tc-open" />)}
          {ap && <circle cx={x(active!)} cy={y(now.score[active!])} r={8} className="tc-on" />}
        </g>
        {labels.map((l) => (
          <text key={l.key} x={l.x} y={l.y} textAnchor={l.end ? 'end' : 'start'} className={`tc-lab ${l.own ? 'is-own' : ''}`}>
            {l.text}
          </text>
        ))}
        <text x={m.l} y={H - 6} className="tc-axis">
          {fmtDate(points[from].t)}
        </text>
        <text x={W - m.r} y={H - 6} className="tc-axis" textAnchor="end">
          {fmtDate(last.t)}
        </text>
      </svg>
      {ap && change && (
        <div className={`tc-tip ${below ? 'is-below' : ''}`} style={{ width: TIP_W, left: tipX, top: y(ap.score) }} aria-hidden="true">
          <b>{ap.score}</b>
          <span>{fmtMoment(ap.t)}</span>
          <span>Classic round</span>
          <span className={change.better ? 'better' : undefined}>{change.text}</span>
        </div>
      )}
    </div>
  );
}
