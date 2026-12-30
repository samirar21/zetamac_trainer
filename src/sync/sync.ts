import { db, getMeta, setMeta } from '../logging/db';
import { claimLocalData, clearLocalData, unsyncedCount } from '../logging/ownership';
import { returnPath } from './authReturn';
import { googleEnabled, supabase } from './client';
import { postAfterSync } from './leaderboard';
import { attemptFromDb, attemptToDb, ownId, sessionFromDb, sessionToDb, type AttemptDbRow, type SessionDbRow } from './mapping';
import { getSyncStatus, requestSync, setSyncStatus } from './scheduler';

const PUSH_CHUNK = 500;
const PAGE = 1000;
/** Re-read a small window before the cursor to catch rows whose transactions committed out of order. */
const OVERLAP_MS = 2 * 60 * 1000;

let running: Promise<void> | null = null;
let authWired = false;

function wireAuth() {
  if (authWired) return;
  authWired = true;
  supabase().auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_IN') requestSync('auth');
    if (event === 'SIGNED_OUT') setSyncStatus({ state: 'signed-out' });
  });
}

export async function currentEmail(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.user.email ?? null;
}

export function syncNow(): Promise<void> {
  wireAuth();
  running ??= doSync().finally(() => {
    running = null;
  });
  return running;
}

async function doSync(): Promise<void> {
  const sb = supabase();
  const { data } = await sb.auth.getSession();
  const session = data.session;
  if (!session) {
    setSyncStatus({ state: 'signed-out' });
    return;
  }
  const email = session.user.email ?? null;
  if (!navigator.onLine) {
    const prev = getSyncStatus();
    setSyncStatus({ state: 'idle', lastSyncAt: prev.state === 'idle' ? prev.lastSyncAt : null, email });
    return;
  }
  setSyncStatus({ state: 'syncing', email });
  try {
    // Never upload one account's local runs into another account on a shared browser.
    await claimLocalData(session.user.id);
    const uploaded = await push(session.user.id);
    await pull(session.user.id);
    const now = Date.now();
    await setMeta('lastSyncAt', now);
    setSyncStatus({ state: 'idle', lastSyncAt: now, email });
    void postAfterSync(uploaded); // not part of the sync: it can fail without anything being wrong here
  } catch (e) {
    const message = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
    setSyncStatus({ state: 'error', message, email });
  }
}

/** Ids per request when asking which rows are this account's: they travel in the address, which has a length limit. */
const ASK_CHUNK = 100;

/**
 * Uploads rows and returns the ids this account doesn't have afterwards. An id can only exist once in the whole
 * database, and one that is already taken is skipped without an error. Usually it is this account's own row, sent
 * before; but after importing a backup made with another email it is the other account's, which can't be read here.
 */
async function send(table: 'sessions' | 'attempts', rows: { id: string }[]): Promise<Set<string>> {
  const sb = supabase();
  const { data, error } = await sb.from(table).upsert(rows, { onConflict: 'id', ignoreDuplicates: true }).select('id');
  if (error) throw error;
  const missing = new Set(rows.map((r) => r.id));
  for (const r of data) missing.delete(r.id);
  const skipped = [...missing];
  for (let i = 0; i < skipped.length; i += ASK_CHUNK) {
    const own = await sb.from(table).select('id').in('id', skipped.slice(i, i + ASK_CHUNK));
    if (own.error) throw own.error;
    for (const r of own.data) missing.delete(r.id);
  }
  return missing;
}

