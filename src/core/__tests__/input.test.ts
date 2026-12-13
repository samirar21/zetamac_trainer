import { describe, expect, it } from 'vitest';
import { InputTracker, isWrongPrefix } from '../input';

describe('isWrongPrefix', () => {
  it('detects digits that cannot lead to the answer', () => {
    expect(isWrongPrefix('5', 63)).toBe(true);
    expect(isWrongPrefix('6', 63)).toBe(false);
    expect(isWrongPrefix('63', 63)).toBe(false);
    expect(isWrongPrefix('64', 63)).toBe(true);
    expect(isWrongPrefix('630', 63)).toBe(true);
    expect(isWrongPrefix('', 63)).toBe(false);
    expect(isWrongPrefix('1', 100)).toBe(false);
    expect(isWrongPrefix('0', 100)).toBe(true);
  });
});

describe('InputTracker', () => {
  it('counts a wrong-prefix event once per excursion off the valid path', () => {
    const t = new InputTracker(63, 0);
    expect(t.digit('5', 100)).toBe(false); // wrong → 1 event
    expect(t.digit('2', 120)).toBe(false); // still wrong, no new event
    t.backspace(150);
    t.backspace(170); // back to valid ''
    expect(t.digit('6', 200)).toBe(false);
    expect(t.digit('4', 220)).toBe(false); // wrong again → 2nd event
    t.backspace(240);
    expect(t.digit('3', 260)).toBe(true);
    expect(t.wrongPrefixEvents).toBe(2);
    expect(t.backspaces).toBe(3);
    expect(t.keystrokes).toBe(8);
    expect(t.firstKeyAt).toBe(100);
  });

  it('clean solve has zero errors', () => {
    const t = new InputTracker(144, 10);
    t.digit('1', 50); t.digit('4', 60);
    expect(t.digit('4', 70)).toBe(true);
    expect(t.wrongPrefixEvents).toBe(0);
    expect(t.backspaces).toBe(0);
    expect(t.keystrokes).toBe(3);
  });
});
