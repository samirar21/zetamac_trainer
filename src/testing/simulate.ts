import { generateProblem } from '../core/generator';
import { type Rng, seededRng } from '../core/rng';
import { CLASSIC_SETTINGS } from '../core/settings';
import { subFeatures } from '../core/categories';
import type { Attempt, DeviceType, Problem, Session } from '../core/types';

/** Synthetic player for tests and the dev seeding helper. Slow on ×7/×8 (and ÷7/÷8) and on borrow subtraction. */
export interface PlayerModel {
  baseMs: number;
  slowFactors: number[];
  slowFactorMult: number;
  borrowMult: number;
  errorRate: number;
}

export const DEFAULT_PLAYER: PlayerModel = {
  baseMs: 1400,
  slowFactors: [7, 8],
  slowFactorMult: 2.2,
  borrowMult: 1.6,
  errorRate: 0.05,
};

export function solveMs(p: Problem, m: PlayerModel, rng: Rng): number {
  let t = m.baseMs;
  if (p.op === 'mul' || p.op === 'div') {
    t *= p.op === 'div' ? 1.3 : 1.15;
    if (m.slowFactors.includes(p.a)) t *= m.slowFactorMult;
    if (p.b > 12) t *= 1.25;
  } else if (p.op === 'sub' && subFeatures.borrow(p.a, p.b)) t *= m.borrowMult;
  // log-normal-ish noise
  const noise = Math.exp((rng() + rng() + rng() - 1.5) * 0.35);
  return Math.round(t * noise);
}

export function simulateSessions(count: number, opts: { seed?: number; device?: DeviceType; start?: number; model?: PlayerModel } = {}): {
  sessions: Session[];
  attempts: Attempt[];
} {
  const rng = seededRng(opts.seed ?? 1);
  const m = opts.model ?? DEFAULT_PLAYER;
  const device = opts.device ?? 'desktop';
  const sessions: Session[] = [];
  const attempts: Attempt[] = [];
  let t0 = opts.start ?? Date.UTC(2026, 9, 1);
  for (let s = 0; s < count; s++) {
    // gradual improvement over sessions
    const model = { ...m, baseMs: m.baseMs * (1 - 0.25 * (s / Math.max(1, count))) };
    const id = `sess-${opts.seed ?? 1}-${s}`;
    let elapsed = 0;
    let seq = 0;
    let score = 0;
    const limit = 120_000;
    while (elapsed < limit) {
      const p = generateProblem(CLASSIC_SETTINGS, rng);
      const solve = solveMs(p, model, rng);
      const err = rng() < model.errorRate;
      const finished = elapsed + solve <= limit;
      const dur = finished ? solve : limit - elapsed;
      const len = String(p.answer).length;
      attempts.push({
        id: `${id}-${seq}`,
        sessionId: id,
        seq,
        mode: 'classic',
        device,
        ts: t0 + elapsed,
        op: p.op,
        a: p.a,
        b: p.b,
        left: p.left,
        right: p.right,
        answer: p.answer,
        timeToFirstKeyMs: Math.min(dur, Math.round(solve * 0.6)),
        timeToCorrectMs: finished ? solve : null,
        elapsedMs: dur,
        keystrokes: len + (err ? 2 : 0),
        backspaces: err ? 1 : 0,
        wrongPrefixEvents: err ? 1 : 0,
        finished,
      });
      seq++;
      elapsed += dur;
      if (finished) score++;
    }
    sessions.push({
      id, mode: 'classic', device, startedAt: t0, endedAt: t0 + limit, durationSec: 120,
      settings: CLASSIC_SETTINGS, score, problemCount: seq, aborted: false,
    });
    t0 += 6 * 3600_000;
  }
  return { sessions, attempts };
}
