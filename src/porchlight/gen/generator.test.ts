import { describe, expect, it } from 'vitest';
import { parseBoard } from '../core/board';
import { countSolutions } from '../core/solver';
import { GENERATOR_VERSION, GeneratorError, generateBoard } from './generator';

describe('generator', () => {
  it('produces unique-solution 5x5 boards with a plate and >=5 windows', () => {
    for (const night of [1, 2, 3, 17, 365]) {
      const g = generateBoard(night);
      const p = parseBoard(g.board);
      expect(p.ok).toBe(true);
      if (!p.ok) return;
      const b = p.board;
      expect(b.rows).toBe(5);
      expect(b.cols).toBe(5);
      expect(countSolutions(b, 2)).toBe(1);
      const flat = b.cells.flat();
      expect(flat.filter((c) => c.kind === 'window').length).toBeGreaterThanOrEqual(5);
      expect(flat.some((c) => c.kind === 'brick' && c.clue !== null)).toBe(true);
      expect(g.generatorVersion).toBe(GENERATOR_VERSION);
    }
  });

  it('is deterministic per seed and differs across nights', () => {
    expect(generateBoard(7, 'b7')).toEqual(generateBoard(7, 'b7'));
    expect(generateBoard(8).board).not.toBe(generateBoard(9).board);
  });

  it('fails closed naming night and seed when attempts are exhausted', () => {
    expect(() => generateBoard(42, 'x', { attemptLimit: 3, accept: () => false })).toThrow(GeneratorError);
    try {
      generateBoard(42, 'x', { attemptLimit: 3, accept: () => false });
    } catch (e) {
      expect((e as Error).message).toContain('night 42');
      expect((e as Error).message).toContain(GENERATOR_VERSION);
    }
  });
});
