import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ALIGNMENT_TARGET_MM,
  MAX_BLUR_ERROR_DEG,
  NIGHT_ONE_TRACK,
  SHARP_ANGLE_DEG,
  alignmentError,
  blurAmount,
  focusError,
  isAligned,
  isFocused,
} from './projector-math';

const carriage = fc.double({ min: NIGHT_ONE_TRACK.min, max: NIGHT_ONE_TRACK.max, noNaN: true });
const collar = fc.double({ min: 0, max: 360, noNaN: true, maxExcluded: true });

describe('Property 17: alignment and focus indicators are exact threshold functions', () => {
  it('aligned iff alignment error <= 25 mm', () => {
    // Feature: the-last-showing, Property 17: Alignment and focus indicators are exact threshold functions
    fc.assert(
      fc.property(carriage, (pos) => {
        const err = alignmentError(pos, ALIGNMENT_TARGET_MM);
        expect(isAligned(err)).toBe(err <= 25);
      }),
      { numRuns: 200 },
    );
    expect(isAligned(25)).toBe(true);
    expect(isAligned(25.0001)).toBe(false);
  });

  it('focused (sharp and click cue) iff focus error <= 8 degrees', () => {
    // Feature: the-last-showing, Property 17: Alignment and focus indicators are exact threshold functions
    fc.assert(
      fc.property(collar, (angle) => {
        const err = focusError(angle, SHARP_ANGLE_DEG);
        expect(isFocused(err)).toBe(err <= 8);
      }),
      { numRuns: 200 },
    );
    expect(isFocused(8)).toBe(true);
    expect(isFocused(8.0001)).toBe(false);
  });

  it('blur is 0 at zero error, 1 at >= 60 degrees, and monotonic', () => {
    // Feature: the-last-showing, Property 17: Alignment and focus indicators are exact threshold functions
    expect(blurAmount(0)).toBe(0);
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 180, noNaN: true }),
        fc.double({ min: 0, max: 180, noNaN: true }),
        (a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          expect(blurAmount(lo)).toBeLessThanOrEqual(blurAmount(hi));
          expect(blurAmount(hi)).toBeGreaterThanOrEqual(0);
          expect(blurAmount(hi)).toBeLessThanOrEqual(1);
          if (hi >= MAX_BLUR_ERROR_DEG) expect(blurAmount(hi)).toBe(1);
        },
      ),
      { numRuns: 200 },
    );
  });
});
