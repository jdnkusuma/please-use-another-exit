import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { posKey } from './engine';
import { derivePlates } from './plates';

// Feature: porchlight-three-knocks, Property 2: Sockets and Latch agree with Candle_Count
// **Validates: Requirements 2.3, 2.5, 2.7, 2.15**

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

/** A board plus a candle set with no Overfilled_Plate: candles are added in the
 *  generated order and any candle that would overfill a Plate is skipped. */
const boardWithSafeCandlesArb = boardArb.chain((board) => {
  const windows: string[] = [];
  board.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind === 'window') windows.push(posKey(r, c));
    }),
  );
  return fc.subarray(windows).map((subset) => {
    const candles = new Set<string>();
    for (const k of subset) {
      candles.add(k);
      if (derivePlates(board, candles).some((p) => p.overfilled)) candles.delete(k);
    }
    return { board, candles: candles as ReadonlySet<string> };
  });
});

describe('Property 2: Sockets and Latch agree with Candle_Count', () => {
  it('filled sockets equal the count, the target is drawn as sockets, and the latch closes iff count equals target', () => {
    fc.assert(
      fc.property(boardWithSafeCandlesArb, ({ board, candles }) => {
        for (const p of derivePlates(board, candles)) {
          expect(p.overfilled).toBe(false);
          expect(p.filledSockets).toBe(p.candleCount);
          expect(p.hollowSockets).toBe(p.target - p.candleCount);
          expect(p.filledSockets + p.hollowSockets).toBe(p.target);
          expect(p.latched).toBe(p.candleCount === p.target);
          expect(p.latched).toBe(p.hollowSockets === 0);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('a Zero_Plate is latched with no sockets on an empty board', () => {
    fc.assert(
      fc.property(boardArb, (board) => {
        for (const p of derivePlates(board, new Set())) {
          if (p.target !== 0) continue;
          expect(p.latched).toBe(true);
          expect(p.filledSockets).toBe(0);
          expect(p.hollowSockets).toBe(0);
        }
      }),
      { numRuns: 100 },
    );
  });
});
