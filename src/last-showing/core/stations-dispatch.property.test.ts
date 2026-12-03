import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { dispatchTap } from './stations';
import type { StationId } from '../types';

const stationArb: fc.Arbitrary<StationId> = fc.constantFrom<StationId>(
  'door',
  'counter',
  'cabinet',
  'projector',
);

describe('stations: tap dispatch', () => {
  // Feature: the-last-showing, Property 4: Tap dispatch is glide-or-operate, never both
  it("returns 'operate' iff the Interactable's Station equals the current Station, otherwise 'glide'", () => {
    // **Validates: Requirements 4.2, 4.3**
    fc.assert(
      fc.property(stationArb, stationArb, (current, target) => {
        const result = dispatchTap(current, target);
        expect(['glide', 'operate']).toContain(result);
        expect(result === 'operate').toBe(current === target);
        expect(result === 'glide').toBe(current !== target);
      }),
      { numRuns: 100 },
    );
  });
});
