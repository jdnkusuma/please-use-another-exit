import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { parseBoard } from './board';

// Feature: porchlight, Property 7: Malformed text is rejected with a message
// **Validates: Requirements 4.8**

const validChar = fc.constantFrom('.', '#', '0', '1', '2', '3', '4');
const badDigit = fc.constantFrom('5', '6', '7', '8', '9');
const badChar = fc.constantFrom('x', 'A', 'z', '@', '*', '-', '_', '!', '?', 'é');
const sep = fc.constantFrom('/', '\n');

function expectRejected(text: string): void {
  const result = parseBoard(text);
  if (result.ok) throw new Error(`accepted malformed text: ${JSON.stringify(text)}`);
  if (typeof result.error !== 'string' || result.error.length === 0) {
    throw new Error(`empty error for: ${JSON.stringify(text)}`);
  }
}

describe('Property 7: malformed board text is rejected with a message', () => {
  it('rejects empty or whitespace-only text', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[ \t\r\n]*$/), (text) => {
        expectRejected(text);
      }),
      { numRuns: 100 },
    );
  });

  it('rejects ragged rows', () => {
    const row = (n: number) => fc.array(validChar, { minLength: n, maxLength: n }).map((a) => a.join(''));
    fc.assert(
      fc.property(
        fc
          .tuple(fc.integer({ min: 1, max: 8 }), fc.integer({ min: 1, max: 8 }))
          .filter(([a, b]) => a !== b)
          .chain(([a, b]) =>
            fc.tuple(
              fc.array(row(a), { minLength: 1, maxLength: 3 }),
              row(b),
              fc.array(row(a), { minLength: 0, maxLength: 3 }),
              sep,
            ),
          ),
        ([before, odd, after, s]) => {
          const rows = [...before, odd, ...after];
          expectRejected(rows.join(s));
        },
      ),
      { numRuns: 100 },
    );
  });

  it('rejects characters outside . # 0-4', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),
        fc.integer({ min: 1, max: 6 }),
        fc.oneof(badDigit, badChar),
        fc.nat(),
        fc.nat(),
        sep,
        (rows, cols, bad, ri, ci, s) => {
          const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => '.'));
          grid[ri % rows]![ci % cols] = bad;
          expectRejected(grid.map((r) => r.join('')).join(s));
        },
      ),
      { numRuns: 100 },
    );
  });

  it('rejects digits above 4 in otherwise valid boards', () => {
    fc.assert(
      fc.property(
        fc.array(fc.array(validChar, { minLength: 3, maxLength: 3 }), { minLength: 1, maxLength: 5 }),
        badDigit,
        fc.nat(),
        fc.nat(),
        (grid, d, ri, ci) => {
          const g: string[][] = grid.map((r) => [...r]);
          g[ri % g.length]![ci % 3] = d;
          expectRejected(g.map((r) => r.join('')).join('/'));
        },
      ),
      { numRuns: 100 },
    );
  });
});
