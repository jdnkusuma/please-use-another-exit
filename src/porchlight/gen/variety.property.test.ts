// Property: Canonical_Form and Silhouette canonicalization are invariant under rotation/reflection.
// **Validates: Requirements 19.9**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { canonicalForm, canonicalSilhouette, symmetries } from './variety';

const board = fc
  .record({ rows: fc.integer({ min: 1, max: 8 }), cols: fc.integer({ min: 1, max: 8 }) })
  .chain(({ rows, cols }) =>
    fc
      .array(fc.array(fc.constantFrom('.', '#', '0', '1', '2', '3', '4'), { minLength: cols, maxLength: cols }), {
        minLength: rows,
        maxLength: rows,
      })
      .map((g) => g.map((r) => r.join('')).join('/')),
  );

describe('canonicalization invariance (Requirement 19.9)', () => {
  it('canonicalForm is equal across all 8 symmetries, idempotent, and one of the symmetries', () => {
    fc.assert(
      fc.property(board, (b) => {
        const c = canonicalForm(b);
        for (const s of symmetries(b)) expect(canonicalForm(s)).toBe(c);
        expect(canonicalForm(c)).toBe(c);
        expect(symmetries(b)).toContain(c);
      }),
      { numRuns: 200 },
    );
  });

  it('canonicalSilhouette is equal across all 8 symmetries, idempotent, and one of the silhouette symmetries', () => {
    fc.assert(
      fc.property(board, (b) => {
        const c = canonicalSilhouette(b);
        for (const s of symmetries(b)) expect(canonicalSilhouette(s)).toBe(c);
        expect(canonicalSilhouette(c)).toBe(c);
        expect(symmetries(b).map((s) => canonicalSilhouette(s))).toContain(c);
        expect(symmetries(c.replace(/#/g, '#'))).toContain(c);
      }),
      { numRuns: 200 },
    );
  });
});
