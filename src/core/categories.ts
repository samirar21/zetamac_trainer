import type { Op, Problem } from './types';

/** Buckets for the large multiplication factor / division quotient (Zetamac range 2–100). */
export const B_BUCKETS = [
  { key: '2-12', min: 2, max: 12 },
  { key: '13-20', min: 13, max: 20 },
  { key: '21-50', min: 21, max: 50 },
  { key: '51-100', min: 51, max: 100 },
] as const;
export type BucketKey = (typeof B_BUCKETS)[number]['key'] | 'other';

export function bucketOf(n: number): BucketKey {
  for (const b of B_BUCKETS) if (n >= b.min && n <= b.max) return b.key;
  return 'other';
}

type ProblemLike = Pick<Problem, 'op' | 'a' | 'b'>;

const ones = (n: number) => n % 10;
const tens = (n: number) => Math.floor(n / 10) % 10;

/** Addition/subtraction feature predicates, all derived from generator operands a, b (sum n = a+b). */
export const addFeatures = {
  carry: (a: number, b: number) => ones(a) + ones(b) >= 10,
  noCarry: (a: number, b: number) => ones(a) + ones(b) < 10,
  doubleCarry: (a: number, b: number) => ones(a) + ones(b) >= 10 && tens(a) + tens(b) + 1 >= 10,
  bothOver50: (a: number, b: number) => a > 50 && b > 50,
  cross100: (a: number, b: number) => a < 100 && b < 100 && a + b >= 100,
  onesMake10: (a: number, b: number) => ones(a) + ones(b) === 10,
  oneDigit: (a: number, b: number) => a < 10 || b < 10,
};

export const subFeatures = {
  /** (a+b) − a: borrow when the minuend's ones digit is smaller than the subtrahend's. */
  borrow: (a: number, b: number) => ones(a + b) < ones(a),
  noBorrow: (a: number, b: number) => ones(a + b) >= ones(a),
  bothOver50: (a: number, b: number) => a > 50 && b > 50,
  /** Minuend ≥ 100, result drops below 100. */
  cross100: (a: number, b: number) => a + b >= 100 && b < 100 && a < 100,
  /** Subtracting from a round number (minuend ends in 0, subtrahend doesn't). */
  fromRound: (a: number, b: number) => ones(a + b) === 0 && ones(a) !== 0,
  oneDigit: (a: number, b: number) => a < 10 || b < 10,
};

/**
 * Category keys a problem belongs to. Keys are stable strings used throughout analytics/drills:
 *   op:add | op:sub | op:mul | op:div
 *   add:carry, add:no-carry, add:double-carry, add:both>50, add:cross100, add:ones-make-10, add:1-digit
 *   sub:borrow, sub:no-borrow, sub:both>50, sub:cross100, sub:from-round, sub:1-digit
 *   mul:×7, mul:b13-20, mul:×7:b13-20
 *   div:÷7, div:q13-20, div:÷7:q13-20
 */
export function tagProblem(p: ProblemLike): string[] {
  const { op, a, b } = p;
  const tags = [`op:${op}`];
  switch (op) {
    case 'add': {
      const f = addFeatures;
      tags.push(f.carry(a, b) ? 'add:carry' : 'add:no-carry');
      if (f.doubleCarry(a, b)) tags.push('add:double-carry');
      if (f.bothOver50(a, b)) tags.push('add:both>50');
      if (f.cross100(a, b)) tags.push('add:cross100');
      if (f.onesMake10(a, b)) tags.push('add:ones-make-10');
      if (f.oneDigit(a, b)) tags.push('add:1-digit');
      break;
    }
    case 'sub': {
      const f = subFeatures;
      tags.push(f.borrow(a, b) ? 'sub:borrow' : 'sub:no-borrow');
      if (f.bothOver50(a, b)) tags.push('sub:both>50');
      if (f.cross100(a, b)) tags.push('sub:cross100');
      if (f.fromRound(a, b)) tags.push('sub:from-round');
      if (f.oneDigit(a, b)) tags.push('sub:1-digit');
      break;
    }
    case 'mul': {
      const bk = bucketOf(b);
      tags.push(`mul:×${a}`, `mul:b${bk}`, `mul:×${a}:b${bk}`);
      break;
    }
    case 'div': {
      const bk = bucketOf(b);
      tags.push(`div:÷${a}`, `div:q${bk}`, `div:÷${a}:q${bk}`);
      break;
    }
  }
  return tags;
}

