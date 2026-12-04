import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState, posKey } from './engine';
import { derivePlates, progress } from './plates';

// Feature: porchlight-three-knocks, Property 4: Victory is exactly the three conditions
// **Validates: Requirements 3.9, 3.14**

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

/** Add candles in generated order, skipping any that would cause a Conflict or an Overfilled_Plate. */
function safeCandles(board: Board, subset: string[]): Set<string> {
  const candles = new Set<string>();
  for (const k of subset) {
    candles.add(k);
    if (computeState(board, candles).conflicts.length > 0 || derivePlates(board, candles).some((p) => p.overfilled)) {
      candles.delete(k);
    }
  }
  return candles;
}

function windowKeys(board: Board): string[] {
  const keys: string[] = [];
  board.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (cell.kind === 'window') keys.push(posKey(r, c));
    }),
  );
  return keys;
}

/** Arbitrary boards and safe candle sets. When `fitClues` is set, each numbered brick is
 *  rewritten to its actual candle count so that all Seals finish and Victory is reachable. */
const scenarioArb = (fitClues: boolean) =>
  boardArb.chain((board) =>
    fc.subarray(windowKeys(board)).map((subset) => {
      const candles = safeCandles(board, subset);
      let b = board;
      if (fitClues) {
        const fitted = derivePlates(board, candles);
        const cells = board.cells.map((row) => row.slice());
        for (const p of fitted) cells[p.pos.r]![p.pos.c] = { kind: 'brick', clue: p.candleCount };
        b = { rows: board.rows, cols: board.cols, cells };
      }
      return { board: b, candles: candles as ReadonlySet<string> };
    }),
  );

function check(board: Board, candles: ReadonlySet<string>): boolean {
  const state = computeState(board, candles);
  const plates = derivePlates(board, candles);
  // Preconditions of the property.
  expect(state.conflicts).toHaveLength(0);
  expect(plates.some((p) => p.overfilled)).toBe(false);

  const prog = progress(board, candles);
  const allLit = prog.litWindows === prog.windows;
  const allSealsFinished = plates.every((p) => p.latched);
  expect(prog.phase === 'victory').toBe(allLit && allSealsFinished);
  return prog.phase === 'victory';
}

describe('Property 4: Victory is exactly the three conditions', () => {
  it('with no Conflict and no Overfilled_Plate, Victory iff every Window is Lit and every Seal is finished', () => {
    fc.assert(
      fc.property(scenarioArb(false), ({ board, candles }) => {
        check(board, candles);
      }),
      { numRuns: 200 },
    );
  });

  it('holds on boards whose clues fit the candles, where Victory actually occurs', () => {
    let victories = 0;
    let nonVictories = 0;
    fc.assert(
      fc.property(scenarioArb(true), ({ board, candles }) => {
        if (check(board, candles)) victories++;
        else nonVictories++;
      }),
      { numRuns: 200 },
    );
    expect(victories).toBeGreaterThan(0);
    expect(nonVictories).toBeGreaterThan(0);
  });
});
