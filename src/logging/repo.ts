import type { Attempt, DeviceType, Session } from '../core/types';
import { db } from './db';

/** Most recent `limit` attempts (all if limit is undefined), oldest first. */
export async function recentAttempts(limit?: number): Promise<Attempt[]> {
  const coll = db.attempts.orderBy('ts').reverse();
  const rows = limit ? await coll.limit(limit).toArray() : await coll.toArray();
  return rows.reverse().map(stripSynced);
}

export async function allSessions(): Promise<Session[]> {
  const rows = await db.sessions.orderBy('startedAt').toArray();
  return rows.map(stripSynced);
}

export async function classicScores(device?: DeviceType): Promise<Session[]> {
  const s = await allSessions();
  return s.filter((x) => x.mode === 'classic' && !x.aborted && (!device || x.device === device));
}

export async function counts(): Promise<{ attempts: number; sessions: number; unsynced: number; unsyncedAttempts: number; unsyncedSessions: number }> {
  const [attempts, sessions, ua, us] = await Promise.all([
    db.attempts.count(),
    db.sessions.count(),
    db.attempts.where('synced').equals(0).count(),
    db.sessions.where('synced').equals(0).count(),
  ]);
  return { attempts, sessions, unsynced: ua + us, unsyncedAttempts: ua, unsyncedSessions: us };
}

/** Problems answered correctly. Reads every record, so it takes a moment with a long history: never wait for it to draw. */
export async function solvedCount(): Promise<number> {
  let n = 0;
  for (const a of await db.attempts.toArray()) if (a.finished) n++;
  return n;
}

function stripSynced<T extends { synced?: 0 | 1 }>(row: T): Omit<T, 'synced'> {
  const { synced: _s, ...rest } = row;
  void _s;
  return rest;
}
