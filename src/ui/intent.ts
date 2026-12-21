/** One-shot hand-off from another page to the Play page ("Start Classic", "Start an adaptive drill"). */
export type PlayIntent = { start: 'classic' } | { tab: 'drill' | 'focus' | 'custom' | 'classic' };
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
