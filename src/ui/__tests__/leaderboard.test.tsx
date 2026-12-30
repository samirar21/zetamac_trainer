// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import LeaderboardPage from '../pages/LeaderboardPage';
import * as board from '../../sync/leaderboard';
import { setSyncStatus } from '../../sync/scheduler';

vi.mock('../../sync/scheduler', async (real) => ({ ...(await real<object>()), syncConfigured: true }));
vi.mock('../../sync/leaderboard', async (real) => ({
  ...(await real<object>()),
  account: vi.fn(),
  places: vi.fn(),
  myPlayer: vi.fn(),
  join: vi.fn(),
  rename: vi.fn(),
  leave: vi.fn(),
  postRounds: vi.fn(),
}));
const mock = vi.mocked(board);
const { LeaderboardError } = board;

let root: Root;
let host: HTMLElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.setItem('zt.prefs.v1', '{"device":"desktop"}');
  history.replaceState(null, '', '/leaderboard');
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  Element.prototype.getAnimations = () => [];
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  vi.resetAllMocks();
  mock.account.mockResolvedValue({ email: 'me@example.com' });
  mock.myPlayer.mockResolvedValue({ username: 'me_1', hidden: false });
  mock.postRounds.mockResolvedValue(0);
  mock.places.mockResolvedValue([]);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
const show = async () => {
  await act(async () => root.render(<LeaderboardPage />));
  await settle();
};
const text = (s: string) => host.querySelector(s)?.textContent ?? '';
const button = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent!.includes(name))!;
const click = (name: string) => act(async () => button(name).click());
const place = (rank: number, username: string, isMe = false): board.Place => ({ rank, username, score: 200 - rank, playedAt: Date.now(), isMe });
const names = () => [...host.querySelectorAll('.lb-name')].map((n) => n.textContent);
const submit = async (name: string) => {
  const field = host.querySelector<HTMLInputElement>('#lb-username')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, name);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => host.querySelector('form')!.requestSubmit());
  await settle();
};

it('marks the player’s own row, and counts new rounds before reading the list', async () => {
  mock.places.mockResolvedValue([place(1, 'ada'), place(2, 'me_1', true)]);
  await show();
  expect(mock.places).toHaveBeenCalledWith('desktop', 'week');
  expect(mock.postRounds.mock.invocationCallOrder[0]).toBeLessThan(mock.places.mock.invocationCallOrder[0]);
  expect(names()).toEqual(['ada', 'me_1 (you)']);
  expect(host.querySelectorAll('tr.own')).toHaveLength(1);
  expect(text('.lb-place')).toBe('You’re ranked 2 with a score of 198.');
  expect(host.querySelector('.lb-gap')).toBeNull();
});

it('says how to report a username, when someone else is listed', async () => {
  mock.places.mockResolvedValue([place(1, 'me_1', true)]);
  await show();
  expect(host.querySelector('.lb-report')).toBeNull();
  mock.places.mockResolvedValue([place(1, 'ada'), place(2, 'me_1', true)]);
  await click('All time');
  await settle();
  expect(host.querySelector('.lb-report a')).not.toBeNull();
});

it('sets the player’s place apart when it is below the top 100', async () => {
  mock.places.mockResolvedValue([...Array.from({ length: 100 }, (_, i) => place(i + 1, `p${i}`)), place(142, 'me_1', true)]);
  await show();
  expect(text('.lb-gap')).toBe('Ranks 101 to 141 aren’t shown');
  expect(text('.lb-gap + tr')).toMatch(/^142me_1 \(you\)/);
});

it('still shows the list when counting new rounds fails', async () => {
  mock.postRounds.mockRejectedValue(new LeaderboardError('other'));
  mock.places.mockResolvedValue([place(1, 'ada')]);
  await show();
  expect(names()).toEqual(['ada']);
  expect(text('.lb-place')).toMatch(/^You’re not on the keyboard list this week/);
});

