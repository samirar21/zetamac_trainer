import { db, getMeta, setMeta, type TrainerDB } from './db';

/**
 * Local data (IndexedDB) is cached per browser, but cloud data belongs to one account.
 * `owner` records which account the local cache belongs to:
 *  - unset  → guest data recorded before any sign-in; the first account that signs in adopts (uploads) it.
 *  - set    → only that account may sync it. A different account signing in gets a clean local cache,
 *             so one person's runs are never uploaded to, or shown under, someone else's account.
 */
const OWNER = 'owner';

export async function clearLocalData(d: TrainerDB = db): Promise<void> {
  await d.transaction('rw', d.attempts, d.sessions, d.reviews, d.meta, async () => {
    await Promise.all([d.attempts.clear(), d.sessions.clear(), d.reviews.clear(), d.meta.clear()]);
  });
}

/** Returns 'adopted' (guest data now belongs to userId), 'same', or 'switched' (another account's cache was cleared). */
export async function claimLocalData(userId: string, d: TrainerDB = db): Promise<'adopted' | 'same' | 'switched'> {
  const owner = await getMeta<string>(OWNER, d);
  if (owner === userId) return 'same';
  if (owner) {
    await clearLocalData(d);
    await setMeta(OWNER, userId, d);
    return 'switched';
  }
  await setMeta(OWNER, userId, d);
  return 'adopted';
}

export async function unsyncedCount(d: TrainerDB = db): Promise<number> {
  const [a, s] = await Promise.all([d.attempts.where('synced').equals(0).count(), d.sessions.where('synced').equals(0).count()]);
  return a + s;
}
