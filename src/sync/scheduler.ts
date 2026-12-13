/**
 * Sync scheduling, kept import-light so the play bundle doesn't pull in supabase-js.
 * The real sync module is loaded lazily the first time a sync is requested and Supabase is configured.
 */
export const syncConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

export type SyncStatus =
  | { state: 'disabled' }
  | { state: 'signed-out' }
  | { state: 'idle'; lastSyncAt: number | null; email: string | null }
  | { state: 'syncing'; email: string | null }
  | { state: 'error'; message: string; email: string | null };

type Listener = (s: SyncStatus) => void;
const listeners = new Set<Listener>();
let status: SyncStatus = syncConfigured ? { state: 'signed-out' } : { state: 'disabled' };

export function getSyncStatus(): SyncStatus {
  return status;
}

export function setSyncStatus(s: SyncStatus): void {
  status = s;
  for (const l of listeners) l(s);
}

export function onSyncStatus(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

let timer: ReturnType<typeof setTimeout> | null = null;

/** Debounced background sync. Delayed a little after a run so the end screen renders first. */
export function requestSync(reason: 'load' | 'run' | 'manual' | 'auth'): void {
  if (!syncConfigured) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(
    () => {
      timer = null;
      void import('./sync').then((m) => m.syncNow()).catch((e) => console.warn('sync failed', e));
    },
    reason === 'run' ? 1500 : reason === 'load' ? 300 : 0,
  );
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => requestSync('load'));
}
