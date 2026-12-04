import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { posKey, type Pos } from './engine';
import { judgePlacement } from './judge';

// Feature: porchlight-three-knocks, Property 6: The Judge agrees with "no Conflict and no Overfilled_Plate" independent of the solution
// **Validates: Requirements 5.2, 5.13**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 4 }).map((clue): Cell => ({ kind: 'brick', clue })) },
);

// Arbitrary candle sets (not necessarily part of any solution) plus a candidate position.
const scenarioArb = fc
  .tuple(fc.integer({ min: 1, max: 7 }), fc.integer({ min: 1, max: 7 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .chain((cells) => {
        const board: Board = { rows, cols, cells };
        const windows: Pos[] = [];
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++) if (cells[r]![c]!.kind === 'window') windows.push({ r, c });
        if (windows.length === 0) return fc.constant({ board, candles: new Set<string>(), p: { r: 0, c: 0 } });
        return fc
          .tuple(fc.subarray(windows), fc.constantFrom(...windows))
          .map(([subset, p]) => ({
            board,
            candles: new Set(subset.map((w) => posKey(w.r, w.c))),
            p,
          }));
      }),
  );

const isWin = (b: Board, r: number, c: number): boolean => b.cells[r]?.[c]?.kind === 'window';

/** Independent oracle: does the new candle at p see any existing candle along open lines? */
function seesCandle(b: Board, candles: ReadonlySet<string>, p: Pos): boolean {
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    let r = p.r + dr;
    let c = p.c + dc;
    while (isWin(b, r, c)) {
      if (candles.has(posKey(r, c))) return true;
      r += dr;
      c += dc;
    }
  }
  return false;
}

/** Independent oracle: is any plate next to p over its target once p is added? */
function overfillsPlate(b: Board, candles: ReadonlySet<string>, p: Pos): boolean {
  const withP = new Set(candles).add(posKey(p.r, p.c));
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const r = p.r + dr;
    const c = p.c + dc;
    const cell = b.cells[r]?.[c];
    if (!cell || cell.kind !== 'brick' || cell.clue === null) continue;
    let count = 0;
    for (const [er, ec] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      if (isWin(b, r + er, c + ec) && withP.has(posKey(r + er, c + ec))) count++;
    }
    if (count > cell.clue) return true;
  }
  return false;
}

describe('Property 6: Judge agrees with no Conflict and no Overfilled_Plate', () => {
  it('accepts a new candle iff it sees no candle and overfills no plate, without any solution', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, candles, p }) => {
        fc.pre(isWin(board, p.r, p.c) && !candles.has(posKey(p.r, p.c)));
        const j = judgePlacement(board, candles, p);
        const sees = seesCandle(board, candles, p);
        const over = overfillsPlate(board, candles, p);

        expect(j.accepted).toBe(!sees && !over);
        expect(j.sightlines.length > 0).toBe(sees);
        expect(j.overfilled.length > 0).toBe(over);

        if (j.accepted) {
          expect(j.next.has(posKey(p.r, p.c))).toBe(true);
          expect(j.next.size).toBe(candles.size + 1);
        } else {
          expect(j.next).toEqual(candles);
        }
        // input is never mutated
        expect(candles.has(posKey(p.r, p.c))).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});
