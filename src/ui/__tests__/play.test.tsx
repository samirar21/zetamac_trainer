// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { ScoreScale } from '../components/ScoreScale';
import { db } from '../../logging/db';
import { roundSaved } from '../../logging/logger';
import { simulateSessions } from '../../testing/simulate';

/** Every observer the page made, so a test can say how much of an element is on screen. */
let observers: { cb: IntersectionObserverCallback; el: Element | null; options?: IntersectionObserverInit }[] = [];
let root: Root;
let host: HTMLElement;
const scrolled = vi.fn();

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  observers = [];
  scrolled.mockClear();
  localStorage.clear();
  history.replaceState(null, '', '/');
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('fine') || q.includes('any-hover'), addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class {
    me: (typeof observers)[number];
    constructor(cb: IntersectionObserverCallback, options?: IntersectionObserverInit) { observers.push((this.me = { cb, el: null, options })); }
    observe(el: Element) { this.me.el = el; }
    disconnect() { this.me.el = null; }
  });
  window.scrollTo = () => undefined;
  Element.prototype.scrollIntoView = function (this: Element) { scrolled(this.id); };
  Element.prototype.getAnimations = () => [];
  host = document.body.appendChild(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const render = async (node: React.ReactNode) => {
  root = createRoot(host);
  await act(async () => root.render(node));
};
/** Waits for a check to pass. The check runs outside act(): one that throws inside it would discard pending updates. */
const until = async (check: () => void) => {
  for (let i = 0; ; i++) {
    await act(async () => void (await new Promise((r) => setTimeout(r, 10))));
    try {
      return check();
    } catch (e) {
      if (i > 200) throw e;
    }
  }
};
const button = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(name))!;
const click = (el: HTMLElement) => act(async () => (el.focus(), el.click()));
const enter = (el: Element = document.activeElement!) => act(async () => void el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
const type = (el: HTMLInputElement, v: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const playing = () => !!host.querySelector('.game');
const field = (name: string) => host.querySelector<HTMLInputElement>(`[aria-label="${name}"]`)!;
const start = () => host.querySelector<HTMLButtonElement>('#start-round')!;

it('brings the navigation back when the browser goes back in the middle of a round', async () => {
  history.replaceState(null, '', '/privacy');
  history.pushState(null, '', '/');
  await render(<App />);
  await enter();
  await until(() => expect(playing()).toBe(true));
  expect(host.querySelector('.nav')).toBeNull();
  await act(async () => history.back());
  await until(() => expect(playing()).toBe(false));
  expect(host.querySelector('.nav')).not.toBeNull();
});

it('keeps the answers of a round left with the browser’s Back button', async () => {
  history.replaceState(null, '', '/privacy');
  history.pushState(null, '', '/');
  await render(<App />);
  await enter();
  await until(() => expect(playing()).toBe(true));
  const before = await db.attempts.count();
  const [, a, op, b] = host.querySelector('.prob-text')!.textContent!.match(/(\d+) (.) (\d+)/)!;
  const answer = String({ '+': +a + +b, '−': +a - +b, '×': +a * +b, '÷': +a / +b }[op]);
  for (const key of answer) await act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key })));
  await act(async () => history.back());
  await until(() => expect(playing()).toBe(false));
  await roundSaved();
  expect(await db.attempts.count()).toBe(before + 2); // the solved one and the one on screen
  expect((await db.sessions.toArray()).at(-1)).toMatchObject({ aborted: true, score: 1 });
});

it('starts a round with Enter after going to Play from another page', async () => {
  history.replaceState(null, '', '/privacy');
  await render(<App />);
  await click(host.querySelector<HTMLElement>('.nav [data-tab="play"]')!);
  await enter();
  await until(() => expect(playing()).toBe(true));
});

