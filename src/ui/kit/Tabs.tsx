import { useCallback, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { D, EASE, calm } from '../motion';

export interface Tab<T> {
  id: T;
  label: string;
  /** Makes the tab a link (main navigation). */
  href?: string;
}

interface Props<T> {
  items: readonly Tab<T>[];
  /** The selected tab, or null when none of them is. */
  value: T | null;
  onSelect: (id: T) => void;
  /** Hover or keyboard focus: a chance to load what is behind the tab. */
  onIntent?: (id: T) => void;
  label?: string;
  labelledBy?: string;
  /** nav: links. group: buttons. radio: one choice, moved with the arrow keys. */
  kind?: 'nav' | 'group' | 'radio';
  className?: string;
}

/** Moves a marker to a box, starting from wherever it is on screen right now, so it can be redirected mid-glide. */
function glide(root: HTMLElement, mark: HTMLElement, to: { x: number; y: number; w: number; h: number } | null, move: boolean) {
  if (!to || !to.w) {
    mark.getAnimations().forEach((a) => a.cancel());
    mark.style.opacity = '0';
    return;
  }
  const shown = mark.style.opacity === '1';
  const r = mark.getBoundingClientRect();
  const o = root.getBoundingClientRect();
  mark.getAnimations().forEach((a) => a.cancel());
  Object.assign(mark.style, { opacity: '1', width: `${to.w}px`, height: `${to.h}px`, transform: `translate(${to.x}px, ${to.y}px)` });
  if (!move || !shown || calm()) return;
  const from = { x: r.left - o.left, y: r.top - o.top, w: r.width };
  if (Math.abs(from.x - to.x) + Math.abs(from.y - to.y) + Math.abs(from.w - to.w) < 0.5) return;
  mark.animate([{ transform: `translate(${from.x}px, ${from.y}px) scaleX(${from.w / to.w})` }, { transform: `translate(${to.x}px, ${to.y}px) scaleX(1)` }], { duration: D.tab, easing: EASE });
}

/**
 * Every tab group on the site. One soft highlight rests behind the selected tab, glides to the tab under the
 * pointer or keyboard focus, and glides home. A thin accent underline marks the selection and slides on click.
 */
export function Tabs<T extends string | number>({ items, value, onSelect, onIntent, label, labelledBy, kind = 'group', className = '' }: Props<T>) {
  const root = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState<T | null>(null);
  const settled = useRef(false);

  const place = useCallback(
    (move: boolean) => {
      const el = root.current;
      if (!el) return;
      const tab = (id: T | null) => (id === null ? null : el.querySelector<HTMLElement>(`[data-tab="${id}"]`));
      const hot = tab(near) ?? tab(value);
      const on = tab(value);
      glide(el, light.current!, hot && { x: hot.offsetLeft, y: hot.offsetTop, w: hot.offsetWidth, h: hot.offsetHeight }, move);
      const text = on?.firstElementChild as HTMLElement | null | undefined;
      glide(el, line.current!, on && text ? { x: on.offsetLeft + text.offsetLeft, y: on.offsetTop + on.offsetHeight - 8, w: text.offsetWidth, h: 2 } : null, move);
    },
    [near, value],
  );
  useLayoutEffect(() => {
    place(settled.current);
    settled.current = true;
  }, [place]);
  // Font loading, wrapping and rotation move the tabs themselves: follow without gliding.
  const placeRef = useRef(place);
  placeRef.current = place;
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => placeRef.current(false));
    ro.observe(root.current!);
    root.current!.querySelectorAll('[data-tab]').forEach((t) => ro.observe(t));
    let live = true;
    void document.fonts?.ready.then(() => live && placeRef.current(false));
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [items.length]);

  const idOf = (t: EventTarget) => {
    const key = (t as HTMLElement).closest?.<HTMLElement>('[data-tab]')?.dataset.tab;
    return items.find((i) => String(i.id) === key)?.id ?? null;
  };
  const approach = (id: T | null) => {
    if (id === null) return;
    setNear(id);
    onIntent?.(id);
  };
  const handlers = {
    // Between two tabs there is no tab: keep the last one, so sweeping across never sends the highlight home.
    onPointerOver: (e: PointerEvent) => e.pointerType === 'mouse' && approach(idOf(e.target)),
    onPointerLeave: () => setNear(null),
    onFocus: (e: FocusEvent) => (e.target as HTMLElement).matches(':focus-visible') && approach(idOf(e.target)),
    onBlur: (e: FocusEvent) => !root.current?.contains(e.relatedTarget as Node | null) && setNear(null),
  };
  const arrows = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (kind !== 'radio' || !d) return;
    e.preventDefault();
    const i = items.findIndex((t) => t.id === value);
    const next = items[(i + d + items.length) % items.length];
    onSelect(next.id);
    root.current?.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus();
  };

  const inner = (
    <>
      <span ref={light} className="tabs-light" aria-hidden="true" />
      {items.map((t) => {
        const on = t.id === value;
        const shared = { 'data-tab': String(t.id), 'data-on': on || undefined, 'data-near': near === t.id || undefined, className: 'tab' };
        // The hidden bold copy keeps the width the same whether or not the tab is selected.
        const text = (
          <span className="tab-text" data-text={t.label}>
            {t.label}
          </span>
        );
        if (kind === 'nav') {
          return (
            <a
              key={t.id}
              {...shared}
              href={t.href}
              aria-current={on ? 'page' : undefined}
              onClick={(e: MouseEvent) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                onSelect(t.id);
              }}
            >
              {text}
            </a>
          );
        }
        return (
          <button key={t.id} type="button" {...shared} {...(kind === 'radio' ? { role: 'radio', 'aria-checked': on, tabIndex: on ? 0 : -1 } : { 'aria-pressed': on })} onClick={() => onSelect(t.id)}>
            {text}
          </button>
        );
      })}
      <span ref={line} className="tabs-line" aria-hidden="true" />
    </>
  );
  return (
    <div ref={root} className={`tabs ${className}`} role={kind === 'radio' ? 'radiogroup' : kind === 'nav' ? 'navigation' : 'group'} aria-label={label} aria-labelledby={labelledBy} onKeyDown={arrows} {...handlers}>
      {inner}
    </div>
  );
}
