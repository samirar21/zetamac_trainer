import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** Homepage motion. Rules: DESIGN.md → Motion. With reduced motion, everything here shows its final state at once. */
export const calm = () => typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver !== 'function';

/** Twins of the tokens in tokens.css. */
export const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
export const D = { fade: 150, tab: 180, data: 300, zoom: 420 } as const;
/** The same curve for values stepped by hand. */
export const ease = (t: number) => 1 - (1 - t) ** 4;

const played = new Set<string>();

/** The share of a section that has to be on screen before it plays (of the screen, for a section taller than it). */
const SEEN = 0.1;

/**
 * Plays a scene once per visit, when it scrolls into view. 'wait' = not seen yet, 'play' = running,
 * 'done' = show the final state with no animation (already played, or reduced motion).
 * It starts as soon as a tenth of it is visible, so nothing on screen stays blank while it waits.
 */
export function useScene<T extends HTMLElement>(id: string): [RefObject<T | null>, 'wait' | 'play' | 'done'] {
  const ref = useRef<T>(null);
  const [state, setState] = useState<'wait' | 'play' | 'done'>(() => (played.has(id) || calm() ? 'done' : 'wait'));
  useEffect(() => {
    const el = ref.current;
    if (state !== 'wait' || !el) return;
    const seen = SEEN * Math.min(1, window.innerHeight / (el.offsetHeight || 1));
    const io = new IntersectionObserver(
      ([e]) => {
        const passed = e.boundingClientRect.bottom < 0;
        if (e.intersectionRatio < seen * 0.99 && !passed) return;
        played.add(id);
        setState(passed ? 'done' : 'play');
        io.disconnect();
      },
      { threshold: seen },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [id, state]);
  return [ref, state];
}

/** Calls `draw` with 0…1 over `ms` while `on`, starting after `delay`. Always ends on exactly 1. */
export function useTween(on: boolean, ms: number, delay: number, draw: (t: number) => void) {
  const fn = useRef(draw);
  fn.current = draw;
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const t0 = performance.now() + delay;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms));
      fn.current(t);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      fn.current(1);
    };
  }, [on, ms, delay]);
}

const FAINT = 0.2;

/**
 * Lights the words of `ref` ([data-w]) from faint to full as the reader scrolls through a pinned section.
 * --lit goes from 0 to 1 with it, for words that change colour as they light.
 * Tied to the scroll position, so it runs backwards too. Every word is lit before the section unpins.
 */
export function useInk(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || calm()) return;
    const words = [...el.querySelectorAll<HTMLElement>('[data-w]')];
    const lit = new Array<number>(words.length).fill(-1);
    let raf = 0;
    const draw = () => {
      raf = 0;
      const vh = window.innerHeight;
      const r = el.getBoundingClientRect();
      // From just before it pins to 85% of the pinned stretch. Too short a screen to pin: light it on the way in.
      const run = r.height - vh;
      const from = vh * 0.45;
      const to = run > vh * 0.2 ? -run * 0.85 : 0;
      const p = Math.min(1, Math.max(0, (from - r.top) / Math.max(1, from - to)));
      const spread = 5;
      const head = p * (words.length + spread);
      words.forEach((w, i) => {
        const o = FAINT + (1 - FAINT) * Math.min(1, Math.max(0, (head - i) / spread));
        const v = Math.round(o * 100) / 100;
        if (v === lit[i]) return;
        lit[i] = v;
        w.style.opacity = String(v);
        w.style.setProperty('--lit', `${Math.round(((v - FAINT) / (1 - FAINT)) * 100)}%`);
      });
    };
    const ask = () => (raf ||= requestAnimationFrame(draw));
    draw();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      words.forEach((w) => w.removeAttribute('style'));
    };
  }, [ref]);
}

export const smooth = (): ScrollBehavior => (calm() ? 'auto' : 'smooth');
