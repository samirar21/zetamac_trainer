/** Page state mirrored in the query string (replaceState: no history spam), so views can be linked and reloaded. */
export function readParam(key: string): string | null {
  return new URLSearchParams(location.search).get(key);
}

export function writeParam(key: string, value: string, fallback: string): void {
  const u = new URL(location.href);
  if (value === fallback) u.searchParams.delete(key);
  else u.searchParams.set(key, value);
  const next = u.pathname + (u.searchParams.size ? `?${u.searchParams}` : '') + u.hash;
  if (next !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', next);
}
