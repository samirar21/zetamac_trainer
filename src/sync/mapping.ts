import type { Attempt, Session } from '../core/types';

/** Postgres row shapes (snake_case; `left`/`right` are reserved words in SQL). */
export interface SessionDbRow {
  id: string;
  mode: string;
  device: string;
  started_at: string;
  ended_at: string;
  duration_sec: number;
  settings: unknown;
  score: number;
  problem_count: number;
  aborted: boolean;
  label: string | null;
  inserted_at?: string;
}

export interface AttemptDbRow {
  id: string;
  session_id: string;
  seq: number;
  mode: string;
  device: string;
  ts: string;
  op: string;
  a: number;
  b: number;
  left_operand: number;
  right_operand: number;
  answer: number;
  time_to_first_key_ms: number | null;
  time_to_correct_ms: number | null;
  elapsed_ms: number;
  keystrokes: number;
  backspaces: number;
  wrong_prefix_events: number;
  finished: boolean;
  is_review: boolean;
  inserted_at?: string;
}

/**
 * The id of an account's own copy of a row that another account already has. Always the same for the same two ids,
 * so importing a backup twice, or on two devices, doesn't make two copies. Mixes in the account's id digit by digit,
 * except for the two that say what kind of UUID it is.
 */
export function ownId(id: string, userId: string): string {
  return id.replace(/[0-9a-f]/gi, (c, i: number) => (i === 14 || i === 19 ? c : (parseInt(c, 16) ^ parseInt(userId[i], 16)).toString(16)));
}

const iso = (t: number) => new Date(t).toISOString();
const ms = (s: string) => Date.parse(s);

export function sessionToDb(s: Session): SessionDbRow {
  return {
    id: s.id,
    mode: s.mode,
    device: s.device,
    started_at: iso(s.startedAt),
    ended_at: iso(s.endedAt),
    duration_sec: s.durationSec,
    settings: s.settings,
    score: s.score,
    problem_count: s.problemCount,
    aborted: s.aborted,
    label: s.label ?? null,
  };
}

export function sessionFromDb(r: SessionDbRow): Session {
  return {
    id: r.id,
    mode: r.mode as Session['mode'],
    device: r.device as Session['device'],
    startedAt: ms(r.started_at),
    endedAt: ms(r.ended_at),
    durationSec: r.duration_sec,
    settings: r.settings as Session['settings'],
    score: r.score,
    problemCount: r.problem_count,
    aborted: r.aborted,
    ...(r.label ? { label: r.label } : {}),
  };
}

export function attemptToDb(a: Attempt): AttemptDbRow {
  return {
    id: a.id,
    session_id: a.sessionId,
    seq: a.seq,
    mode: a.mode,
    device: a.device,
    ts: iso(a.ts),
    op: a.op,
    a: a.a,
    b: a.b,
    left_operand: a.left,
    right_operand: a.right,
    answer: a.answer,
    time_to_first_key_ms: a.timeToFirstKeyMs,
    time_to_correct_ms: a.timeToCorrectMs,
    elapsed_ms: a.elapsedMs,
    keystrokes: a.keystrokes,
    backspaces: a.backspaces,
    wrong_prefix_events: a.wrongPrefixEvents,
    finished: a.finished,
    is_review: a.isReview ?? false,
  };
}

export function attemptFromDb(r: AttemptDbRow): Attempt {
  const a: Attempt = {
    id: r.id,
    sessionId: r.session_id,
    seq: r.seq,
    mode: r.mode as Attempt['mode'],
    device: r.device as Attempt['device'],
    ts: ms(r.ts),
    op: r.op as Attempt['op'],
    a: r.a,
    b: r.b,
    left: r.left_operand,
    right: r.right_operand,
    answer: r.answer,
    timeToFirstKeyMs: r.time_to_first_key_ms,
    timeToCorrectMs: r.time_to_correct_ms,
    elapsedMs: r.elapsed_ms,
    keystrokes: r.keystrokes,
    backspaces: r.backspaces,
    wrongPrefixEvents: r.wrong_prefix_events,
    finished: r.finished,
  };
  if (r.is_review) a.isReview = true;
  return a;
}
