import { describe, expect, it } from 'vitest';
import css from '../styles/tokens.css?raw';
import base from '../styles/base.css?raw';
import { heatLimits, heatStep, printed } from './heatScale';

const token = (n: string) => new RegExp(`--${n}:\\s*(#[0-9a-fA-F]{6})`).exec(css)![1];
const lum = (hex: string) => {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('times-table scale', () => {
  it('steps rise with time and agree with the printed number', () => {
    const l = heatLimits(1580);
    expect(l).toEqual([1.3, 1.7, 2.2, 3]);
    expect([900, 1300, 1700, 2200, 3000].map((ms) => heatStep(ms, l))).toEqual([1, 2, 3, 4, 5]);
    expect(printed(2960)).toBe('3.0');
    expect(heatStep(2960, l)).toBe(5); // prints 3.0, so it takes the 3.0 colour
  });
  it('limits stay distinct for very fast players', () => {
    const l = heatLimits(200);
    expect(new Set(l).size).toBe(4);
    expect([...l].sort((a, b) => a - b)).toEqual(l);
  });
  it('every cell number is at least 4.5:1', () => {
    for (const n of [1, 2, 3]) expect(contrast(token(`heat-${n}`), token('text'))).toBeGreaterThanOrEqual(4.5);
    for (const n of [4, 5]) expect(contrast(token(`heat-${n}`), token('on-orange'))).toBeGreaterThanOrEqual(4.5);
  });
  it('text is at least 4.5:1 and control borders 3:1 on every surface', () => {
    for (const bg of ['bg', 'panel', 'strong']) {
      for (const t of ['text', 'text-2', 'orange', 'data', 'better', 'danger']) expect(contrast(token(t), token(bg)), `${t} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token('border'), token(bg)), `border on ${bg}`).toBeGreaterThanOrEqual(3);
    }
    for (const fill of ['orange', 'orange-hover', 'danger']) expect(contrast(token('on-orange'), token(fill))).toBeGreaterThanOrEqual(4.5);
  });
  it('colours come from the tokens only', () => {
    expect(base).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|gradient\(/i);
  });
});
