import { describe, it, expect } from 'vitest';
import { parseBoard, type Board } from '../core/board';
import { computeState, posKey, type Pos } from '../core/engine';
import { judgePlacement } from '../core/judge';
import { derivePlates, progress } from '../core/plates';
import { step, type GameEvent, type RunState } from '../core/run';
import { countSolutions } from '../core/solver';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT, RECOVERY_SCRIPT } from './recovery-board';

// Verifies the Recovery_Board fixture and its script. Requirements 22.21, 5.15, 6.5.
const parsed = parseBoard(RECOVERY_BOARD_TEXT);
if (!parsed.ok) throw new Error(parsed.error);
const board: Board = parsed.board;
const pos = (c: readonly [number, number]): Pos => ({ r: c[0], c: c[1] });
const SOLUTION: Pos[] = [pos([0, 4]), pos([1, 3]), pos([2, 1]), pos([2, 4]), pos([3, 0])];
const keys = (ps: Pos[]) => new Set(ps.map((q) => posKey(q.r, q.c)));
const fresh = (): RunState => ({
  boardId: RECOVERY_BOARD_ID,
  candles: new Set<string>(),
  marks: new Set<string>(),
  record: { attempt: 1, outcome: 'playing' },
  practice: false,
});
const knocks = (events: GameEvent[]) => events.filter((e) => e.t === 'knock').length;

/** Play the five reachFullyLit placements through the Judge and the reducer. */
function reachFullyLit(): { run: RunState; events: GameEvent[] } {
  let run = fresh();
  const events: GameEvent[] = [];
  for (const cell of RECOVERY_SCRIPT.reachFullyLit) {
    const j = judgePlacement(board, run.candles, pos(cell));
    expect(j.accepted).toBe(true);
    const r = step(run, { t: 'place', pos: pos(cell) }, board);
    run = r.run;
    events.push(...r.events);
  }
  return { run, events };
}

describe('Recovery_Board fixture', () => {
  it('has exactly one solution and it is the scripted set', () => {
    expect(countSolutions(board, 2)).toBe(1);
    const state = computeState(board, keys(SOLUTION));
    expect(state.solved).toBe(true);
    expect(state.conflicts).toEqual([]);
  });

  it('reaches the lit-unfinished position with one open Seal and no Knock', () => {
    const { run, events } = reachFullyLit();
    const state = computeState(board, run.candles);
    expect(run.candles).toEqual(keys(RECOVERY_SCRIPT.reachFullyLit.map(pos)));
    expect(state.lit.flat().every((v, i) => v || board.cells[Math.floor(i / board.cols)]![i % board.cols]!.kind !== 'window')).toBe(true);
    expect(state.conflicts).toEqual([]);
    expect(state.sightlines).toEqual([]);
    const plates = derivePlates(board, run.candles);
    expect(plates.some((p) => p.overfilled)).toBe(false);
    const open = plates.filter((p) => !p.latched);
    expect(open).toHaveLength(1);
    expect(open[0]!.pos).toEqual(pos(RECOVERY_SCRIPT.openPlate));
    expect(open[0]!.candleCount).toBe(2);
    expect(open[0]!.target).toBe(3);
    expect(state.solved).toBe(false);
    const prog = progress(board, run.candles);
    expect(prog.litWindows).toBe(prog.windows);
    expect(prog.text).toBe('All windows lit \u00b7 1 seal open');
    expect(run.record).toEqual({ attempt: 1, outcome: 'playing' });
    expect(knocks(events)).toBe(0);
  });

  it('judgePlacement rejects every empty Window of the lit-unfinished position', () => {
    const { run } = reachFullyLit();
    let empties = 0;
    for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        if (board.cells[r]![c]!.kind !== 'window' || run.candles.has(posKey(r, c))) continue;
        empties++;
        expect(judgePlacement(board, run.candles, { r, c }).accepted, `(${r},${c})`).toBe(false);
      }
    }
    expect(empties).toBeGreaterThan(0);
  });

  it('Snuff then finish escapes on attempt 2 with grade 2/3 and exactly one Knock', () => {
    const { run: lit } = reachFullyLit();
    const s = step(lit, { t: 'snuff', pos: pos(RECOVERY_SCRIPT.snuff) }, board);
    expect(s.run.record).toEqual({ attempt: 2, outcome: 'playing' });
    expect(knocks(s.events)).toBe(1);
    expect(judgePlacement(board, s.run.candles, pos(RECOVERY_SCRIPT.finish)).accepted).toBe(true);
    const f = step(s.run, { t: 'place', pos: pos(RECOVERY_SCRIPT.finish) }, board);
    expect(f.run.record.outcome).toBe('escaped');
    expect(`${f.run.record.attempt}/3`).toBe(RECOVERY_SCRIPT.expectedGrade);
    expect(f.run.record.attempt).toBe(2);
    expect(knocks(f.events)).toBe(0);
    expect(computeState(board, f.run.candles).solved).toBe(true);
  });
});