/** A specific fact, normalized so commutative duplicates collapse (7×8 == 8×7). */
export function factKey(p: ProblemLike): string {
  const { op, a, b } = p;
  switch (op) {
    case 'add':
      return `${Math.min(a, b)}+${Math.max(a, b)}`;
    case 'sub':
      return `${a + b}−${a}`;
    case 'mul':
      return `${Math.min(a, b)}×${Math.max(a, b)}`;
    case 'div':
      return `${a * b}÷${a}`;
  }
}

/** Inverse of factKey: generator operands that reproduce the fact. */
export function parseFactKey(key: string): { op: Op; a: number; b: number } | null {
  let m = /^(\d+)\+(\d+)$/.exec(key);
  if (m) return { op: 'add', a: +m[1], b: +m[2] };
  m = /^(\d+)−(\d+)$/.exec(key);
  if (m) return { op: 'sub', a: +m[2], b: +m[1] - +m[2] };
  m = /^(\d+)×(\d+)$/.exec(key);
  if (m) return { op: 'mul', a: +m[1], b: +m[2] };
  m = /^(\d+)÷(\d+)$/.exec(key);
  if (m && +m[2] !== 0) return { op: 'div', a: +m[2], b: +m[1] / +m[2] };
  return null;
}

const ADD_LABELS: Record<string, string> = {
  'add:carry': '+ with carry',
  'add:no-carry': '+ no carry',
  'add:double-carry': '+ double carry (ones and tens)',
  'add:both>50': '+ both operands > 50',
  'add:cross100': '+ answer crosses 100',
  'add:ones-make-10': '+ ones digits sum to 10',
  'add:1-digit': '+ with a 1-digit operand',
  'sub:borrow': '− with borrow',
  'sub:no-borrow': '− no borrow',
  'sub:both>50': '− subtrahend & result > 50',
  'sub:cross100': '− from ≥100 to below 100',
  'sub:from-round': '− from a round number',
  'sub:1-digit': '− with a 1-digit operand/result',
  'op:add': 'All addition',
  'op:sub': 'All subtraction',
  'op:mul': 'All multiplication',
  'op:div': 'All division',
};

export function categoryLabel(key: string): string {
  if (ADD_LABELS[key]) return ADD_LABELS[key];
  let m = /^mul:×(\d+):b(.+)$/.exec(key);
  if (m) return `×${m[1]} with other factor ${m[2]}`;
  m = /^mul:×(\d+)$/.exec(key);
  if (m) return `×${m[1]} (all)`;
  m = /^mul:b(.+)$/.exec(key);
  if (m) return `× with large factor ${m[1]}`;
  m = /^div:÷(\d+):q(.+)$/.exec(key);
  if (m) return `÷${m[1]} with quotient ${m[2]}`;
  m = /^div:÷(\d+)$/.exec(key);
  if (m) return `÷${m[1]} (all)`;
  m = /^div:q(.+)$/.exec(key);
  if (m) return `÷ with quotient ${m[1]}`;
  return key;
}

/** The op a category key belongs to. */
export function categoryOp(key: string): Op | null {
  const m = /^(?:op:)?(add|sub|mul|div)/.exec(key);
  return m ? (m[1] as Op) : null;
}

/** "Leaf" categories used for drill sampling and the points-left-on-the-table ranking (no op-level rollups). */
export function isLeafCategory(key: string): boolean {
  if (key.startsWith('op:')) return false;
  if (/^mul:×\d+$/.test(key) || /^div:÷\d+$/.test(key)) return false;
  if (/^mul:b/.test(key) || /^div:q/.test(key)) return false;
  return true;
}
