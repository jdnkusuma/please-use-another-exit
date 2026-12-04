import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from './board';
import { grade, step, type Action, type AttemptRecord, type RunState } from './run';

// Feature: porchlight-three-knocks, Property 9: A locked outcome fixes the attempt and the grade
// **Validates: Requirements 6.4, 6.5, 6.7, 6.18**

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

const actionArb = (b: Board): fc.Arbitrary<Action> => {
  const pos = fc.record({ r: fc.integer({ min: 0, max: b.rows - 1 }), c: fc.integer({ min: 0, max: b.cols - 1 }) });
  return fc.oneof(
    { weight: 5, arbitrary: pos.map<Action>((p) => ({ t: 'place', pos: p })) },
    { weight: 3, arbitrary: pos.map<Action>((p) => ({ t: 'snuff', pos: p })) },
    { weight: 2, arbitrary: pos.map<Action>((p) => ({ t: 'pencil', pos: p })) },
    { weight: 1, arbitrary: fc.constant<Action>({ t: 'startPractice' }) },
  );
};

const scenarioArb = boardArb.chain((board) =>
  fc.record({ board: fc.constant(board), actions: fc.array(actionArb(board), { minLength: 0, maxLength: 40 }) }),
);

const fresh = (): RunState => ({
  boardId: 'p9',
  candles: new Set<string>(),
  marks: new Set<string>(),
  record: { attempt: 1, outcome: 'playing' },
  practice: false,
});

function checkRecord(r: AttemptRecord): void {
  const g = grade(r);
  if (r.outcome === 'lost') {
    expect(r.attempt).toBe(3);
    expect(g).toBe('X/3');
  } else if (r.outcome === 'escaped') {
    expect(g).toBe(`${r.attempt}/3`);
  } else {
    expect(g).toBeNull();
  }
  // N/3 only when escaped on attempt N.
  if (g !== null && g !== 'X/3') {
    expect(r.outcome).toBe('escaped');
    expect(g).toBe(`${r.attempt}/3`);
  }
}

describe('Property 9: a locked outcome fixes the attempt and the grade', () => {
  it('lost implies attempt 3, N/3 only when escaped on N, and a locked record never changes', () => {
    let sawLost = 0;
    let sawEscaped = 0;
    fc.assert(
      fc.property(scenarioArb, ({ board, actions }) => {
        let run = fresh();
        let locked: AttemptRecord | null = null;
        for (const a of actions) {
          run = step(run, a, board).run;
          checkRecord(run.record);
          if (locked) {
            // Locked: attempt, outcome and grade are fixed, including during practice.
            expect(run.record).toEqual(locked);
          } else if (run.record.outcome !== 'playing') {
            locked = { ...run.record };
            if (locked.outcome === 'lost') sawLost++;
            else sawEscaped++;
          }
          if (run.practice) expect(run.record.outcome).toBe('lost');
        }
      }),
      { numRuns: 500 },
    );
    expect(sawLost).toBeGreaterThan(0);
    expect(sawEscaped).toBeGreaterThan(0);
  });
});
