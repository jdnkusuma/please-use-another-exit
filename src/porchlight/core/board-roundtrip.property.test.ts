import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseBoard, printBoard, type Board, type Cell } from './board';
import { DAILY_BOARDS, PRACTICE_HOUSE, REFERENCE_BOARD } from '../data/boards';

// Feature: porchlight, Property 6: Board text round trip
// **Validates: Requirements 4.7**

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

describe('Property 6: Board text round trip', () => {
  it('parseBoard(printBoard(b)) yields an equivalent board', () => {
    fc.assert(
      fc.property(boardArb, (b) => {
        const result = parseBoard(printBoard(b));
        expect(result.ok).toBe(true);
        if (result.ok) expect(result.board).toEqual(b);
      }),
      { numRuns: 100 },
    );
  });

  it('round-trips every shipped board string', () => {
    for (const text of [PRACTICE_HOUSE, REFERENCE_BOARD, ...DAILY_BOARDS]) {
      const first = parseBoard(text);
      expect(first.ok, text).toBe(true);
      if (!first.ok) continue;
      expect(printBoard(first.board), text).toBe(text);
      const second = parseBoard(printBoard(first.board));
      expect(second.ok && second.board, text).toEqual(first.board);
    }
  });
});
