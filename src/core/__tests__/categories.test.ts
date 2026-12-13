import { describe, expect, it } from 'vitest';
import { factKey, parseFactKey, tagProblem, bucketOf } from '../categories';

describe('category tagging', () => {
  it('addition: carry / no-carry / cross100 / make-10 / both>50', () => {
    expect(tagProblem({ op: 'add', a: 23, b: 45 })).toEqual(['op:add', 'add:no-carry']);
    const t = tagProblem({ op: 'add', a: 57, b: 63 });
    expect(t).toContain('add:carry');
    expect(t).toContain('add:double-carry');
    expect(t).toContain('add:both>50');
    expect(t).toContain('add:cross100');
    expect(t).toContain('add:ones-make-10');
    expect(tagProblem({ op: 'add', a: 7, b: 48 })).toContain('add:1-digit');
    expect(tagProblem({ op: 'add', a: 100, b: 5 })).not.toContain('add:cross100');
  });

  it('subtraction: borrow is judged on the displayed (a+b) − a', () => {
    // 95 − 37: 5 < 7 → borrow
    expect(tagProblem({ op: 'sub', a: 37, b: 58 })).toContain('sub:borrow');
    // 95 − 32 = 63: no borrow
    expect(tagProblem({ op: 'sub', a: 32, b: 63 })).toContain('sub:no-borrow');
    // 120 − 57 = 63: from round, cross100, both>50, borrow
    const t = tagProblem({ op: 'sub', a: 57, b: 63 });
    expect(t).toEqual(expect.arrayContaining(['sub:borrow', 'sub:from-round', 'sub:cross100', 'sub:both>50']));
  });

  it('multiplication / division are keyed by small factor and bucket', () => {
    expect(tagProblem({ op: 'mul', a: 7, b: 34 })).toEqual(['op:mul', 'mul:×7', 'mul:b21-50', 'mul:×7:b21-50']);
    expect(tagProblem({ op: 'div', a: 12, b: 15 })).toEqual(['op:div', 'div:÷12', 'div:q13-20', 'div:÷12:q13-20']);
    expect(bucketOf(12)).toBe('2-12');
    expect(bucketOf(13)).toBe('13-20');
    expect(bucketOf(100)).toBe('51-100');
    expect(bucketOf(101)).toBe('other');
  });

  it('fact keys collapse commutative duplicates and round-trip', () => {
    expect(factKey({ op: 'mul', a: 8, b: 7 })).toBe('7×8');
    expect(factKey({ op: 'mul', a: 7, b: 8 })).toBe('7×8');
    expect(factKey({ op: 'add', a: 50, b: 12 })).toBe('12+50');
    expect(factKey({ op: 'sub', a: 37, b: 58 })).toBe('95−37');
    expect(factKey({ op: 'div', a: 7, b: 64 })).toBe('448÷7');
    for (const k of ['7×8', '12+50', '95−37', '448÷7']) {
      const p = parseFactKey(k)!;
      expect(factKey(p)).toBe(k);
    }
  });
});
