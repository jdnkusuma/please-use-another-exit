import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { posKey } from './engine';
import { progress } from './plates';

// Feature: porchlight-three-knocks, Property 3: Progress readout is a pure function with the right phase
// **Validates: Requirements 3.1, 3.13**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 1, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 3, arbitrary: fc.integer({ min: 0, max: 4 }).map((clue): Cell => ({ kind: 'brick', clue })) },
);

const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 1, max: 7 }), fc.integer({ min: 1, max: 7 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells) => ({ rows, cols, cells })),
  );

const scenarioArb = boardArb.chain((board) => {
  const windows: string[] = [];
  board.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind === 'window') windows.push(posKey(r, c));
    }),
  );
  return fc.record({
    board: fc.constant(board),
    candles: fc.subarray(windows).map((s) => new Set(s)),
    // A second insertion order for the same candle set.
    shuffled: fc.shuffledSubarray(windows, { minLength: 0, maxLength: windows.length }),
  });
});

describe('Property 3: Progress readout is a pure function with the right phase', () => {
  it('counts stay in range and "All windows lit" appears iff all lit and a seal is open', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, candles }) => {
        const p = progress(board, candles);
        expect(p.sealsFinished).toBeGreaterThanOrEqual(0);
        expect(p.sealsFinished).toBeLessThanOrEqual(p.plates);
        expect(p.litWindows).toBeGreaterThanOrEqual(0);
        expect(p.litWindows).toBeLessThanOrEqual(p.windows);
        const allLitForm = p.text.startsWith('All windows lit');
        expect(allLitForm).toBe(p.litWindows === p.windows && p.sealsFinished < p.plates);
        expect(p.phase === 'litUnfinished').toBe(allLitForm);
      }),
      { numRuns: 200 },
    );
  });

  it('depends only on Board and Candle set, not on history or insertion order', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, candles }) => {
        const first = progress(board, candles);
        const rebuilt = new Set([...candles].reverse());
        expect(progress(board, rebuilt)).toEqual(first);
        expect(progress(board, candles)).toEqual(first);
      }),
      { numRuns: 200 },
    );
  });
});
