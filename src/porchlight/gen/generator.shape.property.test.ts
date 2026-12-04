import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { generateBoard, GENERATOR_VERSION } from './generator';
import { parseBoard } from '../core/board';
import { countSolutions } from '../core/solver';

// Feature: porchlight-three-knocks, Property: Generator output shape
// **Validates: Requirements 17.9**
describe('generateBoard output shape', () => {
  it('accepted boards are 5x5 with >=1 Plate, >=5 Windows, and a consistent unique solution', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 365 }), (night) => {
        const g = generateBoard(night);
        expect(g.generatorVersion).toBe(GENERATOR_VERSION);
        expect(g.night).toBe(night);

        const parsed = parseBoard(g.board);
        expect(parsed.ok).toBe(true);
        if (!parsed.ok) return;
        const b = parsed.board;
        expect(b.rows).toBe(5);
        expect(b.cols).toBe(5);

        const windows: string[] = [];
        let plates = 0;
        for (let r = 0; r < 5; r++)
          for (let c = 0; c < 5; c++) {
            const cell = b.cells[r]![c]!;
            if (cell.kind === 'window') windows.push(`${r},${c}`);
            else if (cell.clue !== null) plates++;
          }
        expect(windows.length).toBeGreaterThanOrEqual(5);
        expect(plates).toBeGreaterThanOrEqual(1);

        // Solution: candles on distinct windows, no two see each other, every window lit, plates match.
        const candles = new Set(g.solution);
        expect(candles.size).toBe(g.solution.length);
        const isWin = (r: number, c: number) => r >= 0 && c >= 0 && r < 5 && c < 5 && b.cells[r]![c]!.kind === 'window';
        for (const k of candles) {
          const [r, c] = k.split(',').map(Number) as [number, number];
          expect(isWin(r, c)).toBe(true);
        }
        const lit = new Set<string>();
        for (const k of candles) {
          const [r, c] = k.split(',').map(Number) as [number, number];
          lit.add(k);
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
            let rr = r + dr;
            let cc = c + dc;
            while (isWin(rr, cc)) {
              expect(candles.has(`${rr},${cc}`)).toBe(false);
              lit.add(`${rr},${cc}`);
              rr += dr;
              cc += dc;
            }
          }
        }
        expect(lit.size).toBe(windows.length);
        for (let r = 0; r < 5; r++)
          for (let c = 0; c < 5; c++) {
            const cell = b.cells[r]![c]!;
            if (cell.kind === 'brick' && cell.clue !== null) {
              let n = 0;
              for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) if (candles.has(`${r + dr},${c + dc}`)) n++;
              expect(n).toBe(cell.clue);
            }
          }
        expect(countSolutions(b, 2)).toBe(1);
      }),
      { numRuns: 100 },
    );
  });
});
