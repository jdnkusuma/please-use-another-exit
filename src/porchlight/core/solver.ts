// Backtracking Akari solver for Porchlight. Dev and tests only; no DOM access.
import type { Board } from './board';

/**
 * Count solutions, stopping once `limit` is reached.
 * Windows are decided in reading order. Prunes when:
 *  - a candle would see another candle,
 *  - a numbered brick is exceeded or can no longer reach its digit,
 *  - a window has been passed that is unlit and has no undecided window left that could light it.
 */
export function countSolutions(b: Board, limit = 2): number {
  const rows = b.rows;
  const cols = b.cols;
  const isWin = (r: number, c: number): boolean =>
    r >= 0 && c >= 0 && r < rows && c < cols && b.cells[r]![c]!.kind === 'window';

  // Window indices in reading order.
  const idx: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(-1));
  const wins: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (isWin(r, c)) {
        idx[r]![c] = wins.length;
        wins.push([r, c]);
      }
    }
  }
  const n = wins.length;

  // Windows that see each window (same row/col, no brick between), including itself.
  const sees: number[][] = wins.map(([r, c]) => {
    const out = [idx[r]![c]!];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      let rr = r + dr;
      let cc = c + dc;
      while (isWin(rr, cc)) {
        out.push(idx[rr]![cc]!);
        rr += dr;
        cc += dc;
      }
    }
    return out;
  });

  // Window w must be lit once its last possible lighter has been decided.
  const mustBeLitAfter: number[][] = Array.from({ length: n }, () => []);
  for (let w = 0; w < n; w++) mustBeLitAfter[Math.max(...sees[w]!)]!.push(w);

  // Clues: adjacent windows per clue, and clues per window.
  const clueTarget: number[] = [];
  const clueAdj: number[][] = [];
  const cluesOf: number[][] = Array.from({ length: n }, () => []);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = b.cells[r]![c]!;
      if (cell.kind !== 'brick' || cell.clue === null) continue;
      const k = clueTarget.length;
      clueTarget.push(cell.clue);
      const adj: number[] = [];
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
        if (isWin(r + dr, c + dc)) adj.push(idx[r + dr]![c + dc]!);
      }
      clueAdj.push(adj);
      for (const w of adj) cluesOf[w]!.push(k);
    }
  }
  const have = new Array<number>(clueTarget.length).fill(0); // candles placed
  const left = clueAdj.map((a) => a.length); // undecided adjacent windows

  const candle = new Array<boolean>(n).fill(false);
  const litCount = new Array<number>(n).fill(0);

  // A clue that cannot be met from the start means zero solutions.
  for (let k = 0; k < clueTarget.length; k++) if (clueTarget[k]! > left[k]!) return 0;

  let count = 0;

  const dfs = (i: number): void => {
    if (count >= limit) return;
    if (i === n) {
      count++;
      return;
    }
    for (const place of [false, true]) {
      if (count >= limit) return;
      if (place && sees[i]!.some((w) => w !== i && candle[w])) continue;

      for (const k of cluesOf[i]!) {
        left[k]!--;
        if (place) have[k]!++;
      }
      let ok = true;
      for (const k of cluesOf[i]!) {
        if (have[k]! > clueTarget[k]! || have[k]! + left[k]! < clueTarget[k]!) {
          ok = false;
          break;
        }
      }
      if (ok && place) {
        candle[i] = true;
        for (const w of sees[i]!) litCount[w]!++;
      }
      if (ok) {
        for (const w of mustBeLitAfter[i]!) {
          if (litCount[w] === 0) {
            ok = false;
            break;
          }
        }
      }
      if (ok) dfs(i + 1);

      if (place && candle[i]) {
        candle[i] = false;
        for (const w of sees[i]!) litCount[w]!--;
      }
      for (const k of cluesOf[i]!) {
        left[k]!++;
        if (place) have[k]!--;
      }
    }
  };

  dfs(0);
  return count;
}
