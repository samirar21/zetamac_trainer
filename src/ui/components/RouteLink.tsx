import type { MouseEvent, ReactNode } from 'react';
import { hrefOf, navigate, type Route } from '../router';

/** In-app link: a real href (open in a new tab works), handled without a page load on a plain click. */
export function RouteLink({ to, children, className, current }: { to: Route; children: ReactNode; className?: string; current?: boolean }) {
  const onClick = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  };
  return (
    <a href={hrefOf(to)} onClick={onClick} className={className} aria-current={current ? 'page' : undefined}>
      {children}
    </a>
  );
}
