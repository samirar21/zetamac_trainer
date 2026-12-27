import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** Homepage motion. Rules: DESIGN.md → Motion. With reduced motion, everything here shows its final state at once. */
const calm = () => typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver !== 'function';

/** Fast start, long soft landing. The CSS twin is --ease. */
export const ease = (t: number) => 1 - (1 - t) ** 4;

const played = new Set<string>();

/**
 * Plays a scene once per visit, when it scrolls into view. 'wait' = not seen yet, 'play' = running,
 * 'done' = show the final state with no animation (already played, or reduced motion).
 * `reach`: how far up the screen its top must come first, as a share of the height.
 */
export function useScene<T extends HTMLElement>(id: string, reach = 0.22): [RefObject<T | null>, 'wait' | 'play' | 'done'] {
  const ref = useRef<T>(null);
  const [state, setState] = useState<'wait' | 'play' | 'done'>(() => (played.has(id) || calm() ? 'done' : 'wait'));
  useEffect(() => {
    if (state !== 'wait' || !ref.current) return;
    const io = new IntersectionObserver(
      ([e]) => {
        const passed = e.boundingClientRect.bottom < 0;
        if (!e.isIntersecting && !passed) return;
        played.add(id);
        setState(passed ? 'done' : 'play');
        io.disconnect();
      },
      { rootMargin: `0px 0px -${Math.round(reach * 100)}% 0px` },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [id, state, reach]);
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

const FAINT = 0.13;

/**
 * Inks the words of `ref` ([data-w]) from faint to full as the reader scrolls. Tied to the scroll position,
 * so it runs backwards too. `pinned`: progress follows a section taller than the screen.
 */
export function useInk(ref: RefObject<HTMLElement | null>, pinned: boolean) {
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
      let from: number;
      let to: number;
      if (pinned && r.height > vh * 1.2) {
        from = vh * 0.7;
        to = -(r.height - vh) * 0.8;
      } else {
        from = vh * 0.9;
        // Finish at a comfortable reading height, or at the end of the page if that comes first.
        const atEnd = r.top - (document.documentElement.scrollHeight - vh - window.scrollY);
        to = Math.max(vh * 0.6 - r.height, atEnd + 24);
      }
      const p = Math.min(1, Math.max(0, (from - r.top) / Math.max(1, from - to)));
      const spread = 5;
      const head = p * (words.length + spread);
      words.forEach((w, i) => {
        const o = FAINT + (1 - FAINT) * Math.min(1, Math.max(0, (head - i) / spread));
        const v = Math.round(o * 100) / 100;
        if (v !== lit[i]) w.style.opacity = String((lit[i] = v));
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
      words.forEach((w) => (w.style.opacity = ''));
    };
  }, [ref, pinned]);
}

export const smooth = (): ScrollBehavior => (calm() ? 'auto' : 'smooth');
