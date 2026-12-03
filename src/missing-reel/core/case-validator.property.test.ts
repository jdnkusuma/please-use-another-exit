import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { validateConstraintSet } from './case-validator';
import type { FrameId } from '../types';

// Independent oracle: decode each of the 24 ranks with the factorial number system,
// then check each constraint by position lookup. Does not use `permutations`.
function oracle(ids: string[], pairs: [number, number][]): string[][] {
  const out: string[][] = [];
  for (let rank = 0; rank < 24; rank++) {
    const pool = [...ids];
    const order: string[] = [];
    let r = rank;
    for (let radix = 4; radix >= 1; radix--) {
      const f = radix === 4 ? 6 : radix === 3 ? 2 : radix === 2 ? 1 : 1;
      const idx = radix === 1 ? 0 : Math.floor(r / f);
      r = radix === 1 ? 0 : r % f;
      order.push(pool.splice(idx, 1)[0]!);
    }
    const pos = new Map(order.map((id, i) => [id, i]));
    if (pairs.every(([b, a]) => pos.get(ids[b]!)! < pos.get(ids[a]!)!)) out.push(order);
  }
  return out;
}

describe('validateConstraintSet property', () => {
  // **Property 5: Validator reports solution count correctly**
  // **Validates: Requirements 13.3, 13.4, 13.8, 20.7**
  it('reports valid for exactly one satisfying order, over-constrained for zero, ambiguous for more', () => {
    const pair = fc
      .tuple(fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 3 }))
      .filter(([b, a]) => b !== a);
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.stringMatching(/^[a-z]{1,8}$/), { minLength: 4, maxLength: 4 }),
        fc.array(pair, { minLength: 0, maxLength: 12 }),
        (ids, pairs) => {
          const constraints = pairs.map(([b, a]) => ({ before: ids[b]! as FrameId, after: ids[a]! as FrameId }));
          const expected = oracle(ids, pairs);
          const result = validateConstraintSet(ids as FrameId[], constraints);
          const key = (os: readonly (readonly string[])[]) => os.map((o) => o.join('|')).sort();
          expect(key(result.satisfying)).toEqual(key(expected));
          const status = expected.length === 1 ? 'valid' : expected.length === 0 ? 'over-constrained' : 'ambiguous';
          expect(result.status).toBe(status);
        },
      ),
      { numRuns: 300 },
    );
  });
});
