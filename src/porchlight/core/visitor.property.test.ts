import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { visitorPose, type VisitorPose } from './visitor';
import type { AttemptRecord, Outcome } from './run';
// Feature: porchlight-three-knocks, Property 12: The Visitor_Pose function is total and (almost) injective
// **Validates: Requirements 10.1, 10.17**
const POSES: readonly VisitorPose[] = [
  'pose-quiet',
  'pose-shoes',
  'pose-gate',
  'pose-glass',
  'pose-inside',
  'pose-locked-out',
];
const recordArb: fc.Arbitrary<AttemptRecord> = fc.record({
  attempt: fc.constantFrom<1 | 2 | 3>(1, 2, 3),
  outcome: fc.constantFrom<Outcome>('playing', 'escaped', 'lost'),
});

describe('Property 12: visitorPose is total and (almost) injective', () => {
  it('returns exactly one known pose for every record and candle flag', () => {
    fc.assert(
      fc.property(recordArb, fc.boolean(), (r, c) => {
        expect(POSES).toContain(visitorPose(r, c));
      }),
    );
  });

  it('distinct (attempt, outcome) pairs give distinct poses, except where the outcome alone fixes the pose', () => {
    fc.assert(
      fc.property(recordArb, recordArb, fc.boolean(), fc.boolean(), (a, b, ca, cb) => {
        const differ = a.attempt !== b.attempt || a.outcome !== b.outcome;
        // Terminal outcomes (escaped / lost) collapse across attempts by design.
        const sameTerminal = a.outcome === b.outcome && a.outcome !== 'playing';
        if (differ && !sameTerminal) {
          expect(visitorPose(a, ca)).not.toBe(visitorPose(b, cb));
        }
      }),
    );
  });

  it('only pose-quiet vs pose-shoes differs solely by the candle flag', () => {
    fc.assert(
      fc.property(recordArb, (r) => {
        const off = visitorPose(r, false);
        const on = visitorPose(r, true);
        if (off !== on) {
          expect(new Set([off, on])).toEqual(new Set(['pose-quiet', 'pose-shoes']));
          expect(r).toEqual({ attempt: 1, outcome: 'playing' });
        }
      }),
    );
  });
});
