import { registerSW } from 'virtual:pwa-register';
import { updateFound, watchForUpdates, watchPage } from './updates';

/** Register the service worker (offline and instant load) and keep open tabs up to date. When to reload: updates.ts. */
export function registerPwa(): void {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  watchPage();
  registerSW({
    immediate: true,
    onNeedRefresh: updateFound,
    onNeedReload: () => undefined, // by default every open tab reloads at once, even one in the middle of a round
    onRegisteredSW: (_url, registration) => registration && watchForUpdates(registration),
  });
}
