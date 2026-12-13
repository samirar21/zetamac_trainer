import { describe, expect, it } from 'vitest';
import { computeWeakness, parentKey } from '../weakness';
import { simulateSessions } from '../../testing/simulate';
import { isLeafCategory } from '../../core/categories';
import type { Attempt } from '../../core/types';

const base: Omit<Attempt, 'id' | 'op' | 'a' | 'b' | 'left' | 'right' | 'answer' | 'timeToCorrectMs' | 'elapsedMs' | 'wrongPrefixEvents' | 'backspaces'> = {
  sessionId: 's', seq: 0, mode: 'classic', device: 'desktop', ts: 0, timeToFirstKeyMs: 100, keystrokes: 2, finished: true,
};
function att(i: number, op: Attempt['op'], a: number, b: number, ms: number, err = 0): Attempt {
  return { ...base, id: String(i), op, a, b, left: a, right: b, answer: 0, timeToCorrectMs: ms, elapsedMs: ms, wrongPrefixEvents: err, backspaces: err };
}

describe('weakness scoring', () => {
  it('ranks the simulated player’s slow areas (×7/×8, ÷7/÷8, borrow) as weakest', () => {
    const { attempts } = simulateSessions(40, { seed: 3 });
    const w = computeWeakness(attempts);
    const leaf = w.categories.filter((c) => isLeafCategory(c.key));
    const top = leaf.slice(0, 12).map((c) => c.key);
    // the top of the list is dominated by ×7/×8/÷7/÷8 cells
    const slowHits = top.filter((k) => /[×÷][78]:/.test(k)).length;
    expect(slowHits).toBeGreaterThanOrEqual(8);
    expect(w.byKey.get('sub:borrow')!.weakness).toBeGreaterThan(w.byKey.get('sub:no-borrow')!.weakness);
    expect(w.byKey.get('mul:×7')!.weakness).toBeGreaterThan(1.3);
    expect(w.byKey.get('mul:×10')!.weakness).toBeLessThan(w.byKey.get('mul:×7')!.weakness / 1.5);
  });

  it('weights recent attempts more (exponential decay)', () => {
    const old = Array.from({ length: 200 }, (_, i) => att(i, 'mul', 7, 8, 4000));
    const filler = Array.from({ length: 800 }, (_, i) => att(1000 + i, 'add', 20 + (i % 30), 30, 1500));
    const recent = Array.from({ length: 200 }, (_, i) => att(5000 + i, 'mul', 7, 8, 1000));
    const improved = computeWeakness([...old, ...filler, ...recent], { halfLife: 300 });
    const regressed = computeWeakness([...recent, ...filler, ...old], { halfLife: 300 });
    expect(improved.byKey.get('7×8')!.medianMs).toBe(1000);
    expect(regressed.byKey.get('7×8')!.medianMs).toBe(4000);
    expect(improved.byKey.get('7×8')!.weakness).toBeLessThan(regressed.byKey.get('7×8')!.weakness);
  });

  it('shrinks sparse keys toward their parent instead of trusting one sample', () => {
    const many = Array.from({ length: 300 }, (_, i) => att(i, 'add', 20 + (i % 50), 31, 1500));
    const one = att(999, 'mul', 9, 77, 9000);
    const w = computeWeakness([...many, one]);
    const e = w.byKey.get('mul:×9:b51-100')!;
    expect(e.medianMs).toBe(9000);
    expect(e.estMs).toBeLessThan(9000);
    expect(e.estMs).toBeGreaterThan(1500);
  });

  it('penalises errors', () => {
    const clean = Array.from({ length: 50 }, (_, i) => att(i, 'add', 20, 30 + (i % 9), 1500));
    const sloppy = Array.from({ length: 50 }, (_, i) => att(100 + i, 'sub', 20, 30 + (i % 9), 1500, i % 2));
    const w = computeWeakness([...clean, ...sloppy]);
    expect(w.byKey.get('op:sub')!.weakness).toBeGreaterThan(w.byKey.get('op:add')!.weakness);
  });

  it('graduates categories below target', () => {
    const fast = Array.from({ length: 30 }, (_, i) => att(i, 'mul', 3, 5 + (i % 5), 800));
    const slow = Array.from({ length: 30 }, (_, i) => att(100 + i, 'mul', 7, 5 + (i % 5), 3000));
    const w = computeWeakness([...fast, ...slow], { targetMs: 1500 });
    expect(w.byKey.get('mul:×3:b2-12')!.graduated).toBe(true);
    expect(w.byKey.get('mul:×7:b2-12')!.graduated).toBe(false);
  });

  it('parent chain: fact → cell → factor → op', () => {
    expect(parentKey('7×34')).toBe('mul:×7:b21-50');
    expect(parentKey('mul:×7:b21-50')).toBe('mul:×7');
    expect(parentKey('mul:×7')).toBe('op:mul');
    expect(parentKey('448÷7')).toBe('div:÷7:q51-100');
    expect(parentKey('95−37')).toBe('op:sub');
    expect(parentKey('op:mul')).toBeNull();
  });
});
