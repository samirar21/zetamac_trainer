import { CLASSIC_SETTINGS } from '../core/settings';
import type { GameSettings } from '../core/types';
import type { Pair } from '../analytics/classicDist';

/**
 * How many digits the widest problem and the widest answer of a round can have. The game reserves that
 * width before the first problem, so nothing moves when a problem gets longer or shorter.
 */
export interface Shape {
  problem: number;
  answer: number;
}
const d = (n: number) => String(Math.max(0, Math.floor(n))).length;
const widest = (list: Shape[]): Shape => ({ problem: Math.max(...list.map((s) => s.problem)), answer: Math.max(...list.map((s) => s.answer)) });

function ofPair(op: Pair['op'], a: number, b: number): Shape {
  if (op === 'add') return { problem: d(a) + d(b), answer: d(a + b) };
  if (op === 'sub') return { problem: d(a + b) + d(a), answer: d(b) };
  if (op === 'mul') return { problem: d(a) + d(b), answer: d(a * b) };
  return { problem: d(a * b) + d(a), answer: d(b) };
}

function ofSettings(s: GameSettings): Shape[] {
  return (['add', 'sub', 'mul', 'div'] as const).filter((op) => s.ops[op]).map((op) => (op === 'add' || op === 'sub' ? ofPair(op, s.addA.max, s.addB.max) : ofPair(op, s.mulA.max, s.mulB.max)));
}

export const CLASSIC_SHAPE = widest(ofSettings(CLASSIC_SETTINGS));
/** Never narrower than Classic, so the layout is the same in every ordinary round. */
export const shapeOfSettings = (s: GameSettings): Shape => widest([CLASSIC_SHAPE, ...ofSettings(s)]);
export const shapeOfPool = (pool: readonly Pair[]): Shape => pool.reduce<Shape>((w, p) => widest([w, ofPair(p.op, p.a, p.b)]), CLASSIC_SHAPE);
