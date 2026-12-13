import type { Attempt, Session } from '../core/types';
import { OPS } from '../core/types';
import { db, type ReviewRow } from '../logging/db';

export interface Backup {
  app: 'zetamac-trainer';
  version: 1;
  exportedAt: string;
  sessions: Session[];
  attempts: Attempt[];
  reviews: ReviewRow[];
}

function strip<T extends { synced?: unknown }>(r: T): Omit<T, 'synced'> {
  const { synced: _s, ...rest } = r;
  void _s;
  return rest;
}

export async function buildBackup(): Promise<Backup> {
  const [sessions, attempts, reviews] = await Promise.all([db.sessions.toArray(), db.attempts.orderBy('ts').toArray(), db.reviews.toArray()]);
  return {
    app: 'zetamac-trainer',
    version: 1,
    exportedAt: new Date().toISOString(),
    sessions: sessions.map(strip),
    attempts: attempts.map(strip),
    reviews,
  };
}

const ATTEMPT_COLS: (keyof Attempt)[] = [
  'id', 'sessionId', 'seq', 'mode', 'device', 'ts', 'op', 'a', 'b', 'left', 'right', 'answer',
  'timeToFirstKeyMs', 'timeToCorrectMs', 'elapsedMs', 'keystrokes', 'backspaces', 'wrongPrefixEvents', 'finished', 'isReview',
];
const SESSION_COLS: (keyof Session)[] = ['id', 'mode', 'device', 'startedAt', 'endedAt', 'durationSec', 'score', 'problemCount', 'aborted', 'label', 'settings'];

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv<T>(rows: readonly T[], cols: (keyof T)[]): string {
  const out = [cols.join(',')];
  for (const r of rows) out.push(cols.map((c) => csvCell(r[c])).join(','));
  return out.join('\n');
}

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') row.push(cell), (cell = '');
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) row.push(cell), rows.push(row);
  const [head, ...body] = rows;
  if (!head) return [];
  return body.filter((r) => r.length > 1 || r[0] !== '').map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

export async function attemptsCsv(): Promise<string> {
  return toCsv((await db.attempts.orderBy('ts').toArray()).map(strip) as Attempt[], ATTEMPT_COLS);
}

export async function sessionsCsv(): Promise<string> {
  return toCsv((await db.sessions.orderBy('startedAt').toArray()).map(strip) as Session[], SESSION_COLS);
}

const num = (s: string) => (s === '' ? null : Number(s));
const bool = (s: string) => s === 'true';

export function attemptFromCsv(r: Record<string, string>): Attempt | null {
  if (!r.id || !OPS.includes(r.op as Attempt['op'])) return null;
  const a: Attempt = {
    id: r.id,
    sessionId: r.sessionId,
    seq: Number(r.seq),
    mode: r.mode as Attempt['mode'],
    device: r.device as Attempt['device'],
    ts: Number(r.ts),
    op: r.op as Attempt['op'],
    a: Number(r.a),
    b: Number(r.b),
    left: Number(r.left),
    right: Number(r.right),
    answer: Number(r.answer),
    timeToFirstKeyMs: num(r.timeToFirstKeyMs),
    timeToCorrectMs: num(r.timeToCorrectMs),
    elapsedMs: Number(r.elapsedMs),
    keystrokes: Number(r.keystrokes),
    backspaces: Number(r.backspaces),
    wrongPrefixEvents: Number(r.wrongPrefixEvents),
    finished: bool(r.finished),
  };
  if (bool(r.isReview)) a.isReview = true;
  return a;
}

export function sessionFromCsv(r: Record<string, string>): Session | null {
  if (!r.id || !r.settings) return null;
  return {
    id: r.id,
    mode: r.mode as Session['mode'],
    device: r.device as Session['device'],
    startedAt: Number(r.startedAt),
    endedAt: Number(r.endedAt),
    durationSec: Number(r.durationSec),
    score: Number(r.score),
    problemCount: Number(r.problemCount),
    aborted: bool(r.aborted),
    ...(r.label ? { label: r.label } : {}),
    settings: JSON.parse(r.settings),
  };
}

function isAttempt(x: unknown): x is Attempt {
  const a = x as Attempt;
  return !!a && typeof a.id === 'string' && OPS.includes(a.op) && typeof a.ts === 'number';
}
function isSession(x: unknown): x is Session {
  const s = x as Session;
  return !!s && typeof s.id === 'string' && typeof s.score === 'number' && typeof s.startedAt === 'number';
}

/** Import JSON backup or CSV (attempts or sessions — detected by header). Existing ids are kept, new ones added. */
export async function importFile(name: string, text: string): Promise<{ attempts: number; sessions: number }> {
  let attempts: Attempt[] = [];
  let sessions: Session[] = [];
  let reviews: ReviewRow[] = [];
  if (name.toLowerCase().endsWith('.json') || text.trimStart().startsWith('{')) {
    const data = JSON.parse(text) as Partial<Backup>;
    attempts = (data.attempts ?? []).filter(isAttempt);
    sessions = (data.sessions ?? []).filter(isSession);
    reviews = (data.reviews ?? []).filter((r) => r && typeof r.key === 'string');
  } else {
    const rows = parseCsv(text);
    if (rows.length && 'answer' in rows[0]) attempts = rows.map(attemptFromCsv).filter((x): x is Attempt => !!x);
    else if (rows.length && 'score' in rows[0]) sessions = rows.map(sessionFromCsv).filter((x): x is Session => !!x);
  }
  const existingA = new Set(await db.attempts.toCollection().primaryKeys());
  const existingS = new Set(await db.sessions.toCollection().primaryKeys());
  const newA = attempts.filter((a) => !existingA.has(a.id)).map((a) => ({ ...a, synced: 0 as const }));
  const newS = sessions.filter((s) => !existingS.has(s.id)).map((s) => ({ ...s, synced: 0 as const }));
  await db.transaction('rw', db.attempts, db.sessions, db.reviews, async () => {
    await db.attempts.bulkPut(newA);
    await db.sessions.bulkPut(newS);
    if (reviews.length) await db.reviews.bulkPut(reviews);
  });
  return { attempts: newA.length, sessions: newS.length };
}

export function download(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
