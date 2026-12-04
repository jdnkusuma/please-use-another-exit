import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from '../core/board';
import { computeState, posKey } from '../core/engine';
import { litCount } from './wave';

// Feature: porchlight, Property 12: Lit_Count agrees with the engine
// **Validates: Requirements 2.1, 7.6, 7.7**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 4 }).map((clue): Cell => ({ kind: 'brick', clue })) },
);

const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 1, max: 7 }), fc.integer({ min: 1, max: 7 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells) => ({ rows, cols, cells })),
  );

const boardWithCandlesArb = boardArb.chain((board) => {
  const windows: string[] = [];
  board.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind === 'window') windows.push(posKey(r, c));
    }),
  );
  return fc
    .subarray(windows)
    .map((picked) => ({ board, candles: new Set(picked) as ReadonlySet<string> }));
});

const isWin = (b: Board, r: number, c: number): boolean =>
  r >= 0 && c >= 0 && r < b.rows && c < b.cols && b.cells[r]![c]!.kind === 'window';

/** Oracle: candles that hold the window or see it along its row/column through windows only. */
function expectedCount(b: Board, candles: ReadonlySet<string>, r: number, c: number): number {
  if (!isWin(b, r, c)) return 0;
  let n = candles.has(posKey(r, c)) ? 1 : 0;
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    let rr = r + dr;
    let cc = c + dc;
    while (isWin(b, rr, cc)) {
      if (candles.has(posKey(rr, cc))) n++;
      rr += dr;
      cc += dc;
    }
  }
  return n;
}

describe('Property 12: Lit_Count agrees with the engine', () => {
  it('count > 0 iff engine lit, bricks are 0, and counts equal holding/seeing candles', () => {
    fc.assert(
      fc.property(boardWithCandlesArb, ({ board, candles }) => {
        const counts = litCount(board, candles);
        const { lit } = computeState(board, candles);
        expect(counts.length).toBe(board.rows);
        for (let r = 0; r < board.rows; r++) {
          expect(counts[r]!.length).toBe(board.cols);
          for (let c = 0; c < board.cols; c++) {
            const n = counts[r]![c]!;
            if (board.cells[r]![c]!.kind === 'brick') {
              expect(n).toBe(0);
            } else {
              expect(n > 0).toBe(lit[r]![c]);
              expect(n).toBe(expectedCount(board, candles, r, c));
            }
          }
        }
      }),
      { numRuns: 200 },
    );
  });

  it('two candles in one open row count twice on each other and once on a third window (example)', () => {
    const w: Cell = { kind: 'window' };
    const board: Board = { rows: 1, cols: 3, cells: [[w, w, w]] };
    expect(litCount(board, new Set([posKey(0, 0), posKey(0, 2)]))).toEqual([[2, 2, 2]]);
    expect(litCount(board, new Set([posKey(0, 0)]))).toEqual([[1, 1, 1]]);
  });
});
