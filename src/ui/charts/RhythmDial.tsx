import type { CSSProperties } from 'react';
import type { RunSummary } from '../../analytics/runSummary';

interface Props {
  summary: RunSummary;
  durationSec: number;
  /** True when the run was stopped early: the unplayed part of the dial is drawn empty. */
  stopped?: boolean;
  className?: string;
}

const SIZE = 400;
const C = SIZE / 2;
const R = 148;

const clock = (sec: number, total: number) => {
  if (total <= 120) return `${Math.round(sec)}`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/**
 * The run as one revolution of a chronograph: every correct answer is a tick on the rim at the moment it
 * landed; stalls (gaps longer than the threshold) are amber arcs outside the rim. Real data only.
 */
export function RhythmDial({ summary, durationSec, stopped, className }: Props) {
  const D = Math.max(1, durationSec);
  const ang = (t: number) => (Math.min(t, D) / D) * 2 * Math.PI - Math.PI / 2;
  const pt = (t: number, r: number) => [C + Math.cos(ang(t)) * r, C + Math.sin(ang(t)) * r] as const;
  const line = (t: number, r1: number, r2: number) => {
    const [x1, y1] = pt(t, r1);
    const [x2, y2] = pt(t, r2);
    return `M${x1.toFixed(1)},${y1.toFixed(1)}L${x2.toFixed(1)},${y2.toFixed(1)}`;
  };
  const arc = (t0: number, t1: number, r: number) => {
    const [x0, y0] = pt(t0, r);
    const [x1, y1] = pt(t1, r);
    const large = (t1 - t0) / D > 0.5 ? 1 : 0;
    return `M${x0.toFixed(1)},${y0.toFixed(1)}A${r},${r} 0 ${large} 1 ${x1.toFixed(1)},${y1.toFixed(1)}`;
  };

  const step = D <= 120 ? 5 : D <= 300 ? 15 : 30;
  const minor: string[] = [];
  const major: string[] = [];
  for (let t = 0; t < D; t += step) ((t / D) * 4) % 1 === 0 ? major.push(line(t, R - 12, R)) : minor.push(line(t, R - 5, R));
  const labels = [0, 1, 2, 3].map((q) => {
    const t = (q * D) / 4;
    const [x, y] = pt(t, R - 28);
    return { x, y: y + 4, text: clock(t, D) };
  });

  const played = stopped ? Math.min(summary.elapsedSec, D) : D;
  const ticks = summary.correctTimes.filter((t) => t <= D);
  const at = (t: number) => ({ '--t': (Math.min(t, D) / D).toFixed(3) }) as CSSProperties;
  const stalls = summary.stalls.filter((s) => s.end - s.start < D).map((s) => ({ d: arc(s.start, Math.min(s.end, D), R + 30), end: s.end }));
  const n = summary.correctTimes.length;
  const longest = [...summary.stalls].sort((a, b) => b.end - b.start - (a.end - a.start))[0];
  const label =
    `Rhythm: ${n} correct answers over ${stopped ? `${mmss(played)} before stopping` : `${D} seconds`}; ` +
    (summary.stalls.length
      ? `${summary.stalls.length} ${summary.stalls.length === 1 ? 'stall' : 'stalls'} longer than ${summary.stallThreshold.toFixed(1)} seconds, the longest ${(longest.end - longest.start).toFixed(1)} seconds on ${longest.problem}.`
      : 'no stalls.');

  return (
    <svg className={`dial ${className ?? ''}`} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label}>
      {stopped && played < D ? (
        <>
          <path d={arc(0, Math.max(played, 0.01), R)} className="dial-ring" />
          <path d={arc(played, D - 0.001, R)} className="dial-ring dial-ring-empty" />
        </>
      ) : (
        <circle cx={C} cy={C} r={R} className="dial-ring" />
      )}
      <path d={minor.join('')} className="dial-minor" />
      <path d={major.join('')} className="dial-major" />
      {labels.map((l) => (
        <text key={l.text} x={l.x} y={l.y} className="dial-label" textAnchor="middle">
          {l.text}
        </text>
      ))}
      <g className="dial-ticks">
        {ticks.map((t, i) => (
          <path key={i} d={line(t, R + 6, R + 22)} className="dial-tick" style={at(t)} />
        ))}
        {stalls.map((s, i) => (
          <path key={`s${i}`} d={s.d} className="dial-stall" style={at(s.end)} />
        ))}
      </g>
      {stopped && played < D && <path d={line(played, 0, R + 22)} className="dial-hand" />}
      <text x={C} y={C + 6} textAnchor="middle" className="dial-count">
        {n ? `${(played / n).toFixed(2)}s` : '–'}
      </text>
      <text x={C} y={C + 32} textAnchor="middle" className="dial-sub">
        {stopped && played < D ? `per answer, stopped at ${mmss(played)}` : 'per answer'}
      </text>
    </svg>
  );
}
