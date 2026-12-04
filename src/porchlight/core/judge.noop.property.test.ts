import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from './board';
import { posKey, type Pos } from './engine';
import { judgePlacement } from './judge';

// Feature: porchlight-three-knocks, Property 7: A rejected placement is a no-op except for one Knock
// **Validates: Requirements 5.3, 5.14**
//
// Judge level only: a rejected Judgement leaves `next` equal to the input Candle set and does not
// mutate the input. The reducer-level half (the Attempt_Record gains exactly one Knock) is covered
// once core/run.ts exists (task 4.1).

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 1, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 4 }).map<Cell>((clue) => ({ kind: 'brick', clue })) },
);

const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 2, max: 7 }), fc.integer({ min: 2, max: 7 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells) => ({ rows, cols, cells })),
  );

const posArb = (b: Board): fc.Arbitrary<Pos> =>
  fc.record({ r: fc.integer({ min: 0, max: b.rows - 1 }), c: fc.integer({ min: 0, max: b.cols - 1 }) });

const scenarioArb = boardArb.chain((board) =>
  fc.record({
    board: fc.constant(board),
    initial: fc.array(posArb(board), { maxLength: 20 }),
    p: posArb(board),
  }),
);

describe('Property 7: rejected placement is a no-op (Judge level)', () => {
  it('a rejected Judgement leaves next equal to the input and does not mutate it', () => {
    let rejected = 0;
    fc.assert(
      fc.property(scenarioArb, ({ board, initial, p }) => {
        const candles = new Set(
          initial.filter((q) => board.cells[q.r]![q.c]!.kind === 'window').map((q) => posKey(q.r, q.c)),
        );
        const before = [...candles];
        const result = judgePlacement(board, candles, p);

        // Input is never mutated, accepted or not.
        expect([...candles]).toEqual(before);

        if (!result.accepted) {
          rejected++;
          expect(result.next).not.toBe(candles);
          expect(result.next.size).toBe(candles.size);
          expect([...result.next].sort()).toEqual([...candles].sort());
          expect(result.next.has(posKey(p.r, p.c))).toBe(false);
          // At least one reason, so the caller spends exactly one Knock for the Gesture.
          expect(result.sightlines.length + result.overfilled.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 300 },
    );
    expect(rejected).toBeGreaterThan(0);
  });
});
