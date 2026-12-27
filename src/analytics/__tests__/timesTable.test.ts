import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../core/types';
import { simulateSessions } from '../../testing/simulate';
import { timesTable } from '../timesTable';

const at = (op: Attempt['op'], a: number, b: number, ms: number | null) => ({ op, a, b, finished: ms !== null, timeToCorrectMs: ms }) as Attempt;

describe('times table', () => {
  it('averages both orders of a multiplication into both cells', () => {
    const t = timesTable([at('mul', 7, 8, 2000), at('mul', 8, 7, 4000), at('mul', 7, 8, null)], 'mul');
    expect(t.facts[5][6]).toEqual({ avgMs: 3000, n: 2 });
    expect(t.facts[6][5]).toEqual({ avgMs: 3000, n: 2 });
    expect(t.facts[0][0].n).toBe(0);
  });
  it('counts a square once and groups larger numbers', () => {
    const t = timesTable([at('mul', 7, 7, 1000), at('mul', 7, 56, 5000)], 'mul');
    expect(t.facts[5][5]).toEqual({ avgMs: 1000, n: 1 });
    expect(t.ranges[5][2]).toEqual({ avgMs: 5000, n: 1 });
  });
  it('division rows are the divisor and columns the answer', () => {
    const t = timesTable([at('div', 7, 8, 1500)], 'div');
    expect(t.facts[5][6].n).toBe(1);
    expect(t.facts[6][5].n).toBe(0);
  });
  it('accounts for every stored multiplication answer', () => {
    const { attempts } = simulateSessions(20, { seed: 2 });
    const t = timesTable(attempts, 'mul');
    let n = 0;
    t.facts.forEach((r, i) => r.forEach((c, j) => (n += i <= j ? c.n : 0)));
    t.ranges.forEach((r) => r.forEach((c) => (n += c.n)));
    expect(n).toBe(attempts.filter((a) => a.op === 'mul' && a.finished).length);
  });
});
