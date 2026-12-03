import { describe, expect, it } from 'vitest';
import { projectionBooth } from '../cases/projection-booth';
import { validateCase, validateConstraintSet } from './case-validator';

describe('case-validator', () => {
  it('projectionBooth validates', () => {
    const r = validateCase(projectionBooth);
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it('reports ambiguous and over-constrained sets', () => {
    const ids = ['a', 'b', 'c', 'd'];
    expect(validateConstraintSet(ids, []).status).toBe('ambiguous');
    expect(
      validateConstraintSet(ids, [
        { before: 'a', after: 'b' },
        { before: 'b', after: 'a' },
      ]).status,
    ).toBe('over-constrained');
  });

  it('rejects a solution equal to the frameOrder array', () => {
    const bad = { ...projectionBooth, frameOrder: [...projectionBooth.solution] };
    expect(validateCase(bad).errors.join()).toContain('frameOrder array');
  });
});
