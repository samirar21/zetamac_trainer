import type { GameSettings, Op, Range } from './types';

/** Zetamac's default settings. Classic mode always uses exactly these. */
export const CLASSIC_SETTINGS: Readonly<GameSettings> = Object.freeze({
  ops: { add: true, sub: true, mul: true, div: true },
  addA: { min: 2, max: 100 },
  addB: { min: 2, max: 100 },
  mulA: { min: 2, max: 12 },
  mulB: { min: 2, max: 100 },
  durationSec: 120,
});

export const DURATION_PRESETS = [30, 60, 120] as const;

export function cloneSettings(s: GameSettings): GameSettings {
  return {
    ops: { ...s.ops },
    addA: { ...s.addA },
    addB: { ...s.addB },
    mulA: { ...s.mulA },
    mulB: { ...s.mulB },
    durationSec: s.durationSec,
  };
}

export function enabledOps(s: GameSettings): Op[] {
  return (Object.keys(s.ops) as Op[]).filter((o) => s.ops[o]);
}

function fixRange(r: Range, floor: number): Range {
  let min = Math.max(floor, Math.floor(Number.isFinite(r.min) ? r.min : floor));
  let max = Math.max(floor, Math.floor(Number.isFinite(r.max) ? r.max : floor));
  if (min > max) [min, max] = [max, min];
  return { min, max };
}

/** Clamp/repair user-entered settings so the generator can never misbehave. */
export function sanitizeSettings(s: GameSettings): GameSettings {
  const out = cloneSettings(s);
  out.addA = fixRange(out.addA, 0);
  out.addB = fixRange(out.addB, 0);
  // Division by zero must be impossible: the divisor range starts at 1.
  out.mulA = fixRange(out.mulA, 1);
  out.mulB = fixRange(out.mulB, 0);
  out.durationSec = Math.min(MAX_SEC, Math.max(MIN_SEC, Math.round(out.durationSec || 120)));
  if (enabledOps(out).length === 0) out.ops.add = true;
  return out;
}

export const MIN_SEC = 5;
export const MAX_SEC = 3600;
/** Where a problem with the settings is shown. */
export type SettingsField = 'ops' | 'addA' | 'addB' | 'mulA' | 'mulB' | 'durationSec';

function rangeProblem(r: Range, floor: number): string | null {
  if (![r.min, r.max].every(Number.isInteger)) return 'Enter two whole numbers.';
  if (Math.min(r.min, r.max) < floor) return `Use ${floor} or more.`;
  return r.min > r.max ? 'Put the smaller number first.' : null;
}

/**
 * What is wrong with settings as typed, by field. Empty means sanitizeSettings would change nothing the round
 * uses, so it plays exactly what the form shows. Ranges of operations that are off don't matter.
 */
export function settingsProblems(s: GameSettings): Partial<Record<SettingsField, string>> {
  const out: Partial<Record<SettingsField, string>> = {};
  const put = (k: SettingsField, text: string | null) => {
    if (text) out[k] = text;
  };
  if (enabledOps(s).length === 0) out.ops = 'Choose at least one operation.';
  if (s.ops.add || s.ops.sub) {
    put('addA', rangeProblem(s.addA, 0));
    put('addB', rangeProblem(s.addB, 0));
  }
  if (s.ops.mul || s.ops.div) {
    put('mulA', rangeProblem(s.mulA, 1));
    put('mulB', rangeProblem(s.mulB, 0));
  }
  const sec = s.durationSec;
  if (!Number.isInteger(sec) || sec < MIN_SEC || sec > MAX_SEC) out.durationSec = `Enter a length from ${MIN_SEC} to ${MAX_SEC.toLocaleString('en-US')} seconds.`;
  return out;
}

/** Whether two rounds would ask the same things for the same time. Ranges of operations that are off don't matter. */
export function sameRound(a: GameSettings, b: GameSettings): boolean {
  const eq = (x: Range, y: Range) => x.min === y.min && x.max === y.max;
  return (
    a.durationSec === b.durationSec &&
    (Object.keys(a.ops) as Op[]).every((o) => a.ops[o] === b.ops[o]) &&
    (!(a.ops.add || a.ops.sub) || (eq(a.addA, b.addA) && eq(a.addB, b.addB))) &&
    (!(a.ops.mul || a.ops.div) || (eq(a.mulA, b.mulA) && eq(a.mulB, b.mulB)))
  );
}

export function isClassicSettings(s: GameSettings): boolean {
  const c = CLASSIC_SETTINGS;
  const eq = (x: Range, y: Range) => x.min === y.min && x.max === y.max;
  return (
    s.durationSec === c.durationSec &&
    eq(s.addA, c.addA) && eq(s.addB, c.addB) && eq(s.mulA, c.mulA) && eq(s.mulB, c.mulB) &&
    s.ops.add && s.ops.sub && s.ops.mul && s.ops.div
  );
}
