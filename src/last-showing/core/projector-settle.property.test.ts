import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isEaseDone } from './ease';
import {
  CARRIAGE_SETTLE_SECONDS,
  NIGHT_ONE_TRACK,
  carriagePosition,
  clampToTrack,
  createCarriageSettle,
  stepCarriage,
} from './projector-math';

const { min, max } = NIGHT_ONE_TRACK;
const span = max - min;

/** Positions inside and well outside the track (a pointer can be released off the rail). */
const position = fc.double({ min: min - span, max: max + span, noNaN: true });
/** Arbitrary frame deltas from 1 ms to 100 ms (the Game_Loop clamp). */
const deltas = fc.array(fc.double({ min: 0.001, max: 0.1, noNaN: true }), {
  minLength: 1,
  maxLength: 60,
});

describe('projector carriage settle', () => {
  // Feature: the-last-showing, Property 16: Carriage settle never jumps and always finishes in range and in time
  it('release and pointer cancel start at the exact position, stay in range, and rest within 0.25 s', () => {
    fc.assert(
      fc.property(position, deltas, (from, ds) => {
        let state = createCarriageSettle(from, from);
        const start = clampToTrack(from);
        // Starts exactly at the release position, no jump.
        expect(carriagePosition(state)).toBe(start);
        let total = 0;
        for (const d of ds) {
          state = stepCarriage(state, d);
          total += d;
          const p = carriagePosition(state);
          expect(p).toBeGreaterThanOrEqual(min);
          expect(p).toBeLessThanOrEqual(max);
          // Pointer cancel leaves the position where it was.
          expect(p).toBe(start);
          if (total >= CARRIAGE_SETTLE_SECONDS) expect(isEaseDone(state)).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });

  // Feature: the-last-showing, Property 16: Carriage settle never jumps and always finishes in range and in time
  it('a settle toward a target moves continuously, stays in range, and ends on the target within 0.25 s', () => {
    fc.assert(
      fc.property(position, position, deltas, (from, to, ds) => {
        let state = createCarriageSettle(from, to);
        const start = clampToTrack(from);
        const end = clampToTrack(to);
        expect(carriagePosition(state)).toBe(start);
        let prev = start;
        let total = 0;
        for (const d of ds) {
          state = stepCarriage(state, d);
          total += d;
          const p = carriagePosition(state);
          expect(p).toBeGreaterThanOrEqual(min);
          expect(p).toBeLessThanOrEqual(max);
          // Never leaves the interval between start and target, and never moves away from the target.
          expect(p).toBeGreaterThanOrEqual(Math.min(start, end) - 1e-9);
          expect(p).toBeLessThanOrEqual(Math.max(start, end) + 1e-9);
          expect(Math.abs(p - end)).toBeLessThanOrEqual(Math.abs(prev - end) + 1e-9);
          prev = p;
          if (total >= CARRIAGE_SETTLE_SECONDS) {
            expect(isEaseDone(state)).toBe(true);
            expect(p).toBe(end);
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});
