import { describe, it, expect, vi, afterEach } from 'vitest';
import fc from 'fast-check';
import { generateBoard, GENERATOR_VERSION } from './generator';

// Feature: porchlight-three-knocks, Property: Generator determinism
// **Validates: Requirements 16.9**
describe('generateBoard determinism', () => {
  afterEach(() => vi.restoreAllMocks());

  const idArb = fc.option(fc.string({ maxLength: 12 }), { nil: undefined });

  it('same inputs and version give identical output', () => {
    expect(GENERATOR_VERSION).toBeTruthy();
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10000 }), idArb, (night, id) => {
        expect(generateBoard(night, id)).toEqual(generateBoard(night, id));
      }),
      { numRuns: 100 },
    );
  });

  it('does not depend on Math.random or Date', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10000 }), idArb, (night, id) => {
        const baseline = generateBoard(night, id);
        const rnd = vi.spyOn(Math, 'random').mockImplementation(() => {
          throw new Error('Math.random used');
        });
        const now = vi.spyOn(Date, 'now').mockImplementation(() => {
          throw new Error('Date.now used');
        });
        let out;
        try {
          out = generateBoard(night, id);
        } finally {
          rnd.mockRestore();
          now.mockRestore();
        }
        expect(out).toEqual(baseline);
        let n = 0;
        const r2 = vi.spyOn(Math, 'random').mockImplementation(() => (n += 0.37) % 1);
        const d2 = vi.spyOn(Date, 'now').mockImplementation(() => (n += 1e6));
        try {
          expect(generateBoard(night, id)).toEqual(baseline);
        } finally {
          r2.mockRestore();
          d2.mockRestore();
        }
      }),
      { numRuns: 100 },
    );
  });
});
