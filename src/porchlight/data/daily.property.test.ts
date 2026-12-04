import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { puzzleNumber, nightFor } from './daily';
import type { CalendarNight } from './calendar';

const LAUNCH = '2026-01-01';
const DAY_MS = 86_400_000;
const LAUNCH_MS = Date.UTC(2026, 0, 1);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const dateAt = (offset: number) => iso(LAUNCH_MS + offset * DAY_MS);

const CAL: CalendarNight[] = Array.from({ length: 365 }, (_, i) => ({
  night: i + 1,
  date: dateAt(i),
  boardId: `b${i + 1}`,
  board: `board-${i + 1}`,
  generatorVersion: 'test',
}));

const offsetArb = fc.integer({ min: 0, max: 20000 });

describe('Puzzle_Number properties', () => {
  // **Validates: Requirements 20.4**
  it('equals days since launch plus one, and is pure', () => {
    fc.assert(
      fc.property(offsetArb, (k) => {
        const d = dateAt(k);
        expect(puzzleNumber(d, LAUNCH)).toBe(k + 1);
        expect(puzzleNumber(d, LAUNCH)).toBe(puzzleNumber(d, LAUNCH));
      }),
      { numRuns: 200 },
    );
  });

  // **Validates: Requirements 20.4**
  it('increases by exactly 1 per UTC day', () => {
    fc.assert(
      fc.property(offsetArb, (k) => {
        expect(puzzleNumber(dateAt(k + 1), LAUNCH) - puzzleNumber(dateAt(k), LAUNCH)).toBe(1);
      }),
      { numRuns: 200 },
    );
  });

  // **Validates: Requirements 20.5**
  it('is injective on dates on/after launch', () => {
    fc.assert(
      fc.property(offsetArb, offsetArb, (a, b) => {
        fc.pre(a !== b);
        expect(puzzleNumber(dateAt(a), LAUNCH)).not.toBe(puzzleNumber(dateAt(b), LAUNCH));
      }),
      { numRuns: 200 },
    );
  });

  // **Validates: Requirements 20.5**
  it('nightFor maps distinct dates in the Calendar range to distinct nights', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 364 }), fc.integer({ min: 0, max: 364 }), (a, b) => {
        fc.pre(a !== b);
        const na = nightFor(dateAt(a), CAL, LAUNCH)!;
        const nb = nightFor(dateAt(b), CAL, LAUNCH)!;
        expect(na.boardId).not.toBe(nb.boardId);
        expect(na.date).toBe(dateAt(a));
      }),
      { numRuns: 200 },
    );
  });
});
