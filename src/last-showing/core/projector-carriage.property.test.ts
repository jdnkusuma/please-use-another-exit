import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  ALIGNMENT_TARGET_MM,
  NIGHT_ONE_TRACK,
  carriageFromPointer,
  type Track,
} from './projector-math';

const trackArb: fc.Arbitrary<Track> = fc
  .tuple(fc.double({ min: -500, max: 500, noNaN: true }), fc.double({ min: 1, max: 500, noNaN: true }))
  .map(([min, len]) => ({ min, max: min + len }));

const pointerArb = fc.double({ min: -2000, max: 2000, noNaN: true });

describe('projector carriage tracks the clamped pointer', () => {
  // Feature: the-last-showing, Property 15: Carriage position always tracks the clamped pointer projection
  it('equals the pointer clamped to any track', () => {
    fc.assert(
      fc.property(trackArb, pointerArb, (track, p) => {
        const c = carriageFromPointer(p, track);
        expect(c).toBe(Math.min(track.max, Math.max(track.min, p)));
        expect(c).toBeGreaterThanOrEqual(track.min);
        expect(c).toBeLessThanOrEqual(track.max);
      }),
      { numRuns: 200 },
    );
  });

  // Feature: the-last-showing, Property 15: Carriage position always tracks the clamped pointer projection
  it('never locks at the aligned position: dragging through and back past it keeps tracking', () => {
    const { min, max } = NIGHT_ONE_TRACK;
    const offset = fc.double({ min: 0, max: 20, noNaN: true });
    fc.assert(
      fc.property(offset, offset, (before, after) => {
        const a = ALIGNMENT_TARGET_MM;
        const sequence = [a - before, a, a + after, a, a - before];
        for (const p of sequence) {
          expect(carriageFromPointer(p)).toBe(Math.min(max, Math.max(min, p)));
        }
      }),
      { numRuns: 200 },
    );
  });

  // Feature: the-last-showing, Property 15: Carriage position always tracks the clamped pointer projection
  it('is monotonic non-decreasing in the pointer value and idempotent', () => {
    fc.assert(
      fc.property(trackArb, pointerArb, pointerArb, (track, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(carriageFromPointer(lo, track)).toBeLessThanOrEqual(carriageFromPointer(hi, track));
        const c = carriageFromPointer(a, track);
        expect(carriageFromPointer(c, track)).toBe(c);
      }),
      { numRuns: 200 },
    );
  });
});
