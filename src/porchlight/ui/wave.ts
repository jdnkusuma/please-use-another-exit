// Light model for Porchlight. Pure, no DOM.
import type { Board } from '../core/board';
import { posKey, type Pos } from '../core/engine';

/** Travel time per window step: the neighbour catches after one step, so near rooms answer at once. */
export const WAVE_STEP_MS = 50;
/** Each receiving room's edge -> interior -> sill fade. */
export const WAVE_FADE_MS = 200;
/** Longest reach on a 5x5 board is 4 steps: 4 * 50 + 200 = 400 ms; shortest is 50 + 200 = 250 ms. */
export const WAVE_TOTAL_MS = 4 * WAVE_STEP_MS + WAVE_FADE_MS;

export type Dir = 'N' | 'E' | 'S' | 'W';
export interface WaveStep {
  pos: Pos;
  delay: number;
  dir: Dir;
  kind: 'light' | 'dark';
}

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function isWindow(b: Board, r: number, c: number): boolean {
  return r >= 0 && c >= 0 && r < b.rows && c < b.cols && b.cells[r]?.[c]?.kind === 'window';
}

/** Number of candles that light each window (own candle counts, bricks are 0). */
export function litCount(board: Board, candles: ReadonlySet<string>): number[][] {
  const out: number[][] = Array.from({ length: board.rows }, () => new Array<number>(board.cols).fill(0));
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if (!isWindow(board, r, c) || !candles.has(posKey(r, c))) continue;
      out[r]![c]!++;
      for (const [dr, dc] of DIRS) {
        let rr = r + dr;
        let cc = c + dc;
        while (isWindow(board, rr, cc)) {
          out[rr]![cc]!++;
          rr += dr;
          cc += dc;
        }
      }
    }
  }
  return out;
}

/**
 * Windows whose Lit_Count changes between zero and non-zero, excluding the origin window.
 * delay = dist * WAVE_STEP_MS, dist = window steps from origin (constant travel speed, so
 * the wave reads the same however far it reaches; nearer windows always start earlier).
 * dir = the side of the window that faces the origin.
 */
export function planWave(
  board: Board,
  before: ReadonlySet<string>,
  after: ReadonlySet<string>,
  origin: Pos,
): WaveStep[] {
  const b = litCount(board, before);
  const a = litCount(board, after);
  const raw: Array<{ pos: Pos; dist: number; dir: Dir; kind: 'light' | 'dark' }> = [];
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if (r === origin.r && c === origin.c) continue;
      const was = b[r]![c]! > 0;
      const now = a[r]![c]! > 0;
      if (was === now) continue;
      const dr = r - origin.r;
      const dc = c - origin.c;
      // Changed windows lie on the origin's row or column, so this is the step count.
      const dist = Math.abs(dr) + Math.abs(dc);
      const dir: Dir =
        Math.abs(dr) >= Math.abs(dc) ? (dr > 0 ? 'N' : 'S') : dc > 0 ? 'W' : 'E';
      raw.push({ pos: { r, c }, dist, dir, kind: now ? 'light' : 'dark' });
    }
  }
  return raw.map((s) => ({
    pos: s.pos,
    delay: s.dist * WAVE_STEP_MS,
    dir: s.dir,
    kind: s.kind,
  }));
}
