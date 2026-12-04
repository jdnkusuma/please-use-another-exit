import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState, posKey } from './engine';
import { judgePlacement } from './judge';
import { progress } from './plates';

// Feature: porchlight-three-knocks, Property 15: In the Lit_Unfinished_State every placement is a Contradiction
// **Validates: Requirements 5.15**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 6, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 4 }).map((clue): Cell => ({ kind: 'brick', clue })) },
);

const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 2, max: 6 }), fc.integer({ min: 2, max: 6 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells) => ({ rows, cols, cells })),
  );

// Build a conflict-free, overfill-free candle set by adding candles in a random order,
// keeping each one only when the resulting set stays conflict-free and overfill-free.
const scenarioArb = boardArb.chain((board) => {
  const windows: Array<{ r: number; c: number }> = [];
  board.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind === 'window') windows.push({ r, c });
    }),
  );
  return fc.shuffledSubarray(windows, { minLength: windows.length, maxLength: windows.length }).map((order) => {
    const candles = new Set<string>();
    for (const p of order) {
      const next = new Set(candles).add(posKey(p.r, p.c));
      const s = computeState(board, next);
      const overfilled = [...s.clues.values()].some((c) => c.exceeded);
      if (s.sightlines.length === 0 && !overfilled) candles.add(posKey(p.r, p.c));
    }
    return { board, candles };
  });
});

describe('Property 15: In the Lit_Unfinished_State every placement is a Contradiction', () => {
  it('rejects a placement on every empty Window when phase is litUnfinished', () => {
    let hits = 0;
    fc.assert(
      fc.property(scenarioArb, ({ board, candles }) => {
        const p = progress(board, candles);
        fc.pre(p.phase === 'litUnfinished');
        hits++;
        for (let r = 0; r < board.rows; r++) {
          for (let c = 0; c < board.cols; c++) {
            if (board.cells[r]![c]!.kind !== 'window' || candles.has(posKey(r, c))) continue;
            const j = judgePlacement(board, candles, { r, c });
            expect(j.accepted).toBe(false);
            expect(j.sightlines.length + j.overfilled.length).toBeGreaterThan(0);
            expect(j.next).toEqual(candles);
          }
        }
      }),
      { numRuns: 300, maxSkipsPerRun: 10000 },
    );
    expect(hits).toBeGreaterThan(0);
  });
});
