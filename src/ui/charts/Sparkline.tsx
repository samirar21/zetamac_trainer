import { useId } from 'react';
import { vars } from '../console/kit';

/** Minimal trend line with a soft area fill and an end-point marker; scans in left-to-right. */
export function Sparkline({ values, color = '#5cc8ff', delay = 300 }: { values: number[]; color?: string; delay?: number }) {
  const id = useId().replace(/:/g, '');
  if (values.length < 2) return <svg className="spark" />;
  const W = 200, H = 40, P = 3;
  const lo = Math.min(...values), hi = Math.max(...values);
  const x = (i: number) => P + (i / (values.length - 1)) * (W - 2 * P);
  const y = (v: number) => P + (1 - (v - lo) / (hi - lo || 1)) * (H - 2 * P);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const area = `${line}L${x(values.length - 1)},${H}L${x(0)},${H}Z`;
  const lx = x(values.length - 1), ly = y(values[values.length - 1]);
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`sg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="spark-reveal" style={vars({ '--sd': `${delay}ms` })}>
        <path d={area} fill={`url(#sg${id})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <circle cx={lx} cy={ly} r="2.5" fill="#fff" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}
