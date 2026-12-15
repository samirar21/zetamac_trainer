import Dexie, { type Table } from 'dexie';
import type { Attempt, Session } from '../core/types';

/** `synced` is a local-only flag (0 = needs upload). Indexed, so stored as a number not a boolean. */
export type AttemptRow = Attempt & { synced: 0 | 1 };
export type SessionRow = Session & { synced: 0 | 1 };

/** A spaced-repetition item carried between drill sessions. */
export interface ReviewRow {
  /** factKey, e.g. "7×8" */
  key: string;
  /** Leitner box: 0 = just missed … higher = more solid. */
  box: number;
  /** Epoch ms when it becomes due again (next session or later). */
  due: number;
  updatedAt: number;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export class TrainerDB extends Dexie {
  attempts!: Table<AttemptRow, string>;
  sessions!: Table<SessionRow, string>;
  reviews!: Table<ReviewRow, string>;
  meta!: Table<MetaRow, string>;

  constructor(name = 'zetamac-trainer') {
    super(name);
    this.version(1).stores({
      attempts: 'id, sessionId, ts, synced',
      sessions: 'id, startedAt, synced',
      reviews: 'key, due',
      meta: 'key',
    });
  }
}

export const db = new TrainerDB();

export async function getMeta<T>(key: string, d: TrainerDB = db): Promise<T | undefined> {
  return (await d.meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown, d: TrainerDB = db): Promise<void> {
  await d.meta.put({ key, value });
}
