import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Sparkline } from '../charts/Sparkline';
import './console.css';

/** Shared "console" building blocks for the Dashboard and Data & sync pages. */

export const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/**
 * Count a number up (or from its previous value to the new one) by writing textContent through a ref —
 * no React re-render per frame. Interruptible: a new value starts from whatever is currently displayed.
 */
export function useCountUp<T extends Element>(value: number, format: (n: number) => string, opts: { duration?: number; delay?: number } = {}) {
  const ref = useRef<T>(null);
  const shown = useRef<number | null>(null);
  const fmt = useRef(format);
  fmt.current = format;
  const { duration = 900, delay = 0 } = opts;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!Number.isFinite(value) || reducedMotion()) {
      el.textContent = fmt.current(value);
      shown.current = Number.isFinite(value) ? value : null;
      return;
    }
    const from = shown.current ?? 0;
    const first = shown.current === null;
    let raf = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start - (first ? delay : 0)) / duration);
      const v = t <= 0 ? from : from + (value - from) * easeOutExpo(t);
      shown.current = v;
      el.textContent = fmt.current(v);
      if (t < 1) raf = requestAnimationFrame(tick);
      else shown.current = value;
    };
    el.textContent = fmt.current(from);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, delay]);

  return ref;
}

export function CountUp({ value, format, delay, className }: { value: number; format: (n: number) => string; delay?: number; className?: string }) {
  const ref = useCountUp<HTMLSpanElement>(value, format, { delay });
  return <span ref={ref} className={className}>{format(Number.isFinite(value) ? 0 : value)}</span>;
}

/** Stagger helper: inline CSS custom properties for animation delays. */
export const vars = (v: Record<string, string | number>): CSSProperties => v as CSSProperties;

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="dash-shell">
      <div className="dash">{children}</div>
    </div>
  );
}

export function Header({ eyebrow, dot = 'good', title, sub, controls }: { eyebrow: ReactNode; dot?: 'good' | 'warn' | 'bad'; title: string; sub: ReactNode; controls?: ReactNode }) {
  return (
    <header className="dash-head">
      <div>
        <div className="eyebrow rise" style={vars({ '--d': '0ms' })}>
          <span className={`live-dot ${dot}`} /> {eyebrow}
        </div>
        <h1 className="dash-title rise" style={vars({ '--d': '60ms' })}>{title}</h1>
        <div className="dash-sub rise" style={vars({ '--d': '120ms' })}>{sub}</div>
      </div>
      {controls && <div className="controls rise" style={vars({ '--d': '160ms' })}>{controls}</div>}
    </header>
  );
}

/**
 * Cards reveal when scrolled into view: their (and their children's) animations stay paused until then.
 * Cards visible on first paint keep their stagger delay; cards scrolled to later start immediately.
 */
function useReveal<T extends Element>(delay: number) {
  const ref = useRef<T>(null);
  const [state, setState] = useState<{ in: boolean; d: number }>({ in: false, d: delay });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setState({ in: true, d: delay });
      return;
    }
    const mountedAt = performance.now();
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          const late = performance.now() - mountedAt > 400;
          setState({ in: true, d: late ? 0 : delay });
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [delay]);
  return [ref, state] as const;
}

export function Card({ idx, title, note, delay, className = '', children }: { idx: string; title: string; note?: ReactNode; delay: number; className?: string; children: ReactNode }) {
  const [ref, rv] = useReveal<HTMLElement>(delay);
  return (
    <section ref={ref} className={`card rise reveal ${rv.in ? 'in' : ''} ${className}`} style={vars({ '--d': `${rv.d}ms` })}>
      <div className="card-head">
        <span className="card-idx">{idx}</span>
        <h2 className="card-title">{title}</h2>
      </div>
      {note && <p className="card-note">{note}</p>}
      <div className="card-body">{children}</div>
    </section>
  );
}

export function Kpi(props: {
  label: string;
  value: number;
  format: (n: number) => string;
  unit?: string;
  foot: ReactNode;
  chip?: ReactNode;
  spark?: number[];
  sparkColor?: string;
  delay: number;
}) {
  return (
    <div className="card kpi rise" style={vars({ '--d': `${props.delay}ms` })}>
      <div className="kpi-foot">
        <span className="kpi-label">{props.label}</span>
        {props.chip}
      </div>
      <div className="kpi-value">
        <CountUp value={props.value} format={props.format} delay={props.delay + 100} />
        {props.unit && <small>{props.unit}</small>}
      </div>
      {props.spark && <Sparkline values={props.spark} color={props.sparkColor} delay={props.delay + 250} />}
      <div className="kpi-foot">
        <span>{props.foot}</span>
      </div>
    </div>
  );
}

export function Delta({ value, digits, suffix = '', goodWhenPositive }: { value: number; digits: number; suffix?: string; goodWhenPositive: boolean }) {
  const good = goodWhenPositive ? value > 0 : value < 0;
  const flat = Math.abs(value) < Math.pow(10, -digits) / 2;
  const cls = flat ? '' : good ? 'up' : 'down';
  const arrow = flat ? '→' : value > 0 ? '▲' : '▼';
  return (
    <span className={`chip pop ${cls}`} title="vs the previous period">
      {arrow} {value > 0 ? '+' : ''}
      {value.toFixed(digits)}
      {suffix}
    </span>
  );
}

/** Segmented control with a sliding selection pill (an on-screen element moving → ease-in-out). */
export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number; ready: boolean } | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = wrap.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
      if (el) setPill((p) => ({ x: el.offsetLeft, w: el.offsetWidth, ready: p !== null }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [value]);

  return (
    <div className="seg" role="group" aria-label={label} ref={wrap}>
      {pill && (
        <span
          className={`seg-pill ${pill.ready ? 'ready' : ''}`}
          style={{ width: pill.w, transform: `translateX(${pill.x}px)` }}
          aria-hidden="true"
        />
      )}
      {options.map(([v, l]) => (
        <button key={v} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/**
 * Inline magnitude bar. Width is a transform (scaleX) so it's GPU-composited, grows in on mount and
 * transitions smoothly (interruptibly) when the value changes.
 */
export function Bar({ frac, warm, i = 0, width }: { frac: number; warm?: boolean; i?: number; width?: number }) {
  const f = Number.isFinite(frac) ? Math.max(0, Math.min(1, frac)) : 0;
  return (
    <span className={`ibar ${warm ? 'warm' : ''}`} style={vars({ '--i': i, ...(width ? { width: `${width}px` } : {}) })}>
      <i style={{ transform: `scaleX(${f})` }} />
    </span>
  );
}
