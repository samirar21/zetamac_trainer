// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '../pages/DashboardPage';
import DataPage from '../pages/DataPage';
import { DataShell, ProgressShell } from '../components/PageShell';
import { db } from '../../logging/db';
import { simulateSessions } from '../../testing/simulate';

let root: Root;
let host: HTMLElement;
beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.setItem('zt.prefs.v1', '{"device":"desktop"}');
  vi.stubGlobal('matchMedia', () => ({ matches: true })); // reduced motion: final states at once
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  window.scrollTo = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
  Element.prototype.getAnimations = () => [];
  Element.prototype.animate = () => ({}) as Animation;
  await Promise.all([db.attempts.clear(), db.sessions.clear()]);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const history = async (rounds: number) => {
  const h = simulateSessions(rounds, { seed: 3 });
  await db.attempts.bulkPut(h.attempts.map((a) => ({ ...a, synced: 1 as const })));
  await db.sessions.bulkPut(h.sessions.map((s) => ({ ...s, synced: 1 as const })));
  return h;
};
const show = async (node: React.ReactNode, ready: () => unknown) => {
  await act(async () => root.render(node));
  for (let i = 0; i < 300 && !ready(); i++) await act(async () => void (await new Promise((r) => setTimeout(r, 10))));
  expect(ready()).toBeTruthy();
};
const $ = (s: string) => host.querySelector(s);
const text = (s: string) => $(s)?.textContent ?? '';

describe('Progress', () => {
  it('with no rounds, says what to do next', async () => {
    await show(<DashboardPage />, () => !$('[aria-busy]'));
    expect(text('.statement')).toBe('Play one round and your times table starts filling in here.');
    expect(text('.btn-primary')).toBe('Start round');
  });
  it('with one round, has a statement and no chart yet', async () => {
    const { sessions } = await history(1);
    await show(<DashboardPage />, () => !$('[aria-busy]'));
    expect(text('.statement')).toBe(`One Classic round so far, scoring ${sessions[0].score}.`);
    expect($('.tc-svg')).toBeNull();
  });
  it('opens a round from the chart with its problems, slowest first, and a drill', async () => {
    const { attempts, sessions } = await history(15);
    await show(<DashboardPage />, () => $('.tc-svg'));
    const chart = $('.tc-svg')!;
    const key = (k: string) => act(async () => void chart.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })));
    await key('End');
    expect(text('.tc-tip b')).toBe(String(sessions[14].score));
    await key('ArrowLeft');
    await key('Enter');
    expect(text('.round h3')).toBe(`Round 14: ${sessions[13].score}`);
    const slowest = Math.max(...attempts.filter((a) => a.sessionId === sessions[13].id && a.finished).map((a) => a.timeToCorrectMs!));
    expect(text('.round-list li b')).toBe(`${(slowest / 1000).toFixed(1)}s`);
    expect(text('.round .btn')).toBe('Drill slowest 3');
  });
  it('marks only the largest loss, and the bars follow the points', async () => {
    await history(15);
    await show(<DashboardPage />, () => $('#losing .bar-row'));
    const rows = [...host.querySelectorAll('#losing .bar-row')];
    expect(rows.map((r) => r.classList.contains('is-first'))).toEqual(rows.map((_, i) => i === 0));
    const bars = rows.map((r) => parseFloat(r.querySelector<HTMLElement>('.bar i')!.style.transform.slice(7)));
    expect(bars[0]).toBe(1);
    expect([...bars].sort((a, b) => b - a)).toEqual(bars);
  });
});

describe('Data', () => {
  it('shows the real totals', async () => {
    const { attempts, sessions } = await history(2);
    await show(<DataPage />, () => /\d/.test(text('.stat:nth-child(2)')));
    expect(text('.stat:nth-child(1)')).toBe(`${sessions.length} rounds`);
    expect(text('.stat:nth-child(2)')).toBe(`${attempts.filter((a) => a.finished).length} problems solved`);
    expect(text('.stats .lead')).toBe('saved in this browser');
    expect(host.textContent).toContain('Download problems CSV');
    expect(host.textContent).toContain('Download rounds CSV');
  });
  it('with nothing saved, says so', async () => {
    await show(<DataPage />, () => /\d/.test(text('.stat:nth-child(2)')));
    expect(text('.stat:nth-child(1)')).toBe('0 rounds');
    expect(text('.stats .lead')).toMatch(/^Nothing is saved/);
  });
});

it('while loading, the title is already the page’s own', async () => {
  for (const [shell, title] of [[<ProgressShell key="p" />, 'Progress'], [<DataShell key="d" />, 'Data']] as const) {
    await act(async () => root.render(shell));
    expect(text('h1')).toBe(title);
    expect($('[aria-busy="true"]')).not.toBeNull();
    expect(host.textContent).not.toContain('Loading');
  }
});
