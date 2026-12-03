import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { EMPTY_CARRY, pickUp, seatOnSpindle, spindleAccepts, type ItemKind } from './carried-item';
import type { CarrySlots, Place, StationId } from '../types';

const placeArb: fc.Arbitrary<Place> = fc.record({
  station: fc.constantFrom<StationId>('door', 'counter', 'cabinet', 'projector'),
  x: fc.double({ min: -10, max: 10, noNaN: true }),
  y: fc.double({ min: -10, max: 10, noNaN: true }),
  z: fc.double({ min: -10, max: 10, noNaN: true }),
});
const kindArb = fc.constantFrom<ItemKind>('ticket', 'reel');
const pickArb = fc.record({ kind: kindArb, place: placeArb });

const restOf = (s: CarrySlots, k: ItemKind) => (k === 'ticket' ? s.ticketRestPlace : s.reelRestPlace);

describe('carried-item property tests', () => {
  it('at most one item carried, with correct swap-on-pickup', () => {
    // Feature: the-last-showing, Property 10: At most one Carried_Item, with correct swap-on-pickup
    fc.assert(
      fc.property(fc.array(pickArb, { maxLength: 30 }), (picks) => {
        let state = EMPTY_CARRY;
        for (const { kind, place } of picks) {
          const prev = state;
          state = pickUp(state, kind, place);
          // Single slot: carried is the picked kind, never both.
          expect(state.carried).toEqual({ kind });
          if (prev.carried?.kind === kind) {
            expect(state).toBe(prev);
          } else {
            expect(restOf(state, kind)).toEqual(place);
            if (prev.carried !== null) {
              const other = prev.carried.kind;
              // Swapped-out item is returned to its last resting place.
              expect(restOf(state, other)).toEqual(restOf(prev, other) ?? place);
              expect(restOf(state, other)).not.toBeNull();
            }
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  it('the Spindle accepts only a carried Reel', () => {
    // Feature: the-last-showing, Property 10: At most one Carried_Item, with correct swap-on-pickup
    fc.assert(
      fc.property(fc.array(pickArb, { maxLength: 20 }), fc.boolean(), (picks, drop) => {
        let state = EMPTY_CARRY;
        for (const { kind, place } of picks) state = pickUp(state, kind, place);
        if (drop) state = seatOnSpindle(state);
        const expected = state.carried?.kind === 'reel';
        expect(spindleAccepts(state)).toBe(expected);
        const seated = seatOnSpindle(state);
        if (expected) expect(seated.carried).toBeNull();
        else expect(seated).toBe(state);
      }),
      { numRuns: 100 },
    );
  });
});
