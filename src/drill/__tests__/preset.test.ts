import { describe, expect, it } from 'vitest';
import { focusPresetFor } from '../preset';

describe('focusPresetFor', () => {
  it('folds same-range factors into one drill', () => {
    expect(focusPresetFor(['div:÷7:q51-100', 'div:÷8:q51-100'])).toEqual({ kind: 'muldiv', op: 'div', factors: [7, 8], bMin: 51, bMax: 100 });
  });
  it('turns an addition or subtraction type into its feature', () => {
    expect(focusPresetFor(['sub:borrow'])).toEqual({ kind: 'addsub', op: 'sub', features: ['borrow'] });
  });
});
