// Property: Calendar board text round trip. **Validates: Requirements 16.5**
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseBoardText, serializeBoardText } from './calendar';
import { CALENDAR } from './calendar-data';

const cellChar = fc.constantFrom('.', '#', '0', '1', '2', '3', '4');
const canonicalText = fc
  .record({ rows: fc.integer({ min: 1, max: 9 }), cols: fc.integer({ min: 1, max: 9 }) })
  .chain(({ rows, cols }) =>
    fc
      .array(fc.array(cellChar, { minLength: cols, maxLength: cols }), { minLength: rows, maxLength: rows })
      .map((g) => g.map((r) => r.join('')).join('/')),
  );

describe('Calendar board text round trip (Requirement 16.5)', () => {
  it('serialize(parse(t)) === t for canonical text, and parse(serialize(b)) equals b', () => {
    fc.assert(
      fc.property(canonicalText, (t) => {
        const b = parseBoardText(t);
        expect(serializeBoardText(b)).toBe(t);
        expect(parseBoardText(serializeBoardText(b))).toEqual(b);
      }),
      { numRuns: 200 },
    );
  });

  it('holds for every stored Calendar board', () => {
    for (const n of CALENDAR) {
      const b = parseBoardText(n.board);
      expect(parseBoardText(serializeBoardText(b))).toEqual(b);
    }
  });
});
