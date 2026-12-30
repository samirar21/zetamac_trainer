// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '../../logging/db';
import { clearLocalData, unsyncedCount } from '../../logging/ownership';
import { simulateSessions } from '../../testing/simulate';

type Row = { id: string; user_id: string; session_id?: string; inserted_at: string };
const A = 'aaaaaaaa-1111-4111-8111-111111111111';
const B = 'bbbbbbbb-2222-4222-9222-222222222222';
/** The database: ids are unique across accounts, a taken id is skipped silently, and nobody sees another's rows. */
const server: Record<string, Map<string, Row>> = { sessions: new Map(), attempts: new Map() };
let user = A;
let blind = false;

function from(table: string) {
  const mine = () => [...server[table].values()].filter((r) => r.user_id === user);
  return {
    upsert: (rows: Row[]) => {
      const added = rows.filter((r) => !server[table].has(r.id));
      for (const r of added) server[table].set(r.id, { ...r, user_id: user, inserted_at: '2026-12-30T00:00:00Z' });
      return { error: null, select: async () => ({ data: blind ? [] : added.map(({ id }) => ({ id })), error: null }) };
    },
    select: () => ({
      in: async (_: string, ids: string[]) => ({ data: blind ? [] : mine().filter((r) => ids.includes(r.id)), error: null }),
      or: () => ({ order: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }) }) }),
    }),
  };
}
vi.mock('../client', () => ({
  googleEnabled: async () => false,
  supabase: () => ({ from, rpc: async () => ({ data: 0, error: null }), auth: { getSession: async () => ({ data: { session: { user: { id: user, email: `${user[0]}@example.com` } } } }), onAuthStateChange: () => undefined } }),
}));
const { syncNow } = await import('../sync');
const { getSyncStatus } = await import('../scheduler');

const { attempts, sessions } = simulateSessions(3, { seed: 5 });
const restore = async (what: 'all' | 'sessions' | 'attempts' = 'all') => {
  if (what !== 'attempts') await db.sessions.bulkPut(sessions.map((s) => ({ ...s, synced: 0 as const })));
  if (what !== 'sessions') await db.attempts.bulkPut(attempts.map((a) => ({ ...a, synced: 0 as const })));
};
const of = (table: string, u: string) => [...server[table].values()].filter((r) => r.user_id === u);
/** Everything the account should have: every round and problem once, each problem still in its own round. */
async function expectComplete(u: string) {
  expect(getSyncStatus().state).toBe('idle');
  expect(await unsyncedCount()).toBe(0);
  expect(await db.sessions.count()).toBe(sessions.length);
  expect(await db.attempts.count()).toBe(attempts.length);
  expect(of('sessions', u)).toHaveLength(sessions.length);
  expect(of('attempts', u)).toHaveLength(attempts.length);
  const sizes = (rows: { s: string }[]) => Object.values(Object.groupBy(rows, (r) => r.s)).map((g) => g!.length).sort();
  const rounds = new Set((await db.sessions.toArray()).map((s) => s.id));
  const local = await db.attempts.toArray();
  expect(local.every((a) => rounds.has(a.sessionId))).toBe(true);
  expect(sizes(local.map((a) => ({ s: a.sessionId })))).toEqual(sizes(attempts.map((a) => ({ s: a.sessionId }))));
  expect(of('attempts', u).every((a) => rounds.has(a.session_id!))).toBe(true);
}

beforeEach(async () => {
  blind = false;
  user = A;
  server.sessions.clear();
  server.attempts.clear();
  await clearLocalData();
});

it('uploads rounds once, also when they are sent again', async () => {
  await restore();
  await syncNow();
  await expectComplete(A);
  await restore();
  await syncNow();
  await expectComplete(A);
  expect((await db.sessions.toArray()).map((s) => s.id).sort()).toEqual(sessions.map((s) => s.id).sort());
});

it('gives a second account its own copy of an imported backup, and leaves the first one alone', async () => {
  await restore();
  await syncNow();
  const before = JSON.stringify([of('sessions', A), of('attempts', A)]);
  await clearLocalData();
  user = B;
  await restore();
  await syncNow();
  await expectComplete(B);
  expect(JSON.stringify([of('sessions', A), of('attempts', A)])).toBe(before);
  // The same file again makes no second copy.
  await restore();
  await syncNow();
  await expectComplete(B);
});

it.each([['sessions', 'attempts'], ['attempts', 'sessions']] as const)('keeps problems with their rounds when %s are imported before %s', async (first, second) => {
  await restore();
  await syncNow();
  await clearLocalData();
  user = B;
  await restore(first);
  await syncNow();
  await restore(second);
  await syncNow();
  await expectComplete(B);
});

it('stops with an error, and calls nothing uploaded, when the database never confirms', async () => {
  blind = true;
  await restore();
  await syncNow();
  expect(getSyncStatus().state).toBe('error');
  expect(await unsyncedCount()).toBe(sessions.length + attempts.length);
  expect(await db.sessions.count()).toBe(sessions.length);
});
