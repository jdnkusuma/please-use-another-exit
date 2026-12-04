// Pure Judge for Porchlight. Decides whether placing a Candle is a Contradiction.
// Reads only the Board and the Candle set via computeState. It deliberately has no
// import of the solver, a stored solution, or Calendar data.
import type { Board } from './board';
import { computeState, posKey, type Pos } from './engine';

export interface Sightline {
  a: Pos;
  b: Pos;
}

export interface Judgement {
  accepted: boolean;
  /** From the new candle to each candle that sees it. */
  sightlines: Sightline[];
  /** Plates adjacent to the new candle whose count now exceeds their target. */
  overfilled: Pos[];
  /** The candle set if accepted, otherwise an unchanged copy of the input. */
  next: Set<string>;
}

const ORTHO: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/**
 * Judge placing a Candle at `p`. One call yields one Judgement even when several
 * rules break, so a caller can spend at most one Knock for it.
 * A position that is not a Window, or already holds a Candle, is a no-op:
 * it is reported as accepted with `next` unchanged (nothing to contradict).
 */
export function judgePlacement(b: Board, candles: ReadonlySet<string>, p: Pos): Judgement {
  const unchanged = new Set(candles);
  const key = posKey(p.r, p.c);
  const isWindow = b.cells[p.r]?.[p.c]?.kind === 'window';
  if (!isWindow || candles.has(key)) {
    return { accepted: true, sightlines: [], overfilled: [], next: unchanged };
  }

  const candidate = new Set(candles);
  candidate.add(key);
  const state = computeState(b, candidate);

  const sightlines: Sightline[] = [];
  for (const [x, y] of state.sightlines) {
    if (x.r === p.r && x.c === p.c) sightlines.push({ a: p, b: y });
    else if (y.r === p.r && y.c === p.c) sightlines.push({ a: p, b: x });
  }

  const overfilled: Pos[] = [];
  for (const [dr, dc] of ORTHO) {
    const r = p.r + dr;
    const c = p.c + dc;
    if (state.clues.get(posKey(r, c))?.exceeded) overfilled.push({ r, c });
  }

  const accepted = sightlines.length === 0 && overfilled.length === 0;
  return { accepted, sightlines, overfilled, next: accepted ? candidate : unchanged };
}
