import { describe, expect, it } from 'vitest';
import { CLASSIC_SETTINGS, cloneSettings, sanitizeSettings, settingsProblems } from '../settings';
import type { GameSettings } from '../types';

const make = (p: Partial<GameSettings>): GameSettings => ({ ...cloneSettings(CLASSIC_SETTINGS), ...p });
const off = { add: false, sub: false, mul: false, div: false };

describe('settingsProblems', () => {
  it('accepts Classic and the shortest and longest rounds', () => {
    for (const s of [CLASSIC_SETTINGS, make({ durationSec: 5 }), make({ durationSec: 3600 })]) expect(settingsProblems(s)).toEqual({});
  });
  it('rejects a round with no operation', () => {
    expect(settingsProblems(make({ ops: off })).ops).toBeTruthy();
  });
  it('rejects lengths the game would have replaced', () => {
    for (const durationSec of [0, -5, 4, 3601, 60.5, NaN]) expect(settingsProblems(make({ durationSec })).durationSec, String(durationSec)).toBeTruthy();
  });
  it('rejects ranges that are empty, fractional, reversed or too small', () => {
    for (const addA of [{ min: NaN, max: 9 }, { min: 1.5, max: 9 }, { min: 9, max: 2 }, { min: -1, max: 9 }]) expect(settingsProblems(make({ addA })).addA).toBeTruthy();
    expect(settingsProblems(make({ mulA: { min: 0, max: 12 } })).mulA).toBeTruthy(); // it would divide by zero
  });
  it('ignores ranges of operations that are off', () => {
    expect(settingsProblems(make({ ops: { ...off, mul: true }, addA: { min: 9, max: 2 } }))).toEqual({});
  });
  it('anything it accepts is played exactly as entered', () => {
    for (const s of [CLASSIC_SETTINGS, make({ durationSec: 77, addA: { min: 0, max: 0 }, ops: { ...off, sub: true } })]) {
      expect(settingsProblems(s)).toEqual({});
      expect(sanitizeSettings(s)).toEqual(s);
    }
  });
});
