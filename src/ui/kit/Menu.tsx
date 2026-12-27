import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from './Button';

interface Props<T> {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
  /** Label is shown next to the control by the caller. */
  hideLabel?: boolean;
  /** What the choice affects, shown under the options. */
  note?: string;
  className?: string;
}

/**
 * One choice from a short list. The list grows from its button and closes faster than it opens. The button
 * shows the new choice at once, whatever the page still has to work out.
 */
export function Menu<T extends string | number>({ label, value, options, onChange, hideLabel, note, className = '' }: Props<T>) {
  const id = useId();
  const [state, setState] = useState<'shut' | 'open' | 'closing'>('shut');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const selected = Math.max(0, options.findIndex(([v]) => v === value));

  const open = () => {
    setActive(selected);
    setState('open');
  };
  const close = (refocus: boolean) => {
    setState((s) => (s === 'open' ? 'closing' : s));
    if (refocus) button.current?.focus({ preventScroll: true });
  };
  const choose = (i: number) => {
    onChange(options[i][0]);
    close(true);
  };
  useEffect(() => {
    if (state === 'open') list.current?.focus({ preventScroll: true });
    if (state !== 'closing') return;
    // The animation says when it is over; the timer covers reduced motion and background tabs.
    const t = window.setTimeout(() => setState('shut'), 140);
    return () => window.clearTimeout(t);
  }, [state]);
  useEffect(() => {
    if (state !== 'open') return;
    const away = (e: Event) => !root.current?.contains(e.target as Node) && close(false);
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [state]);

  const onKey = (e: KeyboardEvent) => {
    const n = options.length;
    const to = { ArrowDown: Math.min(n - 1, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) setActive(to);
    else if (e.key === 'Enter' || e.key === ' ') choose(active);
    else if (e.key === 'Escape') close(true);
    else if (e.key === 'Tab') return close(false);
    else if (e.key.length === 1) {
      const hit = options.findIndex(([, l]) => l.toLowerCase().startsWith(e.key.toLowerCase()));
      if (hit >= 0) setActive(hit);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className={`menu ${className}`} ref={root}>
      <span id={`${id}-l`} className={hideLabel ? 'sr-only' : 'menu-label'}>
        {label}
      </span>
      <Button
        ref={button}
        className="menu-btn"
        aria-haspopup="listbox"
        aria-expanded={state === 'open'}
        aria-labelledby={`${id}-l ${id}-v`}
        onClick={() => (state === 'open' ? close(true) : open())}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          open();
        }}
      >
        {/* Every option is laid out here, so the button is always as wide as the longest one. */}
        <span className="menu-value">
          {options.map(([v, l], i) => (
            <span key={v} data-on={i === selected || undefined} aria-hidden={i !== selected} id={i === selected ? `${id}-v` : undefined}>
              {l}
            </span>
          ))}
        </span>
        <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true">
          <path d="M1.5 1.500l4.500 4.500 4.500-4.500" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </Button>
      {state !== 'shut' && (
        <div className="menu-list" data-closing={state === 'closing' || undefined}>
          <ul ref={list} role="listbox" tabIndex={-1} aria-labelledby={`${id}-l`} aria-describedby={note && `${id}-n`} aria-activedescendant={`${id}-${active}`} onKeyDown={onKey}>
            {options.map(([v, l], i) => (
              <li key={v} id={`${id}-${i}`} role="option" aria-selected={i === selected} data-active={i === active || undefined} onPointerMove={() => setActive(i)} onClick={() => choose(i)}>
                {l}
                {i === selected && (
                  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                    <path d="M2.5 8.5l3.5 3.5 7.500-8" fill="none" stroke="currentColor" strokeWidth="2.25" />
                  </svg>
                )}
              </li>
            ))}
          </ul>
          {note && (
            <p id={`${id}-n`} className="note quiet">
              {note}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
