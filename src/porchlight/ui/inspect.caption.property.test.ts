// Feature: porchlight-three-knocks, Property 16: The lit-unfinished caption is exact and names nothing
// **Validates: Requirements 4.14, 4.15, 4.18, 4.19, 4.20**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { PlateState } from '../core/plates';
import { inspectCaption, inspectTargets, plateAccessibleName, OPEN_SENTENCE } from './inspect';

const SECOND = 'An existing candle needs to move.';

const posArb = fc.record({ r: fc.integer({ min: 0, max: 9 }), c: fc.integer({ min: 0, max: 9 }) });

/** A Plate with no Conflict and no Overfilled_Plate: candleCount <= target. */
const plateArb = fc
  .record({
    pos: posArb,
    target: fc.integer({ min: 1, max: 4 }),
    adjacent: fc.array(posArb, { minLength: 0, maxLength: 4 }),
    finished: fc.boolean(),
  })
  .chain((x) =>
    fc.integer({ min: 0, max: x.target }).map((n): PlateState => {
      const candleCount = x.finished ? x.target : Math.min(n, x.target - 1);
      return {
        key: `${x.pos.r},${x.pos.c}`,
        pos: x.pos,
        target: x.target,
        adjacent: x.adjacent,
        candleCount,
        filledSockets: candleCount,
        hollowSockets: x.target - candleCount,
        latched: candleCount === x.target,
        overfilled: false,
      };
    }),
  );

const first = (p: PlateState): string =>
  `${p.candleCount} of ${p.target} ${p.target === 1 ? 'candle' : 'candles'} beside this seal.`;

describe('Property 16: lit-unfinished caption', () => {
  it('open Plate: exact two sentences, singular only when T is 1', () => {
    fc.assert(
      fc.property(plateArb, (p) => {
        fc.pre(p.candleCount < p.target);
        expect(OPEN_SENTENCE).toBe(SECOND);
        expect(inspectCaption(p, 'litUnfinished')).toBe(`${first(p)} ${SECOND}`);
      }),
      { numRuns: 200 },
    );
  });

  it('finished Plate: first sentence only', () => {
    fc.assert(
      fc.property(plateArb, (p) => {
        fc.pre(p.candleCount === p.target);
        expect(inspectCaption(p, 'litUnfinished')).toBe(first(p));
      }),
      { numRuns: 200 },
    );
  });

  it('names no Window, depends only on N and T, and the accessible name carries the same text', () => {
    fc.assert(
      fc.property(plateArb, posArb, fc.array(posArb, { maxLength: 4 }), (p, otherPos, otherAdj) => {
        const caption = inspectCaption(p, 'litUnfinished');
        // Digits are only N and T: no row/column or coordinates.
        expect(caption.match(/\d+/g)).toEqual([String(p.candleCount), String(p.target)]);
        expect(caption).not.toMatch(/row|column|\(|,/i);
        // Same for every Board solution: position and adjacency do not change it.
        const moved: PlateState = { ...p, pos: otherPos, key: `${otherPos.r},${otherPos.c}`, adjacent: otherAdj };
        expect(inspectCaption(moved, 'litUnfinished')).toBe(caption);
        // Accessible name ends with the same sentences.
        expect(plateAccessibleName(p, 'litUnfinished').endsWith(`: ${caption}`)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it('inspectTargets still returns exactly the Adjacent_Windows', () => {
    fc.assert(
      fc.property(plateArb, (p) => {
        expect(inspectTargets(p)).toEqual(p.adjacent.map((a) => ({ r: a.r, c: a.c })));
      }),
      { numRuns: 200 },
    );
  });
});
