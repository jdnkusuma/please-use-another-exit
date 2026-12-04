import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState, posKey } from './engine';

// Feature: porchlight, Property 3: Clues count candles only
// **Validates: Requirements 2.4, 2.5**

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

const boardWithCandlesArb = boardArb.chain((board) => {
  const windows: string[] = [];
  board.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind === 'window') windows.push(posKey(r, c));
    }),
  );
  return fc
    .subarray(windows)
    .map((subset) => ({ board, candles: new Set(subset) as ReadonlySet<string> }));
});

describe('Property 3: Clues count candles only', () => {
  it('each numbered brick counts candles in orthogonally adjacent windows', () => {
    fc.assert(
      fc.property(boardWithCandlesArb, ({ board, candles }) => {
        const state = computeState(board, candles);
        let numbered = 0;
        for (let r = 0; r < board.rows; r++) {
          for (let c = 0; c < board.cols; c++) {
            const cell = board.cells[r]![c]!;
            if (cell.kind !== 'brick' || cell.clue === null) {
              expect(state.clues.has(posKey(r, c))).toBe(false);
              continue;
            }
            numbered++;
            let expected = 0;
            for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
              if (candles.has(posKey(r + dr, c + dc))) expected++;
            }
            const clue = state.clues.get(posKey(r, c));
            expect(clue).toBeDefined();
            expect(clue!.count).toBe(expected);
            expect(clue!.target).toBe(cell.clue);
            expect(clue!.exceeded).toBe(expected > cell.clue);
            expect(clue!.satisfied).toBe(expected === cell.clue);
          }
        }
        expect(state.clues.size).toBe(numbered);
      }),
      { numRuns: 100 },
    );
  });

  it('counts candles whether or not adjacent windows are lit (digit 0 included)', () => {
    const board: Board = {
      rows: 1,
      cols: 3,
      cells: [[{ kind: 'window' }, { kind: 'brick', clue: 0 }, { kind: 'window' }]],
    };
    const s = computeState(board, new Set([posKey(0, 0)]));
    expect(s.clues.get('0,1')).toEqual({ count: 1, target: 0, satisfied: false, exceeded: true });
    const s2 = computeState(board, new Set());
    expect(s2.clues.get('0,1')).toEqual({ count: 0, target: 0, satisfied: true, exceeded: false });
  });
});
