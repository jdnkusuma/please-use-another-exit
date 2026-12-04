import { describe, expect, it } from 'vitest';
import type { CalendarNight } from './calendar';
import { nightFor, puzzleNumber } from './daily';

const L = '2026-12-04';
const cal: CalendarNight[] = Array.from({ length: 365 }, (_, i) => ({
  night: i + 1,
  date: '',
  boardId: `b${i + 1}`,
  board: '',
  generatorVersion: 'x',
}));

describe('daily lookup', () => {
  it('night 1 is the launch date', () => {
    expect(puzzleNumber(L, L)).toBe(1);
    expect(nightFor(L, cal, L)?.night).toBe(1);
  });
  it('advances one per UTC day, across month and year ends', () => {
    expect(puzzleNumber('2026-12-05', L)).toBe(2);
    expect(puzzleNumber('2027-01-01', L)).toBe(29);
    expect(nightFor('2027-12-03', cal, L)?.night).toBe(365);
  });
  it('before launch opens night 1', () => {
    expect(puzzleNumber('2026-01-01', L)).toBe(1);
    expect(nightFor('2026-12-03', cal, L)?.night).toBe(1);
  });
  it('after the end wraps modulo 365 while the number keeps counting', () => {
    expect(puzzleNumber('2027-12-04', L)).toBe(366);
    expect(nightFor('2027-12-04', cal, L)?.night).toBe(1);
    expect(puzzleNumber('2028-12-03', L)).toBe(731);
    expect(nightFor('2028-12-03', cal, L)?.night).toBe(1);
    expect(puzzleNumber('2030-01-01', L)).toBe(1125);
    expect(nightFor('2030-01-01', cal, L)?.night).toBe(30);
  });
  it('empty calendar gives undefined; bad date throws', () => {
    expect(nightFor(L, [], L)).toBeUndefined();
    expect(() => puzzleNumber('nope', L)).toThrow();
  });
});
