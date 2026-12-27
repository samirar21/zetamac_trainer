import { useLayoutEffect, useRef, type RefObject } from 'react';
import { D, EASE, calm } from '../motion';

interface Spot {
  node: HTMLElement;
  parent: string | null;
  x: number;
  y: number;
  w: number;
  cells: number[];
}

/**
 * Keeps a page calm while its data changes. Everything marked data-flow="key" inside `root` is tracked: what
 * stays slides to its new place, what is new fades in, what left fades out where it stood. Positions are
 * relative to the nearest tracked parent, so rows move with their section. `dep` is the data on screen.
 */
export function useFlow(root: RefObject<HTMLElement | null>, dep: unknown) {
  const last = useRef<Map<string, Spot> | null>(null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const nodes = [...el.querySelectorAll<HTMLElement>('[data-flow]')];
    // Where things are on screen now, if a previous slide is still running.
    const drift = new Map<string, number>();
    const still = calm();
    for (const n of nodes) {
      const running = n.getAnimations().filter((a) => a.id === 'flow');
      if (running.length) drift.set(n.dataset.flow!, new DOMMatrixReadOnly(getComputedStyle(n).transform).m42);
      running.forEach((a) => a.cancel());
    }
    const next = new Map<string, Spot>();
    const origin = el.getBoundingClientRect();
    for (const n of nodes) {
      const up = n.parentElement?.closest<HTMLElement>('[data-flow]') ?? null;
      const p = up && el.contains(up) ? up.getBoundingClientRect() : origin;
      const r = n.getBoundingClientRect();
      next.set(n.dataset.flow!, { node: n, parent: up?.dataset.flow ?? null, x: r.left - p.left, y: r.top - p.top, w: r.width, cells: n.tagName === 'TR' ? [...n.children].map((c) => c.getBoundingClientRect().width) : [] });
    }
    const before = last.current;
    last.current = next;
    if (!before) return;
    const run = (n: Element, frames: Keyframe[], duration: number) => (n.animate(frames, { duration, easing: EASE }).id = 'flow');
    for (const [key, s] of next) {
      const old = before.get(key);
      if (!old) {
        // A new block carries its rows in with it.
        if (!s.parent || before.has(s.parent)) run(s.node, [{ opacity: 0 }, { opacity: 1 }], D.fade);
        continue;
      }
      const dy = old.y + (drift.get(key) ?? 0) - s.y;
      if (!still && Math.abs(dy) > 0.5) run(s.node, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], D.data);
    }
    for (const [key, old] of before) {
      if (next.has(key) || (old.parent && !next.has(old.parent))) continue;
      ghost(old, old.parent ? next.get(old.parent)!.node : el);
    }
  }, [root, dep]);
}

/** A lifeless copy of something that was just removed, fading out in its old place. */
function ghost(s: Spot, host: HTMLElement) {
  let copy = s.node.cloneNode(true) as HTMLElement;
  if (s.cells.length) {
    [...copy.children].forEach((c, i) => ((c as HTMLElement).style.width = `${s.cells[i]}px`));
    const table = document.createElement('table');
    table.className = 'tbl';
    table.style.tableLayout = 'fixed';
    const body = table.createTBody();
    body.append(copy);
    copy = table;
  }
  copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  for (const n of [copy, ...copy.querySelectorAll('[data-flow]')]) n.removeAttribute('data-flow');
  copy.removeAttribute('id');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  copy.classList.add('ghost');
  Object.assign(copy.style, { left: `${s.x}px`, top: `${s.y}px`, width: `${s.w}px` });
  host.append(copy);
  const a = copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D.fade, easing: EASE, fill: 'forwards' });
  a.onfinish = a.oncancel = () => copy.remove();
}

/**
 * Call before a change that may shorten the page: keeps it tall enough for the current scroll position, so the
 * browser never yanks the reader upwards. The spare height goes away as they scroll up.
 */
export function holdHeight(el: HTMLElement | null) {
  if (!el) return;
  const need = () => Math.max(0, window.scrollY + window.innerHeight - (el.getBoundingClientRect().top + window.scrollY));
  let held = need();
  el.style.minHeight = `${held}px`;
  const relax = () => {
    if (!el.isConnected) return stop();
    held = Math.min(held, need());
    el.style.minHeight = held ? `${held}px` : '';
    if (window.scrollY === 0) stop();
  };
  const stop = () => {
    window.removeEventListener('scroll', relax);
    el.style.minHeight = '';
  };
  const prior = holds.get(el);
  if (prior) window.removeEventListener('scroll', prior);
  holds.set(el, relax);
  window.addEventListener('scroll', relax, { passive: true });
}
const holds = new WeakMap<HTMLElement, () => void>();
