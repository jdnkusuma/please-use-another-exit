import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState, posKey } from './engine';

// Feature: porchlight, Property 1: Light follows the sightline rule
// **Validates: Requirements 2.1**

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

/** Board plus a random subset of its window cells as candles. */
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

/** Independent oracle: a candle in the same row/column with only windows between. */
function expectedLit(board: Board, candles: ReadonlySet<string>, r: number, c: number): boolean {
  if (board.cells[r]![c]!.kind !== 'window') return false;
  if (candles.has(posKey(r, c))) return true;
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    let rr = r + dr;
    let cc = c + dc;
    while (rr >= 0 && cc >= 0 && rr < board.rows && cc < board.cols && board.cells[rr]![cc]!.kind === 'window') {
      if (candles.has(posKey(rr, cc))) return true;
      rr += dr;
      cc += dc;
    }
  }
  return false;
}

describe('Property 1: Light follows the sightline rule', () => {
  it('a window is lit iff it holds a candle or shares an unobstructed row/column with one', () => {
    fc.assert(
      fc.property(boardWithCandlesArb, ({ board, candles }) => {
        const { lit } = computeState(board, candles);
        for (let r = 0; r < board.rows; r++) {
          for (let c = 0; c < board.cols; c++) {
            if (board.cells[r]![c]!.kind === 'window') {
              expect(lit[r]![c]).toBe(expectedLit(board, candles, r, c));
            }
          }
        }
      }),
      { numRuns: 200 },
    );
  });

  it('a brick between a candle and a window blocks the light (example)', () => {
    const board: Board = {
      rows: 1,
      cols: 4,
      cells: [[{ kind: 'window' }, { kind: 'brick', clue: null }, { kind: 'window' }, { kind: 'window' }]],
    };
    const { lit } = computeState(board, new Set([posKey(0, 0)]));
    expect(lit[0]).toEqual([true, false, false, false]);
  });
});
