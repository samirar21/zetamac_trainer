// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { ScoreScale } from '../components/ScoreScale';

vi.mock('../../pwa', () => ({ updateAvailable: () => false, onUpdateAvailable: () => () => undefined, applyUpdate: () => undefined }));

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

describe('Enter', () => {
  it.each(['Classic', 'Custom', 'Drill', 'Focus'])('starts a round after clicking %s', async (tab) => {
    await render(<App />);
    await click(button(tab));
    await enter();
    await vi.waitFor(() => act(async () => expect(playing()).toBe(true)));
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
