import { describe, expect, it } from 'vitest';
import { parseBoard } from '../core/board';
import { deduce } from './deduce';

const run = (t: string) => {
  const p = parseBoard(t);
  if (!p.ok) throw new Error(p.error);
  return deduce(p.board);
};

describe('deduce', () => {
  it('Zero_Rule rules out all neighbors of a 0 plate', () => {
    const r = run('0../.../...');
    expect(r.trace[0]).toEqual({ rule: 'Zero_Rule', windows: ['0,1', '1,0'] });
  });
  it('Fill_Rule lights every unknown neighbor when target equals available', () => {
    const r = run('2./..');
    expect(r.trace[0]).toEqual({ rule: 'Fill_Rule', windows: ['0,1', '1,0'] });
  });
  it('Full_Rule rules out unknown neighbors once the target is met', () => {
    const r = run('.1./#.#/...');
    expect(r.trace).toContainEqual({ rule: 'Full_Rule', windows: ['0,2', '1,1'] });
  });
  it('Sight_Rule rules out windows a candle sees', () => {
    const r = run('.#./.2./.#.');
    expect(r.trace[1]).toEqual({ rule: 'Sight_Rule', windows: ['0,0', '2,0'] });
    expect(r.solved).toBe(true);
    expect(r.candles).toEqual(['1,0', '1,2']);
  });
  it('Sole_Source_Rule places a candle on a distant lone source', () => {
    const r = run('.#0/.#./.#.');
    const sole = r.trace.find((t) => t.rule === 'Sole_Source_Rule');
    expect(sole).toEqual({ rule: 'Sole_Source_Rule', windows: ['2,2'] });
  });
  it('reports unsolved when only guessing could finish', () => {
    const r = run('.../.../...');
    expect(r.solved).toBe(false);
    expect(r.trace).toEqual([]);
  });
});