describe('Enter', () => {
  it.each(['Classic', 'Custom', 'Drill', 'Focus'])('starts a round after clicking %s', async (tab) => {
    await render(<App />);
    await click(button(tab));
    await enter();
    await until(() => expect(playing()).toBe(true));
  });
  it('starts from a Custom field, only while the settings are valid', async () => {
    await render(<App />);
    await click(button('Custom'));
    await type(field('First number from'), '');
    await enter(field('First number from'));
    expect(playing()).toBe(false);
    await type(field('First number from'), '3');
    await enter(field('First number from'));
    expect(playing()).toBe(true);
  });
  it('is left alone on every other button and link', async () => {
    await render(<App />);
    await click(button('Custom'));
    const others = [...host.querySelectorAll<HTMLElement>('a, button')].filter((e) => !e.matches('.ready-modes [data-on]'));
    expect(others.length).toBeGreaterThan(10);
    for (const el of others) {
      const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      await act(async () => void el.dispatchEvent(e));
      expect(e.defaultPrevented, el.textContent!).toBe(false);
      expect(playing()).toBe(false);
    }
  });
});

describe('Custom settings', () => {
  it('no operation: a message, and Start is off until one is chosen', async () => {
    await render(<App />);
    await click(button('Custom'));
    const boxes = [...host.querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    for (const b of boxes) await act(async () => b.click());
    expect(host.querySelector('#err-ops')!.textContent).toBe('Choose at least one operation.');
    expect(start().disabled).toBe(true);
    await act(async () => boxes[2].click());
    expect(host.querySelector('#err-ops')!.textContent).toBe('');
    expect(start().disabled).toBe(false);
  });
  it('length 0: a message tied to the field, and Start is off', async () => {
    localStorage.setItem('zt.prefs.v1', JSON.stringify({ custom: { durationSec: 90 } }));
    await render(<App />);
    await click(button('Custom'));
    await type(field('Seconds'), '0');
    expect(document.getElementById(field('Seconds').getAttribute('aria-describedby')!)!.textContent).toMatch(/5 to 3,600/);
    expect(start().disabled).toBe(true);
    await type(field('Seconds'), '45');
    expect(start().disabled).toBe(false);
  });
  it('bad settings in one round type do not block another', async () => {
    await render(<App />);
    await click(button('Custom'));
    await type(field('First number from'), '');
    await click(button('Classic'));
    expect(start().disabled).toBe(false);
  });
});

it('Input is its own control: opening and changing it leaves the round type selected', async () => {
  await render(<App />);
  const active = () => host.querySelector('.ready-modes [aria-pressed="true"]')!.textContent;
  expect(host.querySelector('.ready-modes')!.textContent).not.toContain('Input');
  await click(button('Drill'));
  await click(button('Automatic'));
  expect(active()).toBe('Drill');
  await act(async () => [...host.querySelectorAll<HTMLElement>('[role=option]')].find((o) => o.textContent === 'Built-in keypad')!.click());
  expect(active()).toBe('Drill');
  expect(JSON.parse(localStorage.getItem('zt.prefs.v1')!).device).toBe('mobile');
});

describe('a link to a section', () => {
  it('scrolls there on load, and not again after a round', async () => {
    history.replaceState(null, '', '/#how');
    await render(<App />);
    expect(scrolled.mock.calls).toEqual([['how']]);
    await click(start());
    await act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(playing()).toBe(false);
    expect(scrolled).toHaveBeenCalledTimes(1);
  });
  it('does nothing without one', async () => {
    await render(<App />);
    expect(scrolled).not.toHaveBeenCalled();
  });
});

describe('stopping a round', () => {
  it.each([
    ['Keyboard', { device: 'desktop' }],
    ['Built-in keypad', { device: 'mobile' }],
    ['Phone keyboard', { device: 'mobile', phoneKeyboard: true }],
  ])('there is one Stop button with input set to %s, and the result says what was kept', async (_, prefs) => {
    localStorage.setItem('zt.prefs.v1', JSON.stringify(prefs));
    await render(<App />);
    await click(start());
    const stops = [...host.querySelectorAll('button')].filter((b) => b.textContent === 'Stop');
    expect(stops).toHaveLength(1);
    await act(async () => stops[0].click());
    expect(host.querySelector('.result-change')!.textContent).toBe('Score not saved. Your answer times still count.');
  });
});

describe('score scale', () => {
  it('plays once a tenth of it is visible, with 23 written from the first frame', async () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    await render(<ScoreScale best={null} />);
    const scene = host.firstElementChild!;
    const runner = host.querySelector<HTMLElement>('.scale-runner')!;
    const o = observers.find((x) => x.el === scene)!;
    const show = (ratio: number) => act(async () => o.cb([{ isIntersecting: ratio > 0, intersectionRatio: ratio, boundingClientRect: { bottom: 900 } } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(o.options).toEqual({ threshold: 0.1 });
    await show(0.05);
    expect(scene.className).toBe('is-wait');
    await show(0.1);
    expect(scene.className).toBe('is-play');
    const seen: string[] = [];
    const t0 = performance.now();
    for (let t = 0; frames.length && t < 4000; t += 100) {
      frames.splice(0).forEach((f) => f(t0 + t));
      expect(runner.textContent).toBe('23my first score');
      seen.push(runner.style.getPropertyValue('--shift'));
    }
    expect(parseFloat(seen[0])).toBeCloseTo(-18.4); // starts at 0 on the line
    expect(parseFloat(seen.at(-1)!)).toBeCloseTo(0);
  });
});

describe('scoreboard', () => {
  const cells = () => Object.fromEntries([...host.querySelectorAll('.meter > div')].map((d) => [d.querySelector('dt')!.textContent, d.querySelector('dd')!.textContent]));
  const history = async () => {
    const { attempts, sessions } = simulateSessions(6, { seed: 8 });
    await db.attempts.bulkPut(attempts.map((a) => ({ ...a, synced: 1 as const })));
    await db.sessions.bulkPut(sessions.map((s) => ({ ...s, synced: 1 as const })));
    return Math.max(...sessions.map((s) => s.score));
  };
  const empty = async () => void (await Promise.all([db.attempts.clear(), db.sessions.clear()]));
  beforeEach(empty); // earlier tests played rounds
  afterEach(empty);

  it('a first visit sees the full headline and dashes; a round hides everything but time and score', async () => {
    await render(<App />);
    expect(host.querySelector('h1')!.textContent).toBe('A 2-minute mental math test that finds what you’re slow on.');
    expect(host.querySelector('.headline p')!.textContent).toBe('Based on Zetamac, the arithmetic speed test popular with quant trading applicants.');
    expect(cells()).toEqual({ Seconds: '120', Best: '–', 'Slowest on': '–', Score: '0' });
    await click(start());
    expect(Object.keys(cells())).toEqual(['Seconds', 'Score']);
    expect(host.querySelector('.headline')).toBeNull();
  });
  it('a returning player sees the compact headline, and Best follows the round type', async () => {
    const best = await history();
    await render(<App />);
    await until(() => expect(cells().Best).toBe(String(best)));
    expect(host.querySelector('.headline.is-compact p')).toBeNull();
    await click(button('Custom'));
    expect(cells().Best).toBe('–');
  });
  it('names the same type as Drill, and starts its drill', async () => {
    await history();
    await render(<App />);
    await until(() => expect(host.querySelector('.meter-drill')).not.toBeNull());
    const name = host.querySelector('.meter-drill')!.textContent!;
    await click(button('Drill'));
    await until(() => expect(host.querySelector('.panel-more')?.textContent).toContain('Aimed at'));
    expect(host.querySelector('.panel-more')!.textContent!.replace(', answers', ' with answers')).toContain(`Aimed at ${name}`);
    await click(host.querySelector<HTMLElement>('.meter-drill')!);
    await until(() => expect(playing()).toBe(true));
  });
});

it('the About text is the owner’s, word for word', async () => {
  await render(<App />);
  expect([...host.querySelectorAll('.story-text p')].map((p) => p.textContent)).toEqual([
    'I kept seeing quant finance and computer research demons flex their 120+ Zetamac scores, and I had no idea what a Zetamac score even was.',
    'So I opened it, scored a 23 on my first go, and had to pull out a calculator for 56 × 12. Turns out there are genuinely levels to this.',
    "Now I do 15 minutes as a brain warmup before I start homework, play the Krillion, or check my inbox. I built this version to find the problems I'm slow on and drill them until I'm not.",
  ]);
});
