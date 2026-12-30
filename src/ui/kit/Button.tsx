import { useEffect, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import { hrefOf, navigate, preload, type Route } from '../router';

/**
 * Every button on the site. Rules: DESIGN.md → Buttons.
 * primary: solid orange, one per screen. secondary: outlined, orange sweeps across it on hover. danger: deletes things.
 * choice: a number that can be on or off (aria-pressed), for picking several.
 */
export type Variant = 'primary' | 'secondary' | 'danger' | 'choice';

interface Look {
  variant?: Variant;
  /** 'row' is the compact size for table rows; it still has a 44px touch area. */
  size?: 'normal' | 'row';
  /** Keyboard shortcut shown after the label, hidden on touch screens. */
  shortcut?: string;
}

const cls = (variant: Variant, size: Look['size'], extra?: string) => ['btn', `btn-${variant}`, size === 'row' && 'btn-row', extra].filter(Boolean).join(' ');

export function Button({ variant = 'secondary', size, shortcut, className, children, type = 'button', ...rest }: Look & ComponentProps<'button'>) {
  return (
    <button type={type} className={cls(variant, size, className)} {...rest}>
      {children}
      {shortcut && <kbd>{shortcut}</kbd>}
    </button>
  );
}

/** The same button as a link to another page of the app. */
export function ButtonLink({ to, query = '', variant = 'secondary', size, children }: Look & { to: Route; /** Added to the address, such as ?next=leaderboard. */ query?: string; children: ReactNode }) {
  return (
    <a
      href={hrefOf(to) + query}
      className={cls(variant, size)}
      onPointerEnter={() => preload(to)}
      onFocus={() => preload(to)}
      onClick={(e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to, query);
      }}
    >
      {children}
    </a>
  );
}

const SHOW_MS = 2000;

/**
 * A button that reports back in its own label: "Copy report" → "Copied" with a check → "Copy report".
 * All three labels are laid out on top of each other, so the width never changes.
 */
export function ReportingButton({ label, done, failed, run, ...rest }: { label: string; done: string; failed: string; run: () => Promise<void> } & Omit<Look & ComponentProps<'button'>, 'children' | 'onClick'>) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);
  const go = async () => {
    if (busy.current) return;
    busy.current = true;
    let next: 'done' | 'failed' = 'done';
    try {
      await run();
    } catch {
      next = 'failed';
    }
    busy.current = false;
    if (!alive.current) return;
    setState(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), SHOW_MS);
  };
  const face = (s: typeof state, text: string) => (
    <span className="btn-face" data-on={state === s || undefined} aria-hidden={state !== s}>
      {s === 'done' && (
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="square" />
        </svg>
      )}
      {text}
    </span>
  );
  return (
    <>
      <Button {...rest} onClick={() => void go()}>
        <span className="btn-faces">
          {face('idle', label)}
          {face('done', done)}
          {face('failed', failed)}
        </span>
      </Button>
      <span role="status" className="sr-only">
        {state === 'done' ? done : state === 'failed' ? failed : ''}
      </span>
    </>
  );
}
