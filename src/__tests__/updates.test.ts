// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeChecker } from '../updates';

const MIN = 60_000;
// Spied anew for every test, because restoring the mocks afterwards takes these away too.
let hidden = vi.spyOn(document, 'hidden', 'get');
let online = vi.spyOn(navigator, 'onLine', 'get');
beforeEach(() => {
  hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});

describe('checking for a new version', () => {
  const update = vi.fn<ServiceWorkerRegistration['update']>();
  let check: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    update.mockReset().mockRejectedValue(new Error('offline')); // a failed check must stay silent: Vitest fails on an unhandled rejection
    check = makeChecker({ update });
  });
  afterEach(() => {
    vi.useRealTimers();
    document.documentElement.classList.remove('is-playing');
  });

  it('checks at most once every 10 minutes, counting from the page load', () => {
    check();
    expect(update).toHaveBeenCalledTimes(0);
    vi.advanceTimersByTime(10 * MIN);
    check();
    check();
    expect(update).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(9 * MIN);
    check();
    expect(update).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(MIN);
    check();
    expect(update).toHaveBeenCalledTimes(2);
  });

  it('never checks during a round, in a hidden tab or offline, and checks as soon as it can afterwards', () => {
    vi.advanceTimersByTime(60 * MIN);
    document.documentElement.classList.add('is-playing');
    check();
    document.documentElement.classList.remove('is-playing');
    hidden.mockReturnValue(true);
    check();
    hidden.mockReturnValue(false);
    online.mockReturnValue(false);
    check();
    expect(update).not.toHaveBeenCalled();
    online.mockReturnValue(true);
    check();
    expect(update).toHaveBeenCalledTimes(1);
  });
});

describe('reloading into a new version', () => {
  const reload = vi.fn();
  const post = vi.fn();
  const attached: (() => void)[] = [];
  const detach = () => attached.splice(0).forEach((f) => f());
  /** A fresh copy of the module, on a page that has been open for hours, with a version waiting. */
  async function open({ age = 5 * 60 * MIN, touch = true } = {}) {
    vi.resetModules();
    reload.mockClear();
    post.mockClear();
    vi.spyOn(performance, 'now').mockReturnValue(age);
    const waiting = Object.assign(new EventTarget(), { state: 'installed', postMessage: post });
    vi.stubGlobal('navigator', { onLine: true, serviceWorker: { getRegistration: async () => ({ waiting: waiting.state === 'installed' ? waiting : null }) } });
    vi.stubGlobal('location', { reload });
    const m = await import('../updates');
    detach(); // the copy before this one must not react to this page's events
    const targets = [window, document].map((target) => ({ target, add: vi.spyOn(target, 'addEventListener') }));
    m.watchPage();
    for (const { target, add } of targets) {
      for (const [type, fn, options] of add.mock.calls) attached.push(() => target.removeEventListener(type, fn as EventListener, options));
      add.mockRestore();
    }
    if (touch) window.dispatchEvent(new Event('pointerdown'));
    const settle = () => new Promise((r) => setTimeout(r, 5));
    return {
      ...m,
      settle,
      activate: async () => {
        await settle();
        if (!post.mock.calls.length) return;
        waiting.state = 'activated';
        waiting.dispatchEvent(new Event('statechange'));
        await settle();
      },
      hide: () => (hidden.mockReturnValue(true), document.dispatchEvent(new Event('visibilitychange'))),
    };
  }
  afterEach(() => {
    detach();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('waits while someone is reading, then applies when the tab is hidden', async () => {
    const p = await open();
    p.updateFound();
    await p.activate();
    expect(post).not.toHaveBeenCalled();
    p.hide();
    await p.activate();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('applies on a move between pages, but not while an import runs', async () => {
    const p = await open();
    p.updateFound();
    const imported = p.keepPage('work');
    p.pageChanged();
    await p.activate();
    expect(post).not.toHaveBeenCalled();
    imported();
    p.keepPage('view'); // the new page's own form, still empty
    p.pageChanged();
    await p.activate();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('applies just after loading, but not once something has been touched', async () => {
    const a = await open({ age: 3000, touch: false });
    a.updateFound();
    await a.activate();
    expect(reload).toHaveBeenCalledTimes(1);
    const b = await open({ age: 3000 });
    b.updateFound();
    await b.activate();
    expect(reload).not.toHaveBeenCalled();
  });

  it('leaves a result alone when the tab is hidden, but the button still works', async () => {
    const p = await open();
    p.keepPage('view');
    p.updateFound();
    p.hide();
    await p.activate();
    expect(post).not.toHaveBeenCalled();
    p.applyUpdate();
    await p.activate();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload a round started while the update was being applied, nor its result', async () => {
    const p = await open({ age: 3000, touch: false });
    p.updateFound();
    window.dispatchEvent(new Event('keydown'));
    const endRound = p.keepPage('work');
    await p.activate();
    expect(post).toHaveBeenCalledTimes(1);
    endRound();
    const leaveResult = p.keepPage('view');
    p.hide();
    await p.settle();
    expect(reload).not.toHaveBeenCalled();
    leaveResult();
    p.pageChanged();
    await p.settle();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
