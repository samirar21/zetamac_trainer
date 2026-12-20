import { registerSW } from 'virtual:pwa-register';

type Listener = () => void;
let apply: ((reload?: boolean) => Promise<void>) | null = null;
const listeners = new Set<Listener>();

/**
 * Register the service worker (offline + instant load). A new version is applied by App when it is
 * safe (never mid-run), or via the "update" link in the nav, which is hidden during runs.
 */
export function registerPwa(): void {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const update = registerSW({
    immediate: true,
    onNeedRefresh() {
      apply = update;
      listeners.forEach((l) => l());
    },
  });
}

export function updateAvailable(): boolean {
  return apply !== null;
}

export function onUpdateAvailable(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function applyUpdate(): void {
  void apply?.(true);
}
