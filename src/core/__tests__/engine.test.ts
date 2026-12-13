import { describe, expect, it } from 'vitest';
import { GameEngine } from '../engine';
import type { Attempt, Problem } from '../types';

const fixed: Problem[] = [
  { op: 'add', a: 20, b: 43, left: 20, right: 43, answer: 63 },
  { op: 'mul', a: 7, b: 8, left: 8, right: 7, answer: 56 },
];

describe('GameEngine', () => {
  it('auto-advances on correct input and logs timing + the unfinished final problem', () => {
    let i = 0;
    const log: Attempt[] = [];
    const e = new GameEngine({
      sessionId: 's', mode: 'classic', device: 'desktop',
      source: { next: () => fixed[i++ % 2] },
      onAttempt: (a) => log.push(a),
      epochOffset: 1_000_000,
    });
    e.start(0);
    e.digit('5', 400); // wrong prefix
    e.backspace(500);
    e.digit('6', 600);
    expect(e.digit('3', 700)).toBe(true);
    expect(e.score).toBe(1);
    expect(e.typed).toBe('');
    e.digit('5', 900);
    e.end(1000);
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({
      seq: 0, finished: true, timeToFirstKeyMs: 400, timeToCorrectMs: 700,
      keystrokes: 4, backspaces: 1, wrongPrefixEvents: 1, ts: 1_000_000,
    });
    expect(log[1]).toMatchObject({
      seq: 1, finished: false, timeToCorrectMs: null, elapsedMs: 300, timeToFirstKeyMs: 200, answer: 56,
    });
    // no input after end
    expect(e.digit('6', 1100)).toBe(false);
  });
});
