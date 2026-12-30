import type { DeviceType } from '../core/types';

/**
 * The public leaderboard: five database functions (supabase/leaderboard.sql). Kept import-light like scheduler.ts:
 * supabase-js and the sync code are only loaded when something here is called.
 */
export type Range = 'week' | 'all';
export interface Place {
  rank: number;
  username: string;
  score: number;
  /** When the round started. */
  playedAt: number;
  isMe: boolean;
}
export interface Player {
  username: string;
  /** Taken off the public lists by the person who runs the site. */
  hidden: boolean;
}

/** missing: the functions aren't in the database yet. unsynced: rounds couldn't be uploaded before joining. */
export type Trouble = 'missing' | 'offline' | 'taken' | 'invalid' | 'reserved' | 'signed-out' | 'unsynced' | 'other';
export class LeaderboardError extends Error {
  constructor(readonly trouble: Trouble) {
    super(trouble);
  }
}

const RAISED: Record<string, Trouble> = { username_taken: 'taken', username_invalid: 'invalid', username_reserved: 'reserved', not_signed_in: 'signed-out' };

export function troubleOf(e: { code?: string; message?: string }): Trouble {
  if (e.code === 'PGRST202') return 'missing';
  // The database refuses these functions to anyone signed out (42501); the others are a sign-in that ran out.
  if (e.code === '42501' || e.code === 'PGRST301' || e.code === 'PGRST303') return 'signed-out';
  const raised = RAISED[e.message?.trim() ?? ''];
  if (raised) return raised;
  return navigator.onLine ? 'other' : 'offline';
}

/** The same rule the database checks. */
export const validUsername = (name: string) => /^[A-Za-z0-9_]{3,16}$/.test(name);

async function call<T>(name: string, args?: Record<string, string>): Promise<T> {
  if (!navigator.onLine) throw new LeaderboardError('offline');
  let answer: { data: unknown; error: { code?: string; message?: string } | null };
  try {
    const { supabase } = await import('./client');
    answer = await supabase().rpc(name, args);
  } catch (e) {
    throw new LeaderboardError(troubleOf({ message: (e as Error | null)?.message }));
  }
  if (answer.error) throw new LeaderboardError(troubleOf(answer.error));
  return answer.data as T;
}

/** The signed-in account, or null. Waits for a sign-in that is just coming back in the address. */
export async function account(): Promise<{ email: string | null } | null> {
  const { supabase } = await import('./client');
  const { data } = await supabase().auth.getSession();
  return data.session && { email: data.session.user.email ?? null };
}

export async function places(device: DeviceType, range: Range): Promise<Place[]> {
  const rows = await call<{ rank: number; username: string; score: number; played_at: string; is_me: boolean }[] | null>('leaderboard', { p_device: device, p_range: range });
  return (rows ?? []).map((r) => ({ rank: r.rank, username: r.username, score: r.score, playedAt: Date.parse(r.played_at), isMe: r.is_me }));
}

export async function myPlayer(): Promise<Player | null> {
  const rows = await call<Player[] | null>('my_player');
  return rows?.[0] ?? null;
}

/** Uploads rounds still waiting in this browser, then joins, so the first look at the list is complete. */
export async function join(username: string): Promise<void> {
  if (!navigator.onLine) throw new LeaderboardError('offline');
  const [{ syncNow }, { getSyncStatus }] = await Promise.all([import('./sync'), import('./scheduler')]);
  await syncNow();
  if (getSyncStatus().state === 'error') throw new LeaderboardError('unsynced');
  await call('join_leaderboard', { p_username: username });
}

export async function rename(username: string): Promise<void> {
  await call('join_leaderboard', { p_username: username });
}

export async function leave(): Promise<void> {
  await call('leave_leaderboard');
}

/** Counts uploaded rounds that aren't on the lists yet. Does nothing for someone who hasn't joined. */
export async function postRounds(): Promise<number> {
  return (await call<number | null>('post_rounds')) ?? 0;
}

const listeners = new Set<() => void>();
/** A background sync put new rounds on the lists. */
export function onPosted(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

let owed = false;
/**
 * Called after every sync. Posts when rounds were uploaded now or a post is still owed: one that failed, or that
 * came up during a round, waits for the next sync. Never throws, so a sync is a success without it.
 */
export async function postAfterSync(uploaded: boolean): Promise<void> {
  owed ||= uploaded;
  if (!owed || document.documentElement.classList.contains('is-playing')) return;
  owed = false;
  try {
    if ((await postRounds()) > 0) listeners.forEach((l) => l());
  } catch (e) {
    // Without the functions there is nothing to wait for; opening the page posts everything once they exist.
    owed = !(e instanceof LeaderboardError && e.trouble === 'missing');
  }
}
