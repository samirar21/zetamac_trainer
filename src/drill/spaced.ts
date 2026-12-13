/**
 * Spaced repetition for facts that were missed or slow.
 *
 * In-session Leitner boxes measured in *problems*: a miss/slow answer puts the fact in box 0 and it comes
 * back after `steps[0]` problems (default 3); each clean, fast re-answer promotes it to the next step
 * (10, then 30 problems later). After the last in-session step it is carried over to the next session.
 * Across sessions (persisted ReviewRows) the gap grows in days: 0 (next session), 1, 3, 7 days, then it retires.
 */
export const DEFAULT_STEPS = [3, 10, 30] as const;
export const DAY_MS = 86_400_000;
/** Day gaps for cross-session boxes (box = steps.length + i). */
export const SESSION_GAPS_DAYS = [0, 1, 3, 7] as const;

export interface QueueItem {
  key: string;
  box: number;
  dueAt: number; // problem counter
}

export interface CarryItem {
  key: string;
  box: number;
  due: number; // epoch ms
}

export class SpacedQueue {
  private counter = 0;
  private items = new Map<string, QueueItem>();
  /** Keys that left the in-session queue and should be persisted. */
  private carry = new Map<string, CarryItem>();

  constructor(private readonly steps: readonly number[] = DEFAULT_STEPS) {}

  /** Seed with items due from previous sessions; they're spread over the first problems. */
  seed(items: { key: string; box: number }[]): void {
    items.forEach((it, i) => {
      this.items.set(it.key, { key: it.key, box: it.box, dueAt: 1 + i * 2 });
    });
  }

  /** Call once per problem served. Returns a due fact key, if any (earliest due first). */
  nextDue(): string | null {
    this.counter++;
    let best: QueueItem | null = null;
    for (const it of this.items.values()) {
      if (it.dueAt <= this.counter && (!best || it.dueAt < best.dueAt)) best = it;
    }
    if (best) {
      // Pull it out until it is answered; `record` decides when it returns.
      best.dueAt = Number.POSITIVE_INFINITY;
      return best.key;
    }
    return null;
  }

  isTracked(key: string): boolean {
    return this.items.has(key);
  }

  /** Report the outcome of a fact. ok = answered correctly without errors and not slow. */
  record(key: string, ok: boolean, now = Date.now()): void {
    const it = this.items.get(key);
    const nSteps = this.steps.length;
    if (!ok) {
      this.carry.delete(key);
      this.items.set(key, { key, box: 0, dueAt: this.counter + this.steps[0] });
      return;
    }
    if (!it) return; // a fine answer to an untracked fact: nothing to do
    const nextBox = it.box + 1;
    if (nextBox < nSteps) {
      this.items.set(key, { key, box: nextBox, dueAt: this.counter + this.steps[nextBox] });
      return;
    }
    // Leaves the session; schedule across sessions.
    this.items.delete(key);
    const gapIdx = nextBox - nSteps;
    if (gapIdx >= SESSION_GAPS_DAYS.length) {
      this.carry.set(key, { key, box: -1, due: 0 }); // retired
    } else {
      this.carry.set(key, { key, box: nextBox, due: now + SESSION_GAPS_DAYS[gapIdx] * DAY_MS });
    }
  }

  /**
   * End of session: everything still in the queue is due next session (box 0 of the cross-session ladder);
   * box -1 means "retire" (delete persisted row).
   */
  carryOver(now = Date.now()): CarryItem[] {
    const out = new Map(this.carry);
    for (const it of this.items.values()) {
      // Still being practised (or never re-shown): due at the start of the next session.
      out.set(it.key, { key: it.key, box: this.steps.length, due: now });
    }
    return [...out.values()];
  }

  get size(): number {
    return this.items.size;
  }
}
