// Deduction_Solver (Requirement 18). Offline only: must never be imported by the runtime app.
// Uses only the five Human_Deductions. No trial placement, no backtracking, no use of the Solver.
import type { Board } from '../core/board';

export type RuleName = 'Zero_Rule' | 'Fill_Rule' | 'Full_Rule' | 'Sight_Rule' | 'Sole_Source_Rule';
export interface TraceStep {
  rule: RuleName;
  /** Affected Windows as "r,c". */
  windows: string[];
}
export interface DeduceResult {
  solved: boolean;
  /** Candle positions as sorted "r,c" keys (what is known when the solver stops). */
  candles: string[];
  trace: TraceStep[];
}

type K = 0 | 1 | 2; // unknown, candle, ruled out
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

export function deduce(board: Board): DeduceResult {
  const R = board.rows;
  const C = board.cols;
  const isWin = (r: number, c: number): boolean =>
    r >= 0 && c >= 0 && r < R && c < C && board.cells[r]![c]!.kind === 'window';
  const state: K[][] = Array.from({ length: R }, () => Array.from({ length: C }, () => 0 as K));
  const key = (r: number, c: number): string => `${r},${c}`;
  const trace: TraceStep[] = [];

  const neighbors = (r: number, c: number): Array<[number, number]> =>
    DIRS.map(([dr, dc]) => [r + dr, c + dc] as [number, number]).filter(([a, b]) => isWin(a, b));
  /** Other windows in the same row/column segment, i.e. everything a window at (r,c) sees. */
  const sees = (r: number, c: number): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    for (const [dr, dc] of DIRS) {
      let a = r + dr;
      let b = c + dc;
      while (isWin(a, b)) {
        out.push([a, b]);
        a += dr;
        b += dc;
      }
    }
    return out;
  };
  const apply = (rule: RuleName, cells: Array<[number, number]>, to: K): void => {
    for (const [r, c] of cells) state[r]![c] = to;
    trace.push({ rule, windows: cells.map(([r, c]) => key(r, c)).sort() });
  };

  const step = (): boolean => {
    // Zero_Rule, Fill_Rule, Full_Rule over plates in reading order.
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        const cell = board.cells[r]![c]!;
        if (cell.kind !== 'brick' || cell.clue === null) continue;
        const nb = neighbors(r, c);
        const unk = nb.filter(([a, b]) => state[a]![b] === 0);
        if (unk.length === 0) continue;
        const have = nb.filter(([a, b]) => state[a]![b] === 1).length;
        if (cell.clue === 0) {
          apply('Zero_Rule', unk, 2);
          return true;
        }
        if (cell.clue === have + unk.length) {
          apply('Fill_Rule', unk, 1);
          return true;
        }
        if (cell.clue === have) {
          apply('Full_Rule', unk, 2);
          return true;
        }
      }
    }
    // Sight_Rule.
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        if (state[r]![c] !== 1) continue;
        const unk = sees(r, c).filter(([a, b]) => state[a]![b] === 0);
        if (unk.length > 0) {
          apply('Sight_Rule', unk, 2);
          return true;
        }
      }
    }
    // Sole_Source_Rule: an unlit window with exactly one possible source (itself included).
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        if (!isWin(r, c) || state[r]![c] === 1) continue;
        const group: Array<[number, number]> = [[r, c], ...sees(r, c)];
        if (group.some(([a, b]) => state[a]![b] === 1)) continue; // already lit
        const src = group.filter(([a, b]) => state[a]![b] === 0);
        if (src.length === 1) {
          apply('Sole_Source_Rule', src, 1);
          return true;
        }
      }
    }
    return false;
  };

  while (step()) {
    /* each step changes at least one unknown window, so this terminates */
  }

  const candles: string[] = [];
  let unresolved = 0;
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      if (!isWin(r, c)) continue;
      if (state[r]![c] === 1) candles.push(key(r, c));
      else if (state[r]![c] === 0) unresolved++;
    }
  }
  let ok = unresolved === 0;
  if (ok) {
    // Final state must satisfy every rule of the game (guards against contradictory boards).
    for (let r = 0; r < R && ok; r++) {
      for (let c = 0; c < C && ok; c++) {
        if (isWin(r, c)) {
          const lit = state[r]![c] === 1 || sees(r, c).some(([a, b]) => state[a]![b] === 1);
          if (!lit) ok = false;
          if (state[r]![c] === 1 && sees(r, c).some(([a, b]) => state[a]![b] === 1)) ok = false;
        } else {
          const cell = board.cells[r]![c]!;
          if (cell.kind === 'brick' && cell.clue !== null) {
            if (neighbors(r, c).filter(([a, b]) => state[a]![b] === 1).length !== cell.clue) ok = false;
          }
        }
      }
    }
  }
  return { solved: ok, candles: candles.sort(), trace };
}
