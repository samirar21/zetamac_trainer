import type { FocusSpec } from '../drill/focus';

/** One-shot hand-off from another page to the Play page: start a round, or open one of the modes. */
export type PlayIntent = { start: 'classic' } | { drill: FocusSpec } | { tab: 'drill' };
const KEY = 'zt.playIntent';
export function stashIntent(i: PlayIntent): void {
  sessionStorage.setItem(KEY, JSON.stringify(i));
}
export function takeIntent(): PlayIntent | null {
  const raw = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  try {
    return raw ? (JSON.parse(raw) as PlayIntent) : null;
  } catch {
    return null;
  }
}
