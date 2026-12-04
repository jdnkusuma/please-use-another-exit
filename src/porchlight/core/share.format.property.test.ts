import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { shareText } from './share';
import type { AttemptRecord } from './run';

// Feature: porchlight-three-knocks, Property 14: Share text format
// **Validates: Requirements 15.1, 15.2, 15.3, 15.4, 15.8**

const FORMAT = /^Porchlight (#\d{3,}|Reference) · (Escaped [123]\/3|Let in X\/3)$/;

const puzzleArb: fc.Arbitrary<number | 'reference'> = fc.oneof(
  fc.integer({ min: 1, max: 1_000_000 }),
  fc.constant<'reference'>('reference'),
);

const recordArb: fc.Arbitrary<AttemptRecord> = fc.record({
  attempt: fc.constantFrom<1 | 2 | 3>(1, 2, 3),
  outcome: fc.constantFrom<'escaped' | 'lost'>('escaped', 'lost'),
});

describe('Property 14: share text format', () => {
  it('matches the format and contains no digits besides Puzzle_Number and Grade digit', () => {
    fc.assert(
      fc.property(puzzleArb, recordArb, (puzzle, record) => {
        const text = shareText(puzzle, record);
        expect(text).not.toBeNull();
        expect(text!).toMatch(FORMAT);
        expect(text!.includes('\n')).toBe(false);

        // Strip the allowed digits; none may remain.
        const m = FORMAT.exec(text!)!;
        const gradeDigit = record.outcome === 'escaped' ? String(record.attempt) : '';
        const stripped = text!.replace(m[1]!, '').replace(/ ([123X])\/3$/, '');
        expect(/\d/.test(stripped)).toBe(false);
        if (record.outcome === 'escaped') expect(text!.endsWith(`Escaped ${gradeDigit}/3`)).toBe(true);
        else expect(text!.endsWith('Let in X/3')).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it('returns null while playing', () => {
    expect(shareText(1, { attempt: 1, outcome: 'playing' })).toBeNull();
  });
});
