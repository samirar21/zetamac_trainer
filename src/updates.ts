import { useLayoutEffect } from 'react';

/**
 * When to look for a new version, and when to reload into it. A reload must never cost anyone a round, a result,
 * something half typed or an import, and never happens to a page someone is using.
 *
 * A new version is applied on its own:
 * - just after a page load, if nothing has been touched yet
 * - on a move from one page to another
 * - while the tab is hidden
 * Otherwise it waits for the "Update app" button.
 */
type Listener = () => void;
/** 'work' (a round, an import) stops every reload. 'view' (a result, a form) stops one nobody asked for. */
type Keep = 'work' | 'view';

const JUST_LOADED_MS = 10_000;
const CHECK_GAP_MS = 10 * 60_000;
const CHECK_EVERY_MS = 60 * 60_000;

let found = false;
/** Anything pressed since this page was opened. */
let touched = false;
const keeping = { work: 0, view: 0 };
const listeners = new Set<Listener>();

const harmless = () => !keeping.work && (!touched || (document.hidden && !keeping.view));

/** Activates the waiting version, then reloads. That can take a second, so what may be reloaded is decided at the end. */
async function update(pressed = false): Promise<void> {
  const reload = () => {
    if (harmless() || (pressed && !keeping.work)) location.reload(); // if not, the next chance or the button does it
  };
  const next = (await navigator.serviceWorker.getRegistration())?.waiting;
  if (!next) return reload(); // already activated, here or by another tab
  next.addEventListener('statechange', () => next.state === 'activated' && reload());
  next.postMessage({ type: 'SKIP_WAITING' });
}

/** The "Update app" button. */
export function applyUpdate(): void {
  void update(true);
}

/** Call after a move to another page, once that page's own effects have run. */
export function pageChanged(): void {
  touched = false;
  if (found && harmless()) void update();
}

export function updateAvailable(): boolean {
  return found;
}

export function onUpdateAvailable(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** A new version has been downloaded and is waiting. */
export function updateFound(): void {
  found = true;
  listeners.forEach((l) => l());
  if (harmless() && (document.hidden || performance.now() < JUST_LOADED_MS)) void update();
}

/** Holds back a reload until the returned function is called. Call it once. */
export function keepPage(kind: Keep): () => void {
  keeping[kind]++;
  return () => void keeping[kind]--;
}

export function useKeepPage(kind: Keep | null): void {
  useLayoutEffect(() => (kind ? keepPage(kind) : undefined), [kind]);
}

/** Asks the server for a new version: at most every 10 minutes, only while the tab is visible, never during a round. */
export function makeChecker(registration: Pick<ServiceWorkerRegistration, 'update'>): () => void {
  let last = Date.now(); // loading the page was a check
  return () => {
    if (document.hidden || !navigator.onLine || document.documentElement.classList.contains('is-playing')) return;
    if (Date.now() - last < CHECK_GAP_MS) return;
    last = Date.now();
    registration.update().catch(() => undefined); // no connection after all: a later check may work
  };
}

export function watchForUpdates(registration: Pick<ServiceWorkerRegistration, 'update'>): void {
  const check = makeChecker(registration);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', check);
  setInterval(check, CHECK_EVERY_MS);
}

export function watchPage(): void {
  for (const e of ['pointerdown', 'keydown', 'click']) window.addEventListener(e, () => (touched = true), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && found && harmless()) void update();
  });
}
