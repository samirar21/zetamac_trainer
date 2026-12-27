import { parseFactKey } from '../core/categories';
import type { FocusSpec } from './focus';

const mul = (x: number, y: number) => `${Math.min(x, y)}×${Math.max(x, y)}`;

/** The same fact asked the other way round: 7×8 → 56÷7 and 56÷8. */
function reverses(key: string): string[] {
  const p = parseFactKey(key);
  if (!p) return [];
  const { op, a, b } = p;
  const out: string[] = [];
  if (op === 'mul') {
    for (const d of new Set([a, b])) if (d >= 2 && d <= 12) out.push(`${a * b}÷${d}`);
  } else if (op === 'div') out.push(mul(a, b));
  else if (op === 'add') for (const x of new Set([a, b])) out.push(`${a + b}−${x}`);
  else out.push(`${Math.min(a, b)}+${Math.max(a, b)}`);
  return out;
}

/** Next-door problems, so the answer has to be recalled and not just repeated. Stays inside Classic ranges. */
function neighbours(key: string): string[] {
  const p = parseFactKey(key);
  if (!p) return [];
  const { op, a, b } = p;
  const near = [b - 1, b + 1].filter((x) => x >= 2 && x <= 100);
  if (op === 'mul') {
    const out = near.map((x) => mul(a, x));
    if (b <= 12) out.push(...[a - 1, a + 1].filter((x) => x >= 2 && x <= 12).map((x) => mul(x, b)));
    return out;
  }
  if (op === 'div') return near.map((x) => `${a * x}÷${a}`);
  if (op === 'add') return near.map((x) => `${Math.min(a, x)}+${Math.max(a, x)}`);
  return near.map((x) => `${a + x}−${a}`);
}

export const factName = (key: string) => key.replace(/([+−×÷])/, ' $1 ');

/**
 * A Focus spec for one or more exact problems. About half of the draws are the problems themselves;
 * the rest are their reverses and, for a single problem, its neighbours. Repeating a key raises its share.
 */
export function drillFor(keys: readonly string[]): FocusSpec {
  const targets = [...new Set(keys)];
  const others = [...new Set(targets.flatMap((k) => [...reverses(k), ...(targets.length === 1 ? neighbours(k) : [])]))].filter((k) => !targets.includes(k));
  const share = Math.max(1, Math.ceil(others.length / Math.max(1, targets.length)));
  const pool = targets.flatMap((k) => Array<string>(share).fill(k));
  return { kind: 'facts', keys: [...pool, ...others], name: targets.map(factName).join(', ') };
}
