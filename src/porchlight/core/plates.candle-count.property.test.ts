import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { posKey } from './engine';
import { derivePlates } from './plates';

// Feature: porchlight-three-knocks, Property 1: Candle_Count reads only adjacent candles
// **Validates: Requirements 2.1, 2.4, 2.6, 2.8, 2.14**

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

const scenarioArb = boardArb.chain((board) => {
  const windows: string[] = [];
  board.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind === 'window') windows.push(posKey(r, c));
    }),
  );
  return fc.record({
    board: fc.constant(board),
    candles: fc.subarray(windows).map((s) => new Set(s)),
    toggle: windows.length > 0 ? fc.constantFrom(...windows) : fc.constant<string | null>(null),
  });
});

const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

describe('Property 1: Candle_Count reads only adjacent candles', () => {
  it('candleCount equals the candles on orthogonally adjacent windows', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, candles }) => {
        for (const p of derivePlates(board, candles)) {
          let expected = 0;
          for (const [dr, dc] of DIRS) {
            const r = p.pos.r + dr;
            const c = p.pos.c + dc;
            if (board.cells[r]?.[c]?.kind === 'window' && candles.has(posKey(r, c))) expected++;
          }
          expect(p.candleCount).toBe(expected);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('toggling a candle off a plate\'s adjacent windows leaves its count, sockets and latch unchanged', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, candles, toggle }) => {
        if (toggle === null) return;
        const next = new Set(candles);
        if (next.has(toggle)) next.delete(toggle);
        else next.add(toggle);
        const before = derivePlates(board, candles);
        const after = derivePlates(board, next);
        expect(after.length).toBe(before.length);
        before.forEach((b, i) => {
          const a = after[i]!;
          const touches = b.adjacent.some((w) => posKey(w.r, w.c) === toggle);
          if (touches) return;
          expect(a.candleCount).toBe(b.candleCount);
          expect(a.filledSockets).toBe(b.filledSockets);
          expect(a.hollowSockets).toBe(b.hollowSockets);
          expect(a.latched).toBe(b.latched);
          expect(a.overfilled).toBe(b.overfilled);
        });
      }),
      { numRuns: 200 },
    );
  });
});
