import { describe, expect, it } from 'vitest';
import { heatColor, lchAt, oklchToRgb, position } from './heatScale';

describe('heat scale', () => {
  it('is centred on the median and log-symmetric', () => {
    expect(position(1000, 1000)).toBe(0);
    expect(position(1670, 1000)).toBeCloseTo(1);
    expect(position(1000 / 1.67, 1000)).toBeCloseTo(-1);
    expect(position(5000, 1000)).toBe(1);
  });
  it('lightness grows symmetrically with distance (readable in greyscale)', () => {
    expect(lchAt(0.5)[0]).toBeGreaterThan(lchAt(0)[0]);
    expect(lchAt(-0.5)[0]).toBeGreaterThan(lchAt(0)[0]);
    expect(Math.abs(lchAt(0.5)[0] - lchAt(-0.5)[0])).toBeLessThan(0.03);
  });
  it('ends match the --up and --down tokens closely', () => {
    const near = (a: number[], hex: string) => a.every((v, i) => Math.abs(v - parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) < 24);
    expect(near(oklchToRgb(...lchAt(-1)), '#86c8ff')).toBe(true);
    expect(near(oklchToRgb(...lchAt(1)), '#ffb35c')).toBe(true);
  });
  it('cell values always reach 3:1 (they are set as large text)', () => {
    for (let r = 0.5; r <= 2; r += 0.01) expect(heatColor(1000 * r, 1000)!.contrast).toBeGreaterThanOrEqual(3);
  });
  it('picks a legible ink', () => {
    expect(heatColor(1000, 1000)!.ink).toBe('light');
    expect(heatColor(3000, 1000)!.ink).toBe('dark');
    expect(heatColor(NaN, 1000)).toBeNull();
  });
});
