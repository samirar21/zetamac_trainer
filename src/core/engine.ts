import type { Attempt, DeviceType, Mode, Problem } from './types';
import { InputTracker } from './input';
import { uuid } from './rng';

export interface SourcedProblem extends Problem {
  isReview?: boolean;
}

/** Supplies problems to a run. Drill mode uses `onResult` to feed spaced repetition. */
export interface ProblemSource {
  next(): SourcedProblem;
  onResult?(attempt: Attempt): void;
}

export interface EngineOptions {
  sessionId: string;
  mode: Mode;
  device: DeviceType;
  source: ProblemSource;
  /** Called synchronously for each completed (or timed-out) problem. Must be cheap; the logger batches. */
  onAttempt: (a: Attempt) => void;
  /** Wall-clock (epoch ms) at the moment `now` (performance.now()) reads 0 — lets us convert precise timings to timestamps. */
  epochOffset?: number;
}

/**
 * Pure game state machine. No DOM, no timers: the UI passes `performance.now()` into every call.
 * This keeps the hot path tiny and the logic unit-testable.
 */
export class GameEngine {
  score = 0;
  problem!: SourcedProblem;
  private tracker!: InputTracker;
  private seq = 0;
  private done = false;
  private readonly epochOffset: number;

  constructor(private readonly opts: EngineOptions) {
    this.epochOffset = opts.epochOffset ?? Date.now() - performance.now();
  }

  start(now: number): SourcedProblem {
    this.show(now);
    return this.problem;
  }

  private show(now: number) {
    this.problem = this.opts.source.next();
    this.tracker = new InputTracker(this.problem.answer, now);
  }

  get typed(): string {
    return this.tracker.typed;
  }

  get finished(): boolean {
    return this.done;
  }

  /** Returns true if the problem was solved and a new one is now showing. */
  digit(d: string, now: number): boolean {
    if (this.done) return false;
    if (!this.tracker.digit(d, now)) return false;
    this.score++;
    this.record(now, true);
    this.show(now);
    return true;
  }

  backspace(now: number): void {
    if (!this.done) this.tracker.backspace(now);
  }

  clear(now: number): void {
    if (!this.done) this.tracker.clear(now);
  }

  /** Time's up (or aborted): logs the unfinished problem. */
  end(now: number): void {
    if (this.done) return;
    this.done = true;
    this.record(now, false);
  }

  private record(now: number, finished: boolean) {
    const t = this.tracker;
    const p = this.problem;
    const elapsed = now - t.shownAt;
    const attempt: Attempt = {
      id: uuid(),
      sessionId: this.opts.sessionId,
      seq: this.seq++,
      mode: this.opts.mode,
      device: this.opts.device,
      ts: Math.round(this.epochOffset + t.shownAt),
      op: p.op,
      a: p.a,
      b: p.b,
      left: p.left,
      right: p.right,
      answer: p.answer,
      timeToFirstKeyMs: t.firstKeyAt === null ? null : Math.round(t.firstKeyAt - t.shownAt),
      timeToCorrectMs: finished ? Math.round(elapsed) : null,
      elapsedMs: Math.round(elapsed),
      keystrokes: t.keystrokes,
      backspaces: t.backspaces,
      wrongPrefixEvents: t.wrongPrefixEvents,
      finished,
    };
    if (p.isReview) attempt.isReview = true;
    this.opts.onAttempt(attempt);
    this.opts.source.onResult?.(attempt);
  }
}
