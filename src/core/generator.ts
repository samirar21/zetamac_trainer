import type { GameSettings, Op, Problem } from './types';
import { type Rng, randInt } from './rng';
import { enabledOps } from './settings';

/**
 * Build a problem from generator operands, exactly as Zetamac does:
 *  add: a + b            (operand order randomized)
 *  sub: (a + b) − a = b  (reverse of addition)
 *  mul: a × b            (operand order randomized)
 *  div: (a × b) ÷ a = b  (reverse of multiplication)
 */
export function makeProblem(op: Op, a: number, b: number, rng: Rng): Problem {
  switch (op) {
    case 'add': {
      const swap = rng() < 0.5;
      return { op, a, b, left: swap ? b : a, right: swap ? a : b, answer: a + b };
    }
    case 'sub':
      return { op, a, b, left: a + b, right: a, answer: b };
    case 'mul': {
      const swap = rng() < 0.5;
      return { op, a, b, left: swap ? b : a, right: swap ? a : b, answer: a * b };
    }
    case 'div':
      return { op, a, b, left: a * b, right: a, answer: b };
  }
}

/** Draw generator operands for `op` uniformly within the settings ranges. */
export function drawOperands(op: Op, s: GameSettings, rng: Rng): [number, number] {
  if (op === 'add' || op === 'sub') {
    return [randInt(rng, s.addA.min, s.addA.max), randInt(rng, s.addB.min, s.addB.max)];
  }
  return [randInt(rng, s.mulA.min, s.mulA.max), randInt(rng, s.mulB.min, s.mulB.max)];
}

/** Pick an enabled operation uniformly, then operands uniformly. */
export function generateProblem(s: GameSettings, rng: Rng): Problem {
  const ops = enabledOps(s);
  const op = ops[Math.floor(rng() * ops.length)];
  const [a, b] = drawOperands(op, s, rng);
  return makeProblem(op, a, b, rng);
}

export function problemText(p: Problem): string {
  const sym = p.op === 'add' ? '+' : p.op === 'sub' ? '–' : p.op === 'mul' ? '×' : '÷';
  return `${p.left} ${sym} ${p.right}`;
}

export function sameProblem(x: Problem, y: Problem): boolean {
  return x.op === y.op && x.left === y.left && x.right === y.right;
}
