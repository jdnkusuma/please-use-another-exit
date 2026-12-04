// Pure Akari rules engine for Porchlight. No DOM access.
import type { Board } from './board';

export type Pos = { r: number; c: number };

export interface ClueState {
  count: number;
  target: number;
  satisfied: boolean;
  exceeded: boolean;
}

export interface BoardState {
  /** Window is lit (holds a candle or is in an unobstructed row/column of one). */
  lit: boolean[][];
  /** Candles that see another candle. */
  conflicts: Pos[];
  /** Each pair of candles that see each other, once, in reading order. */
  sightlines: Array<[Pos, Pos]>;
  /** Numbered bricks keyed "r,c". */
  clues: Map<string, ClueState>;
  solved: boolean;
}

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export const posKey = (r: number, c: number): string => `${r},${c}`;

function isWindow(b: Board, r: number, c: number): boolean {
  return r >= 0 && c >= 0 && r < b.rows && c < b.cols && b.cells[r]?.[c]?.kind === 'window';
}

export function computeState(b: Board, candles: ReadonlySet<string>): BoardState {
  const lit: boolean[][] = Array.from({ length: b.rows }, () => new Array<boolean>(b.cols).fill(false));
  const placed: Pos[] = [];
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      if (isWindow(b, r, c) && candles.has(posKey(r, c))) placed.push({ r, c });
    }
  }

  const conflictKeys = new Set<string>();
  const sightlines: Array<[Pos, Pos]> = [];

  for (const p of placed) {
    lit[p.r]![p.c] = true;
    for (const [dr, dc] of DIRS) {
      let r = p.r + dr;
      let c = p.c + dc;
      while (isWindow(b, r, c)) {
        lit[r]![c] = true;
        if (candles.has(posKey(r, c))) {
          conflictKeys.add(posKey(p.r, p.c));
          conflictKeys.add(posKey(r, c));
          // record each pair once: only from the earlier candle looking down/right
          if (dr > 0 || dc > 0) sightlines.push([p, { r, c }]);
        }
        r += dr;
        c += dc;
      }
    }
  }

  const conflicts = placed.filter((p) => conflictKeys.has(posKey(p.r, p.c)));

  const clues = new Map<string, ClueState>();
  let cluesOk = true;
  for (let r = 0; r < b.rows; r++) {
    for (let c = 0; c < b.cols; c++) {
      const cell = b.cells[r]![c]!;
      if (cell.kind !== 'brick' || cell.clue === null) continue;
      let count = 0;
      for (const [dr, dc] of DIRS) {
        if (isWindow(b, r + dr, c + dc) && candles.has(posKey(r + dr, c + dc))) count++;
      }
      const satisfied = count === cell.clue;
      clues.set(posKey(r, c), { count, target: cell.clue, satisfied, exceeded: count > cell.clue });
      if (!satisfied) cluesOk = false;
    }
  }

  let allLit = true;
  for (let r = 0; r < b.rows && allLit; r++) {
    for (let c = 0; c < b.cols; c++) {
      if (isWindow(b, r, c) && !lit[r]![c]) {
        allLit = false;
        break;
      }
    }
  }

  return { lit, conflicts, sightlines, clues, solved: allLit && cluesOk && conflicts.length === 0 };
}

/** Toggle a candle in a window. Bricks and out-of-range positions leave the set unchanged. */
export function toggle(candles: ReadonlySet<string>, p: Pos, b: Board): Set<string> {
  const next = new Set(candles);
  if (!isWindow(b, p.r, p.c)) return next;
  const k = posKey(p.r, p.c);
  if (next.has(k)) next.delete(k);
  else next.add(k);
  return next;
}