/** True when any round was uploaded. */
async function push(userId: string): Promise<boolean> {
  let uploaded = false;
  // Rows that belong to another account get this account's own id and go up as its own copy. That works the first
  // time; if it doesn't, something else is wrong, and trying again would never end.
  const copied = new Set<string>();
  const copyId = (id: string) => {
    const mine = ownId(id, userId);
    if (copied.has(id)) throw new Error('Some rounds couldn’t be uploaded.');
    copied.add(mine);
    return mine;
  };
  // Sessions first, then attempts. Rows never change once written.
  for (;;) {
    const rows = await db.sessions.where('synced').equals(0).limit(PUSH_CHUNK).toArray();
    if (!rows.length) break;
    const taken = await send('sessions', rows.map(sessionToDb));
    await db.transaction('rw', db.sessions, db.attempts, async () => {
      await db.sessions.bulkUpdate(rows.filter((r) => !taken.has(r.id)).map((r) => ({ key: r.id, changes: { synced: 1 as const } })));
      for (const r of rows.filter((x) => taken.has(x.id))) {
        const id = copyId(r.id);
        await db.sessions.put({ ...r, id });
        await db.sessions.delete(r.id);
        await db.attempts.where('sessionId').equals(r.id).and((a) => a.synced === 0).modify({ sessionId: id });
      }
    });
    uploaded = true;
  }
  for (;;) {
    const rows = await db.attempts.where('synced').equals(0).limit(PUSH_CHUNK).toArray();
    if (!rows.length) break;
    const taken = await send('attempts', rows.map(attemptToDb));
    await db.transaction('rw', db.sessions, db.attempts, async () => {
      await db.attempts.bulkUpdate(rows.filter((r) => !taken.has(r.id)).map((r) => ({ key: r.id, changes: { synced: 1 as const } })));
      for (const r of rows.filter((x) => taken.has(x.id))) {
        // Its round was the other account's too, even if it was imported from a separate file, before or after this.
        const known = await db.sessions.get(r.sessionId);
        await db.attempts.put({ ...r, id: copyId(r.id), sessionId: known ? r.sessionId : ownId(r.sessionId, userId) });
        await db.attempts.delete(r.id);
      }
    });
    uploaded = true;
  }
  return uploaded;
}

interface Cursor {
  t: string;
  id: string;
}

async function pullTable<R extends { id: string; inserted_at?: string }>(
  table: 'sessions' | 'attempts',
  userId: string,
  store: (rows: R[]) => Promise<void>,
) {
  const sb = supabase();
  const metaKey = `pull:${userId}:${table}`;
  const saved = await getMeta<Cursor>(metaKey);
  let cursor: Cursor = saved
    ? { t: new Date(Date.parse(saved.t) - OVERLAP_MS).toISOString(), id: '' }
    : { t: '1970-01-01T00:00:00Z', id: '' };
  let newest = saved ?? null;
  for (;;) {
    const { data, error } = await sb
      .from(table)
      .select('*')
      .or(`inserted_at.gt."${cursor.t}",and(inserted_at.eq."${cursor.t}",id.gt.${cursor.id || '00000000-0000-0000-0000-000000000000'})`)
      .order('inserted_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(PAGE);
    if (error) throw error;
    const rows = (data ?? []) as R[];
    if (!rows.length) break;
    await store(rows);
    const last = rows[rows.length - 1];
    cursor = { t: last.inserted_at!, id: last.id };
    if (!newest || Date.parse(cursor.t) >= Date.parse(newest.t)) newest = cursor;
    if (rows.length < PAGE) break;
  }
  if (newest) await setMeta(metaKey, newest);
}

async function pull(userId: string) {
  await pullTable<SessionDbRow>('sessions', userId, async (rows) => {
    await db.sessions.bulkPut(rows.map((r) => ({ ...sessionFromDb(r), synced: 1 as const })));
  });
  await pullTable<AttemptDbRow>('attempts', userId, async (rows) => {
    await db.attempts.bulkPut(rows.map((r) => ({ ...attemptFromDb(r), synced: 1 as const })));
  });
}

// ---------- Auth ----------
function redirectTo() {
  return location.origin + returnPath(location.search);
}

export async function signInWithEmail(email: string): Promise<void> {
  wireAuth();
  const { error } = await supabase().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
  if (error) throw error;
}

export async function signInWithGoogle(): Promise<void> {
  // Supabase answers a disabled provider with a raw JSON page, so check before leaving the app.
  if (!(await googleEnabled())) throw new Error('Google sign-in isn’t available yet. Use the email link instead.');
  wireAuth();
  const { error } = await supabase().auth.signInWithOAuth({
    provider: 'google',
    // Always show the account chooser: on a shared browser, Google would otherwise pick the last account silently.
    options: { redirectTo: redirectTo(), queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
}

/** How many local records would be lost by signing out right now (after a last upload attempt). */
export async function prepareSignOut(): Promise<number> {
  await syncNow().catch(() => undefined);
  return unsyncedCount();
}

/**
 * Signing out removes this account's runs from the browser, so the next person to use it
 * (or play as a guest) starts clean. Everything already synced re-downloads on the next sign-in.
 */
export async function signOut(): Promise<void> {
  await supabase().auth.signOut();
  await clearLocalData();
  setSyncStatus({ state: 'signed-out' });
}
