import { describe, it, expect } from 'vitest';
import type { Board } from './board';
import { computeState, posKey } from './engine';
import { adjacentWindows, derivePlates } from './plates';

const W = { kind: 'window' } as const;
const B = (clue: number | null) => ({ kind: 'brick', clue }) as const;

describe('plates', () => {
  it('corner plate has at most 2 adjacent windows; bricks and diagonals excluded', () => {
    const board: Board = { rows: 2, cols: 2, cells: [[B(1), W], [B(null), W]] };
    expect(adjacentWindows(board, { r: 0, c: 0 })).toEqual([{ r: 0, c: 1 }]);
    const open: Board = { rows: 2, cols: 2, cells: [[B(2), W], [W, W]] };
    expect(adjacentWindows(open, { r: 0, c: 0 })).toHaveLength(2);
  });

  it('distant lit window does not change sockets or latch', () => {
    // plate at (0,1); candle at (0,3) lights (0,2) from a distance
    const board: Board = { rows: 1, cols: 4, cells: [[W, B(1), W, W]] };
    const none = derivePlates(board, new Set())[0]!;
    const far = derivePlates(board, new Set([posKey(0, 3)]))[0]!;
    expect(computeState(board, new Set([posKey(0, 3)])).lit[0]![2]).toBe(true);
    expect(far).toEqual(none);
    expect(far.candleCount).toBe(0);
    expect(far.hollowSockets).toBe(1);
    expect(far.latched).toBe(false);
  });

  it('zero plate has no sockets and is latched; overfill is flagged', () => {
    const board: Board = { rows: 1, cols: 3, cells: [[W, B(0), W]] };
    const empty = derivePlates(board, new Set())[0]!;
    expect(empty).toMatchObject({ filledSockets: 0, hollowSockets: 0, latched: true, overfilled: false });
    const over = derivePlates(board, new Set([posKey(0, 0)]))[0]!;
    expect(over).toMatchObject({ candleCount: 1, latched: false, overfilled: true });
  });

  it('agrees with computeState clues', () => {
    const board: Board = { rows: 3, cols: 3, cells: [[W, B(2), W], [W, W, W], [B(1), W, B(null)]] };
    const candles = new Set([posKey(0, 0), posKey(1, 2), posKey(2, 1)]);
    const clues = computeState(board, candles).clues;
    for (const p of derivePlates(board, candles)) {
      const c = clues.get(p.key)!;
      expect(p.candleCount).toBe(c.count);
      expect(p.latched).toBe(c.satisfied);
      expect(p.overfilled).toBe(c.exceeded);
    }
  });
});
