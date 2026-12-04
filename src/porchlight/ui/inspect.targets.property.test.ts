// Feature: porchlight-three-knocks, Property 5: Plate inspection outlines exactly the adjacent set
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from '../core/board';
import { posKey } from '../core/engine';
import { derivePlates, type Phase } from '../core/plates';
import { createInspector, inspectCaption, inspectTargets } from './inspect';

interface Scenario {
  board: Board;
  candles: Set<string>;
}

const scenario: fc.Arbitrary<Scenario> = fc
  .record({ rows: fc.integer({ min: 1, max: 6 }), cols: fc.integer({ min: 1, max: 6 }) })
  .chain(({ rows, cols }) => {
    const grid = <T>(a: fc.Arbitrary<T>) =>
      fc.array(fc.array(a, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows });
    return fc
      .record({
        kinds: grid(fc.oneof(fc.constant(-1), fc.constant(-2), fc.integer({ min: 0, max: 4 }))),
        candles: grid(fc.boolean()),
      })
      .map(({ kinds, candles }) => {
        // -1 window, -2 plain brick, 0..4 numbered brick
        const cells: Cell[][] = kinds.map((row) =>
          row.map((k): Cell =>
            k === -1 ? { kind: 'window' } : k === -2 ? { kind: 'brick', clue: null } : { kind: 'brick', clue: k },
          ),
        );
        const set = new Set<string>();
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++)
            if (cells[r]![c]!.kind === 'window' && candles[r]![c]) set.add(posKey(r, c));
        return { board: { rows, cols, cells }, candles: set };
      });
  });

const phases: Phase[] = ['building', 'litUnfinished', 'victory'];

/** Minimal element stand-in that records attributes and text. */
function fakeEl() {
  const attrs = new Set<string>();
  return {
    attrs,
    textContent: '',
    setAttribute: (n: string) => void attrs.add(n),
    removeAttribute: (n: string) => void attrs.delete(n),
  };
}

describe('Property 5: plate inspection targeting', () => {
  it('inspectTargets is exactly the orthogonal playable neighbours, and the caption number is the Candle_Count', () => {
    // **Validates: Requirements 4.1, 4.4, 4.5, 4.14**
    fc.assert(
      fc.property(scenario, fc.constantFrom(...phases), ({ board, candles }, phase) => {
        for (const p of derivePlates(board, candles)) {
          // Independent expectation from the board.
          const expected = new Set<string>();
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
            const r = p.pos.r + dr;
            const c = p.pos.c + dc;
            if (board.cells[r]?.[c]?.kind === 'window') expected.add(posKey(r, c));
          }
          const got = inspectTargets(p).map((t) => posKey(t.r, t.c));
          expect(got.length).toBe(expected.size);
          expect(new Set(got)).toEqual(expected);

          const count = [...expected].filter((k) => candles.has(k)).length;
          expect(inspectCaption(p, phase).startsWith(`${count} of ${p.target} `)).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('createInspector outlines exactly the adjacent windows and nothing else, then clears', () => {
    // **Validates: Requirements 4.1, 4.4, 4.5, 4.14**
    fc.assert(
      fc.property(scenario, ({ board, candles }) => {
        const plates = derivePlates(board, candles);
        if (plates.length === 0) return;
        const els = new Map<string, ReturnType<typeof fakeEl>>();
        for (let r = 0; r < board.rows; r++)
          for (let c = 0; c < board.cols; c++) els.set(posKey(r, c), fakeEl());
        const caption = fakeEl();
        const live = fakeEl();
        const byKey = new Map(plates.map((p) => [p.key, p]));
        const ins = createInspector({
          windowEl: (p) => (els.get(posKey(p.r, p.c)) ?? null) as unknown as Element | null,
          caption: caption as unknown as HTMLElement,
          live: live as unknown as HTMLElement,
          getPlate: (k) => byKey.get(k),
          getPhase: () => 'building',
        });
        for (const p of plates) {
          ins.focus(p.key);
          const adj = new Set(inspectTargets(p).map((t) => posKey(t.r, t.c)));
          for (const [k, el] of els) expect(el.attrs.has('data-inspected')).toBe(adj.has(k));
        }
        ins.clear();
        for (const el of els.values()) expect(el.attrs.has('data-inspected')).toBe(false);
      }),
      { numRuns: 100 },
    );
  });
});
