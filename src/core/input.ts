/**
 * Per-problem keystroke tracking: auto-advance detection, wrong-prefix detection,
 * keystroke/backspace counts and first-key timing.
 */

/** True if `typed` cannot lead to `answer` (it is not a prefix of the answer's digits). */
export function isWrongPrefix(typed: string, answer: number): boolean {
  if (typed === '') return false;
  return !String(answer).startsWith(typed);
}

export const MAX_INPUT_LEN = 9;

export class InputTracker {
  typed = '';
  keystrokes = 0;
  backspaces = 0;
  wrongPrefixEvents = 0;
  firstKeyAt: number | null = null;
  private answerStr: string;
  private valid = true;

  constructor(answer: number, readonly shownAt: number) {
    this.answerStr = String(answer);
  }

  private mark(now: number) {
    this.keystrokes++;
    if (this.firstKeyAt === null) this.firstKeyAt = now;
  }

  private update() {
    const nowValid = this.answerStr.startsWith(this.typed);
    if (this.valid && !nowValid) this.wrongPrefixEvents++;
    this.valid = nowValid;
  }

  /** Returns true when the typed text now equals the answer. */
  digit(d: string, now: number): boolean {
    this.mark(now);
    if (this.typed.length >= MAX_INPUT_LEN) return false;
    this.typed += d;
    this.update();
    return this.typed === this.answerStr;
  }

  backspace(now: number): void {
    this.mark(now);
    this.backspaces++;
    if (this.typed.length > 0) this.typed = this.typed.slice(0, -1);
    this.update();
  }

  /** Clear the whole input (e.g. a "clear" key on the on-screen pad). Counts as one backspace. */
  clear(now: number): void {
    this.mark(now);
    if (this.typed.length > 0) this.backspaces++;
    this.typed = '';
    this.update();
  }

  get isCorrect(): boolean {
    return this.typed === this.answerStr;
  }
}
