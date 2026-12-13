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
  out.durationSec = Math.min(3600, Math.max(5, Math.round(out.durationSec || 120)));
  if (enabledOps(out).length === 0) out.ops.add = true;
  return out;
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
