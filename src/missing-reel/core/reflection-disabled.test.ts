import { describe, expect, it } from 'vitest';
import { LAUNCH_SET } from '../cases/index';
import { deriveFactIds } from '../scene/derive-facts';
import { validateCase } from './case-validator';
import type { FrameId } from '../types';

// **Property 7: Glass facts are the deciding facts in the booth**
// **Validates: Requirements 16.2, 16.3, 16.6, 13.6**

const booth = LAUNCH_SET.find((c) => c.caseId === 'projection-booth')!;
const key = (o: readonly FrameId[]): string => o.join(', ');

describe('reflection-disabled evidence (projection-booth)', () => {
  it('without glass facts exactly two orders remain', () => {
    const r = validateCase(booth, { dropGlass: true });
    expect(r.errors).toEqual([]);
    expect(r.satisfying.map(key).sort()).toEqual(
      ['thimble, lantern, wheel, compass', 'thimble, wheel, lantern, compass'].sort(),
    );
  });

  it('the two remaining orders differ in the relative position of exactly two frames', () => {
    const [a, b] = validateCase(booth, { dropGlass: true }).satisfying;
    const moved = a!.filter((f) => a!.indexOf(f) !== b!.indexOf(f));
    expect(moved.sort()).toEqual(['lantern', 'wheel']);
    // Every other pair keeps its relative order.
    for (const x of a!) {
      for (const y of a!) {
        if (x === y || (moved.includes(x) && moved.includes(y))) continue;
        expect(a!.indexOf(x) < a!.indexOf(y)).toBe(b!.indexOf(x) < b!.indexOf(y));
      }
    }
  });

  it('with glass facts restored the only order is the solution', () => {
    const r = validateCase(booth);
    expect(r.ok).toBe(true);
    expect(r.satisfying.map(key)).toEqual([key(booth.solution)]);
  });
});

describe('deriveFactIds covers every declared fact', () => {
  for (const c of LAUNCH_SET) {
    for (const frame of c.frameOrder) {
      it(`${c.caseId}/${frame}`, () => {
        const e = c.evidence[frame]!;
        const declared = [...e.directFacts, ...e.glassFacts].map((f) => f.id);
        const derived = deriveFactIds(c.scenes[frame]!, frame);
        for (const id of declared) expect(derived).toContain(id);
      });
    }
  }
});
