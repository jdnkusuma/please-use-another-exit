import { describe, expect, it } from 'vitest';
import type { Constraint } from '../types';
import { evaluateCut } from './case-evaluator';

const c = (id: string, priority: number, before: string, after: string): Constraint => ({
  id,
  priority,
  before,
  after,
  derivedFrom: ['a.x', 'b.y'],
  rule: 'r',
  needsGlass: false,
});

// Listed out of priority order on purpose.
const caseDef = {
  constraints: [c('late', 2, 'c', 'd'), c('first', 0, 'a', 'b'), c('mid', 1, 'b', 'c')],
};

describe('evaluateCut', () => {
  it('accepts a cut satisfying every constraint', () => {
    expect(evaluateCut(['a', 'b', 'c', 'd'], caseDef)).toEqual({ correct: true });
  });

  it('returns the violated constraint', () => {
    const r = evaluateCut(['a', 'b', 'd', 'c'], caseDef);
    expect(r).toMatchObject({ correct: false, constraint: { id: 'late' } });
  });

  it('returns the lowest-priority-index constraint when several are violated', () => {
    const r = evaluateCut(['d', 'c', 'b', 'a'], caseDef);
    expect(r).toMatchObject({ correct: false, constraint: { id: 'first' } });
  });

  it('is deterministic and does not mutate the case', () => {
    const cut = ['b', 'a', 'c', 'd'];
    expect(evaluateCut(cut, caseDef)).toEqual(evaluateCut(cut, caseDef));
    expect(caseDef.constraints.map((k) => k.id)).toEqual(['late', 'first', 'mid']);
  });

  it('takes no discovery argument', () => {
    expect(evaluateCut.length).toBe(2);
  });
});
