import { describe, expect, it } from 'vitest';
import { seededRng } from '../../core/rng';
import { factKey } from '../../core/categories';
import { DrillSource, poolSampler } from '../drillSource';
import { drillFor } from '../around';
import { describeFocus, focusPool } from '../focus';

describe('drills on exact problems', () => {
  it('7×8 brings its division forms and neighbours', () => {
    const s = drillFor(['7×8']);
    if (s.kind !== 'facts') throw new Error();
    expect(new Set(s.keys)).toEqual(new Set(['7×8', '56÷7', '56÷8', '7×7', '7×9', '6×8', '8×8']));
    expect(s.keys.filter((k) => k === '7×8')).toHaveLength(6);
    expect(describeFocus(s)).toBe('7 × 8');
  });
  it('every key is a real problem inside Classic ranges', () => {
    for (const k of ['2×2', '12×100', '1200÷12', '4÷2', '2+2', '100+100', '200−100', '4−2', '12×12']) {
      const pool = focusPool(drillFor([k]));
      expect(pool.length).toBeGreaterThan(0);
      for (const p of pool) {
        expect(Number.isInteger(p.b)).toBe(true);
        expect(p.b).toBeGreaterThanOrEqual(2);
        expect(p.b).toBeLessThanOrEqual(100);
        if (p.op === 'mul' || p.op === 'div') expect(p.a).toBeLessThanOrEqual(12);
      }
    }
  });
  it('shows the target often but never twice in a row by chance', () => {
    const src = new DrillSource(poolSampler(focusPool(drillFor(['7×8']))), { weakShare: 1, factShare: 0, slowMs: 9999, rng: seededRng(4) });
    const keys = Array.from({ length: 400 }, () => factKey(src.next()));
    const hits = keys.filter((k) => k === '7×8').length / keys.length;
    expect(hits).toBeGreaterThan(0.25);
    expect(keys.filter((k, i) => i && k === keys[i - 1]).length).toBeLessThan(20);
  });
});
