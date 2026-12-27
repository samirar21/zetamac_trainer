import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Shared building blocks for the reading pages (Progress, Data, legal). Rules: DESIGN.md. */

export function Section({ title, note, children, id, size = 'h3' }: { title: string; note?: ReactNode; children: ReactNode; id: string; size?: 'h2' | 'h3' }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} data-flow={`s:${id}`}>
      <h2 className={size} id={`${id}-h`}>
        {title}
      </h2>
      {note && <p className="sec-note">{note}</p>}
      <div className="sec-body">{children}</div>
    </section>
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
