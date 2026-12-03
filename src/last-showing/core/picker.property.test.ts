import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { nearestHit, type Hit } from './picker';

const hitArb: fc.Arbitrary<Hit> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 8 }),
  distance: fc.double({ min: 0, max: 1000, noNaN: true }),
});

// Hits with pairwise-distinct distances, so "strictly smallest" is well defined.
const distinctHitsArb = fc.uniqueArray(hitArb, {
  minLength: 1,
  maxLength: 20,
  selector: (h) => h.distance,
});

/** Minimal stand-in for a Three.js Raycaster: returns canned intersections, unsorted. */
interface StubIntersection {
  object: { name: string };
  distance: number;
}
const stubRaycaster = (intersections: StubIntersection[]) => ({
  intersectObjects: () => intersections,
});

describe('picker: nearest hit wins', () => {
  // Feature: the-last-showing, Property 1: Nearest hit wins
  it('returns the hit with the strictly smallest distance, null for empty', () => {
    // **Validates: Requirements 3.5**
    fc.assert(
      fc.property(distinctHitsArb, (hits) => {
        const result = nearestHit(hits);
        const min = Math.min(...hits.map((h) => h.distance));
        expect(result).not.toBeNull();
        expect(result!.distance).toBe(min);
        for (const h of hits) {
          if (h !== result) expect(result!.distance).toBeLessThan(h.distance);
        }
      }),
      { numRuns: 100 },
    );
    expect(nearestHit([])).toBeNull();
  });

  it('picks the nearest of several overlapping Hit_Areas from a stubbed raycaster', () => {
    const raycaster = stubRaycaster([
      { object: { name: 'drawer-3' }, distance: 2.4 },
      { object: { name: 'counter' }, distance: 3.1 },
      { object: { name: 'ticket' }, distance: 1.2 },
    ]);
    const hits: Hit[] = raycaster
      .intersectObjects()
      .map((i) => ({ id: i.object.name, distance: i.distance }));
    expect(nearestHit(hits)).toEqual({ id: 'ticket', distance: 1.2 });
    expect(nearestHit(stubRaycaster([]).intersectObjects().map(() => ({ id: 'x', distance: 0 })))).toBeNull();
  });
});
