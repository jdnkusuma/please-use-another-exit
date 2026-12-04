import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from '../core/board';
import { posKey, type Pos } from '../core/engine';
import { planWave } from './wave';

// Feature: porchlight, Property 16: Placing then removing plans the same windows
// **Validates: Requirements 7.2, 7.6, 2.8**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
);

const scenarioArb = fc
  .tuple(fc.integer({ min: 1, max: 7 }), fc.integer({ min: 1, max: 7 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells): Board => ({ rows, cols, cells })),
  )
  .chain((board) => {
    const windows: Pos[] = [];
    board.cells.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell.kind === 'window') windows.push({ r, c });
      }),
    );
    return fc.record({
      board: fc.constant(board),
      origin: fc.constantFrom(...(windows.length ? windows : [{ r: 0, c: 0 }])),
      candles: fc.subarray(windows),
      hasWindow: fc.constant(windows.length > 0),
    });
  });

describe('Property 16: placing then removing plans the same windows', () => {
  it('plans the same positions with light and dark swapped', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, origin, candles, hasWindow }) => {
        fc.pre(hasWindow);
        const originKey = posKey(origin.r, origin.c);
        const s = new Set(candles.map((p) => posKey(p.r, p.c)));
        s.delete(originKey);
        const withOrigin = new Set(s).add(originKey);

        const placed = planWave(board, s, withOrigin, origin);
        const removed = planWave(board, withOrigin, s, origin);

        const byKey = (steps: typeof placed) =>
          new Map(steps.map((st) => [posKey(st.pos.r, st.pos.c), st.kind] as const));
        const p = byKey(placed);
        const m = byKey(removed);

        expect(p.size).toBe(placed.length);
        expect(m.size).toBe(removed.length);
        expect([...p.keys()].sort()).toEqual([...m.keys()].sort());
        for (const [k, kind] of p) {
          expect(m.get(k)).toBe(kind === 'light' ? 'dark' : 'light');
        }
      }),
      { numRuns: 100 },
    );
  });
});