it('ignores a late answer for a list that is no longer open', async () => {
  let late = (_: board.Place[]) => {};
  mock.places.mockImplementation((device, range) => (range === 'week' ? new Promise((r) => (late = r)) : Promise.resolve([place(1, `${device}_all`)])));
  await show();
  await click('All time');
  await settle();
  expect(names()).toEqual(['desktop_all']);
  await act(async () => late([place(1, 'week_one')]));
  expect(names()).toEqual(['desktop_all']);
  expect(location.search).toBe('?range=all');
});

it('explains a username that can’t be used, next to the field', async () => {
  mock.myPlayer.mockResolvedValue(null);
  await show();
  await submit('a b');
  expect(mock.join).not.toHaveBeenCalled();
  expect(text('#lb-rule')).toBe('Use 3 to 16 letters, numbers or underscores.');
  for (const [trouble, says] of [['taken', /taken/], ['reserved', /can’t be used/], ['unsynced', /haven’t joined yet/]] as const) {
    mock.join.mockRejectedValueOnce(new LeaderboardError(trouble));
    await submit('good_name');
    expect(text('#lb-rule')).toMatch(says);
    expect(host.querySelector('#lb-username')!.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement!.id).toBe('lb-username');
  }
  mock.myPlayer.mockResolvedValue({ username: 'good_name', hidden: false });
  await submit(' good_name ');
  expect(mock.join).toHaveBeenLastCalledWith('good_name');
  expect(text('.lb-you')).toContain('Other players see you as good_name.');
});

it('leaves only after a confirmation', async () => {
  await show();
  await click('Leave');
  expect(mock.leave).not.toHaveBeenCalled();
  mock.myPlayer.mockResolvedValue(null);
  await act(async () => host.querySelector<HTMLButtonElement>('dialog .btn-danger')!.click());
  await settle();
  expect(mock.leave).toHaveBeenCalledOnce();
  expect(text('.lb-you h2')).toBe('Join the leaderboard');
});

it('tells a hidden player, without asking them to play', async () => {
  mock.myPlayer.mockResolvedValue({ username: 'me_1', hidden: true });
  mock.places.mockResolvedValue([place(1, 'ada')]);
  await show();
  expect(text('.lb-you h2')).toBe('Your username isn’t shown');
  expect(host.querySelector('.lb-you p a')).not.toBeNull();
  expect(host.querySelector('.lb-place')).toBeNull();
});

it('signed out: the list, and a way to sign in that comes back here', async () => {
  mock.account.mockResolvedValue(null);
  mock.places.mockResolvedValue([place(1, 'ada')]);
  await show();
  expect(names()).toEqual(['ada']);
  expect(mock.postRounds).not.toHaveBeenCalled();
  expect(mock.myPlayer).not.toHaveBeenCalled();
  expect(host.querySelector('.lb-you a')!.getAttribute('href')).toBe('/data?next=leaderboard');
});

it('follows a sign-out while the page is open', async () => {
  mock.places.mockResolvedValue([place(1, 'me_1', true)]);
  await show();
  mock.account.mockResolvedValue(null);
  mock.places.mockResolvedValue([place(1, 'me_1')]);
  await act(async () => setSyncStatus({ state: 'signed-out' }));
  await settle();
  expect(text('.lb-you')).toContain('Sign in to join');
  expect(host.querySelector('tr.own')).toBeNull();
});

it('without the database functions, says it isn’t available yet', async () => {
  mock.places.mockRejectedValue(new LeaderboardError('missing'));
  await show();
  expect(text('.lb-you h2')).toBe('Not available yet');
  expect(host.querySelector('table, .tabs')).toBeNull();
});

it('can try again after an error, and says when it is only offline', async () => {
  mock.places.mockRejectedValueOnce(new LeaderboardError('other')).mockRejectedValueOnce(new LeaderboardError('offline'));
  await show();
  expect(text('.lb-note')).toMatch(/couldn’t be loaded. Your saved rounds are not affected/);
  await click('Try again');
  await settle();
  expect(text('.lb-note')).toMatch(/^You’re offline/);
  mock.places.mockResolvedValue([place(1, 'ada')]);
  await click('Try again');
  await settle();
  expect(names()).toEqual(['ada']);
});
