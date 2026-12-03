import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createArrival, easeValue, stepEase, isEaseDone } from './ease';
import {
  STATION_IDS,
  glidePose,
  glideProgress,
  startGlide,
  stepGlide,
  fitStationPose,
  type CameraPose,
  type StationId,
  type Vec3,
} from './stations';

const RAD2DEG = 180 / Math.PI;

function direction(p: CameraPose): Vec3 {
  const d: Vec3 = [
    p.target[0] - p.position[0],
    p.target[1] - p.position[1],
    p.target[2] - p.position[2],
  ];
  const l = Math.hypot(d[0], d[1], d[2]) || 1;
  return [d[0] / l, d[1] / l, d[2] / l];
}

function angleBetween(a: Vec3, b: Vec3): number {
  if (a.every((v,i) => v === b[i])) return 0;
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.acos(Math.min(1, Math.max(-1, dot))) * RAD2DEG;
}

const stationArb = fc.constantFrom<StationId>(...STATION_IDS);
const deltasArb = fc.array(fc.double({ min: 0, max: 0.2, noNaN: true }), { minLength: 1, maxLength: 120 });

describe('arrival overshoot properties', () => {
  it('arrival ease value never exceeds the target by more than 1 degree', () => {
    // Feature: the-last-showing, Property 9: Glide arrival never overshoots by more than 1 degree
    // **Validates: Requirements 4.11**
    fc.assert(
      fc.property(
        fc.double({ min: -180, max: 180, noNaN: true }),
        fc.double({ min: -180, max: 180, noNaN: true }),
        fc.double({ min: 0.8, max: 1.4, noNaN: true }),
        deltasArb,
        (from, to, duration, deltas) => {
          let e = createArrival(from, to, duration);
          const dir = Math.sign(to - from);
          for (const d of deltas) {
            e = stepEase(e, d);
            const over = (easeValue(e) - to) * dir;
            if (dir !== 0 && over > 1 + 1e-9) return false;
          }
          // Run to completion: rests exactly on target.
          e = stepEase(e, duration + 1);
          return isEaseDone(e) && easeValue(e) === to;
        },
      ),
      { numRuns: 200 },
    );
  });

  it('camera orientation never ends up farther past the target than 1 degree during a glide', () => {
    // Feature: the-last-showing, Property 9: Glide arrival never overshoots by more than 1 degree
    // **Validates: Requirements 4.11**
    fc.assert(
      fc.property(
        stationArb,
        stationArb,
        fc.double({ min: 0.3, max: 3, noNaN: true }),
        fc.boolean(),
        deltasArb,
        (a, b, aspect, reduced, deltas) => {
          let g = startGlide(fitStationPose(a, aspect), a, b, aspect, reduced);
          const finalDir = direction(g.to);
          const startAngle = angleBetween(direction(g.from), finalDir);
          for (const d of deltas) {
            g = stepGlide(g, d);
            if (glideProgress(g) > 1 + 1e-9) return false;
            // Angular distance to the final orientation never grows past the
            // start distance by more than the 1 degree allowance.
            const remaining = angleBetween(direction(glidePose(g)), finalDir);
            if (remaining > startAngle + 1 + 1e-6) return false;
          }
          return true;
        },
      ),
      { numRuns: 200 },
    );
  });

  it('settles exactly on the target orientation after the full duration', () => {
    // Feature: the-last-showing, Property 9: Glide arrival never overshoots by more than 1 degree
    // **Validates: Requirements 4.11**
    fc.assert(
      fc.property(stationArb, stationArb, fc.boolean(), (a, b, reduced) => {
        let g = startGlide(fitStationPose(a, 1), a, b, 1, reduced);
        g = stepGlide(g, 5);
        const end = glidePose(g);
        expect(end.position).toEqual(g.to.position);
        expect(end.target).toEqual(g.to.target);
        expect(angleBetween(direction(end), direction(g.to))).toBeLessThan(1e-6);
      }),
      { numRuns: 100 },
    );
  });
});
