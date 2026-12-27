import { addFeatures, factKey, parseFactKey, subFeatures } from '../core/categories';
import { CLASSIC_SETTINGS } from '../core/settings';
import type { Op } from '../core/types';
import type { Pair } from '../analytics/classicDist';

/** A user-chosen focus area. */
export type FocusSpec =
  | { kind: 'muldiv'; op: 'mul' | 'div'; factors: number[]; bMin: number; bMax: number }
  | { kind: 'addsub'; op: 'add' | 'sub'; features: string[] }
  | { kind: 'facts'; keys: string[]; /** What to call it, e.g. "7 × 8". */ name?: string };

export const ADD_FEATURES: { key: keyof typeof addFeatures; label: string }[] = [
  { key: 'carry', label: 'carry' },
  { key: 'doubleCarry', label: 'double carry' },
  { key: 'bothOver50', label: 'both > 50' },
  { key: 'cross100', label: 'answer crosses 100' },
  { key: 'onesMake10', label: 'ones sum to 10' },
  { key: 'oneDigit', label: '1-digit operand' },
];

/** Types a drill can be started on from elsewhere, not offered as a choice under Focus. */
const MORE_LABELS: Record<string, string> = { noCarry: 'no carry', noBorrow: 'no borrow' };

export const SUB_FEATURES: { key: keyof typeof subFeatures; label: string }[] = [
  { key: 'borrow', label: 'borrow' },
  { key: 'bothOver50', label: 'subtrahend & result > 50' },
  { key: 'cross100', label: 'from ≥100 to below 100' },
  { key: 'fromRound', label: 'from a round number' },
  { key: 'oneDigit', label: '1-digit operand' },
];

/** The label stored with a Focus round. */
export const focusLabel = (spec: FocusSpec) => `focus: ${describeFocus(spec)}`;

/** All (op, a, b) pairs matching a spec, within Classic ranges. */
export function focusPool(spec: FocusSpec): Pair[] {
  const out: Pair[] = [];
  if (spec.kind === 'facts') {
    for (const k of spec.keys) {
      const p = parseFactKey(k);
      if (p) out.push(p);
    }
    return out;
  }
  if (spec.kind === 'muldiv') {
    const lo = Math.max(0, Math.min(spec.bMin, spec.bMax));
    const hi = Math.max(spec.bMin, spec.bMax);
    for (const a of spec.factors) for (let b = lo; b <= hi; b++) out.push({ op: spec.op, a, b });
    return out;
  }
  const s = CLASSIC_SETTINGS;
  const feats = spec.op === 'add' ? addFeatures : subFeatures;
  const preds = spec.features
    .map((f) => (feats as Record<string, (a: number, b: number) => boolean>)[f])
    .filter(Boolean);
  for (let a = s.addA.min; a <= s.addA.max; a++) {
    for (let b = s.addB.min; b <= s.addB.max; b++) {
      if (preds.every((p) => p(a, b))) out.push({ op: spec.op, a, b });
    }
  }
  return out;
}

export function describeFocus(spec: FocusSpec): string {
  if (spec.kind === 'facts') return spec.name ?? `${spec.keys.length} specific facts`;
  if (spec.kind === 'muldiv') {
    const sym = spec.op === 'mul' ? '×' : '÷';
    const f = [...spec.factors].sort((x, y) => x - y).map((x) => sym + x).join(' ');
    return `${f} with ${spec.op === 'mul' ? 'other factor' : 'quotient'} ${spec.bMin}–${spec.bMax}`;
  }
  const list = spec.op === 'add' ? ADD_FEATURES : SUB_FEATURES;
  const names = spec.features.map((f) => list.find((x) => x.key === f)?.label ?? MORE_LABELS[f] ?? f);
  return `${spec.op === 'add' ? 'Addition' : 'Subtraction'}${names.length ? ': ' + names.join(' + ') : ' (all)'}`;
}

export function poolOps(pool: Pair[]): Set<Op> {
  return new Set(pool.map((p) => p.op));
}

export function poolFactKeys(pool: Pair[]): Set<string> {
  return new Set(pool.map(factKey));
}
