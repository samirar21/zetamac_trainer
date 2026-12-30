import { db, getMeta, setMeta } from '../logging/db';
import { claimLocalData, clearLocalData, unsyncedCount } from '../logging/ownership';
import { returnPath } from './authReturn';
import { googleEnabled, supabase } from './client';
import { postAfterSync } from './leaderboard';
import { attemptFromDb, attemptToDb, sessionFromDb, sessionToDb, type AttemptDbRow, type SessionDbRow } from './mapping';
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
    const uploaded = await push();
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

/** True when any round was uploaded. */
async function push(): Promise<boolean> {
  const sb = supabase();
  let uploaded = false;
  // Sessions first, then attempts. Rows are immutable, so duplicates are simply ignored.
  for (;;) {
    const rows = await db.sessions.where('synced').equals(0).limit(PUSH_CHUNK).toArray();
    if (!rows.length) break;
    const { error } = await sb.from('sessions').upsert(rows.map(sessionToDb), { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
    await db.sessions.bulkUpdate(rows.map((r) => ({ key: r.id, changes: { synced: 1 as const } })));
    uploaded = true;
  }
  for (;;) {
    const rows = await db.attempts.where('synced').equals(0).limit(PUSH_CHUNK).toArray();
    if (!rows.length) break;
    const { error } = await sb.from('attempts').upsert(rows.map(attemptToDb), { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw error;
    await db.attempts.bulkUpdate(rows.map((r) => ({ key: r.id, changes: { synced: 1 as const } })));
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
