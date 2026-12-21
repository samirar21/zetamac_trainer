import { useRef, useState, type KeyboardEvent } from 'react';
import type { Cell } from '../../analytics/dashboard';
import { CLAMP, heatColor, legendStops } from './heatScale';

interface Props {
  rows: string[];
  cols: string[];
  cells: Cell[][];
  centreMs: number;
  /** Print the median inside each cell (wide cells only). */
  showValues?: boolean;
  corner: string;
  /** Accessible name of the whole grid. */
  label: string;
  describe: (r: number, c: number) => string;
}

const s2 = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

/**
 * Diverging heatmap (DESIGN.md → Heatmaps). One cell is in the tab order; arrow keys move between cells,
 * and the focused or hovered cell shows its numbers in a tooltip.
 */
export function Heatmap({ rows, cols, cells, centreMs, showValues, corner, label, describe }: Props) {
  const [focus, setFocus] = useState<[number, number]>([0, 0]);
  const [active, setActive] = useState<[number, number] | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  const place = (el: HTMLElement, r: number, c: number) => {
    const w = wrap.current;
    if (!w) return;
    const a = el.getBoundingClientRect();
    const b = w.getBoundingClientRect();
    setActive([r, c]);
    setTip({ x: a.left - b.left + w.scrollLeft + a.width / 2, y: a.top - b.top });
  };
  const move = (e: KeyboardEvent, r: number, c: number) => {
    const d: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    let next: [number, number] | null = d[e.key] ? [r + d[e.key][0], c + d[e.key][1]] : e.key === 'Home' ? [r, 0] : e.key === 'End' ? [r, cols.length - 1] : null;
    if (!next) return;
    e.preventDefault();
    next = [Math.max(0, Math.min(rows.length - 1, next[0])), Math.max(0, Math.min(cols.length - 1, next[1]))];
    setFocus(next);
    wrap.current?.querySelector<HTMLElement>(`[data-rc="${next[0]}-${next[1]}"]`)?.focus();
  };

  const text = (r: number, c: number) => {
    const cell = cells[r][c];
    if (!cell.n) return `${describe(r, c)}: no problems yet`;
    const ratio = cell.median / centreMs;
    const rel = ratio >= 1 ? `${ratio.toFixed(1)}× your median` : `${(1 / ratio).toFixed(1)}× faster than your median`;
    return `${describe(r, c)}: median ${s2(cell.median)} over ${cell.n} ${cell.n === 1 ? 'problem' : 'problems'}${cell.n < 2 ? ' (too few to rate)' : `, ${rel}`}`;
  };

  return (
    <div className="hm-wrap" ref={wrap} onPointerLeave={() => (setActive(null), setTip(null))}>
      <table className={`hm ${showValues ? 'hm-wide' : 'hm-dense'}`} role="grid" aria-label={label}>
        <thead>
          <tr>
            <th scope="col" className="hm-corner">{corner}</th>
            {cols.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cells.map((row, r) => (
            <tr key={r}>
              <th scope="row">{rows[r]}</th>
              {row.map((cell, c) => {
                const color = cell.n >= 2 ? heatColor(cell.median, centreMs) : null;
                const cls = !cell.n ? 'nodata' : cell.n < 2 ? 'thin' : color!.ink;
                const on = active && active[0] === r && active[1] === c;
                return (
                  <td
                    key={c}
                    data-rc={`${r}-${c}`}
                    className={`${cls} ${on ? 'is-on' : ''}`}
                    style={color ? { background: color.bg } : undefined}
                    tabIndex={focus[0] === r && focus[1] === c ? 0 : -1}
                    aria-label={text(r, c)}
                    onFocus={(e) => (setFocus([r, c]), place(e.currentTarget, r, c))}
                    onBlur={() => (setActive(null), setTip(null))}
                    onPointerEnter={(e) => place(e.currentTarget, r, c)}
                    onKeyDown={(e) => move(e, r, c)}
                  >
                    {showValues && cell.n >= 2 ? (cell.median / 1000).toFixed(2) : ''}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {active && tip && (
        <div className="tip hm-tip" style={{ left: tip.x, top: tip.y }} aria-hidden="true">
          {text(active[0], active[1])}
        </div>
      )}
    </div>
  );
}

export function HeatLegend({ centreMs }: { centreMs: number }) {
  return (
    <div className="hm-legend">
      <span className="tnum">{s2(centreMs / CLAMP)} or faster</span>
      <span className="hm-bar" style={{ background: `linear-gradient(90deg, ${legendStops().join(', ')})` }} aria-hidden="true">
        <i />
      </span>
      <span className="tnum">{s2(centreMs * CLAMP)} or slower</span>
      <span className="hm-key">
        <span className="hm-sw nodata" aria-hidden="true" /> no problems yet
      </span>
      <span className="hm-key">
        <span className="hm-sw thin" aria-hidden="true" /> only one
      </span>
      <span className="t3 tnum">Centre: your median, {s2(centreMs)}</span>
    </div>
  );
}
