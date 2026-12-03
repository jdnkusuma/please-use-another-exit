import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  COLLAR_DOMAIN,
  COLLAR_KEY_SHIFT_STEP_DEG,
  COLLAR_KEY_STEP_DEG,
  COLLAR_TAP_STEP_DEG,
  KEY_SHIFT_STEP_FRACTION,
  KEY_STEP_FRACTION,
  NIGHT_ONE_TRACK,
  TAP_STEP_FRACTION,
  stepByFixedAmount,
  stepCollarByFixedAmount,
  trackStep,
} from './projector-math';

const NUM_RUNS = 100;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const direction = fc.constantFrom<-1 | 1>(-1, 1);
const trackPos = fc.double({
  min: NIGHT_ONE_TRACK.min,
  max: NIGHT_ONE_TRACK.max,
  noNaN: true,
});
const collarPos = fc.double({ min: COLLAR_DOMAIN.min, max: COLLAR_DOMAIN.max, noNaN: true });

const carriageFractions = [
  { name: 'tap 5%', fraction: TAP_STEP_FRACTION, expected: 0.05 },
  { name: 'key 2%', fraction: KEY_STEP_FRACTION, expected: 0.02 },
  { name: 'Shift+key 10%', fraction: KEY_SHIFT_STEP_FRACTION, expected: 0.1 },
];
const collarSteps = [
  { name: 'tap 6 deg', step: COLLAR_TAP_STEP_DEG, expected: 6 },
  { name: 'key 2 deg', step: COLLAR_KEY_STEP_DEG, expected: 2 },
  { name: 'Shift+key 10 deg', step: COLLAR_KEY_SHIFT_STEP_DEG, expected: 10 },
];

describe('Property 14: fixed-step input moves by exactly its configured step, clamped to range', () => {
  it('configured step constants match the requirements', () => {
    for (const c of carriageFractions) expect(c.fraction).toBe(c.expected);
    for (const c of collarSteps) expect(c.step).toBe(c.expected);
  });

  for (const { name, fraction } of carriageFractions) {
    // Feature: the-last-showing, Property 14: A fixed-step input moves by exactly its configured step, clamped to range
    it(`carriage ${name} moves by the step or clamps to the track`, () => {
      const step = trackStep(NIGHT_ONE_TRACK, fraction);
      fc.assert(
        fc.property(trackPos, direction, (pos, dir) => {
          const next = stepByFixedAmount(pos, step, dir);
          const unclamped = pos + dir * step;
          const expected = clamp(unclamped, NIGHT_ONE_TRACK.min, NIGHT_ONE_TRACK.max);
          expect(next).toBeCloseTo(expected, 9);
          expect(next).toBeGreaterThanOrEqual(NIGHT_ONE_TRACK.min);
          expect(next).toBeLessThanOrEqual(NIGHT_ONE_TRACK.max);
          if (unclamped >= NIGHT_ONE_TRACK.min && unclamped <= NIGHT_ONE_TRACK.max) {
            expect(Math.abs(next - pos)).toBeCloseTo(step, 9);
          }
        }),
        { numRuns: NUM_RUNS },
      );
    });
  }

  for (const { name, step } of collarSteps) {
    // Feature: the-last-showing, Property 14: A fixed-step input moves by exactly its configured step, clamped to range
    it(`collar ${name} moves by the step or clamps to the domain`, () => {
      fc.assert(
        fc.property(collarPos, direction, (angle, dir) => {
          const next = stepCollarByFixedAmount(angle, step, dir);
          const unclamped = angle + dir * step;
          const expected = clamp(unclamped, COLLAR_DOMAIN.min, COLLAR_DOMAIN.max);
          expect(next).toBeCloseTo(expected, 9);
          if (unclamped >= COLLAR_DOMAIN.min && unclamped <= COLLAR_DOMAIN.max) {
            expect(Math.abs(next - angle)).toBeCloseTo(step, 9);
          }
        }),
        { numRuns: NUM_RUNS },
      );
    });
  }
});
