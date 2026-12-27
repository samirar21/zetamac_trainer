import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { FACTORS, RANGES, type TimesCell, type TimesTable as Table } from '../../analytics/timesTable';
import { drillFor } from '../../drill/around';
import type { FocusSpec } from '../../drill/focus';
import { heatStep, printed } from './heatScale';
import { Swap } from '../kit/Swap';

interface Props {
  table: Table;
  op: 'mul' | 'div';
  limits: readonly number[];
  onDrill: (s: FocusSpec) => void;
  label: string;
  /** Rows to show (default: all, 2 to 12). */
  rows?: readonly number[];
  /** Leave out the larger-number columns and the readout. */
  compact?: boolean;
}

const dash = (k: string) => k.replace('-', '\u2013');
/** Answers a cell needs before its time means much. */
const SURE = 3;
interface Item {
  id: string;
  /** Column label used on phones, where the header row is hidden. */
  short: string;
  name: string;
  cell: TimesCell;
  spec: () => FocusSpec;
  range: boolean;
}

/**
 * The signature view: average seconds per problem, printed in every cell and tinted by speed. A cell is a
 * button that starts a drill. One cell is in the tab order; the arrow keys move between them.
 */
export function TimesTable({ table, op, limits, onDrill, label, rows = FACTORS, compact }: Props) {
  const root = useRef<HTMLTableElement>(null);
  const [cur, setCur] = useState<[number, number]>([0, 0]);
  const [read, setRead] = useState<string | null>(null);
  const sym = op === 'mul' ? '×' : '÷';

  const line = (r: number): Item[] => [
    ...FACTORS.map((c, i): Item => {
      const name = op === 'mul' ? `${r} × ${c}` : `${r * c} ÷ ${r}`;
      const key = op === 'mul' ? `${Math.min(r, c)}×${Math.max(r, c)}` : `${r * c}÷${r}`;
      return { id: `${c}`, short: op === 'mul' ? `× ${c}` : `${r * c}`, name, cell: table.facts[r - 2][i], spec: () => drillFor([key]), range: false };
    }),
    ...(compact
      ? []
      : RANGES.map((g, i): Item => {
          const k = dash(g.key);
          return {
            id: g.key,
            short: op === 'mul' ? `× ${k}` : `answers ${k}`,
            name: op === 'mul' ? `${r} × ${k}` : `${sym} ${r} with answers ${k}`,
            cell: table.ranges[r - 2][i],
            spec: () => ({ kind: 'muldiv', op, factors: [r], bMin: g.min, bMax: g.max }),
            range: true,
          };
        })),
  ];
  const grid = rows.map(line);
  const say = (it: Item) => (it.cell.n ? `${it.name}: ${printed(it.cell.avgMs)}s average over ${it.cell.n} ${it.cell.n === 1 ? 'answer' : 'answers'}` : `${it.name}: not played yet`);

  const move = (e: KeyboardEvent, r: number, c: number) => {
    const step: Record<string, [number, number]> = { ArrowUp: [r - 1, c], ArrowDown: [r + 1, c], ArrowLeft: [r, c - 1], ArrowRight: [r, c + 1], Home: [r, 0], End: [r, grid[r].length - 1] };
    const to = step[e.key];
    if (!to) return;
    e.preventDefault();
    const next: [number, number] = [Math.max(0, Math.min(rows.length - 1, to[0])), Math.max(0, Math.min(grid[0].length - 1, to[1]))];
    setCur(next);
    root.current?.querySelector<HTMLElement>(`[data-rc="${next[0]}-${next[1]}"]`)?.focus();
  };

  const cell = (it: Item, r: number, c: number) => (
    <td key={it.id} className={it.range ? 'tt-range' : undefined}>
      <button
        type="button"
        data-rc={`${r}-${c}`}
        style={{ '--i': r + c } as CSSProperties}
        className={`h${it.cell.n ? heatStep(it.cell.avgMs, limits) : 0}c ${it.cell.n < SURE ? 'is-few' : ''}`}
        tabIndex={cur[0] === r && cur[1] === c ? 0 : -1}
        aria-label={`${say(it)}. Start a drill.`}
        onClick={() => onDrill(it.spec())}
        onKeyDown={(e) => move(e, r, c)}
        onFocus={() => (setCur([r, c]), setRead(say(it)))}
        onBlur={() => setRead(null)}
        onPointerEnter={() => setRead(say(it))}
        onPointerLeave={() => setRead(null)}
      >
        <span className="tt-short">{it.short}</span>
        <Swap id={it.cell.n ? printed(it.cell.avgMs) : '\u2013'}>{it.cell.n ? printed(it.cell.avgMs) : '\u2013'}</Swap>
      </button>
    </td>
  );

  return (
    <>
      <table className="tt" ref={root} aria-label={label}>
        <thead>
          <tr>
            <th className="tt-w0" aria-hidden="true" />
            {FACTORS.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
            {!compact && (
              <>
                <th className="tt-gap" aria-hidden="true" />
                {RANGES.map((g) => (
                  <th key={g.key} scope="col" className="tt-w2">
                    {dash(g.key)}
                  </th>
                ))}
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r}>
              <th scope="row" className="tt-row">
                <span className="tt-row-short">
                  <Swap id={op}>
                    {op === 'div' && '÷'}
                    {r}
                  </Swap>
                </span>
                <span className="tt-row-long">{op === 'mul' ? `${r} times table` : `Dividing by ${r}`}</span>
              </th>
              {grid[i].slice(0, FACTORS.length).map((it, c) => cell(it, i, c))}
              {!compact && (
                <>
                  <td className="tt-gap" aria-hidden="true" />
                  {grid[i].slice(FACTORS.length).map((it, c) => cell(it, i, c + FACTORS.length))}
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!compact && (
        <p className="tt-read note keys-only" aria-hidden="true">
          {read}
        </p>
      )}
    </>
  );
}

export function TimesKey({ limits }: { limits: readonly number[] }) {
  return (
    <div className="tt-keys">
      <p className="tt-key">
        Under <Swap id={limits[0]}>{limits[0].toFixed(1)}s</Swap>
        {[1, 2, 3, 4, 5].map((k) => (
          <i key={k} className={`k${k}`} />
        ))}
        <Swap id={limits[3]}>{limits[3].toFixed(1)}s</Swap> or more
      </p>
      <p className="tt-key">
        <i className="is-few" />
        Dashed: fewer than {SURE} answers
      </p>
    </div>
  );
}
