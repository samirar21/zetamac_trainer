import { describe, expect, it } from 'vitest';
import { attemptFromCsv, parseCsv, sessionFromCsv, toCsv } from '../exportImport';
import { attemptFromDb, attemptToDb, sessionFromDb, sessionToDb } from '../../sync/mapping';
import { simulateSessions } from '../../testing/simulate';
import type { Attempt, Session } from '../../core/types';

const { attempts, sessions } = simulateSessions(2, { seed: 11 });

describe('CSV round-trip', () => {
  it('attempts and sessions survive export → import', () => {
    const cols = Object.keys(attempts[0]) as (keyof Attempt)[];
    const back = parseCsv(toCsv(attempts, cols)).map(attemptFromCsv);
    expect(back).toEqual(attempts);
    const scols: (keyof Session)[] = ['id', 'mode', 'device', 'startedAt', 'endedAt', 'durationSec', 'score', 'problemCount', 'aborted', 'label', 'settings'];
    const sback = parseCsv(toCsv(sessions, scols)).map(sessionFromCsv);
    expect(sback).toEqual(sessions);
  });

  it('quotes cells with commas, quotes and newlines', () => {
    const rows = [{ a: 'x,"y"\nz', b: 1 }];
    expect(parseCsv(toCsv(rows, ['a', 'b']))).toEqual([{ a: 'x,"y"\nz', b: '1' }]);
  });
});

describe('Supabase row mapping', () => {
  it('round-trips attempts and sessions', () => {
    for (const a of attempts.slice(0, 50)) expect(attemptFromDb(attemptToDb(a))).toEqual(a);
    for (const s of sessions) expect(sessionFromDb(sessionToDb(s))).toEqual(s);
  });
});
