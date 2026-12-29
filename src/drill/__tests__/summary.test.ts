import { describe, expect, it } from 'vitest';
import { summarizeDrill } from '../summary';
import type { Attempt, Op } from '../../core/types';

let seq = 0;
const answer = (op: Op, a: number, b: number, ms: number): Attempt => ({
  id: `${seq}`, sessionId: 's', seq: seq++, mode: 'drill', device: 'desktop', ts: seq, op, a, b, left: a, right: b, answer: 1,
  timeToFirstKeyMs: 1, timeToCorrectMs: ms, elapsedMs: ms, keystrokes: 1, backspaces: 0, wrongPrefixEvents: 0, finished: true,
});
const times = (a: number, b: number, ms: number[]) => ms.map((t) => answer('mul', a, b, t));
const keys = (drill: Attempt[], history: Attempt[]) => summarizeDrill(drill, history, 1500).improved.map((r) => r.key);

describe('"Faster than before" after a drill', () => {
  it('names the types whose median dropped by 5% or more, most improved first', () => {
    const history = [...times(7, 30, [3000, 3000, 3000]), ...times(8, 30, [3000, 3000, 3000]), ...times(9, 30, [3000, 3000, 3000])];
    const drill = [...times(7, 30, [2850, 2850, 2850]), ...times(8, 30, [2000, 2000, 2000]), ...times(9, 30, [2900, 2900, 2900])];
    const s = summarizeDrill(drill, history, 1500);
    expect(s.improved.map((r) => r.key)).toEqual(['mul:×8:b21-50', 'mul:×7:b21-50']);
    expect(s).toMatchObject({ medianMs: 2850, targetMs: 1500 });
  });
  it('claims nothing when the median is the same, however slow the rest of that times table is', () => {
    // A blend with all of ×7 would put "before" well above 2000.
    const history = [...times(7, 80, Array(20).fill(6000)), ...times(7, 5, [2000, 2000, 2000])];
    expect(keys(times(7, 5, [2000, 2000, 2000]), history)).toEqual([]);
  });
  it('claims nothing without three earlier answers of that type', () => {
    const drill = times(7, 30, [1000, 1000, 1000]);
    const others = times(3, 5, [4000, 4000, 4000]);
    expect(keys(drill, [...others, ...times(7, 30, [3000, 3000])])).toEqual([]);
    expect(keys(drill, others)).toEqual([]);
    expect(keys(drill, [...others, ...times(7, 30, [3000, 3000, 3000])])).toEqual(['mul:×7:b21-50']);
  });
  it('claims nothing from fewer than three answers in the drill', () => {
    expect(keys(times(7, 30, [1000, 1000]), times(7, 30, [3000, 3000, 3000]))).toEqual([]);
  });
});
