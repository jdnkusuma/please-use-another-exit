import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState } from './engine';

// Feature: porchlight, Property 4: Solved state is exactly the three conditions
// **Validates: Requirements 2.6**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 4 }).map((clue): Cell => ({ kind: 'brick', clue })) },
);

const boardAndCandlesArb = fc
  .tuple(fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 6 }))
  .chain(([rows, cols]) =>
    fc.tuple(
      fc.array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows }),
      fc.array(fc.boolean(), { minLength: rows * cols, maxLength: rows * cols }),
      fc.constant(rows),
      fc.constant(cols),
    ),
  )
  .map(([cells, flags, rows, cols]) => {
    const board: Board = { rows, cols, cells };
    const candles = new Set<string>();
    flags.forEach((on, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      if (on && cells[r]![c]!.kind === 'window') candles.add(`${r},${c}`);
    });
    return { board, candles };
  });

/** Independent oracle: evaluates the three conditions straight from the rules. */
function oracle(b: Board, candles: ReadonlySet<string>): { allLit: boolean; cluesOk: boolean; noConflict: boolean } {
  const win = (r: number, c: number) =>
    r >= 0 && c >= 0 && r < b.rows && c < b.cols && b.cells[r]![c]!.kind === 'window';
  const has = (r: number, c: number) => win(r, c) && candles.has(`${r},${c}`);
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

  let allLit = true;
  let noConflict = true;
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      if (!win(r, c)) continue;
      let lit = has(r, c);
      for (const [dr, dc] of dirs) {
        let rr = r + dr;
        let cc = c + dc;
        while (win(rr, cc)) {
          if (has(rr, cc)) {
            lit = true;
            if (has(r, c)) noConflict = false;
            break;
          }
          rr += dr;
          cc += dc;
        }
      }
      if (!lit) allLit = false;
    }
  }

  let cluesOk = true;
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      const cell = b.cells[r]![c]!;
      if (cell.kind !== 'brick' || cell.clue === null) continue;
      const n = dirs.filter(([dr, dc]) => has(r + dr, c + dc)).length;
      if (n !== cell.clue) cluesOk = false;
    }
  }
  return { allLit, cluesOk, noConflict };
}

describe('Property 4: Solved state is exactly the three conditions', () => {
  it('solved iff every window lit, every numbered brick satisfied, and no conflict', () => {
    fc.assert(
      fc.property(boardAndCandlesArb, ({ board, candles }) => {
        const o = oracle(board, candles);
        expect(computeState(board, candles).solved).toBe(o.allLit && o.cluesOk && o.noConflict);
      }),
      { numRuns: 300 },
    );
  });

  it('is not trivially always false: a known solved board is solved', () => {
    const board: Board = {
      rows: 1,
      cols: 3,
      cells: [[{ kind: 'window' }, { kind: 'window' }, { kind: 'brick', clue: 0 }]],
    };
    // Candle at (0,0) lights (0,0),(0,1); brick 0 at (0,2) is adjacent to (0,1) which has no candle.
    expect(computeState(board, new Set(['0,0'])).solved).toBe(true);
    expect(computeState(board, new Set(['0,0', '0,1'])).solved).toBe(false);
    expect(computeState(board, new Set()).solved).toBe(false);
  });
});
