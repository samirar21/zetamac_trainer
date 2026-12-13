import { describe, expect, it } from 'vitest';
import { bucketHeatmap, fullHeatmap, opBreakdown, projectScore, scoreTrend, slowestFacts } from '../dashboard';
import { classicShare } from '../classicDist';
import { simulateSessions } from '../../testing/simulate';
import { buildReport } from '../report';
import { weightedMedian, median, quantile } from '../stats';

describe('stats', () => {
  it('median / quantile / weighted median', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(quantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9)).toBeCloseTo(9.1);
    expect(weightedMedian([1, 2, 3], [1, 1, 1])).toBe(2);
    expect(weightedMedian([1, 2, 3], [10, 1, 1])).toBe(1);
  });
});

describe('classic distribution', () => {
  it('op shares are 25% and tag shares add up', () => {
    expect(classicShare('op:add')).toBeCloseTo(0.25);
    expect(classicShare('op:div')).toBeCloseTo(0.25);
    expect(classicShare('add:carry') + classicShare('add:no-carry')).toBeCloseTo(0.25);
    expect(classicShare('mul:×7')).toBeCloseTo(0.25 / 11);
  });
});

describe('dashboard on a simulated player', () => {
  const { attempts, sessions } = simulateSessions(30, { seed: 5 });

  it('projection is in the same ballpark as actual scores', () => {
    const p = projectScore(attempts.slice(-2000))!;
    const recent = sessions.slice(-10);
    const actual = recent.reduce((t, s) => t + s.score, 0) / recent.length;
    expect(Math.abs(p.projectedScore - actual) / actual).toBeLessThan(0.15);
    // top opportunities are the ×7/×8/÷7/÷8 slow spots or borrow
    const top = p.opportunities.slice(0, 5).map((o) => o.key);
    expect(top.some((k) => /[×÷][78]/.test(k) || k === 'sub:borrow')).toBe(true);
    expect(p.opportunities[0].points).toBeGreaterThan(0);
  });

  it('trend has rolling average and running best', () => {
    const t = scoreTrend(sessions);
    expect(t).toHaveLength(30);
    expect(t[29].best).toBe(Math.max(...sessions.map((s) => s.score)));
    expect(t[9].avg10).toBeCloseTo(sessions.slice(0, 10).reduce((a, s) => a + s.score, 0) / 10);
  });

  it('heatmaps are 11 × 4 and 11 × 19 and show the ×7 row slower', () => {
    const b = bucketHeatmap(attempts, 'mul');
    expect(b).toHaveLength(11);
    expect(b[0]).toHaveLength(4);
    expect(b[5][1].median).toBeGreaterThan(b[1][1].median); // ×7 vs ×3, b 13–20
    const f = fullHeatmap(attempts, 'mul');
    expect(f[0]).toHaveLength(19);
    expect(f[5][6].n).toBe(f[6][5].n); // 7×8 and 8×7 merged symmetrically
  });

  it('op breakdown, slowest facts and report', () => {
    const ob = opBreakdown(attempts);
    expect(ob.all.n).toBe(attempts.length);
    expect(ob.div.median).toBeGreaterThan(ob.add.median);
    const slow = slowestFacts(attempts);
    expect(slow.length).toBe(25);
    expect(slow.every((f) => f.seen >= 2)).toBe(true);
    const r = buildReport(attempts, sessions);
    expect(r.split('\n').length).toBeLessThan(400);
    expect(r).toContain('SLOWEST 25 FACTS');
  });
});
