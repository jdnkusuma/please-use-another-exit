// Pure Plate model for Porchlight. No DOM access.
// A Plate's candle count reads only the candles on its adjacent windows.
// It never reads computeState().lit.
import type { Board } from './board';
import { computeState, posKey, type Pos } from './engine';

export interface PlateState {
  /** "r,c" */
  key: string;
  pos: Pos;
  /** Engraved numeral, 0..4. */
  target: number;
  /** Playable orthogonal neighbours only. */
  adjacent: Pos[];
  /** Candles on `adjacent`. */
  candleCount: number;
  /** min(candleCount, target) */
  filledSockets: number;
  /** target - filledSockets (0 for a Zero_Plate) */
  hollowSockets: number;
  /** candleCount === target */
  latched: boolean;
  /** candleCount > target */
  overfilled: boolean;
}

// Same order as the engine: up, down, left, right.
const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function isWindow(b: Board, r: number, c: number): boolean {
  return r >= 0 && c >= 0 && r < b.rows && c < b.cols && b.cells[r]?.[c]?.kind === 'window';
}

/** Playable windows sharing an edge with `p`. Bricks, off-board cells and diagonals are excluded. */
export function adjacentWindows(b: Board, p: Pos): Pos[] {
  const out: Pos[] = [];
  for (const [dr, dc] of DIRS) {
    const r = p.r + dr;
    const c = p.c + dc;
    if (isWindow(b, r, c)) out.push({ r, c });
  }
  return out;
}

/** One PlateState per numbered brick, in reading order. */
export function derivePlates(b: Board, candles: ReadonlySet<string>): PlateState[] {
  const plates: PlateState[] = [];
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      const cell = b.cells[r]![c]!;
      if (cell.kind !== 'brick' || cell.clue === null) continue;
      const pos = { r, c };
      const adjacent = adjacentWindows(b, pos);
      const candleCount = adjacent.reduce((n, w) => n + (candles.has(posKey(w.r, w.c)) ? 1 : 0), 0);
      const target = cell.clue;
      const filledSockets = Math.min(candleCount, target);
      plates.push({
        key: posKey(r, c),
        pos,
        target,
        adjacent,
        candleCount,
        filledSockets,
        hollowSockets: target - filledSockets,
        latched: candleCount === target,
        overfilled: candleCount > target,
      });
    }
  }
  return plates;
}

export type Phase = 'building' | 'litUnfinished' | 'victory';

export interface Progress {
  litWindows: number;
  windows: number;
  sealsFinished: number;
  plates: number;
  /** plates - sealsFinished */
  openSeals: number;
  phase: Phase;
  text: string;
}

/** Pure readout of Board + Candles. Depends on no history. */
export function progress(b: Board, candles: ReadonlySet<string>): Progress {
  const state = computeState(b, candles);
  let windows = 0;
  let litWindows = 0;
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      if (!isWindow(b, r, c)) continue;
      windows++;
      if (state.lit[r]?.[c]) litWindows++;
    }
  }
  const plates = derivePlates(b, candles);
  const sealsFinished = plates.filter((p) => p.latched).length;
  const openSeals = plates.length - sealsFinished;
  const numeric = `Windows ${litWindows}/${windows} \u00b7 Seals ${sealsFinished}/${plates.length}`;
  let phase: Phase = 'building';
  let text = numeric;
  if (state.solved) {
    phase = 'victory';
  } else if (litWindows === windows && openSeals > 0) {
    phase = 'litUnfinished';
    text = `All windows lit \u00b7 ${openSeals} ${openSeals === 1 ? 'seal' : 'seals'} open`;
  }
  return { litWindows, windows, sealsFinished, plates: plates.length, openSeals, phase, text };
}
