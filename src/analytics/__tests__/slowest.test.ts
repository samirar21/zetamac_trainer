import { describe, expect, it } from 'vitest';
import { slowName, slowTypes } from '../slowest';
import { leafOpportunities, projectScore } from '../dashboard';
import { buildReport } from '../report';
import { computeWeakness } from '../weakness';
import { ADDSUB_NAMES } from '../verdict';
import { buildDrillPlan } from '../../drill/drillSource';
import { focusPool } from '../../drill/focus';
import { focusPresetFor } from '../../drill/preset';
import { simulateSessions } from '../../testing/simulate';
import type { Attempt, Op } from '../../core/types';

let seq = 0;
const answer = (op: Op, a: number, b: number, ms: number, more: Partial<Attempt> = {}): Attempt => ({
  id: `${seq}`, sessionId: 's', seq: seq++, mode: 'classic', device: 'desktop', ts: seq, op, a, b, left: a, right: b, answer: 1,
  timeToFirstKeyMs: 1, timeToCorrectMs: ms, elapsedMs: ms, keystrokes: 1, backspaces: 0, wrongPrefixEvents: 0, finished: true, ...more,
});
const many = (n: number, make: () => Attempt) => Array.from({ length: n }, make);
const base = many(20, () => answer('add', 11, 11, 1000)); // sets the overall median

describe('the shared "slowest" ranking', () => {
  it('orders by plain median, averaging the middle two of an even count', () => {
    const s = slowTypes([...base, ...[2000, 2000, 4000, 4000].map((t) => answer('mul', 7, 30, t)), ...[3500, 3500, 3500].map((t) => answer('div', 8, 30, t))]);
    expect(s.overallMs).toBe(1000);
    expect(s.types.map((t) => [t.key, t.medianMs])).toEqual([['div:÷8:q21-50', 3500], ['mul:×7:b21-50', 3000]]);
  });
  it('needs three correct answers; unfinished ones do not count', () => {
    const two = [...base, ...many(2, () => answer('mul', 7, 30, 9000)), answer('mul', 7, 30, 9000, { finished: false, timeToCorrectMs: null })];
    expect(slowTypes(two).types).toEqual([]);
    expect(slowTypes([...two, answer('mul', 7, 30, 9000)]).types).toHaveLength(1);
  });
  it('never names a type at or below the overall median, however many mistakes it has', () => {
    const sloppy = many(5, () => answer('mul', 3, 30, 900, { wrongPrefixEvents: 4, backspaces: 4 }));
    expect(slowTypes([...base, ...sloppy]).types).toEqual([]);
  });
  it('drills, Progress and the report only use types from it, for new and experienced players', () => {
    for (const [rounds, seed] of [[1, 3], [2, 4], [4, 8], [15, 9]] as const) {
      const { attempts, sessions } = simulateSessions(rounds, { seed });
      const slow = slowTypes(attempts);
      const keys = slow.types.map((t) => t.key);
      const plan = buildDrillPlan(slow, computeWeakness(attempts));
      expect(plan.categories.map((c) => c.item)).toEqual(keys);
      expect([...plan.categories].sort((a, b) => b.weight - a.weight)[0]?.item).toBe(keys[0]);
      const p = projectScore(attempts);
      if (p) expect(leafOpportunities(p).map((o) => o.key).sort()).toEqual([...keys].sort());
      if (keys[0]) expect(buildReport(attempts, sessions)).toContain(`SLOWEST TYPES`);
    }
  });
  it('has nothing to say about an empty history', () => {
    expect(slowTypes([]).types).toEqual([]);
  });
});

describe('every type it can name', () => {
  it('has a drill with problems in it', () => {
    for (const key of [...Object.keys(ADDSUB_NAMES), 'mul:×7:b21-50', 'div:÷5:q2-12']) {
      const spec = focusPresetFor([key]);
      expect(spec, key).not.toBeNull();
      expect(focusPool(spec!).length, key).toBeGreaterThan(0);
    }
  });
  it('has a short name', () => {
    expect(slowName('div:÷5:q2-12')).toBe('÷5 with answers 2–12');
    expect(slowName('mul:×7:b21-50')).toBe('×7 with 21–50');
  });
});
