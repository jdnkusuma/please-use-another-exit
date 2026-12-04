import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from './board';
import type { Pos } from './engine';
import { step, type Action, type RunState } from './run';

// Feature: porchlight-three-knocks, Property 8: The attempt record advances by exactly one Costly_Action per Knock and never decreases
// **Validates: Requirements 6.9, 6.17**
//
// Oracle: a Costly_Action is a `rejected` or `snuffed` outcome of a Gesture on a scored night that is
// still playing. The oracle counts those from the Gesture's visible effect, independently of the
// reducer's own `knock` events.

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 1, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 4 }).map<Cell>((clue) => ({ kind: 'brick', clue })) },
);

const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 2, max: 6 }), fc.integer({ min: 2, max: 6 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells) => ({ rows, cols, cells })),
  );

const posArb = (b: Board): fc.Arbitrary<Pos> =>
  fc.record({ r: fc.integer({ min: 0, max: b.rows - 1 }), c: fc.integer({ min: 0, max: b.cols - 1 }) });

const actionArb = (b: Board): fc.Arbitrary<Action> =>
  fc.oneof(
    { weight: 6, arbitrary: posArb(b).map<Action>((pos) => ({ t: 'place', pos })) },
    { weight: 3, arbitrary: posArb(b).map<Action>((pos) => ({ t: 'snuff', pos })) },
    { weight: 1, arbitrary: posArb(b).map<Action>((pos) => ({ t: 'pencil', pos })) },
    { weight: 1, arbitrary: fc.constant<Action>({ t: 'startPractice' }) },
  );

const scenarioArb = boardArb.chain((board) =>
  fc.record({ board: fc.constant(board), actions: fc.array(actionArb(board), { minLength: 0, maxLength: 40 }) }),
);

const fresh = (): RunState => ({
  boardId: 'p8',
  candles: new Set<string>(),
  marks: new Set<string>(),
  record: { attempt: 1, outcome: 'playing' },
  practice: false,
});

describe('Property 8: attempt advancement', () => {
  it('attempt = min(1 + costly actions, 3), lost iff a third costly action preceded Victory, never decreases', () => {
    let reachedLost = 0;
    let sawKnock = 0;
    fc.assert(
      fc.property(scenarioArb, ({ board, actions }) => {
        let run = fresh();
        let costly = 0;
        let prevAttempt = run.record.attempt;
        let escaped = false;

        for (const a of actions) {
          const before = run;
          const wasScoredPlaying = before.record.outcome === 'playing' && !before.practice;
          const out = step(before, a, board);
          run = out.run;

          const isCostly =
            wasScoredPlaying && out.events.some((e) => e.t === 'rejected' || e.t === 'snuffed');
          if (isCostly) costly++;

          const knocks = out.events.filter((e) => e.t === 'knock').length;
          // Exactly one Knock per Costly_Action, none otherwise.
          expect(knocks).toBe(isCostly ? 1 : 0);
          if (knocks > 0) sawKnock++;

          if (out.events.some((e) => e.t === 'escaped')) escaped = true;

          if (escaped) {
            // Victory locks the record: no further Knocks, attempt frozen at the winning attempt.
            expect(run.record.outcome).toBe('escaped');
            expect(run.record.attempt).toBe(prevAttempt);
          } else {
            expect(run.record.attempt).toBe(Math.min(1 + costly, 3));
            expect(run.record.outcome === 'lost').toBe(costly >= 3);
            if (costly < 3) expect(run.record.outcome).toBe('playing');
          }

          // Never decreases.
          expect(run.record.attempt).toBeGreaterThanOrEqual(prevAttempt);
          // Advances by at most one per Gesture.
          expect(run.record.attempt - prevAttempt).toBeLessThanOrEqual(1);
          prevAttempt = run.record.attempt;
        }
        if (run.record.outcome === 'lost') reachedLost++;
      }),
      { numRuns: 300 },
    );
    expect(sawKnock).toBeGreaterThan(0);
    expect(reachedLost).toBeGreaterThan(0);
  });
});
