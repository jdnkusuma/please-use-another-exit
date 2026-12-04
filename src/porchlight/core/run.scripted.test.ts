import { describe, it, expect } from 'vitest';
import { parseBoard, type Board } from './board';
import { computeState, posKey, type Pos } from './engine';
import { countSolutions } from './solver';
import { grade, snuffLabel, spentMarks, step, type Action, type GameEvent, type RunState } from './run';

// Scripted grades, snuff labels and practice on the Reference_Board.
// Requirements 6.5, 6.6, 7.1, 7.10, 9.5, 9.7, 9.14, 9.15.

const parsed = parseBoard('..1../...../.0.0./...../..2..');
if (!parsed.ok) throw new Error(parsed.error);
const board: Board = parsed.board;

const p = (r: number, c: number): Pos => ({ r, c });
const SOLUTION: Pos[] = [p(0, 0), p(0, 4), p(1, 2), p(4, 1), p(4, 3)];
// (1,1) touches the 0 brick at (2,1), so the Judge rejects it. It never changes the Candle set.
const BAD = p(1, 1);

const fresh = (): RunState => ({
  boardId: 'reference',
  candles: new Set<string>(),
  marks: new Set<string>(),
  record: { attempt: 1, outcome: 'playing' },
  practice: false,
});

function play(start: RunState, actions: Action[]): { run: RunState; events: GameEvent[] } {
  let run = start;
  const events: GameEvent[] = [];
  for (const a of actions) {
    const r = step(run, a, board);
    run = r.run;
    events.push(...r.events);
  }
  return { run, events };
}

const place = (pos: Pos): Action => ({ t: 'place', pos });
const knocks = (events: GameEvent[]) => events.filter((e) => e.t === 'knock').length;

describe('Reference_Board fixture', () => {
  it('has exactly one solution and it is the scripted one', () => {
    expect(countSolutions(board, 2)).toBe(1);
    const s = new Set(SOLUTION.map((q) => posKey(q.r, q.c)));
    expect(computeState(board, s).solved).toBe(true);
  });

  it('rejects the scripted bad placement', () => {
    const { events, run } = play(fresh(), [place(BAD)]);
    expect(events.map((e) => e.t)).toEqual(['rejected', 'knock']);
    expect(run.candles.size).toBe(0);
  });
});

describe('four scripted grades', () => {
  it('clean win is 1/3 with no Knock', () => {
    const { run, events } = play(fresh(), SOLUTION.map(place));
    expect(run.record).toEqual({ attempt: 1, outcome: 'escaped' });
    expect(grade(run.record)).toBe('1/3');
    expect(knocks(events)).toBe(0);
    expect(events[events.length - 1]).toEqual({ t: 'escaped', grade: 1 });
  });

  it('one-knock recovery is 2/3', () => {
    const { run, events } = play(fresh(), [place(BAD), ...SOLUTION.map(place)]);
    expect(run.record).toEqual({ attempt: 2, outcome: 'escaped' });
    expect(grade(run.record)).toBe('2/3');
    expect(knocks(events)).toBe(1);
    expect(events[events.length - 1]).toEqual({ t: 'escaped', grade: 2 });
  });

  it('two-knock recovery is 3/3', () => {
    const { run, events } = play(fresh(), [place(BAD), place(BAD), ...SOLUTION.map(place)]);
    expect(run.record).toEqual({ attempt: 3, outcome: 'escaped' });
    expect(grade(run.record)).toBe('3/3');
    expect(knocks(events)).toBe(2);
    expect(events[events.length - 1]).toEqual({ t: 'escaped', grade: 3 });
  });

  it('third-knock loss is X/3 and locks the night', () => {
    const { run, events } = play(fresh(), [place(BAD), place(BAD), place(BAD)]);
    expect(run.record).toEqual({ attempt: 3, outcome: 'lost' });
    expect(grade(run.record)).toBe('X/3');
    expect(spentMarks(run.record)).toBe(3);
    expect(knocks(events)).toBe(3);
    expect(events.some((e) => e.t === 'escaped')).toBe(false);
    // Locked: further placements do nothing.
    const after = step(run, place(SOLUTION[0]!), board);
    expect(after.run).toBe(run);
    expect(after.events).toEqual([]);
  });
});

describe('snuffLabel', () => {
  it('costs 1 attempt on attempts 1 and 2', () => {
    expect(snuffLabel({ attempt: 1, outcome: 'playing' })).toBe('Snuff candle · costs 1 attempt');
    expect(snuffLabel({ attempt: 2, outcome: 'playing' })).toBe('Snuff candle · costs 1 attempt');
  });

  it('ends the night on attempt 3', () => {
    expect(snuffLabel({ attempt: 3, outcome: 'playing' })).toBe('Snuff candle · ends this night.');
  });

  it('snuffing on attempt 3 sets X/3', () => {
    const start = play(fresh(), [place(SOLUTION[0]!), place(BAD), place(BAD)]).run;
    expect(start.record).toEqual({ attempt: 3, outcome: 'playing' });
    const { run, events } = step(start, { t: 'snuff', pos: SOLUTION[0]! }, board);
    expect(run.record).toEqual({ attempt: 3, outcome: 'lost' });
    expect(grade(run.record)).toBe('X/3');
    expect(events.map((e) => e.t)).toContain('lost');
  });
});

describe('Finish in practice', () => {
  const lostWithOneCandle = () => play(fresh(), [place(SOLUTION[0]!), place(BAD), place(BAD), place(BAD)]).run;

  it('keeps the Candles, enables input and never sets escaped', () => {
    const lost = lostWithOneCandle();
    expect(lost.record.outcome).toBe('lost');
    const { run, events } = step(lost, { t: 'startPractice' }, board);
    expect(events).toEqual([{ t: 'practiceStarted' }]);
    expect(run.practice).toBe(true);
    expect([...run.candles]).toEqual([...lost.candles]);
    expect(run.candles.has(posKey(0, 0))).toBe(true);

    const finished = play(run, SOLUTION.slice(1).map(place));
    expect(finished.events.some((e) => e.t === 'practiceSolved')).toBe(true);
    expect(finished.events.some((e) => e.t === 'escaped' || e.t === 'knock')).toBe(false);
    expect(finished.run.record).toEqual({ attempt: 3, outcome: 'lost' });
    expect(grade(finished.run.record)).toBe('X/3');
  });

  it('raises no practiceSolved with every Window Lit, every Seal finished and one Conflict', () => {
    const { run } = step(lostWithOneCandle(), { t: 'startPractice' }, board);
    // (1,0) sees (0,0) and (1,2) but touches no numbered brick.
    const extra = p(1, 0);
    const { run: end, events } = play(run, [place(extra), ...SOLUTION.slice(1).map(place)]);
    const st = computeState(board, end.candles);
    expect([...st.clues.values()].every((c) => c.satisfied)).toBe(true);
    expect(st.lit.every((row, r) => row.every((l, c) => l || board.cells[r]![c]!.kind !== 'window'))).toBe(true);
    expect(st.conflicts.length).toBeGreaterThan(0);
    expect(st.solved).toBe(false);
    expect(events.some((e) => e.t === 'practiceSolved')).toBe(false);
    expect(end.record).toEqual({ attempt: 3, outcome: 'lost' });
    expect(grade(end.record)).toBe('X/3');
  });

  it('ignores startPractice unless the night is lost', () => {
    const r = step(fresh(), { t: 'startPractice' }, board);
    expect(r.run.practice).toBe(false);
    expect(r.events).toEqual([]);
  });
});
