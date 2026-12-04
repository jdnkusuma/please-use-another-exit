import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState, posKey, type Pos } from './engine';
import { derivePlates, progress } from './plates';
import { step, type AttemptRecord, type RunState } from './run';

// Feature: porchlight-three-knocks, Property 11: Pencil marks round-trip with no side effect
// **Validates: Requirements 8.3, 8.6, 8.12**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 3, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 4 }).map<Cell>((clue) => ({ kind: 'brick', clue })) },
);

const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 1, max: 5 }), fc.integer({ min: 1, max: 5 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells) => ({ rows, cols, cells })),
  );

const recordArb: fc.Arbitrary<AttemptRecord> = fc.oneof(
  fc.constantFrom<1 | 2 | 3>(1, 2, 3).map<AttemptRecord>((attempt) => ({ attempt, outcome: 'playing' })),
  fc.constantFrom<1 | 2 | 3>(1, 2, 3).map<AttemptRecord>((attempt) => ({ attempt, outcome: 'escaped' })),
  fc.constant<AttemptRecord>({ attempt: 3, outcome: 'lost' }),
);

interface Scenario {
  board: Board;
  run: RunState;
  pos: Pos;
}

// Any Board, any Candle set (windows only), any Pencil_Mark set (windows only), any record.
const scenarioArb: fc.Arbitrary<Scenario> = boardArb.chain((board) => {
  const windows: Pos[] = [];
  for (let r = 0; r < board.rows; r++)
    for (let c = 0; c < board.cols; c++) if (board.cells[r]![c]!.kind === 'window') windows.push({ r, c });
  const subset = fc.subarray(windows);
  return fc
    .record({
      candles: subset,
      marks: subset,
      record: recordArb,
      practice: fc.boolean(),
      pos: fc.record({ r: fc.integer({ min: 0, max: board.rows - 1 }), c: fc.integer({ min: 0, max: board.cols - 1 }) }),
    })
    .map(({ candles, marks, record, practice, pos }) => ({
      board,
      pos,
      run: {
        boardId: 'p11',
        candles: new Set(candles.map((p) => posKey(p.r, p.c))),
        marks: new Set(marks.map((p) => posKey(p.r, p.c))),
        record,
        practice: practice && record.outcome === 'lost',
      },
    }));
});

const snapshot = (b: Board, run: RunState) => ({
  candles: [...run.candles].sort(),
  lit: computeState(b, run.candles).lit,
  solved: computeState(b, run.candles).solved,
  progress: progress(b, run.candles),
  plates: derivePlates(b, run.candles),
  record: { ...run.record },
  practice: run.practice,
  boardId: run.boardId,
});

describe('Property 11: Pencil marks round-trip with no side effect', () => {
  it('toggling the same mark twice restores the run; one toggle changes only the marks', () => {
    let sawToggle = 0;
    fc.assert(
      fc.property(scenarioArb, ({ board, run, pos }) => {
        const before = snapshot(board, run);
        const marksBefore = [...run.marks].sort();

        const first = step(run, { t: 'pencil', pos }, board);
        const second = step(first.run, { t: 'pencil', pos }, board);

        // No side effect: no events, and everything except marks is unchanged after each toggle.
        expect(first.events).toEqual([]);
        expect(second.events).toEqual([]);
        expect(snapshot(board, first.run)).toEqual(before);
        expect(snapshot(board, second.run)).toEqual(before);

        // Round trip: the mark set is restored.
        expect([...second.run.marks].sort()).toEqual(marksBefore);

        // A toggle on an active, empty Window flips exactly that mark.
        const key = posKey(pos.r, pos.c);
        const active = run.record.outcome === 'playing' || run.practice;
        const isWindow = board.cells[pos.r]![pos.c]!.kind === 'window';
        if (active && isWindow && !run.candles.has(key)) {
          sawToggle++;
          expect(first.run.marks.has(key)).toBe(!run.marks.has(key));
        }
      }),
      { numRuns: 500 },
    );
    expect(sawToggle).toBeGreaterThan(0);
  });
});
