import { describe, expect, it } from 'vitest';
import { SpacedQueue } from '../spaced';
import { buildDrillPlan, DrillSource, poolSampler, weaknessSampler } from '../drillSource';
import { focusPool } from '../focus';
import { computeWeakness } from '../../analytics/weakness';
import { slowTypes } from '../../analytics/slowest';
import { simulateSessions } from '../../testing/simulate';
import { seededRng } from '../../core/rng';
import { factKey, subFeatures, addFeatures } from '../../core/categories';
import type { Attempt } from '../../core/types';

describe('SpacedQueue', () => {
  it('re-shows a missed fact after 3, then 10, then 30 problems, then carries it over', () => {
    const q = new SpacedQueue();
    const served: number[] = [];
    q.nextDue(); // problem 1
    q.record('7×8', false); // missed at problem 1 → due at 4
    for (let i = 2; i <= 60; i++) {
      const due = q.nextDue();
      if (due) {
        served.push(i);
        q.record(due, true);
      }
    }
    expect(served).toEqual([4, 14, 44]);
    const carry = q.carryOver();
    expect(carry).toHaveLength(1);
    expect(carry[0]).toMatchObject({ key: '7×8', box: 3 });
  });

  it('a miss during review resets to the shortest step', () => {
    const q = new SpacedQueue();
    q.nextDue();
    q.record('7×8', false);
    let i = 1;
    let due: string | null = null;
    while (!due) { due = q.nextDue(); i++; }
    expect(i).toBe(4);
    q.record('7×8', false);
    due = null;
    while (!due) { due = q.nextDue(); i++; }
    expect(i).toBe(7);
  });

  it('carries unfinished practice into the next session; seeded items come first', () => {
    const q = new SpacedQueue();
    q.seed([{ key: '6×7', box: 3 }, { key: '9×8', box: 3 }]);
    expect(q.nextDue()).toBe('6×7');
    expect(q.nextDue()).toBeNull();
    expect(q.nextDue()).toBe('9×8');
    q.record('6×7', true, 0); // box 4 → 1 day
    const carry = q.carryOver(0);
    const six = carry.find((c) => c.key === '6×7')!;
    expect(six.due).toBe(86_400_000);
    expect(carry.find((c) => c.key === '9×8')!.due).toBe(0); // still pending → next session
  });
});

describe('DrillSource', () => {
  const { attempts } = simulateSessions(30, { seed: 9 });
  const w = computeWeakness(attempts);

  it('oversamples weak areas (~70% weakness, 30% classic)', () => {
    const plan = buildDrillPlan(slowTypes(attempts), w);
    const rng = seededRng(4);
    const src = new DrillSource(weaknessSampler(plan, 0.25), { weakShare: 0.7, factShare: 0.25, slowMs: 1e9, rng });
    let slowArea = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const p = src.next();
      if ((p.op === 'mul' || p.op === 'div') && (p.a === 7 || p.a === 8)) slowArea++;
    }
    // Classic baseline for ×/÷ with a∈{7,8} is 2/11 × 1/2 ≈ 9%
    expect(slowArea / N).toBeGreaterThan(0.3);
  });

  it('re-queues a missed problem via spaced repetition', () => {
    const rng = seededRng(2);
    const src = new DrillSource(() => ({ op: 'add', a: 20, b: 30 }), { weakShare: 0, factShare: 0, slowMs: 2000, rng });
    const p = src.next();
    const missed: Attempt = {
      id: 'x', sessionId: 's', seq: 0, mode: 'drill', device: 'desktop', ts: 0, op: p.op, a: p.a, b: p.b, left: p.left, right: p.right,
      answer: p.answer, timeToFirstKeyMs: 100, timeToCorrectMs: 1500, elapsedMs: 1500, keystrokes: 3, backspaces: 1, wrongPrefixEvents: 1, finished: true,
    };
    src.onResult(missed);
    src.next();
    src.next();
    const back = src.next();
    expect(back.isReview).toBe(true);
    expect(factKey(back)).toBe(factKey(p));
  });

  it('focus pools contain only matching problems', () => {
    const pool = focusPool({ kind: 'muldiv', op: 'mul', factors: [7, 8], bMin: 13, bMax: 50 });
    expect(pool).toHaveLength(2 * 38);
    const borrow = focusPool({ kind: 'addsub', op: 'sub', features: ['borrow', 'bothOver50'] });
    expect(borrow.length).toBeGreaterThan(0);
    expect(borrow.every((p) => subFeatures.borrow(p.a, p.b) && p.a > 50 && p.b > 50)).toBe(true);
    const carry = focusPool({ kind: 'addsub', op: 'add', features: ['carry'] });
    expect(carry.every((p) => addFeatures.carry(p.a, p.b))).toBe(true);
    const src = new DrillSource(poolSampler(pool), { weakShare: 1, factShare: 0, slowMs: 1e9, rng: seededRng(1) });
    const bad = Array.from({ length: 500 }, () => src.next()).filter(
      (p) => p.op !== 'mul' || (p.a !== 7 && p.a !== 8) || p.b < 13 || p.b > 50,
    );
    expect(bad).toEqual([]);
  });
});
