import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { deduce } from './deduce';
import { generateBoard } from './generator';
import { parseBoard, type Board } from '../core/board';
import { countSolutions } from '../core/solver';

// Feature: porchlight-three-knocks, Property: Deduction trace soundness and completeness
// **Validates: Requirements 18.7, 18.8**

const PLACING = new Set(['Fill_Rule', 'Sole_Source_Rule']);

/** Brute-force every valid Candle set (independent of the Solver under test). */
function bruteSolutions(b: Board): string[][] {
  const wins: Array<[number, number]> = [];
  for (let r = 0; r < b.rows; r++)
    for (let c = 0; c < b.cols; c++) if (b.cells[r]![c]!.kind === 'window') wins.push([r, c]);
  const out: string[][] = [];
  const isWin = (r: number, c: number) =>
    r >= 0 && c >= 0 && r < b.rows && c < b.cols && b.cells[r]![c]!.kind === 'window';
  for (let m = 0; m < 1 << wins.length; m++) {
    const set = new Set<string>();
    wins.forEach(([r, c], i) => m & (1 << i) && set.add(`${r},${c}`));
    let ok = true;
    const lit = new Set<string>();
    for (const [r, c] of wins) {
      if (!set.has(`${r},${c}`)) continue;
      lit.add(`${r},${c}`);
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        let a = r + dr;
        let d = c + dc;
        while (isWin(a, d)) {
          if (set.has(`${a},${d}`)) ok = false;
          lit.add(`${a},${d}`);
          a += dr;
          d += dc;
        }
      }
    }
    if (!ok || lit.size !== wins.length) continue;
    for (let r = 0; r < b.rows && ok; r++)
      for (let c = 0; c < b.cols && ok; c++) {
        const cell = b.cells[r]![c]!;
        if (cell.kind === 'brick' && cell.clue !== null) {
          const n = ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).filter(([dr, dc]) =>
            set.has(`${r + dr},${c + dc}`),
          ).length;
          if (n !== cell.clue) ok = false;
        }
      }
    if (ok) out.push([...set].sort());
  }
  return out;
}

function check(b: Board, solution: string[]): void {
  const sol = new Set(solution);
  const res = deduce(b);
  const decided = new Set<string>();
  for (const step of res.trace) {
    for (const w of step.windows) {
      decided.add(w);
      // Soundness: each conclusion agrees with the unique solution.
      expect(sol.has(w)).toBe(PLACING.has(step.rule));
    }
  }
  if (res.solved) {
    expect(res.candles).toEqual([...solution].sort());
    const all: string[] = [];
    for (let r = 0; r < b.rows; r++)
      for (let c = 0; c < b.cols; c++) if (b.cells[r]![c]!.kind === 'window') all.push(`${r},${c}`);
    for (const w of all) expect(decided.has(w)).toBe(true);
  }
}

describe('deduce trace soundness and completeness', () => {
  it('holds for generated boards over arbitrary nights', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 365 }), (night) => {
        const g = generateBoard(night);
        const p = parseBoard(g.board);
        if (!p.ok) throw new Error('unparseable generated board');
        expect(countSolutions(p.board, 2)).toBe(1);
        check(p.board, [...g.solution]);
        expect(deduce(p.board).solved).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('holds for random small boards with a unique solution', () => {
    const cell = fc.constantFrom('.', '.', '.', '#', '0', '1', '2', '3');
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 4 }),
        fc.integer({ min: 2, max: 4 }),
        fc.array(cell, { minLength: 16, maxLength: 16 }),
        (rows, cols, cs) => {
          const text = Array.from({ length: rows }, (_, r) => cs.slice(r * cols, r * cols + cols).join('')).join('/');
          const p = parseBoard(text);
          fc.pre(p.ok);
          if (!p.ok) return;
          const sols = bruteSolutions(p.board);
          fc.pre(sols.length === 1 && countSolutions(p.board, 2) === 1);
          check(p.board, sols[0]!);
        },
      ),
      { numRuns: 300 },
    );
  });
});
