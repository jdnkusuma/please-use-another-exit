import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { resolveTicketLight, ticketOrientationFits } from './night-config';
import { NIGHT_ONE } from '../config/night-one';

// The four candidate orientations: identity, 180 deg rotation, horizontal and vertical reflection.
// Each puts the clipped corner on a different corner index 0..3.
const orientationArb = fc.integer({ min: 0, max: 3 });
const guideArb = fc.integer({ min: 0, max: 3 });

describe('night-config: ticket orientation fit', () => {
  // Feature: the-last-showing, Property 12: Ticket orientation fit is exactly one of four
  it('exactly one of the four orientations fits the guide', () => {
    // **Validates: Requirements 7.1, 7.5**
    fc.assert(
      fc.property(guideArb, (guide) => {
        const fitting = [0, 1, 2, 3].filter((o) => ticketOrientationFits(o, guide));
        expect(fitting).toEqual([guide]);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: the-last-showing, Property 12: Ticket orientation fit is exactly one of four
  it('Ticket_Light is visible if and only if the current orientation fits', () => {
    // **Validates: Requirements 7.1, 7.5**
    fc.assert(
      fc.property(orientationArb, guideArb, (orientation, guide) => {
        const light = resolveTicketLight(NIGHT_ONE, true, orientation, guide);
        if (orientation === guide) {
          expect(light).toEqual({ row: NIGHT_ONE.ticketHoles.row, column: NIGHT_ONE.ticketHoles.column });
        } else {
          expect(light).toBeNull();
        }
        // Never visible when the Ticket is not on the counter.
        expect(resolveTicketLight(NIGHT_ONE, false, orientation, guide)).toBeNull();
      }),
      { numRuns: 100 },
    );
  });
});
