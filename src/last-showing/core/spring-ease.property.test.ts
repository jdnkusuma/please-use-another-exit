import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { createSpring, kickSpring, setSpringTarget, stepSpring } from './spring';
import { createGlide, createArrival, settle, easeValue, stepEase, type EaseState } from './ease';

/** Split `total` into positive parts proportional to the given weights. */
function split(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => (w / sum) * total);
}

const weights = fc.array(fc.double({ min: 0.05, max: 1, noNaN: true }), { minLength: 1, maxLength: 60 });
const total = fc.double({ min: 0.01, max: 3, noNaN: true });
const value = fc.double({ min: -100, max: 100, noNaN: true });

function runEase(start: EaseState, deltas: number[]): number {
  let s = start;
  for (const d of deltas) s = stepEase(s, d);
  return easeValue(s);
}

describe('spring and ease frame-rate independence', () => {
  // Feature: the-last-showing, Property 28: Spring and ease functions are frame-rate independent
  it('spring ends within 1% of the same value for any split of the same total time', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 600, noNaN: true }),
        value,
        value,
        fc.double({ min: -50, max: 50, noNaN: true }),
        total,
        weights,
        weights,
        (stiffness, pos, target, kick, t, wa, wb) => {
          const base = kickSpring(setSpringTarget(createSpring({ stiffness, position: pos }), target), kick);
          const run = (ds: number[]) => ds.reduce((s, d) => stepSpring(s, d), base).position;
          const a = run(split(t, wa));
          const b = run(split(t, wb));
          const scale = Math.max(1, Math.abs(pos - target), Math.abs(kick) / Math.sqrt(stiffness));
          return Math.abs(a - b) <= 0.01 * scale;
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: the-last-showing, Property 28: Spring and ease functions are frame-rate independent
  it('glide, arrival and settle eases end within 1% of the same value for any split', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('glide', 'arrival', 'settle'),
        value,
        value,
        fc.double({ min: 0.05, max: 2, noNaN: true }),
        fc.double({ min: 0, max: 0.3, noNaN: true }),
        total,
        weights,
        weights,
        (kind, from, to, duration, rebound, t, wa, wb) => {
          const start =
            kind === 'glide'
              ? createGlide(from, to, duration)
              : kind === 'arrival'
                ? createArrival(from, to, duration)
                : settle(from, to, duration, rebound);
          const a = runEase(start, split(t, wa));
          const b = runEase(start, split(t, wb));
          const scale = Math.max(1, Math.abs(to - from));
          return Math.abs(a - b) <= 0.01 * scale;
        },
      ),
      { numRuns: 200 },
    );
  });
});
