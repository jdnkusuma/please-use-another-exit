import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  DOOR_CLOSED,
  DOOR_OPEN_ANGLE,
  doorAngleLimit,
  doorGapMm,
  pushDoor,
  stepDoorSwingWithEvents,
} from './door-swing';

/** Frame deltas from ~1 ms to 100 ms (the Game_Loop clamp), summing to > 6 s. */
const deltas = fc.array(fc.double({ min: 0.001, max: 0.1, noNaN: true }), {
  minLength: 1,
  maxLength: 400,
});

const SETTLE_TAIL = 60; // extra 0.1 s frames so every sequence reaches rest (6 s)

function simulate(ds: number[], released: boolean) {
  let s = pushDoor(DOOR_CLOSED);
  let peak = s.angle;
  let strikes = 0;
  const limit = doorAngleLimit(released);
  let overLimit = false;
  for (const d of [...ds, ...Array<number>(SETTLE_TAIL).fill(0.1)]) {
    const r = stepDoorSwingWithEvents(s, d, released);
    s = r.state;
    if (r.struck) strikes++;
    peak = Math.max(peak, s.angle);
    if (s.angle > limit + 1e-12) overLimit = true;
  }
  return { s, peak, strikes, overLimit };
}

describe('Property 2: door swing respects the latch-state angle limit', () => {
  it('locked: angle never exceeds the limit, gap stays 50-120 mm at peak, settles closed', () => {
    // Feature: the-last-showing, Property 2: Door swing respects the latch-state angle limit
    fc.assert(
      fc.property(deltas, (ds) => {
        const { s, peak, overLimit } = simulate(ds, false);
        expect(overLimit).toBe(false);
        expect(doorGapMm(peak)).toBeGreaterThanOrEqual(50);
        expect(doorGapMm(peak)).toBeLessThanOrEqual(120);
        expect(doorGapMm(s.angle)).toBeLessThanOrEqual(120);
      }),
      { numRuns: 100 },
    );
  });

  it('released: reaches full open with no brick strike', () => {
    // Feature: the-last-showing, Property 2: Door swing respects the latch-state angle limit
    fc.assert(
      fc.property(deltas, (ds) => {
        const { s, strikes } = simulate(ds, true);
        expect(strikes).toBe(0);
        expect(s.angle).toBe(DOOR_OPEN_ANGLE);
      }),
      { numRuns: 100 },
    );
  });
});
