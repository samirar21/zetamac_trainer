import { describe, expect, it } from 'vitest';
import { summarizeRun, STALL_MIN_SEC } from '../runSummary';
import { buildVerdict, subjectFor } from '../verdict';
import { focusPresetFor } from '../../drill/preset';
import { categoryLabel } from '../../core/categories';
import type { Attempt, Op } from '../../core/types';

let seq = 0;
function att(op: Op, left: number, right: number, ms: number, finished = true): Attempt {
  const answer = op === 'add' ? left + right : op === 'sub' ? left - right : op === 'mul' ? left * right : left / right;
  return {
    id: `a${seq}`, sessionId: 's', seq: seq++, mode: 'classic', device: 'desktop', ts: 0, op, a: left, b: right, left, right, answer,
    timeToFirstKeyMs: ms / 2, timeToCorrectMs: finished ? ms : null, elapsedMs: ms, keystrokes: 2, backspaces: 0, wrongPrefixEvents: 0, finished,
  };
}

describe('summarizeRun', () => {
  it('places each correct answer on the run clock and finds stalls', () => {
    seq = 0;
    const run = [att('add', 2, 3, 1000), att('mul', 7, 8, 1000), att('div', 56, 8, 5000), att('sub', 9, 4, 1000), att('add', 1, 1, 800, false)];
    const s = summarizeRun(run);
    expect(s.correctTimes).toEqual([1, 2, 7, 8]);
    expect(s.elapsedSec).toBeCloseTo(8.8);
    expect(s.stallThreshold).toBe(STALL_MIN_SEC);
    expect(s.stalls).toEqual([{ start: 2, end: 7, problem: '56 ÷ 8' }]);
    expect(s.ops.div).toEqual({ n: 1, medianMs: 5000 });
    expect(s.ops.add.n).toBe(1); // the unfinished one is not counted
    expect(s.slowest[0]).toEqual({ problem: '56 ÷ 8', answer: 7, ms: 5000 });
  });

  it('uses twice the median gap when that is longer than the floor', () => {
    seq = 0;
    const run = [att('add', 1, 1, 2000), att('add', 1, 2, 2000), att('add', 1, 3, 2000), att('add', 1, 4, 4500)];
    const s = summarizeRun(run);
    expect(s.stallThreshold).toBe(4);
    expect(s.stalls.map((x) => x.problem)).toEqual(['1 + 4']);
  });
});

describe('verdict', () => {
  const opp = (key: string, points: number) => ({ key, points, share: 0.01, medianMs: 3000, n: 10 });
  it('folds same-range factors into one drillable subject', () => {
    const v = buildVerdict([opp('div:÷7:q51-100', 1.1), opp('sub:borrow', 1.0), opp('div:÷8:q51-100', 0.95)], categoryLabel)!;
    expect(v.subject).toBe('÷7 and ÷8 with answers 51–100');
    expect(v.points).toBeCloseTo(2.05);
    expect(v.verb).toBe('cost');
    expect(v.keys).toEqual(['div:÷7:q51-100', 'div:÷8:q51-100']);
    expect(focusPresetFor(v.keys)).toEqual({ kind: 'muldiv', op: 'div', factors: [7, 8], bMin: 51, bMax: 100 });
  });
  it('names add/sub categories plainly and returns null when nothing matters', () => {
    expect(subjectFor(['sub:borrow'], categoryLabel)).toBe('Subtraction with borrowing');
    expect(buildVerdict([opp('sub:borrow', 1)], categoryLabel)!.verb).toBe('costs');
    expect(buildVerdict([opp('sub:borrow', 0.1)], categoryLabel)).toBeNull();
    expect(focusPresetFor(['sub:borrow'])).toEqual({ kind: 'addsub', op: 'sub', features: ['borrow'] });
  });
});
