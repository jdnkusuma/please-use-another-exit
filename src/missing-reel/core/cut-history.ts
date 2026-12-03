import type { FrameId } from '../types';

export const HISTORY_CAPACITY = 50;

function same(a: readonly FrameId[], b: readonly FrameId[]): boolean {
  return a.length === b.length && a.every((f, i) => f === b[i]);
}

// Push the Cut as it was before a change. No-op moves (equal cuts) push nothing.
// Returns a new stack; the oldest entry is dropped beyond capacity.
export function pushHistory(
  history: readonly FrameId[][],
  before: readonly FrameId[],
  after: readonly FrameId[],
  capacity: number = HISTORY_CAPACITY,
): FrameId[][] {
  if (same(before, after)) return history.slice();
  const next = [...history, before.slice()];
  return next.length > capacity ? next.slice(next.length - capacity) : next;
}

// Pop the most recent Cut. Returns null cut when the history is empty.
export function popHistory(history: readonly FrameId[][]): {
  cut: FrameId[] | null;
  history: FrameId[][];
} {
  if (history.length === 0) return { cut: null, history: [] };
  return { cut: history[history.length - 1]!.slice(), history: history.slice(0, -1) };
}
