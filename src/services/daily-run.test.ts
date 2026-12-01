import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { getPuzzleIndexForTimestamp } from './daily-run';

// Feature: please-use-another-exit, Property 7: DailyRunService index always in bounds
describe('DailyRunService — Property 7: index always in bounds', () => {
  it(
    'getPuzzleIndexForTimestamp returns an index in [0, length) for any non-negative timestamp and length ≥ 1',
    () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0 }),          // ts: non-negative integer
          fc.integer({ min: 1, max: 100 }), // length: ≥ 1
          (ts, length) => {
            const index = getPuzzleIndexForTimestamp(ts, length);
            return index >= 0 && index < length;
          },
        ),
        { numRuns: 100 },
      );
    },
  );
});

// Unit test: same UTC calendar day always maps to the same run index
describe('DailyRunService — same-day consistency', () => {
  it('two calls with timestamps in the same UTC calendar day return the same index', () => {
    // Pick a fixed UTC day: 2024-01-15 (arbitrary, deterministic)
    const dayStartMs = Date.UTC(2024, 0, 15, 0, 0, 0, 0);   // 00:00:00.000 UTC
    const midDayMs   = Date.UTC(2024, 0, 15, 12, 0, 0, 0);  // 12:00:00.000 UTC
    const endOfDayMs = Date.UTC(2024, 0, 15, 23, 59, 59, 999); // 23:59:59.999 UTC

    const length = 7;

    const indexAtStart  = getPuzzleIndexForTimestamp(dayStartMs,  length);
    const indexAtMidday = getPuzzleIndexForTimestamp(midDayMs,    length);
    const indexAtEnd    = getPuzzleIndexForTimestamp(endOfDayMs,  length);

    expect(indexAtMidday).toBe(indexAtStart);
    expect(indexAtEnd).toBe(indexAtStart);
  });

  it('two calls with timestamps in different UTC calendar days may differ', () => {
    const day1Ms = Date.UTC(2024, 0, 15, 12, 0, 0, 0);
    const day2Ms = Date.UTC(2024, 0, 16, 12, 0, 0, 0);

    // With a manifest length of 1 they're forced equal, so use length > 1
    const length = 30;

    const indexDay1 = getPuzzleIndexForTimestamp(day1Ms, length);
    const indexDay2 = getPuzzleIndexForTimestamp(day2Ms, length);

    // Adjacent days must produce consecutive indices (the formula is floor(ts/86_400_000) % length)
    const dayNumberDay1 = Math.floor(day1Ms / 86_400_000);
    const dayNumberDay2 = Math.floor(day2Ms / 86_400_000);

    expect(indexDay1).toBe(dayNumberDay1 % length);
    expect(indexDay2).toBe(dayNumberDay2 % length);
    // They must differ when the day numbers are different and length > 1
    expect(indexDay1).not.toBe(indexDay2);
  });
});
