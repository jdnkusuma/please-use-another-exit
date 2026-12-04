import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from '../core/board';
import { step, type Action, type GameEvent, type RunState } from '../core/run';
import { makeGestureGate } from './gesture-gate';

// Feature: porchlight-three-knocks, Property 10: One gesture spends at most one Knock
// **Validates: Requirements 6.9, 6.10, 6.12**
//
// A Gesture is a pointerdown followed by its synthesized click on the same target, or a key press
// followed by auto-repeats. Routed through the GestureGate and then `step`, it changes `attempt`
// by at most 1 and emits at most one `knock` event.

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 1, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 4 }).map<Cell>((clue) => ({ kind: 'brick', clue })) },
);
const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 2, max: 7 }), fc.integer({ min: 2, max: 7 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells) => ({ rows, cols, cells })),
  );

type Gesture =
  | { kind: 'pointer'; action: Action; clickDelay: number; gap: number }
  | { kind: 'key'; action: Action; repeats: number; gap: number };

const scenarioArb = boardArb.chain((board) => {
  const posArb = fc.record({ r: fc.integer({ min: 0, max: board.rows - 1 }), c: fc.integer({ min: 0, max: board.cols - 1 }) });
  const actionArb: fc.Arbitrary<Action> = fc.oneof(
    posArb.map<Action>((pos) => ({ t: 'place', pos })),
    posArb.map<Action>((pos) => ({ t: 'snuff', pos })),
    posArb.map<Action>((pos) => ({ t: 'pencil', pos })),
  );
  const gestureArb: fc.Arbitrary<Gesture> = fc.oneof(
    fc.record({
      kind: fc.constant<'pointer'>('pointer'),
      action: actionArb,
      clickDelay: fc.integer({ min: 0, max: 900 }),
      gap: fc.integer({ min: 1, max: 1500 }),
    }),
    fc.record({
      kind: fc.constant<'key'>('key'),
      action: actionArb,
      repeats: fc.integer({ min: 0, max: 6 }),
      gap: fc.integer({ min: 1, max: 1500 }),
    }),
  );
  const candlesArb = fc.array(posArb, { maxLength: 6 });
  return fc.record({
    board: fc.constant(board),
    candles: candlesArb,
    attempt: fc.constantFrom<1 | 2 | 3>(1, 2, 3),
    gestures: fc.array(gestureArb, { minLength: 1, maxLength: 8 }),
  });
});

describe('Property 10: One gesture spends at most one Knock', () => {
  it('changes attempt by at most 1 and emits at most one knock per Gesture', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, candles, attempt, gestures }) => {
        let run: RunState = {
          boardId: 'p10',
          candles: new Set(candles.map((p) => `${p.r},${p.c}`)),
          marks: new Set(),
          record: { attempt, outcome: 'playing' },
          practice: false,
        };
        let now = 0;
        let knocks: GameEvent[] = [];
        const gate = makeGestureGate(
          (a) => {
            const res = step(run, a, board);
            run = res.run;
            for (const e of res.events) {
              if (e.t === 'knock') {
                knocks.push(e);
                gate.noteKnock(now);
              }
            }
          },
          { now: () => now },
        );

        gestures.forEach((g, i) => {
          const target = { id: i };
          const before = run.record.attempt;
          knocks = [];
          const alreadyOver = run.record.outcome !== 'playing';
          now += g.gap;
          if (g.kind === 'pointer') {
            gate.onPointerDown({ target, timeStamp: now }, () => g.action);
            now += g.clickDelay;
            gate.onClick({ target, timeStamp: now }, () => g.action);
          } else {
            gate.onKey({ repeat: false, timeStamp: now }, () => g.action);
            for (let k = 0; k < g.repeats; k++) {
              now += 30;
              gate.onKey({ repeat: true, timeStamp: now }, () => g.action);
            }
          }
          const after = run.record.attempt;
          expect(knocks.length).toBeLessThanOrEqual(1);
          expect(after - before).toBeLessThanOrEqual(1);
          expect(after).toBeGreaterThanOrEqual(before);
          if (alreadyOver) expect(knocks.length).toBe(0);
        });
      }),
      { numRuns: 200 },
    );
  });
});
