import { describe, expect, it } from 'vitest';
import { moveFrame } from './move-frame';
import { permutations } from './permutations';
import { popHistory, pushHistory } from './cut-history';

const abcd = ['a', 'b', 'c', 'd'];

describe('moveFrame', () => {
  it('moves 0 -> 2', () => expect(moveFrame(abcd, 0, 2)).toEqual(['b', 'c', 'a', 'd']));
  it('moves 3 -> 1', () => expect(moveFrame(abcd, 3, 1)).toEqual(['a', 'd', 'b', 'c']));
  it('returns an equal copy when from === to', () => {
    const r = moveFrame(abcd, 2, 2);
    expect(r).toEqual(abcd);
    expect(r).not.toBe(abcd);
  });
});

describe('permutations', () => {
  it('returns 24 distinct orders', () => {
    const all = permutations(abcd);
    expect(new Set(all.map((p) => p.join())).size).toBe(24);
  });
});

describe('cut history', () => {
  it('pushes nothing for a no-op and caps at 50', () => {
    expect(pushHistory([], abcd, abcd)).toEqual([]);
    let h: string[][] = [];
    for (let i = 0; i < 60; i++) h = pushHistory(h, [String(i)], ['x']);
    expect(h.length).toBe(50);
    expect(h[0]).toEqual(['10']);
    expect(popHistory(h).cut).toEqual(['59']);
    expect(popHistory([]).cut).toBeNull();
  });
});
