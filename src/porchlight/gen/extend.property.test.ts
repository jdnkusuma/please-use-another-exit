import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { addDays, extendCalendar, nightsToCover } from './extend';
import { generateCalendar, GENERATOR_VERSION } from './generator';
import type { CalendarNight } from '../data/calendar';

const START = '2030-01-01';
const cache = new Map<number, CalendarNight[]>();
const base = (n: number): CalendarNight[] => {
  let b = cache.get(n);
  if (!b) {
    b = generateCalendar(n).map((g) => ({
      night: g.night, date: addDays(START, g.night - 1),
      boardId: `n${String(g.night).padStart(3, '0')}`, board: g.board, generatorVersion: 'g-old',
    }));
    cache.set(n, b);
  }
  return b;
};
const prefixLen = fc.integer({ min: 5, max: 16 });
const extra = fc.integer({ min: 0, max: 3 });
// Fixed seed and small bases keep this deterministic and fast; the long timeout covers a loaded machine.
const opts = { numRuns: 30, seed: 20261204 };
const T = 60_000;

describe('extendCalendar properties', () => {
  // Feature: porchlight-three-knocks, Property: extension preserves the prefix
  // **Validates: Requirements 21.7**
  it('keeps the first n entries unchanged and appends contiguous, version-stamped nights', () => {
    fc.assert(
      fc.property(prefixLen, extra, (n, k) => {
        const b = base(n);
        const out = extendCalendar(b, k);
        expect(out).toHaveLength(n + k);
        expect(out.slice(0, n)).toEqual(b);
        out.slice(0, n).forEach((e, i) => expect(e).toBe(b[i]));
        out.forEach((e, i) => {
          expect(e.night).toBe(i + 1);
          expect(e.date).toBe(addDays(START, i));
        });
        out.slice(n).forEach((e) => expect(e.generatorVersion).toBe(GENERATOR_VERSION));
      }),
      opts,
    );
  }, T);

  // **Validates: Requirements 21.8**
  it('returns the calendar unchanged for an already-covered end date', () => {
    fc.assert(
      fc.property(prefixLen, fc.integer({ min: 0, max: 15 }), (n, back) => {
        const b = base(n);
        const end = addDays(START, Math.min(back, n - 1));
        expect(nightsToCover(b, end)).toBe(0);
        expect(extendCalendar(b, nightsToCover(b, end))).toEqual(b);
      }),
      opts,
    );
  }, T);

  // **Validates: Requirements 21.8**
  it('extending twice to the same end date equals extending once', () => {
    fc.assert(
      fc.property(prefixLen, extra, (n, k) => {
        const b = base(n);
        const end = addDays(b[n - 1]!.date, k);
        const once = extendCalendar(b, nightsToCover(b, end));
        const twice = extendCalendar(once, nightsToCover(once, end));
        expect(twice).toEqual(once);
      }),
      opts,
    );
  }, T);
});
