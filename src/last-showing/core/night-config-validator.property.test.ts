import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { validateLegend, validateNightConfig } from './night-config';
import type { NightConfig } from '../types';

const KNOWN = ['moon', 'bell', 'star'] as const;

// Symbols, plus strings that are not symbols, so malformed legends and holes occur.
const symbolish = fc.oneof(
  { weight: 8, arbitrary: fc.constantFrom<string>(...KNOWN) },
  { weight: 1, arbitrary: fc.constantFrom<string>('sun', '', 'moon ') },
);

// Legends of length 0..4: valid permutations, duplicates, wrong length, and unknown symbols.
const legendArb = fc.oneof(
  fc.shuffledSubarray([...KNOWN], { minLength: 3, maxLength: 3 }),
  fc.array(symbolish, { minLength: 0, maxLength: 4 }),
);

const drawerArb = fc.oneof(
  fc.tuple(fc.constantFrom(...KNOWN), fc.constantFrom(...KNOWN)).map(([r, c]) => `${r}-${c}`),
  fc.constantFrom('sun-bell', 'moon-sun', 'moon', '', 'moon-bell-star'),
);

const numArb = fc.oneof(
  fc.double({ min: -1000, max: 1000, noNaN: true }),
  fc.constantFrom(0, NaN, Infinity, -Infinity),
);

const configArb = fc
  .record({
    reelDrawer: drawerArb,
    holeRow: symbolish,
    holeColumn: symbolish,
    rowLegend: legendArb,
    columnLegend: legendArb,
    min: numArb,
    max: numArb,
    alignedAt: numArb,
    toleranceMm: numArb,
    sharpAngleDeg: numArb,
    toleranceDeg: numArb,
  })
  .map(
    (r) =>
      ({
        reelDrawer: r.reelDrawer,
        ticketHoles: { row: r.holeRow, column: r.holeColumn },
        rowLegend: r.rowLegend,
        columnLegend: r.columnLegend,
        track: { min: r.min, max: r.max, alignedAt: r.alignedAt, toleranceMm: r.toleranceMm },
        focus: { sharpAngleDeg: r.sharpAngleDeg, toleranceDeg: r.toleranceDeg },
      }) as unknown as NightConfig,
  );

/** Independent oracle: three distinct known symbols. */
const legendIsValid = (l: readonly string[]): boolean =>
  l.length === 3 && l.every((s) => (KNOWN as readonly string[]).includes(s)) && new Set(l).size === 3;

/** Independent oracle for the whole record. */
const configIsValid = (c: NightConfig): boolean => {
  if (!legendIsValid(c.rowLegend) || !legendIsValid(c.columnLegend)) return false;
  const { row, column } = c.ticketHoles;
  if (!c.rowLegend.includes(row) || !c.columnLegend.includes(column)) return false;
  // The Drawer must exist in the 3x3 grid and be the one the ticket holes name.
  if (c.reelDrawer !== `${row}-${column}`) return false;
  const { min, max, alignedAt, toleranceMm } = c.track;
  if (!(min < max) || !(alignedAt >= min && alignedAt <= max) || !(toleranceMm > 0)) return false;
  return c.focus.toleranceDeg > 0;
};

// A mostly-valid generator, so the accept branch is exercised often.
const nearValidArb = fc
  .tuple(
    fc.shuffledSubarray([...KNOWN], { minLength: 3, maxLength: 3 }),
    fc.shuffledSubarray([...KNOWN], { minLength: 3, maxLength: 3 }),
    fc.integer({ min: 0, max: 2 }),
    fc.integer({ min: 0, max: 2 }),
    fc.double({ min: 1, max: 500, noNaN: true }),
    fc.double({ min: 0.5, max: 50, noNaN: true }),
    fc.double({ min: 0.5, max: 50, noNaN: true }),
    fc.double({ min: 0, max: 1, noNaN: true }),
  )
  .map(([rowL, colL, ri, ci, span, tolMm, tolDeg, frac]) => {
    const row = rowL[ri]!;
    const column = colL[ci]!;
    return {
      reelDrawer: `${row}-${column}`,
      ticketHoles: { row, column },
      rowLegend: rowL,
      columnLegend: colL,
      track: { min: 0, max: span, alignedAt: span * frac, toleranceMm: tolMm },
      focus: { sharpAngleDeg: 140, toleranceDeg: tolDeg },
    } as unknown as NightConfig;
  });

describe('Night_Config validator (Property 22)', () => {
  // Feature: the-last-showing, Property 22: The Night_Config validator accepts exactly valid configs
  // **Validates: Requirements 7.6, 20.3**
  it('accepts a candidate if and only if it is valid, for arbitrary and malformed records', () => {
    fc.assert(
      fc.property(configArb, (config) => {
        const result = validateNightConfig(config);
        expect(result.ok).toBe(configIsValid(config));
        expect(result.ok).toBe(result.errors.length === 0);
      }),
      { numRuns: 500 },
    );
  });

  // Feature: the-last-showing, Property 22: The Night_Config validator accepts exactly valid configs
  // **Validates: Requirements 7.6, 20.3**
  it('accepts near-valid records and refuses each single corruption with errors', () => {
    fc.assert(
      fc.property(
        nearValidArb,
        fc.constantFrom('missingDrawer', 'holeAbsent', 'dupLegend', 'shortLegend', 'unknownSymbol', 'mismatch'),
        (config, corruption) => {
          expect(validateNightConfig(config)).toEqual({ ok: true, errors: [] });

          const bad = structuredClone(config) as NightConfig;
          switch (corruption) {
            case 'missingDrawer':
              (bad as { reelDrawer: string }).reelDrawer = 'sun-bell';
              break;
            case 'holeAbsent':
              (bad.ticketHoles as { row: string }).row = 'sun';
              break;
            case 'dupLegend':
              bad.rowLegend[2] = bad.rowLegend[0];
              break;
            case 'shortLegend':
              (bad as { columnLegend: string[] }).columnLegend = bad.columnLegend.slice(0, 2);
              break;
            case 'unknownSymbol':
              (bad.columnLegend as string[])[1] = 'sun';
              break;
            case 'mismatch': {
              const other = KNOWN.find((s) => `${s}-${bad.ticketHoles.column}` !== bad.reelDrawer && s !== bad.ticketHoles.row)!;
              (bad as { reelDrawer: string }).reelDrawer = `${other}-${bad.ticketHoles.column}`;
              break;
            }
          }
          const result = validateNightConfig(bad);
          expect(result.ok).toBe(false);
          expect(result.errors.length).toBeGreaterThan(0);
        },
      ),
      { numRuns: 200 },
    );
  });

  // Feature: the-last-showing, Property 22: The Night_Config validator accepts exactly valid configs
  // **Validates: Requirements 7.6, 20.3**
  it('validateLegend accepts a legend if and only if it holds three distinct known symbols', () => {
    fc.assert(
      fc.property(legendArb, (legend) => {
        expect(validateLegend(legend).ok).toBe(legendIsValid(legend));
      }),
      { numRuns: 300 },
    );
  });
});
