import { fmtMs } from '../format';

export interface SplitRow {
  label: string;
  hesitation: number;
  execution: number;
}

/** Horizontal stacked bars: hesitation (time to first key) | execution (first key → correct). */
export function SplitBars({ rows }: { rows: SplitRow[] }) {
  const max = Math.max(...rows.map((r) => (r.hesitation || 0) + (r.execution || 0)), 1);
  return (
    <div className="split">
      <div className="legend">
        <span><i className="sw sw-hes" /> hesitation (to first key)</span>
        <span><i className="sw sw-exe" /> execution (typing → correct)</span>
      </div>
      {rows.map((r) => {
        const h = Number.isFinite(r.hesitation) ? r.hesitation : 0;
        const e = Number.isFinite(r.execution) ? r.execution : 0;
        return (
          <div className="split-row" key={r.label} title={`${r.label}: hesitation ${fmtMs(h)}, execution ${fmtMs(e)}`}>
            <span className="split-label">{r.label}</span>
            <span className="split-track">
              <span className="seg seg-hes" style={{ width: `${(h / max) * 100}%` }} />
              <span className="seg seg-exe" style={{ width: `${(e / max) * 100}%` }} />
            </span>
            <span className="split-val">
              {fmtMs(h)} + {fmtMs(e)} <span className="muted">({h + e > 0 ? Math.round((h / (h + e)) * 100) : 0}% hesitation)</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
