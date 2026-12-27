import type { ReactNode } from 'react';
import { Swap } from './Swap';

/** A bordered list where every row leads with a large number and draws it as a bar. Rules: DESIGN.md → Bar rows. */
export function BarRows({ flow, children }: { flow: string; children: ReactNode }) {
  return (
    <ul className="box bars" data-flow={flow}>
      {children}
    </ul>
  );
}

interface RowProps {
  flow: string;
  value: string;
  /** Under the value, when the number alone doesn't say what it is. */
  unit?: string;
  name: ReactNode;
  /** At the other end of the name's line. */
  side?: string;
  hint?: string | null;
  /** Length of the bar, 0 to 1, or of its two parts. */
  bar: number | { think: number; type: number; label: string };
  /** The one row to work on first. */
  first?: boolean;
  action?: ReactNode;
}

export function BarRow({ flow, value, unit, name, side, hint, bar, first, action }: RowProps) {
  return (
    <li className={`bar-row ${first ? 'is-first' : ''} ${action ? '' : 'is-plain'} ${hint ? 'has-hint' : ''}`} data-flow={flow}>
      <div className="bar-value">
        <Swap id={value}>{value}</Swap>
        {unit && <span>{unit}</span>}
      </div>
      <div className="bar-main">
        <p className="bar-name">
          <span>{name}</span>
          {side && <Swap id={side}>{side}</Swap>}
        </p>
        {hint && <p className="note quiet">{hint}</p>}
        {typeof bar === 'number' ? (
          <span className="bar" aria-hidden="true">
            <i style={{ transform: `scaleX(${bar})` }} />
          </span>
        ) : (
          <span className="bar" role="img" aria-label={bar.label}>
            <i style={{ transform: `scaleX(${bar.think})` }} />
            <i className="is-second" style={{ transform: `translateX(${bar.think * 100}%) scaleX(${bar.type})` }} />
          </span>
        )}
      </div>
      {action && <div className="bar-act">{action}</div>}
    </li>
  );
}
