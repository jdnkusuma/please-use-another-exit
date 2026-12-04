// Test helper: the solution of the Calendar night for a UTC date, found with the real engine.
import { parseBoard, type Board } from '../src/porchlight/core/board';
import { computeState, posKey } from '../src/porchlight/core/engine';
import { CALENDAR, LAUNCH_DATE } from '../src/porchlight/data/calendar-data';
import { nightFor } from '../src/porchlight/data/daily';

export function solveBoard(b: Board): Array<[number, number]> {
  const wins: Array<[number, number]> = [];
  for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) if (b.cells[r]![c]!.kind === 'window') wins.push([r, c]);
  const placed = new Set<string>();
  const out: Array<[number, number]> = [];
  const dfs = (i: number): boolean => {
    const st = computeState(b, placed);
    if (st.conflicts.length > 0 || [...st.clues.values()].some((k) => k.exceeded)) return false;
    if (i === wins.length) return st.solved;
    const [r, c] = wins[i]!;
    placed.add(posKey(r, c));
    out.push([r, c]);
    if (dfs(i + 1)) return true;
    placed.delete(posKey(r, c));
    out.pop();
    return dfs(i + 1);
  };
  if (!dfs(0)) throw new Error('no solution');
  return out;
}

export function solutionForDate(date: string): Array<[number, number]> {
  const parsed = parseBoard(nightFor(date, CALENDAR, LAUNCH_DATE)!.board);
  if (!parsed.ok) throw new Error(parsed.error);
  return solveBoard(parsed.board);
}
