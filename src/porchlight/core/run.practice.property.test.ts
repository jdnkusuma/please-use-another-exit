import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState, posKey } from './engine';
import { step, type Action, type RunState } from './run';

// Feature: porchlight-three-knocks, Property 17: Practice completion is exactly the engine's solved condition
// **Validates: Requirements 9.7, 9.14, 9.16**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 4, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 4 }).map<Cell>((clue) => ({ kind: 'brick', clue })) },
);

const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 1, max: 4 }), fc.integer({ min: 1, max: 4 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells) => ({ rows, cols, cells })),
  );

const actionArb = (b: Board): fc.Arbitrary<Action> => {
  const pos = fc.record({ r: fc.integer({ min: 0, max: b.rows - 1 }), c: fc.integer({ min: 0, max: b.cols - 1 }) });
  return fc.oneof(
    { weight: 6, arbitrary: pos.map<Action>((p) => ({ t: 'place', pos: p })) },
    { weight: 3, arbitrary: pos.map<Action>((p) => ({ t: 'snuff', pos: p })) },
    { weight: 1, arbitrary: pos.map<Action>((p) => ({ t: 'pencil', pos: p })) },
    { weight: 1, arbitrary: fc.constant<Action>({ t: 'startPractice' }) },
  );
};

const scenarioArb = boardArb.chain((board) =>
  fc.record({ board: fc.constant(board), actions: fc.array(actionArb(board), { minLength: 0, maxLength: 40 }) }),
);

const lostRun = (): RunState => ({
  boardId: 'p17',
  candles: new Set<string>(),
  marks: new Set<string>(),
  record: { attempt: 3, outcome: 'lost' },
  practice: false,
});

describe('Property 17: practice completion is exactly the engine solved condition', () => {
  it('practiceSolved is raised iff computeState().solved, and the record never changes', () => {
    let sawSolved = 0;
    let sawUnsolvedPlace = 0;
    fc.assert(
      fc.property(scenarioArb, ({ board, actions }) => {
        let run = step(lostRun(), { t: 'startPractice' }, board).run;
        expect(run.practice).toBe(true);
        const record = { ...run.record };
        for (const a of actions) {
          const before = run;
          const out = step(run, a, board);
          run = out.run;
          const raised = out.events.some((e) => t(e) === 'practiceSolved');
          const accepted =
            (a.t === 'place' &&
              board.cells[a.pos.r]![a.pos.c]!.kind === 'window' &&
              !before.candles.has(posKey(a.pos.r, a.pos.c))) ||
            (a.t === 'snuff' && before.candles.has(posKey(a.pos.r, a.pos.c)));
          if (accepted) {
            const solved = computeState(board, run.candles).solved;
            expect(raised).toBe(solved);
            if (solved) sawSolved++;
            else sawUnsolvedPlace++;
          } else {
            expect(raised).toBe(false);
          }
          expect(out.events.some((e) => t(e) === 'escaped' || t(e) === 'knock')).toBe(false);
          expect(run.record).toEqual(record);
          expect(run.practice).toBe(true);
        }
      }),
      { numRuns: 500 },
    );
    expect(sawSolved).toBeGreaterThan(0);
    expect(sawUnsolvedPlace).toBeGreaterThan(0);
  });

  it('a solved-looking board with a Conflict never raises practiceSolved', () => {
    // Two windows in one row, no bricks between them: they see each other (Conflict).
    const board: Board = { rows: 1, cols: 2, cells: [[{ kind: 'window' }, { kind: 'window' }]] };
    let run = step(lostRun(), { t: 'startPractice' }, board).run;
    run = step(run, { t: 'place', pos: { r: 0, c: 0 } }, board).run;
    const out = step(run, { t: 'place', pos: { r: 0, c: 1 } }, board);
    expect(computeState(board, out.run.candles).solved).toBe(false);
    expect(out.events.map(t)).not.toContain('practiceSolved');
  });
});

function t(e: { t: string }): string {
  return e.t;
}
