import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { NightConfig, SymbolId } from '../types';
import { resolveTicketLight } from './night-config';

// A legend of three distinct symbols (a permutation of all three, so it contains moon and bell).
const legendArb: fc.Arbitrary<[SymbolId, SymbolId, SymbolId]> = fc
  .shuffledSubarray<SymbolId>(['moon', 'bell', 'star'], { minLength: 3, maxLength: 3 })
  .map((a) => a as [SymbolId, SymbolId, SymbolId]);

const nightConfigArb: fc.Arbitrary<NightConfig> = fc
  .tuple(legendArb, legendArb, fc.nat(2), fc.nat(2), fc.double({ min: 0.1, max: 5, noNaN: true }))
  .map(([rowLegend, columnLegend, ri, ci, tol]) => {
    const row = rowLegend[ri];
    const column = columnLegend[ci];
    return {
      reelDrawer: `${row}-${column}`,
      ticketHoles: { row, column },
      rowLegend,
      columnLegend,
      track: { min: 0, max: 100, alignedAt: 50, toleranceMm: tol },
      focus: { sharpAngleDeg: 0, toleranceDeg: tol },
    } as NightConfig;
  });

describe('Property 13: re-laying the Ticket is idempotent', () => {
  it('shows the same Ticket_Light after any number of lift/replace cycles', () => {
    // Feature: the-last-showing, Property 13: Re-laying the Ticket is idempotent
    fc.assert(
      fc.property(
        nightConfigArb,
        fc.integer({ min: 0, max: 3 }),
        fc.integer({ min: 1, max: 20 }),
        (config, guide, cycles) => {
          const first = resolveTicketLight(config, true, guide, guide);
          expect(first).toEqual({ row: config.ticketHoles.row, column: config.ticketHoles.column });
          for (let i = 0; i < cycles; i++) {
            // Lift: nothing is displayed.
            expect(resolveTicketLight(config, false, guide, guide)).toBeNull();
            // Lay again with the fitted orientation.
            expect(resolveTicketLight(config, true, guide, guide)).toEqual(first);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('is independent of which fitted corner index is used', () => {
    // Feature: the-last-showing, Property 13: Re-laying the Ticket is idempotent
    fc.assert(
      fc.property(nightConfigArb, fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 3 }), (config, g1, g2) => {
        expect(resolveTicketLight(config, true, g1, g1)).toEqual(resolveTicketLight(config, true, g2, g2));
      }),
      { numRuns: 100 },
    );
  });
});
