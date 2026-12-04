import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState, posKey, type Pos } from './engine';

// Feature: porchlight, Property 2: Conflicts match mutual sight
// **Validates: Requirements 2.2, 2.3**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 4 }).map((clue): Cell => ({ kind: 'brick', clue })) },
);

const scenarioArb: fc.Arbitrary<{ board: Board; candles: Set<string> }> = fc
  .tuple(fc.integer({ min: 1, max: 7 }), fc.integer({ min: 1, max: 7 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .chain((cells) => {
        const board: Board = { rows, cols, cells };
        const windows: string[] = [];
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++) if (cells[r]![c]!.kind === 'window') windows.push(posKey(r, c));
        return fc
          .subarray(windows)
          .map((subset) => ({ board, candles: new Set(subset) }));
      }),
  );

/** Independent oracle: same row/column, every cell strictly between is a window. */
function sees(b: Board, a: Pos, o: Pos): boolean {
  if (a.r === o.r && a.c === o.c) return false;
  if (a.r !== o.r && a.c !== o.c) return false;
  if (a.r === o.r) {
    for (let c = Math.min(a.c, o.c) + 1; c < Math.max(a.c, o.c); c++)
      if (b.cells[a.r]![c]!.kind !== 'window') return false;
  } else {
    for (let r = Math.min(a.r, o.r) + 1; r < Math.max(a.r, o.r); r++)
      if (b.cells[r]![a.c]!.kind !== 'window') return false;
  }
  return true;
}

const parse = (k: string): Pos => {
  const [r, c] = k.split(',').map(Number);
  return { r: r!, c: c! };
};

describe('Property 2: Conflicts match mutual sight', () => {
  it('a candle is in conflict iff another candle sees it', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, candles }) => {
        const list = [...candles].map(parse);
        const expected = new Set(
          list.filter((p) => list.some((o) => sees(board, p, o))).map((p) => posKey(p.r, p.c)),
        );
        const state = computeState(board, candles);
        expect(new Set(state.conflicts.map((p) => posKey(p.r, p.c)))).toEqual(expected);
        expect(state.conflicts.length).toBe(expected.size);
        // sightlines list each conflicting pair exactly once
        const pairs = list.flatMap((p, i) => list.slice(i + 1).filter((o) => sees(board, p, o)));
        expect(state.sightlines.length).toBe(pairs.length);
        for (const [a, o] of state.sightlines) expect(sees(board, a, o)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('removing one candle of a pair clears the other unless a third candle sees it', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, candles }) => {
        const state = computeState(board, candles);
        for (const [a, o] of state.sightlines) {
          const without = new Set(candles);
          without.delete(posKey(a.r, a.c));
          const after = computeState(board, without);
          const stillInConflict = after.conflicts.some((p) => p.r === o.r && p.c === o.c);
          const thirdSees = [...without].map(parse).some((t) => sees(board, o, t));
          expect(stillInConflict).toBe(thirdSees);
        }
      }),
      { numRuns: 100 },
    );
  });
});
