import { useEffect, useState } from 'react';

export type Route = 'play' | 'dashboard' | 'data' | 'privacy' | 'terms' | 'missing';
const PATHS: Record<Route, string> = { play: '/', dashboard: '/progress', data: '/data', privacy: '/privacy', terms: '/terms', missing: '/404' };

function current(): Route {
  const p = location.pathname.replace(/\/+$/, '') || '/';
  if (p === '/progress' || p === '/dashboard') return 'dashboard';
  if (p === '/data') return 'data';
  if (p === '/privacy') return 'privacy';
  if (p === '/terms') return 'terms';
  return p === '/' || p === '/index.html' ? 'play' : 'missing';
}

export function navigate(r: Route): void {
  if (current() === r) {
    // Already here: the game goes back to its first screen, other pages to the top.
    window.scrollTo(0, 0);
    if (r === 'play') window.dispatchEvent(new Event('zt:ready'));
    return;
  }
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

/** Page code that isn't in the first download. Fetched when idle, or as soon as someone looks like opening it. */
export const PAGES = {
  dashboard: () => import('./pages/DashboardPage'),
  data: () => import('./pages/DataPage'),
  legal: () => import('./pages/LegalPage'),
};
export function preload(r: Route): void {
  if (document.documentElement.classList.contains('is-playing')) return;
  const load = r === 'dashboard' ? PAGES.dashboard : r === 'data' ? PAGES.data : r === 'privacy' || r === 'terms' ? PAGES.legal : null;
  void load?.().catch(() => undefined); // offline: the click reports it
}
