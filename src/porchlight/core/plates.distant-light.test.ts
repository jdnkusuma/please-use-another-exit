import { describe, it, expect } from 'vitest';
import type { Board } from './board';
import { computeState, posKey } from './engine';
import { adjacentWindows, derivePlates, progress } from './plates';

// Validates: Requirements 2.8, 22.3
const W = { kind: 'window' } as const;
const B = (clue: number | null) => ({ kind: 'brick', clue }) as const;

describe('distant light versus plate count', () => {
  it('lighting an Adjacent_Window from a distance changes Lit but not Candle_Count or Sockets', () => {
    // Plate (0,1) target 2. Adjacent windows: (0,0) and (0,2).
    // A candle at (0,4) lights (0,3) and (0,2) along the row without being adjacent to the plate.
    const board: Board = { rows: 1, cols: 5, cells: [[W, B(2), W, W, W]] };
    const plateKey = posKey(0, 1);
    const adjacent = adjacentWindows(board, { r: 0, c: 1 }).map((p) => posKey(p.r, p.c));
    const far = new Set([posKey(0, 4)]);
    expect(adjacent).toContain(posKey(0, 2));
    expect(adjacent).not.toContain(posKey(0, 4));

    const before = new Set<string>();
    expect(computeState(board, before).lit[0]![2]).toBe(false);
    const after = computeState(board, far);
    expect(after.lit[0]![2]).toBe(true);
    expect(after.lit[0]![3]).toBe(true);

    // Lit count changes: 0 -> 3 (the window left of the plate stays dark behind the brick).
    expect(progress(board, before).litWindows).toBe(0);
    expect(progress(board, far).litWindows).toBe(3);

    // Plate state does not change.
    const plateBefore = derivePlates(board, before).find((p) => p.key === plateKey)!;
    const plateAfter = derivePlates(board, far).find((p) => p.key === plateKey)!;
    expect(plateAfter.candleCount).toBe(plateBefore.candleCount);
    expect(plateAfter.candleCount).toBe(0);
    expect(plateAfter.filledSockets).toBe(0);
    expect(plateAfter.hollowSockets).toBe(2);
    expect(plateAfter.latched).toBe(false);
    expect(plateAfter).toEqual(plateBefore);
  });

  it('a Candle on an Adjacent_Window does change the Plate', () => {
    const board: Board = { rows: 1, cols: 5, cells: [[W, B(2), W, W, W]] };
    const near = derivePlates(board, new Set([posKey(0, 2)]))[0]!;
    expect(near.candleCount).toBe(1);
    expect(near.filledSockets).toBe(1);
    expect(near.hollowSockets).toBe(1);
  });
});
