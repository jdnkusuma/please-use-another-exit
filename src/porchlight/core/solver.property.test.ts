import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState, posKey } from './engine';
import { countSolutions } from './solver';

// Feature: porchlight, Property 8: Solver agrees with brute force
// **Validates: Requirements 4.1**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 4 }).map((clue): Cell => ({ kind: 'brick', clue })) },
);

const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 1, max: 4 }), fc.integer({ min: 1, max: 4 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells): Board => ({ rows, cols, cells })),
  );

function bruteForceCount(b: Board): number {
  const wins: Array<[number, number]> = [];
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) if (b.cells[r]![c]!.kind === 'window') wins.push([r, c]);
  }
  let count = 0;
  for (let mask = 0; mask < 1 << wins.length; mask++) {
    const candles = new Set<string>();
    wins.forEach(([r, c], i) => {
      if (mask & (1 << i)) candles.add(posKey(r, c));
    });
    if (computeState(b, candles).solved) count++;
  }
  return count;
}

describe('solver vs brute force', () => {
  it('Property 8: countSolutions(b, 2) equals min(2, bruteForceCount(b))', () => {
    fc.assert(
      fc.property(boardArb, (b) => {
        expect(countSolutions(b, 2)).toBe(Math.min(2, bruteForceCount(b)));
      }),
      { numRuns: 500 },
    );
  });
});
