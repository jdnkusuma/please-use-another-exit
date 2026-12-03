import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  STATION_IDS,
  fitStationPose,
  glideDuration,
  glidePose,
  stationLandmark,
  landmarkInFrustum,
  landmarkVisible,
  startGlide,
  stepGlide,
} from './stations';

const PORTRAIT = 320 / 568;
const LANDSCAPE = 1920 / 1080;

const pairArb = fc
  .tuple(fc.constantFrom(...STATION_IDS), fc.constantFrom(...STATION_IDS))
  .filter(([a, b]) => a !== b);

const aspectArb = fc.oneof(
  fc.constantFrom(PORTRAIT, LANDSCAPE, 1),
  fc.double({ min: PORTRAIT, max: LANDSCAPE, noNaN: true }),
);

describe('landmark framing during a glide', () => {
  it('moves the look target continuously between the two work surfaces', () => {
    // Feature: the-last-showing, Property 6: Landmark stays in frustum during a glide
    // **Validates: Requirements 4.5**
    fc.assert(
      fc.property(
        pairArb,
        fc.double({ min: 0, max: 1, noNaN: true }),
        aspectArb,
        ([from, to], t, aspect) => {
          const glide = startGlide(fitStationPose(from, aspect), from, to, aspect, false);
          const pose = glidePose(stepGlide(glide, t * glideDuration(false)));
          for (const axis of [0,1,2] as const) {
            const a = glide.from.target[axis], b = glide.to.target[axis];
            expect(pose.target[axis]).toBeGreaterThanOrEqual(Math.min(a,b)-1e-9);
            expect(pose.target[axis]).toBeLessThanOrEqual(Math.max(a,b)+1e-9);
          }
          return landmarkInFrustum(pose,aspect,pose.target);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('keeps the landmark visible at the endpoints for the extreme aspects', () => {
    // Feature: the-last-showing, Property 6: Landmark stays in frustum during a glide
    // **Validates: Requirements 4.5**
    fc.assert(
      fc.property(pairArb, fc.constantFrom(PORTRAIT, LANDSCAPE), fc.boolean(), ([from, to], aspect, atEnd) => {
        const landmark = stationLandmark[atEnd ? to : from];
        const glide = startGlide(fitStationPose(from, aspect), from, to, aspect, false);
        const pose = atEnd ? glide.to : glide.from;
        return landmarkVisible(landmark, pose, aspect);
      }),
      { numRuns: 100 },
    );
  });
});
