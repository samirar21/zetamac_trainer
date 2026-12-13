import { describe, expect, it } from 'vitest';
import { generateProblem, makeProblem } from '../generator';
import { CLASSIC_SETTINGS, cloneSettings } from '../settings';
import { seededRng } from '../rng';
import type { Op } from '../types';

const N = 200_000;

describe('Classic generator matches Zetamac default ranges', () => {
  const rng = seededRng(42);
  const problems = Array.from({ length: N }, () => generateProblem(CLASSIC_SETTINGS, rng));

  it('picks each operation uniformly (~25% each)', () => {
    const counts: Record<Op, number> = { add: 0, sub: 0, mul: 0, div: 0 };
    for (const p of problems) counts[p.op]++;
    for (const op of Object.keys(counts) as Op[]) {
      expect(counts[op] / N).toBeGreaterThan(0.24);
      expect(counts[op] / N).toBeLessThan(0.26);
    }
  });

  it('keeps operands inside ranges and covers every value', () => {
    const addA = new Set<number>(), addB = new Set<number>(), mulA = new Set<number>(), mulB = new Set<number>();
    for (const p of problems) {
      if (p.op === 'add' || p.op === 'sub') {
        expect(p.a).toBeGreaterThanOrEqual(2); expect(p.a).toBeLessThanOrEqual(100);
        expect(p.b).toBeGreaterThanOrEqual(2); expect(p.b).toBeLessThanOrEqual(100);
        addA.add(p.a); addB.add(p.b);
      } else {
        expect(p.a).toBeGreaterThanOrEqual(2); expect(p.a).toBeLessThanOrEqual(12);
        expect(p.b).toBeGreaterThanOrEqual(2); expect(p.b).toBeLessThanOrEqual(100);
        mulA.add(p.a); mulB.add(p.b);
      }
    }
    expect(addA.size).toBe(99); expect(addB.size).toBe(99);
    expect(mulA.size).toBe(11); expect(mulB.size).toBe(99);
  });

  it('draws the small multiplication factor uniformly (chi-square)', () => {
    const counts = new Map<number, number>();
    const muls = problems.filter((p) => p.op === 'mul' || p.op === 'div');
    for (const p of muls) counts.set(p.a, (counts.get(p.a) ?? 0) + 1);
    const expected = muls.length / 11;
    let chi = 0;
    for (const c of counts.values()) chi += (c - expected) ** 2 / expected;
    // df=10, p=0.001 critical value ≈ 29.6
    expect(chi).toBeLessThan(29.6);
  });

  it('randomizes operand order for + and × only', () => {
    const add = problems.filter((p) => p.op === 'add');
    const mul = problems.filter((p) => p.op === 'mul');
    const addSwapped = add.filter((p) => p.left !== p.a).length / add.length;
    const mulSwapped = mul.filter((p) => p.left !== p.a).length / mul.length;
    // swap is only observable when a !== b; ~49% of add, ~49% of mul
    expect(addSwapped).toBeGreaterThan(0.45); expect(addSwapped).toBeLessThan(0.52);
    expect(mulSwapped).toBeGreaterThan(0.45); expect(mulSwapped).toBeLessThan(0.52);
    for (const p of problems.filter((q) => q.op === 'sub' || q.op === 'div')) {
      expect(p.right).toBe(p.a);
    }
  });

  it('respects custom settings and disabled ops', () => {
    const s = cloneSettings(CLASSIC_SETTINGS);
    s.ops = { add: false, sub: false, mul: true, div: false };
    s.mulA = { min: 7, max: 8 };
    s.mulB = { min: 13, max: 50 };
    const r = seededRng(1);
    for (let i = 0; i < 2000; i++) {
      const p = generateProblem(s, r);
      expect(p.op).toBe('mul');
      expect([7, 8]).toContain(p.a);
      expect(p.b).toBeGreaterThanOrEqual(13);
      expect(p.b).toBeLessThanOrEqual(50);
    }
  });
});

describe('reverse operations are correct', () => {
  const rng = seededRng(7);
  it('every generated problem evaluates to its answer', () => {
    for (let i = 0; i < 50_000; i++) {
      const p = generateProblem(CLASSIC_SETTINGS, rng);
      const v =
        p.op === 'add' ? p.left + p.right :
        p.op === 'sub' ? p.left - p.right :
        p.op === 'mul' ? p.left * p.right : p.left / p.right;
      expect(v).toBe(p.answer);
      expect(Number.isInteger(p.answer)).toBe(true);
      expect(p.answer).toBeGreaterThanOrEqual(0);
    }
  });

  it('subtraction is addition in reverse: (a+b) − a = b', () => {
    const p = makeProblem('sub', 37, 58, rng);
    expect(p).toMatchObject({ left: 95, right: 37, answer: 58 });
  });

  it('division is multiplication in reverse: (a×b) ÷ a = b', () => {
    const p = makeProblem('div', 7, 64, rng);
    expect(p).toMatchObject({ left: 448, right: 7, answer: 64 });
  });
});
