import { describe, expect, it } from 'vitest';
import { bestOf } from '../standing';
import { CLASSIC_SETTINGS, cloneSettings } from '../../core/settings';
import { focusLabel, type FocusSpec } from '../../drill/focus';
import type { Session } from '../../core/types';

const round = (score: number, p: Partial<Session> = {}): Session => ({ id: `${score}`, mode: 'classic', device: 'desktop', startedAt: 0, endedAt: 0, durationSec: 120, settings: cloneSettings(CLASSIC_SETTINGS), score, problemCount: score, aborted: false, ...p });
const short = { ...cloneSettings(CLASSIC_SETTINGS), durationSec: 30 };
const sevens: FocusSpec = { kind: 'muldiv', op: 'mul', factors: [7], bMin: 2, bMax: 12 };

describe('Best on the scoreboard', () => {
  const all = [round(40), round(52), round(70, { mode: 'custom' }), round(12, { mode: 'custom', settings: short, durationSec: 30 }), round(90, { mode: 'drill', durationSec: 300 }), round(20, { mode: 'focus', durationSec: 60, label: focusLabel(sevens) })];
  it('belongs to the selected round type', () => {
    expect(bestOf(all, { mode: 'classic' })).toBe(52);
    expect(bestOf(all, { mode: 'custom', settings: short })).toBe(12);
    expect(bestOf(all, { mode: 'drill', durationSec: 300 })).toBe(90);
    expect(bestOf(all, { mode: 'focus', durationSec: 60, focus: sevens })).toBe(20);
  });
  it('is empty when no round like this one was finished', () => {
    expect(bestOf(all, { mode: 'drill', durationSec: 60 })).toBeNull();
    expect(bestOf(all, { mode: 'custom', settings: { ...short, durationSec: 45 } })).toBeNull();
    expect(bestOf([], { mode: 'classic' })).toBeNull();
  });
  it('custom ranges of operations that are off make no difference', () => {
    const add = { ...short, ops: { add: true, sub: false, mul: false, div: false } };
    expect(bestOf([round(9, { mode: 'custom', settings: { ...add, mulA: { min: 3, max: 4 } }, durationSec: 30 })], { mode: 'custom', settings: add })).toBe(9);
  });
});
