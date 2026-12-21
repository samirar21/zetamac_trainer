import type { Opportunity } from './dashboard';

/** One sentence for the result screen, drawn from the player's recent history (never from one run alone). */
export interface Verdict {
  /** e.g. "÷7 and ÷8 with answers 51–100" */
  subject: string;
  /** Verb agreeing with the subject: "cost" (several categories) or "costs" (one). */
  verb: 'cost' | 'costs';
  points: number;
  /** Category keys the subject covers (for a Focus preset). */
  keys: string[];
}

const MULDIV = /^(mul|div):[×÷](\d+):[bq](\d+)-(\d+)$/;
const dash = (s: string) => s.replace(/(\d)-(\d)/g, '$1–$2');

/** Sentence-style names for addition and subtraction categories. */
export const ADDSUB_NAMES: Record<string, string> = {
  'add:carry': 'Addition with a carry',
  'add:no-carry': 'Addition without a carry',
  'add:double-carry': 'Addition with two carries',
  'add:both>50': 'Addition with both numbers over 50',
  'add:cross100': 'Addition that crosses 100',
  'add:ones-make-10': 'Addition where the ones make 10',
  'add:1-digit': 'Addition with a one-digit number',
  'sub:borrow': 'Subtraction with borrowing',
  'sub:no-borrow': 'Subtraction without borrowing',
  'sub:both>50': 'Subtraction with both numbers over 50',
  'sub:cross100': 'Subtraction across 100',
  'sub:from-round': 'Subtraction from a round number',
  'sub:1-digit': 'Subtraction with a one-digit number',
};

/** Short, plain name for any category key, for tables ("÷7, answers 51–100", "Subtraction with borrowing"). */
export function plainLabel(key: string, label: (k: string) => string): string {
  const m = MULDIV.exec(key);
  if (m) return m[1] === 'div' ? `÷${m[2]}, answers ${m[3]}–${m[4]}` : `×${m[2]} with ${m[3]}–${m[4]}`;
  return ADDSUB_NAMES[key] ?? dash(label(key));
}

export function subjectFor(keys: string[], label: (k: string) => string): string {
  const parts = keys.map((k) => MULDIV.exec(k));
  if (keys.length > 1 && parts.every(Boolean)) {
    const [op, , lo, hi] = parts[0]!.slice(1);
    const sym = op === 'mul' ? '×' : '÷';
    const factors = parts.map((p) => `${sym}${p![2]}`);
    const list = factors.length === 2 ? factors.join(' and ') : `${factors.slice(0, -1).join(', ')} and ${factors[factors.length - 1]}`;
    return op === 'div' ? `${list} with answers ${lo}–${hi}` : `${list} with the other factor ${lo}–${hi}`;
  }
  const one = parts[0];
  if (one) {
    const [op, f, lo, hi] = one.slice(1);
    return op === 'div' ? `÷${f} with answers ${lo}–${hi}` : `×${f} with the other factor ${lo}–${hi}`;
  }
  return ADDSUB_NAMES[keys[0]] ?? dash(label(keys[0]));
}

/**
 * Take the biggest opportunity; fold in the next ones when they are the same operation and range
 * with a different factor (÷7 and ÷8, answers 51–100), so the sentence names one drillable thing.
 */
export function buildVerdict(opps: readonly Opportunity[], label: (k: string) => string, minPoints = 0.3): Verdict | null {
  const ranked = opps.filter((o) => o.points >= minPoints);
  if (!ranked.length) return null;
  const top = ranked[0];
  const m = MULDIV.exec(top.key);
  const keys = [top.key];
  let points = top.points;
  if (m) {
    for (const o of ranked.slice(1, 6)) {
      const n = MULDIV.exec(o.key);
      if (n && n[1] === m[1] && n[3] === m[3] && n[4] === m[4] && keys.length < 3 && o.points >= top.points * 0.5) {
        keys.push(o.key);
        points += o.points;
      }
    }
  }
  return { subject: subjectFor(keys, label), verb: keys.length > 1 ? 'cost' : 'costs', points, keys };
}
