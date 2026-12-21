import { useEffect, useState } from 'react';

export type Route = 'play' | 'dashboard' | 'data';
const PATHS: Record<Route, string> = { play: '/', dashboard: '/progress', data: '/data' };

function current(): Route {
  const p = location.pathname.replace(/\/+$/, '') || '/';
  if (p === '/progress' || p === '/dashboard') return 'dashboard';
  if (p === '/data') return 'data';
  return 'play';
}

export function navigate(r: Route): void {
  if (current() === r) return;
  history.pushState(null, '', PATHS[r]);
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
