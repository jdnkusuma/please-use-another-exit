import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { NightConfig, SymbolId } from '../types';
import {
  allDrawerIds,
  drawerContents,
  legendToLabels,
  resolveTicketLight,
  SYMBOLS,
  validateNightConfig,
} from './night-config';

type Legend3 = [SymbolId, SymbolId, SymbolId];

const legendArb: fc.Arbitrary<Legend3> = fc.shuffledSubarray([...SYMBOLS], { minLength: 3, maxLength: 3 }) as fc.Arbitrary<Legend3>;

const configArb: fc.Arbitrary<NightConfig> = fc
  .tuple(legendArb, legendArb, fc.nat(2), fc.nat(2))
  .map(([rowLegend, columnLegend, ri, ci]) => {
    const row = rowLegend[ri];
    const column = columnLegend[ci];
    return {
      reelDrawer: `${row}-${column}`,
      ticketHoles: { row, column },
      rowLegend,
      columnLegend,
      track: { min: 0, max: 100, alignedAt: 50, toleranceMm: 2 },
      focus: { sharpAngleDeg: 40, toleranceDeg: 3 },
    } as NightConfig;
  });

const RUNS = { numRuns: 200 };

describe('Property 23: Clue-to-Drawer round trip', () => {
  it('fitted ticket light names the drawer that holds the reel, and only that drawer', () => {
    // Feature: the-last-showing, Property 23: Clue-to-Drawer round trip
    fc.assert(
      fc.property(configArb, fc.nat(3), (config, guide) => {
        expect(validateNightConfig(config).ok).toBe(true);
        const light = resolveTicketLight(config, true, guide, guide);
        expect(light).not.toBeNull();
        const id = `${light!.row}-${light!.column}` as const;
        expect(drawerContents(id, config.reelDrawer)).toBe('reel');
        const reels = allDrawerIds(config.rowLegend, config.columnLegend).filter(
          (d) => drawerContents(d, config.reelDrawer) === 'reel',
        );
        expect(reels).toEqual([id]);
      }),
      RUNS,
    );
  });

  it('an unfitted orientation or absent ticket shows no light', () => {
    // Feature: the-last-showing, Property 23: Clue-to-Drawer round trip (no clue without a fitted ticket)
    fc.assert(
      fc.property(configArb, fc.nat(3), fc.nat(3), (config, corner, guide) => {
        fc.pre(corner !== guide);
        expect(resolveTicketLight(config, true, corner, guide)).toBeNull();
        expect(resolveTicketLight(config, false, guide, guide)).toBeNull();
      }),
      RUNS,
    );
  });

  it('cabinet labels from the legend generator address the same drawer the ticket light names', () => {
    // Feature: the-last-showing, Property 23: Clue-to-Drawer round trip (labels generated from legends)
    fc.assert(
      fc.property(configArb, (config) => {
        const labels = legendToLabels(config);
        expect(labels.rows).toEqual(config.rowLegend);
        expect(labels.columns).toEqual(config.columnLegend);
        const light = resolveTicketLight(config, true, 0, 0)!;
        const r = labels.rows.indexOf(light.row);
        const c = labels.columns.indexOf(light.column);
        expect(r).toBeGreaterThanOrEqual(0);
        expect(c).toBeGreaterThanOrEqual(0);
        // The drawer at the labelled grid cell (r, c) is the reel drawer.
        const grid = allDrawerIds(labels.rows as Legend3, labels.columns as Legend3);
        expect(drawerContents(grid[r * 3 + c]!, config.reelDrawer)).toBe('reel');
      }),
      RUNS,
    );
  });
});
