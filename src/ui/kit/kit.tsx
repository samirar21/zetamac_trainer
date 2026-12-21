import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './pages.css';

/** Shared building blocks for the data pages (Progress, Data). Rules: DESIGN.md. */

export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`page ${className}`}>{children}</div>;
}

export function PageHead({ title, children, tools }: { title: string; children?: ReactNode; tools?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="page-title">
        <h1 className="h1">{title}</h1>
        {tools && <div className="page-tools">{tools}</div>}
      </div>
      {children}
    </header>
  );
}

/** A page section: title (and one short note) in the left rail, content on the right. No container. */
export function Section({ title, note, info, children, id, wide }: { title: string; note?: ReactNode; info?: ReactNode; children: ReactNode; id?: string; wide?: boolean }) {
  return (
    <section className={`sec ${wide ? 'sec-wide' : ''}`} id={id} aria-labelledby={id ? `${id}-h` : undefined}>
      <div className="sec-rail">
        <h2 className="h2" id={id ? `${id}-h` : undefined}>
          {title}
          {info && <InfoTip label={`About ${title.toLowerCase()}`}>{info}</InfoTip>}
        </h2>
        {note && <p className="sec-note">{note}</p>}
      </div>
      <div className="sec-body">{children}</div>
    </section>
  );
}

export function Seg<T extends string | number>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Small "i" button; methodology text opens on hover or focus, closes on Esc or blur. */
export function InfoTip({ children, label }: { children: ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <span className="info" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" className="info-btn" aria-label={label} aria-describedby={open ? id : undefined} aria-expanded={open} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <path d="M8 7v4.5M8 4.6v.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <span className="info-pop" role="tooltip" id={id}>
          {children}
        </span>
      )}
    </span>
  );
}

/** Width of an element, kept current with a ResizeObserver (charts draw at real pixel size). */
export function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth || fallback);
    const ro = new ResizeObserver(() => setW(el.clientWidth || fallback));
    ro.observe(el);
    return () => ro.disconnect();
  }, [fallback]);
  return [ref, w] as const;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export const secs = (ms: number, digits = 2) => (Number.isFinite(ms) ? `${(ms / 1000).toFixed(digits)}s` : '');
export const pct = (x: number, digits = 0) => (Number.isFinite(x) ? `${(x * 100).toFixed(digits)}%` : '');
