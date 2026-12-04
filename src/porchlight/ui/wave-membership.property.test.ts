import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from '../core/board';
import { toggle, posKey, type Pos } from '../core/engine';
import { planWave } from './wave';

// Feature: porchlight, Property 13: The wave touches exactly the windows whose lit state changes
// **Validates: Requirements 7.2, 7.6, 7.7**

const cellArb: fc.Arbitrary<Cell> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<Cell>({ kind: 'window' }) },
  { weight: 2, arbitrary: fc.constant<Cell>({ kind: 'brick', clue: null }) },
  {
    weight: 1,
    arbitrary: fc.integer({ min: 0, max: 4 }).map<Cell>((clue) => ({ kind: 'brick', clue })),
  },
);

const scenarioArb = fc
  .tuple(fc.integer({ min: 1, max: 7 }), fc.integer({ min: 1, max: 7 }))
  .chain(([rows, cols]) =>
    fc
      .array(fc.array(cellArb, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((cells): Board => ({ rows, cols, cells })),
  )
  .chain((board) => {
    const windows: Pos[] = [];
    for (let r = 0; r < board.rows; r++)
      for (let c = 0; c < board.cols; c++)
        if (board.cells[r]![c]!.kind === 'window') windows.push({ r, c });
    return fc.record({
      board: fc.constant(board),
      initial: fc.subarray(windows),
      origin: windows.length > 0 ? fc.constantFrom(...windows) : fc.constant<Pos | null>(null),
    });
  })
  .filter((s) => s.origin !== null);

/** Independent reference: is the window lit by any candle in its row/column sightline? */
function litSet(b: Board, candles: ReadonlySet<string>): Set<string> {
  const win = (r: number, c: number) =>
    r >= 0 && c >= 0 && r < b.rows && c < b.cols && b.cells[r]![c]!.kind === 'window';
  const lit = new Set<string>();
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      if (!win(r, c)) continue;
      let on = candles.has(posKey(r, c));
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        let rr = r + dr;
        let cc = c + dc;
        while (!on && win(rr, cc)) {
          if (candles.has(posKey(rr, cc))) on = true;
          rr += dr;
          cc += dc;
        }
      }
      if (on) lit.add(posKey(r, c));
    }
  }
  return lit;
}

describe('Property 13: wave membership', () => {
  it('planWave covers exactly the non-origin windows whose lit state differs, with matching kind', () => {
    fc.assert(
      fc.property(scenarioArb, ({ board, initial, origin }) => {
        const o = origin as Pos;
        const before = new Set(initial.map((p) => posKey(p.r, p.c)));
        const after = toggle(before, o, board);
        const steps = planWave(board, before, after, o);

        const litBefore = litSet(board, before);
        const litAfter = litSet(board, after);
        const expected = new Map<string, 'light' | 'dark'>();
        for (let r = 0; r < board.rows; r++) {
          for (let c = 0; c < board.cols; c++) {
            if (board.cells[r]![c]!.kind !== 'window') continue;
            if (r === o.r && c === o.c) continue;
            const k = posKey(r, c);
            if (litBefore.has(k) !== litAfter.has(k)) expected.set(k, litAfter.has(k) ? 'light' : 'dark');
          }
        }

        const got = new Map(steps.map((s) => [posKey(s.pos.r, s.pos.c), s.kind] as const));
        expect(steps.length).toBe(got.size); // no duplicates
        expect([...got.keys()].sort()).toEqual([...expected.keys()].sort());
        for (const [k, kind] of expected) expect(got.get(k)).toBe(kind);
        expect(got.has(posKey(o.r, o.c))).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});
