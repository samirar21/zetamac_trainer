import { useEffect, useState } from 'react';

export type Route = 'play' | 'dashboard' | 'data' | 'privacy' | 'terms';
const PATHS: Record<Route, string> = { play: '/', dashboard: '/progress', data: '/data', privacy: '/privacy', terms: '/terms' };

function current(): Route {
  const p = location.pathname.replace(/\/+$/, '') || '/';
  if (p === '/progress' || p === '/dashboard') return 'dashboard';
  if (p === '/data') return 'data';
  if (p === '/privacy') return 'privacy';
  if (p === '/terms') return 'terms';
  return 'play';
}

export function navigate(r: Route): void {
  if (current() === r) return;
  history.pushState(null, '', PATHS[r]);
  window.scrollTo(0, 0); // links in the footer would otherwise open the next page scrolled down
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function useRoute(): Route {
  const [r, setR] = useState(current);
  useEffect(() => {
    const on = () => setR(current());
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  return r;
}

export function hrefOf(r: Route): string {
  return PATHS[r];
}
