import { beforeEach, expect, it, vi } from 'vitest';
import { returnPath } from '../authReturn';

const rpc = vi.fn();
vi.mock('../client', () => ({ supabase: () => ({ rpc }) }));
let playing = false;
vi.stubGlobal('document', { documentElement: { classList: { contains: () => playing } } });
vi.stubGlobal('navigator', { onLine: true });

let m: typeof import('../leaderboard');
beforeEach(async () => {
  vi.resetModules();
  rpc.mockReset().mockResolvedValue({ data: 1, error: null });
  playing = false;
  m = await import('../leaderboard');
});

it('posts after a sync that uploaded something, and tells an open page', async () => {
  const told = vi.fn();
  m.onPosted(told);
  await m.postAfterSync(false);
  expect(rpc).not.toHaveBeenCalled();
  await m.postAfterSync(true);
  expect(rpc).toHaveBeenCalledWith('post_rounds', undefined);
  expect(told).toHaveBeenCalledOnce();
});

it('never throws, and a failed post waits for the next sync', async () => {
  rpc.mockResolvedValueOnce({ data: null, error: { code: '500', message: 'boom' } });
  await m.postAfterSync(true);
  await m.postAfterSync(false);
  await m.postAfterSync(false);
  expect(rpc).toHaveBeenCalledTimes(2);
});

it('stays off the network during a round', async () => {
  playing = true;
  await m.postAfterSync(true);
  expect(rpc).not.toHaveBeenCalled();
  playing = false;
  await m.postAfterSync(false);
  expect(rpc).toHaveBeenCalledOnce();
});

it('names what went wrong', () => {
  expect(m.troubleOf({ code: 'PGRST202', message: 'Could not find the function' })).toBe('missing');
  expect(m.troubleOf({ code: 'P0001', message: 'username_taken' })).toBe('taken');
  expect(m.troubleOf({ code: 'P0001', message: 'not_signed_in' })).toBe('signed-out');
  expect(m.troubleOf({ code: '42501', message: 'permission denied for function leave_leaderboard' })).toBe('signed-out');
  expect(m.troubleOf({ message: 'TypeError: Failed to fetch' })).toBe('other');
});

it('a sign-in only ever comes back to one of two pages', () => {
  expect(returnPath('?next=leaderboard')).toBe('/leaderboard');
  for (const s of ['', '?next=https://evil.example', '?next=//evil.example', '?next=/terms']) expect(returnPath(s)).toBe('/data');
});
