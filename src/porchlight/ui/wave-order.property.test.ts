// Feature: porchlight, Property 15: Nearer windows start first and the wave stays on its row and column
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { Board, Cell } from '../core/board';
import { posKey } from '../core/engine';
import { planWave, WAVE_FADE_MS, WAVE_STEP_MS, WAVE_TOTAL_MS } from './wave';

interface Scenario {
  board: Board;
  before: Set<string>;
  after: Set<string>;
  origin: { r: number; c: number };
}

const scenario: fc.Arbitrary<Scenario> = fc
  .record({ rows: fc.integer({ min: 1, max: 5 }), cols: fc.integer({ min: 1, max: 5 }) })
  .chain(({ rows, cols }) =>
    fc.record({
      bricks: fc.array(fc.array(fc.boolean(), { minLength: cols, maxLength: cols }), {
        minLength: rows,
        maxLength: rows,
      }),
      candles: fc.array(fc.array(fc.boolean(), { minLength: cols, maxLength: cols }), {
        minLength: rows,
        maxLength: rows,
      }),
      or: fc.integer({ min: 0, max: rows - 1 }),
      oc: fc.integer({ min: 0, max: cols - 1 }),
    }).map(({ bricks, candles, or, oc }) => {
      const cells: Cell[][] = bricks.map((row) =>
        row.map((isBrick): Cell => (isBrick ? { kind: 'brick', clue: null } : { kind: 'window' })),
      );
      cells[or]![oc] = { kind: 'window' };
      const before = new Set<string>();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (cells[r]![c]!.kind === 'window' && candles[r]![c] && !(r === or && c === oc)) {
            before.add(posKey(r, c));
          }
        }
      }
      // Origin toggles: after is before with the origin candle added (place) or, symmetrically, removed.
      const withOrigin = new Set(before).add(posKey(or, oc));
      return { board: { rows, cols, cells }, before, after: withOrigin, origin: { r: or, c: oc } };
    }),
  );

describe('Property 15: wave order', () => {
  it('stays on the origin row/column, nearer starts first, delays are dist*step, total in [250,400]', () => {
    // **Validates: Requirements 7.2, 7.3, 7.4**
    fc.assert(
      fc.property(scenario, fc.boolean(), (s, placing) => {
        const [from, to] = placing ? [s.before, s.after] : [s.after, s.before];
        const plan = planWave(s.board, from, to, s.origin);
        const byDir = new Map<string, number[]>();
        for (const step of plan) {
          const dr = step.pos.r - s.origin.r;
          const dc = step.pos.c - s.origin.c;
          expect(dr === 0 || dc === 0).toBe(true);
          const dist = Math.abs(dr) + Math.abs(dc);
          expect(dist).toBeGreaterThan(0);
          // No brick between the origin and the step (inclusive of the step).
          const sr = Math.sign(dr);
          const sc = Math.sign(dc);
          for (let k = 1; k <= dist; k++) {
            expect(s.board.cells[s.origin.r + sr * k]![s.origin.c + sc * k]!.kind).toBe('window');
          }
          expect(step.delay).toBe(dist * WAVE_STEP_MS);
          expect(step.delay).toBeGreaterThanOrEqual(0);
          expect(step.delay).toBeLessThanOrEqual(WAVE_TOTAL_MS - WAVE_FADE_MS);
          const key = `${sr},${sc}`;
          const list = byDir.get(key) ?? [];
          list.push(dist);
          byDir.set(key, list);
        }
        // Nearer in the same direction => strictly smaller delay.
        for (let i = 0; i < plan.length; i++) {
          for (let j = 0; j < plan.length; j++) {
            const a = plan[i]!;
            const b = plan[j]!;
            const sameDir =
              Math.sign(a.pos.r - s.origin.r) === Math.sign(b.pos.r - s.origin.r) &&
              Math.sign(a.pos.c - s.origin.c) === Math.sign(b.pos.c - s.origin.c);
            const da = Math.abs(a.pos.r - s.origin.r) + Math.abs(a.pos.c - s.origin.c);
            const db = Math.abs(b.pos.r - s.origin.r) + Math.abs(b.pos.c - s.origin.c);
            if (sameDir && da < db) expect(a.delay).toBeLessThan(b.delay);
          }
        }
        if (plan.length > 0) {
          const total = Math.max(...plan.map((p) => p.delay)) + WAVE_FADE_MS;
          expect(total).toBeGreaterThanOrEqual(250);
          expect(total).toBeLessThanOrEqual(400);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('example: a lone neighbour answers after one step', () => {
    const cells: Cell[][] = [[{ kind: 'window' }, { kind: 'window' }]];
    const plan = planWave({ rows: 1, cols: 2, cells }, new Set(), new Set([posKey(0, 0)]), { r: 0, c: 0 });
    expect(plan).toHaveLength(1);
    expect(plan[0]!.delay).toBe(WAVE_STEP_MS);
  });
});
