import { describe, it, expect } from 'vitest';
import { parseBoard, type Board } from './board';
import { computeState, posKey } from './engine';
import { adjacentWindows, derivePlates, progress } from './plates';

function board(text: string): Board {
  const r = parseBoard(text);
  if (!r.ok) throw new Error(r.error);
  return r.board;
}
const cs = (...ps: Array<[number, number]>) => new Set(ps.map(([r, c]) => posKey(r, c)));
const keys = (ps: Array<{ r: number; c: number }>) => ps.map((p) => `${p.r},${p.c}`).sort();

describe('plate fixtures: zero, edge and corner Plates (Req 2.13)', () => {
  it('zero plate in the middle: no sockets, latched, all four neighbours adjacent', () => {
    const b = board('...../...../..0../...../.....');
    const [p] = derivePlates(b, new Set());
    expect(p).toMatchObject({ target: 0, filledSockets: 0, hollowSockets: 0, latched: true, overfilled: false });
    expect(keys(p!.adjacent)).toEqual(['1,2', '2,1', '2,3', '3,2']);
  });

  it('zero plate in a corner has 2 adjacent windows, stays latched, overfills on any candle', () => {
    const b = board('0..../...../...../...../.....');
    const [p] = derivePlates(b, new Set());
    expect(keys(p!.adjacent)).toEqual(['0,1', '1,0']);
    expect(p!.latched).toBe(true);
    const [lit] = derivePlates(b, cs([0, 1]));
    expect(lit).toMatchObject({ candleCount: 1, latched: false, overfilled: true, hollowSockets: 0 });
  });

  it('corner plate has exactly 2 adjacent windows in every corner', () => {
    const b = board('1...1/...../...../...../1...1');
    expect(derivePlates(b, new Set()).map((p) => p.adjacent.length)).toEqual([2, 2, 2, 2]);
  });

  it('edge plate has exactly 3 adjacent windows', () => {
    const b = board('..2../...../...../...../.....');
    const [p] = derivePlates(b, new Set());
    expect(keys(p!.adjacent)).toEqual(['0,1', '0,3', '1,2']);
  });

  it('bricks and off-board cells are not adjacent windows', () => {
    const b = board('#1#/.../#.#');
    expect(adjacentWindows(b, { r: 0, c: 1 })).toEqual([{ r: 1, c: 1 }]);
  });
});

describe('every Seal finished but one Window dark (Req 3.10)', () => {
  it('is not Victory and shows the numeric readout', () => {
    // plate (0,1) wants 1. Candle at (0,0) finishes it; (0,2) is behind the plate and stays dark.
    const b = board('.1.');
    const candles = cs([0, 0]);
    const p = progress(b, candles);
    expect(p).toMatchObject({ sealsFinished: 1, plates: 1, openSeals: 0, litWindows: 1, windows: 2, phase: 'building' });
    expect(p.text).toBe('Windows 1/2 \u00b7 Seals 1/1');
    expect(computeState(b, candles).solved).toBe(false);
  });

  it('Victory needs all three: lit, finished and no conflict', () => {
    const b = board('.../.2./...');
    const win = cs([0, 1], [1, 0], [2, 2]);
    expect(progress(b, win)).toMatchObject({ phase: 'victory', litWindows: 8, windows: 8, openSeals: 0 });

    // one window dark, every seal still finished
    const dark = cs([0, 1], [1, 0]);
    const d = progress(b, dark);
    expect(d.sealsFinished).toBe(d.plates);
    expect(d.litWindows).toBeLessThan(d.windows);
    expect(d.phase).toBe('building');
    expect(computeState(b, dark).solved).toBe(false);

    // all lit and every seal finished, but a conflict exists
    const conflict = cs([0, 1], [1, 0], [2, 2], [0, 2]);
    const c = progress(b, conflict);
    expect(c.litWindows).toBe(c.windows);
    expect(c.sealsFinished).toBe(c.plates);
    expect(computeState(b, conflict).solved).toBe(false);
    expect(c.phase).not.toBe('victory');
  });
});

describe('Illustration A fixture (Req 3.3, 22.2, 22.4)', () => {
  const b = board('..3../...../...../...../.....');
  const candles = cs([0, 1], [0, 3], [1, 0], [2, 4], [4, 2]);

  it('plate (0,2) shows two filled sockets, one hollow ring and a raised latch', () => {
    const [p] = derivePlates(b, candles);
    expect(keys(p!.adjacent)).toEqual(['0,1', '0,3', '1,2']);
    expect(p).toMatchObject({ target: 3, candleCount: 2, filledSockets: 2, hollowSockets: 1, latched: false, overfilled: false });
  });

  it('window (1,2) is lit from a distance yet holds no candle and changes no socket', () => {
    const s = computeState(b, candles);
    expect(s.lit[1]![2]).toBe(true);
    expect(candles.has(posKey(1, 2))).toBe(false);
    expect(derivePlates(b, candles)[0]!.candleCount).toBe(2);
  });

  it('reads "All windows lit \u00b7 1 seal open" and is not Victory', () => {
    const p = progress(b, candles);
    expect(p).toMatchObject({ litWindows: 24, windows: 24, sealsFinished: 0, plates: 1, openSeals: 1, phase: 'litUnfinished' });
    expect(p.text).toBe('All windows lit \u00b7 1 seal open');
    expect(computeState(b, candles).solved).toBe(false);
  });

  it('shows the numeric form before the last window is lit', () => {
    const p = progress(b, cs([0, 1], [0, 3], [1, 0], [2, 4]));
    expect(p.phase).toBe('building');
    expect(p.text).toMatch(/^Windows \d+\/24 \u00b7 Seals 0\/1$/);
  });
});
