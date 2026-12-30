import type { Attempt, Session } from '../core/types';
import { db } from './db';

let lastRound: Promise<void> = Promise.resolve();
/** Resolves once the last round that ended is in the database, so what is read next includes it. */
export const roundSaved = () => lastRound;

/**
 * Collects attempts during a run without touching IndexedDB on the hot path.
 * Writes are batched and scheduled when the browser is idle; `close()` flushes the rest.
 * A run is never slowed or lost by storage or network.
 */
export class AttemptLogger {
  private buffer: Attempt[] = [];
  private scheduled = false;
  private pending: Promise<void> = Promise.resolve();
  readonly all: Attempt[] = [];

  constructor(private readonly batchSize = 20) {}

  push = (a: Attempt): void => {
    this.buffer.push(a);
    this.all.push(a);
    if (this.buffer.length >= this.batchSize && !this.scheduled) {
      this.scheduled = true;
      const run = () => {
        this.scheduled = false;
        this.flush();
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 2000 });
      else setTimeout(run, 0);
    }
  };

  private flush(): Promise<void> {
    if (this.buffer.length === 0) return this.pending;
    const batch = this.buffer.map((a) => ({ ...a, synced: 0 as const }));
    this.buffer = [];
    this.pending = this.pending
      .then(() => db.attempts.bulkPut(batch))
      .then(() => undefined)
      .catch((e) => console.error('Failed to write attempts', e));
    return this.pending;
  }

  /** Flush remaining attempts and store the session summary. */
  close(session: Session): Promise<void> {
    return (lastRound = this.finish(session));
  }

  private async finish(session: Session): Promise<void> {
    await this.flush();
    try {
      await db.sessions.put({ ...session, synced: 0 });
    } catch (e) {
      console.error('Failed to write session', e);
    }
  }
}
