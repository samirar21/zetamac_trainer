import type { Cell } from '../../analytics/dashboard';
import { fmtMs } from '../format';
import { vars } from '../console/kit';

/**
 * Diverging scale centred on the overall median: blue = faster than your median, gray = at median, red = slower.
 * Clamped at 0.6× / 1.67× the median (log-symmetric).
 */
const FAST = [0x33, 0x8c, 0xed];
const MID = [0x30, 0x35, 0x3f];
const SLOW = [0xeb, 0x62, 0x63];

export function divergingColor(ms: number, centre: number): string {
  if (!Number.isFinite(ms) || !Number.isFinite(centre)) return 'transparent';
  const t = Math.max(-1, Math.min(1, Math.log(ms / centre) / Math.log(1.67)));
  const end = t < 0 ? FAST : SLOW;
  const k = Math.abs(t);
  const c = MID.map((m, i) => Math.round(m + (end[i] - m) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

interface Props {
  rows: string[];
  cols: string[];
  cells: Cell[][];
  centreMs: number;
  /** Show the median inside each cell (only when cells are wide enough). */
  showValues?: boolean;
  rowTitle: string;
  colTitle: string;
  describe: (r: number, c: number) => string;
}

export function Heatmap({ rows, cols, cells, centreMs, showValues, rowTitle, colTitle, describe }: Props) {
  return (
    <div className="heatmap-wrap">
      <table className={`heatmap ${showValues ? 'wide' : 'dense'}`}>
        <thead>
          <tr>
            <th className="corner" title={`${rowTitle} \\ ${colTitle}`}>{rowTitle} \ {colTitle}</th>
            {cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cells.map((row, r) => (
            <tr key={r} style={vars({ '--r': r })}>
              <th>{rows[r]}</th>
              {row.map((cell, c) => (
                <td
                  key={c}
                  className={cell.n ? '' : 'empty'}
                  style={vars({ '--c': c, ...(cell.n ? { background: divergingColor(cell.median, centreMs) } : {}) })}
                  title={`${describe(r, c)}: ${cell.n ? `median ${fmtMs(cell.median)}, n=${cell.n}` : 'no data'}`}
                >
                  {showValues && cell.n ? fmtMs(cell.median) : ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function HeatLegend({ centreMs }: { centreMs: number }) {
  const stops = [-1, -0.5, 0, 0.5, 1].map((t) => divergingColor(centreMs * Math.pow(1.67, t), centreMs));
  return (
    <div className="heat-legend">
      <span>{fmtMs(centreMs / 1.67)} faster</span>
      <span className="heat-bar" style={{ background: `linear-gradient(90deg, ${stops.join(',')})` }} />
      <span>slower {fmtMs(centreMs * 1.67)}</span>
      <span className="muted">· centre = your median {fmtMs(centreMs)} · hover a cell for details</span>
    </div>
  );
}
