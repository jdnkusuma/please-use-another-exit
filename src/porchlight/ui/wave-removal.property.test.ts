import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from '../core/board';
import { posKey, type Pos } from '../core/engine';
import { litCount, planWave } from './wave';

// Feature: porchlight, Property 14: Removal never darkens a window that is still lit
// **Validates: Requirements 7.6, 7.7**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 4 }).map<Cell>((clue) => ({ kind: 'brick', clue })) },
);

const scenarioArb = fc
  .tuple(fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 6 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells): Board => ({ rows, cols, cells })),
  )
  .chain((board) => {
    const windows: Pos[] = [];
    board.cells.forEach((row, r) => row.forEach((cell, c) => cell.kind === 'window' && windows.push({ r, c })));
    if (windows.length === 0) return fc.constant(null);
    return fc.record({
      board: fc.constant(board),
      origin: fc.constantFrom(...windows),
      others: fc.subarray(windows),
    });
  });

describe('Property 14: removal never darkens a window that is still lit', () => {
  it('removal plans only dark steps on windows with litCount(after) = 0; placement plans only light steps', () => {
    fc.assert(
      fc.property(scenarioArb, (s) => {
        if (s === null) return;
        const { board, origin, others } = s;
        const ok = posKey(origin.r, origin.c);
        const without = new Set(others.map((p) => posKey(p.r, p.c)));
        without.delete(ok);
        const withOrigin = new Set(without).add(ok);

        // Removal: origin is a candle in `before`, absent in `after`.
        const afterCounts = litCount(board, without);
        for (const step of planWave(board, withOrigin, without, origin)) {
          expect(step.kind).toBe('dark');
          expect(afterCounts[step.pos.r]![step.pos.c]!).toBe(0);
        }

        // Placement: every step lights.
        for (const step of planWave(board, without, withOrigin, origin)) {
          expect(step.kind).toBe('light');
        }
      }),
      { numRuns: 200 },
    );
  });
});
