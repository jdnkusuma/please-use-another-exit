import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import {
  STATION_IDS,
  fitStationPose,
  glidePose,
  retargetGlide,
  startGlide,
  stepGlide,
} from './stations';

const station = fc.constantFrom(...STATION_IDS);
const aspect = fc.double({ min: 0.3, max: 3, noNaN: true });

describe('retargetGlide properties', () => {
  it('keeps the camera pose continuous at the retarget instant', () => {
    // Feature: the-last-showing, Property 8: Mid-glide retarget never jumps the camera
    // **Validates: Requirements 4.8**
    fc.assert(
      fc.property(
        station,
        station,
        station,
        station,
        aspect,
        fc.boolean(),
        fc.array(fc.double({ min: 0, max: 0.5, noNaN: true }), { maxLength: 6 }),
        (origin, via, next, nowStation, asp, reducedFirst, steps) => {
          let glide = startGlide(fitStationPose(origin, asp), origin, via, asp, reducedFirst);
          for (const dt of steps) glide = stepGlide(glide, dt);
          const before = glidePose(glide);
          // A travelling retarget; a reduced one cross-fades to its target by design.
          const after = glidePose(retargetGlide(glide, nowStation, next, asp, false));
          for (let i = 0; i < 3; i++) {
            if (Math.abs(after.position[i]! - before.position[i]!) > 1e-9) return false;
            if (Math.abs(after.target[i]! - before.target[i]!) > 1e-9) return false;
          }
          return Math.abs(after.fov - before.fov) <= 1e-9;
        },
      ),
      { numRuns: 200 },
    );
  });
});
