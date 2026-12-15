import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { TrainerDB, getMeta } from '../db';
import { claimLocalData, unsyncedCount } from '../ownership';
import { simulateSessions } from '../../testing/simulate';

const { attempts, sessions } = simulateSessions(1, { seed: 3 });

async function seeded(name: string) {
  const d = new TrainerDB(name);
  await d.attempts.bulkPut(attempts.map((a) => ({ ...a, synced: 0 as const })));
  await d.sessions.bulkPut(sessions.map((s) => ({ ...s, synced: 0 as const })));
  await d.reviews.put({ key: '7×8', box: 0, due: 0, updatedAt: 0 });
  return d;
}

describe('local data ownership', () => {
  it('guest data is adopted by the first account and kept', async () => {
    const d = await seeded('own-a');
    expect(await claimLocalData('user-a', d)).toBe('adopted');
    expect(await d.attempts.count()).toBe(attempts.length);
    expect(await unsyncedCount(d)).toBe(attempts.length + sessions.length);
    expect(await claimLocalData('user-a', d)).toBe('same');
    expect(await d.attempts.count()).toBe(attempts.length);
  });

  it('a different account never sees or uploads the previous account’s runs', async () => {
    const d = await seeded('own-b');
    await claimLocalData('user-a', d);
    expect(await claimLocalData('user-b', d)).toBe('switched');
    expect(await d.attempts.count()).toBe(0);
    expect(await d.sessions.count()).toBe(0);
    expect(await d.reviews.count()).toBe(0);
    expect(await getMeta('owner', d)).toBe('user-b');
  });
});
