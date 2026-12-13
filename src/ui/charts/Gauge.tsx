import { useCountUp } from '../console/kit';

/** 270° ring gauge: value on a 0–max scale, with a tick at the goal. */
export function Gauge({ value, max = 120, goal = 100, caption }: { value: number; max?: number; goal?: number; caption: string }) {
  const num = useCountUp<SVGTextElement>(value, (n) => (Number.isFinite(n) ? String(Math.round(n)) : '—'), { delay: 250, duration: 1200 });
  const R = 54;
  const C = 2 * Math.PI * R;
  const sweep = 0.75; // 270°
  const frac = Math.max(0, Math.min(1, value / max));
  const goalAngle = -225 + (goal / max) * 270; // degrees, 0 = 3 o'clock
  const ga = (goalAngle * Math.PI) / 180;
  const gx1 = 66 + Math.cos(ga) * (R - 9), gy1 = 66 + Math.sin(ga) * (R - 9);
  const gx2 = 66 + Math.cos(ga) * (R + 9), gy2 = 66 + Math.sin(ga) * (R + 9);
  return (
    <svg className="gauge" viewBox="0 0 150 132" role="img" aria-label={`${caption}: ${Math.round(value)} of goal ${goal}`}>
      <defs>
        <linearGradient id="gauge-grad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#1f6fd1" />
          <stop offset="100%" stopColor="#5cc8ff" />
        </linearGradient>
        <filter id="gauge-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <g transform="rotate(135 66 66)">
        <circle cx="66" cy="66" r={R} fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${C * sweep} ${C}`} />
        {frac > 0 && (
          <circle className="gauge-arc" cx="66" cy="66" r={R} fill="none" stroke="url(#gauge-grad)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${C * sweep * frac} ${C}`} filter="url(#gauge-glow)" />
        )}
      </g>
      <line x1={gx1} y1={gy1} x2={gx2} y2={gy2} stroke="#3ccf55" strokeWidth="2" strokeLinecap="round" />
      <text x={gx2 + 3} y={gy2 + 3} textAnchor="start" className="gauge-goal">{goal}</text>
      <text x="66" y="70" textAnchor="middle" className="gauge-num" ref={num}>{Number.isFinite(value) ? 0 : '—'}</text>
      <text x="66" y="88" textAnchor="middle" className="gauge-cap">{caption}</text>
    </svg>
  );
}
