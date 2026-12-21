import type { FocusSpec } from './focus';

const FEATURE_OF: Record<string, string> = {
  carry: 'carry', 'double-carry': 'doubleCarry', 'both>50': 'bothOver50', cross100: 'cross100',
  'ones-make-10': 'onesMake10', '1-digit': 'oneDigit', borrow: 'borrow', 'from-round': 'fromRound',
};

/**
 * A Focus-mode preset for one or more category keys ("Drill this"). Mul/div keys sharing an op and a
 * range merge into one preset with several factors; add/sub keys merge their features. Null if the keys
 * can't be expressed as one Focus spec.
 */
export function focusPresetFor(keys: readonly string[]): FocusSpec | null {
  const md = keys.map((k) => /^(mul|div):[×÷](\d+):[bq](\d+)-(\d+)$/.exec(k));
  if (md.length && md.every(Boolean)) {
    const [, op, , lo, hi] = md[0]!;
    if (md.some((m) => m![1] !== op || m![3] !== lo || m![4] !== hi)) return null;
    return { kind: 'muldiv', op: op as 'mul' | 'div', factors: md.map((m) => +m![2]), bMin: +lo, bMax: +hi };
  }
  const as = keys.map((k) => /^(add|sub):(.+)$/.exec(k));
  if (as.length && as.every((m) => m && FEATURE_OF[m[2]])) {
    const op = as[0]![1] as 'add' | 'sub';
    if (as.some((m) => m![1] !== op)) return null;
    return { kind: 'addsub', op, features: as.map((m) => FEATURE_OF[m![2]]) };
  }
  return null;
}

const KEY = 'zt.focusPreset';
export function stashFocusPreset(p: FocusSpec): void {
  sessionStorage.setItem(KEY, JSON.stringify(p));
}
export function takeFocusPreset(): FocusSpec | null {
  const raw = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  try {
    return raw ? (JSON.parse(raw) as FocusSpec) : null;
  } catch {
    return null;
  }
}
