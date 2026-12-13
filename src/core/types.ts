/** Arithmetic operations. Subtraction/division are generated as reverses of addition/multiplication, like Zetamac. */
export type Op = 'add' | 'sub' | 'mul' | 'div';
export const OPS: readonly Op[] = ['add', 'sub', 'mul', 'div'];
export const OP_SYMBOL: Record<Op, string> = { add: '+', sub: '−', mul: '×', div: '÷' };

export type Mode = 'classic' | 'custom' | 'drill' | 'focus';
export type DeviceType = 'desktop' | 'mobile';

/**
 * A single problem.
 * `a`/`b` are the *generator* operands (for mul/div: a is the small factor 2–12, b the large one 2–100).
 * `left op right = answer` is what is displayed.
 *   add: left+right = a+b (order randomized)
 *   sub: (a+b) − a = b
 *   mul: left×right = a·b (order randomized)
 *   div: (a·b) ÷ a = b
 */
export interface Problem {
  op: Op;
  a: number;
  b: number;
  left: number;
  right: number;
  answer: number;
}

export interface Range {
  min: number;
  max: number;
}

export interface GameSettings {
  ops: Record<Op, boolean>;
  /** Addition operand ranges (subtraction is addition in reverse). */
  addA: Range;
  addB: Range;
  /** Multiplication operand ranges (division is multiplication in reverse). */
  mulA: Range;
  mulB: Range;
  durationSec: number;
}

/** One logged problem. Written for every problem shown, including the one unfinished at time-out. */
export interface Attempt {
  id: string;
  sessionId: string;
  /** 0-based index within the session. */
  seq: number;
  mode: Mode;
  device: DeviceType;
  /** Epoch ms when the problem was shown. */
  ts: number;
  op: Op;
  a: number;
  b: number;
  left: number;
  right: number;
  answer: number;
  /** Hesitation: ms from problem shown to first keystroke (null if never typed). */
  timeToFirstKeyMs: number | null;
  /** ms from problem shown to correct answer (null if unfinished). */
  timeToCorrectMs: number | null;
  /** ms the problem was on screen (== timeToCorrectMs when finished). */
  elapsedMs: number;
  keystrokes: number;
  backspaces: number;
  /** Times the typed text went from a valid prefix of the answer to an invalid one. */
  wrongPrefixEvents: number;
  finished: boolean;
  /** True if this problem was a spaced-repetition re-show inside a drill. */
  isReview?: boolean;
}

export interface Session {
  id: string;
  mode: Mode;
  device: DeviceType;
  /** Epoch ms. */
  startedAt: number;
  endedAt: number;
  durationSec: number;
  settings: GameSettings;
  /** Number correct. */
  score: number;
  /** Problems shown (score + 1 unfinished usually). */
  problemCount: number;
  /** Ended early by the user (Esc). Excluded from score trends. */
  aborted: boolean;
  /** Free-form label, e.g. focus spec description. */
  label?: string;
}
