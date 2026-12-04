import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { dayIndex, puzzleNumber, utcDateString, ROTATION_SIZE } from './daily';
import { DAILY_BOARDS } from '../data/boards';

// Feature: porchlight, Property 9: Daily mapping is deterministic and cyclic
// **Validates: Requirements 5.1**

const DAY_MS = 86_400_000;
// 1900-01-01 to 2200-01-01 in ms; spans well before and after the epoch.
const instantArb = fc.integer({ min: Date.UTC(1900, 0, 1), max: Date.UTC(2200, 0, 1) }).map((t) => new Date(t));
const dateArb = instantArb.map(utcDateString);
const shift = (date: string, days: number): string =>
  utcDateString(new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS));

describe('Property 9: Daily mapping is deterministic and cyclic', () => {
  it('DAILY_BOARDS.length equals ROTATION_SIZE', () => {
    expect(DAILY_BOARDS.length).toBe(ROTATION_SIZE);
  });

  it('anchors the epoch: 2025-01-01 is index 0 and puzzle 1', () => {
    expect(dayIndex('2025-01-01')).toBe(0);
    expect(puzzleNumber('2025-01-01')).toBe(1);
    expect(dayIndex('2024-12-31')).toBe(6);
  });

  it('dayIndex is an integer in 0..6 and repeatable', () => {
    fc.assert(
      fc.property(dateArb, (d) => {
        const i = dayIndex(d);
        expect(Number.isInteger(i)).toBe(true);
        expect(i).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThan(ROTATION_SIZE);
        expect(dayIndex(d)).toBe(i);
      }),
      { numRuns: 200 },
    );
  });

  it('dayIndex(d + 7) = dayIndex(d) and dayIndex(d + 1) = (dayIndex(d) + 1) mod 7', () => {
    fc.assert(
      fc.property(dateArb, (d) => {
        expect(dayIndex(shift(d, 7))).toBe(dayIndex(d));
        expect(dayIndex(shift(d, 1))).toBe((dayIndex(d) + 1) % ROTATION_SIZE);
      }),
      { numRuns: 200 },
    );
  });

  it('depends only on the UTC calendar date, not the time of day', () => {
    fc.assert(
      fc.property(instantArb, fc.integer({ min: 0, max: DAY_MS - 1 }), (t, offset) => {
        const midnight = new Date(Date.parse(`${utcDateString(t)}T00:00:00Z`));
        const sameDay = new Date(midnight.getTime() + offset);
        expect(utcDateString(sameDay)).toBe(utcDateString(midnight));
        expect(dayIndex(utcDateString(sameDay))).toBe(dayIndex(utcDateString(midnight)));
      }),
      { numRuns: 200 },
    );
  });
});
