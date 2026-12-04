import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from './board';
import { computeState, toggle, posKey, type Pos } from './engine';

// Feature: porchlight, Property 5: Any toggle sequence is allowed, and toggling twice restores state
// **Validates: Requirements 2.7, 2.8, 3.3, 3.4**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  {
    weight: 2,
    arbitrary: fc.integer({ min: 0, max: 4 }).map<Cell>((clue) => ({ kind: 'brick', clue })),
  },
);

const boardArb: fc.Arbitrary<Board> = fc
  .tuple(fc.integer({ min: 1, max: 7 }), fc.integer({ min: 1, max: 7 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells) => ({ rows, cols, cells })),
  );

const posArb = (b: Board): fc.Arbitrary<Pos> =>
  fc.record({ r: fc.integer({ min: 0, max: b.rows - 1 }), c: fc.integer({ min: 0, max: b.cols - 1 }) });

const scenarioArb = boardArb.chain((board) =>
  fc.record({
    board: fc.constant(board),
    initial: fc.array(posArb(board), { maxLength: 12 }),
    seq: fc.array(posArb(board), { maxLength: 30 }),
    p: posArb(board),
  }),
);

const isWindow = (b: Board, p: Pos): boolean => b.cells[p.r]![p.c]!.kind === 'window';

function startSet(b: Board, initial: Pos[]): Set<string> {
  return new Set(initial.filter((p) => isWindow(b, p)).map((p) => posKey(p.r, p.c)));
}

function stateView(b: Board, s: ReadonlySet<string>) {
  const st = computeState(b, s);
  return { lit: st.lit, conflicts: st.conflicts, clues: [...st.clues.entries()], solved: st.solved };
}

describe('Property 5: toggling', () => {
  it('toggling a window twice restores the set and the computed state', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, initial, p }) => {
        const s0 = startSet(board, initial);
        const s2 = toggle(toggle(s0, p, board), p, board);
        expect([...s2].sort()).toEqual([...s0].sort());
        expect(stateView(board, s2)).toEqual(stateView(board, s0));
      }),
      { numRuns: 100 },
    );
  });

  it('any toggle sequence equals the per-window parity set; bricks never change it', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, initial, seq }) => {
        const s0 = startSet(board, initial);
        let s: Set<string> = s0;
        for (const p of seq) s = toggle(s, p, board);
        const expected = new Set(s0);
        for (const p of seq) {
          if (!isWindow(board, p)) continue;
          const k = posKey(p.r, p.c);
          if (expected.has(k)) expected.delete(k);
          else expected.add(k);
        }
        expect([...s].sort()).toEqual([...expected].sort());
      }),
      { numRuns: 100 },
    );
  });

  it('toggling a brick leaves the set unchanged', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, initial, p }) => {
        fc.pre(!isWindow(board, p));
        const s0 = startSet(board, initial);
        expect([...toggle(s0, p, board)].sort()).toEqual([...s0].sort());
      }),
      { numRuns: 100 },
    );
  });
});
