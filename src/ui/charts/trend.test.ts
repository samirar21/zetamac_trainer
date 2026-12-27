import { describe, expect, it } from 'vitest';
import type { TrendPoint } from '../../analytics/dashboard';
import { between, changeText, quietSpot, shapeOf, spread } from './trend';

const points = (scores: number[]): TrendPoint[] => scores.map((score, i) => ({ id: `${i}`, i, t: i, score, avg10: score, best: Math.max(...scores.slice(0, i + 1)), device: 'desktop' }));

describe('score chart', () => {
  it('fits the scores in view, and the next tier when it is within reach', () => {
    const p = points([20, 25, 60, 62]);
    expect(shapeOf(p, 0)).toMatchObject({ lo: 10, hi: 80, from: 0 });
    expect(shapeOf(p, 2)).toMatchObject({ lo: 50, hi: 80, from: 2 });
    expect(shapeOf(points([10, 12]), 0).hi).toBe(20); // 40 is too far away to show
  });
  it('a new range slides: same rounds, only the window moves', () => {
    const p = points([50, 60, 70, 80]);
    const at = between(shapeOf(p, 0), shapeOf(p, 2));
    expect(at(0).from).toBe(0);
    expect(at(0.5)).toMatchObject({ from: 1, score: [50, 60, 70, 80] });
    expect(at(1)).toEqual(shapeOf(p, 2));
  });
  it('new data of another length starts from what was on screen', () => {
    const at = between(shapeOf(points([40, 60]), 0), shapeOf(points([70, 70, 70]), 0));
    expect(at(0).score).toEqual([40, 50, 60]);
    expect(at(1).score).toEqual([70, 70, 70]);
  });
  it('says how a round compares with the one before', () => {
    const p = points([50, 56, 56, 40]);
    expect([0, 1, 2, 3].map((i) => changeText(p, i))).toEqual([
      { text: 'Your first round here', better: false },
      { text: '6 more than the round before', better: true },
      { text: 'Same as the round before', better: false },
      { text: '16 less than the round before', better: false },
    ]);
  });
  it('labels never touch, and avoid the marks', () => {
    const y = spread([{ y: 100 }, { y: 104 }, { y: 110 }, { y: 300 }], 20).map((l) => l.y);
    for (let i = 1; i < y.length; i++) expect(y[i] - y[i - 1]).toBeGreaterThanOrEqual(19.9);
    expect(y[3]).toBe(300);
    const crowdedLeft = Array.from({ length: 10 }, (_, i) => ({ x: i * 10, y: 100 }));
    expect(quietSpot(100, 80, 0, 300, crowdedLeft).end).toBe(true);
  });
});
