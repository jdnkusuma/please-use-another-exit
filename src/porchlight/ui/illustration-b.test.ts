// Task 9.3: Illustration B of requirements.md, reproduced step by step (Attempt 2 -> Attempt 3 -> loss).
// Requirements 6.3, 6.4, 9.4, 11.1 to 11.5. W = (1,0) is lit; X = (1,2) is the Candle it sees along row 1.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseBoard } from '../core/board';
import { step, type AttemptRecord, type GameEvent, type RunState } from '../core/run';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT } from '../data/recovery-board';
import { createController } from './controller';
import { createDoorMarks } from './door-marks';
import { createResultPart } from './result';
import { createScene, CAUSE_MS, KNOCK_BEAT_MS, TURN_MS, FLOOR_MS, LOSS_CAPTION_MS } from './scene';

const parsed = parseBoard(RECOVERY_BOARD_TEXT);
if (!parsed.ok) throw new Error(parsed.error);
const board = parsed.board;

const W = { r: 1, c: 0 };
const X = { r: 1, c: 2 };
const MARKS = ['4,4', '0,0'];
const css = readFileSync(resolve(__dirname, '../porchlight.css'), 'utf8');

const attempt2 = (): RunState => ({
  boardId: RECOVERY_BOARD_ID,
  candles: new Set(['1,2']),
  marks: new Set(MARKS),
  record: { attempt: 2, outcome: 'playing' },
  practice: false,
});

function setup(initial: Partial<Omit<RunState, 'boardId'>>) {
  vi.useFakeTimers();
  document.body.innerHTML = '';
  const root = document.createElement('div');
  document.body.appendChild(root);
  const t0 = Date.now();
  const log: string[] = [];
  const saved: Array<{ record: AttemptRecord; candles: string[]; marks: string[] }> = [];
  const cues: string[] = [];
  const scene = createScene({
    reducedMotion: () => false,
    cue: (n) => {
      cues.push(n);
      log.push(`cue:${n}@${Date.now() - t0}`);
    },
  });
  const marks = createDoorMarks();
  const c = createController({
    root,
    board,
    boardId: RECOVERY_BOARD_ID,
    initial,
    onChange: (run) => {
      // Step 1: the record is saved before any animation starts.
      saved.push({ record: run.record, candles: [...run.candles], marks: [...run.marks] });
      log.push(`save:${run.record.attempt}/${run.record.outcome}:cause=${c.ctx.house.querySelector('.cause-fx') ? 'shown' : 'none'}:holding=${scene.holding()}`);
    },
    onEvents: (ev, run) => scene.onEvents(ev, run),
  });
  c.use({ scene, doorMarks: marks, result: createResultPart({ puzzle: 42 }) });
  return { c, scene, marks, root, house: c.ctx.house, result: c.ctx.mounts.result, saved, cues, log, t0 };
}

afterEach(() => vi.useRealTimers());

describe('Illustration B: before the move', () => {
  it('starts at Attempt 2 of 3, one Door_Mark spent, pose-gate', () => {
    const s = setup(attempt2());
    expect(s.marks.el.dataset['spent']).toBe('1');
    expect(s.marks.el.getAttribute('aria-label')).toBe('Attempt 2 of 3');
    expect(s.scene.el.dataset['pose']).toBe('pose-gate');
    expect(css).toMatch(/\.street-scene\[data-pose='pose-gate'\][^{]*\.vl-gate/);
  });
});

describe('Illustration B: Attempt 2 -> Attempt 3', () => {
  it('step 1: the Contradiction saves {attempt 3, playing} before any animation', () => {
    const run = attempt2();
    const out = step(run, { t: 'place', pos: W }, board);
    expect(out.run.record).toEqual({ attempt: 3, outcome: 'playing' });
    const rej = out.events.find((e): e is Extract<GameEvent, { t: 'rejected' }> => e.t === 'rejected');
    expect(rej?.sightlines).toHaveLength(1);
    const ends = rej!.sightlines[0]!;
    expect([ends.a, ends.b].map((p) => `${p.r},${p.c}`).sort()).toEqual(['1,0', '1,2']);

    const s = setup(attempt2());
    s.c.ctx.dispatch({ t: 'place', pos: W });
    expect(s.saved).toEqual([{ record: { attempt: 3, outcome: 'playing' }, candles: ['1,2'], marks: MARKS }]);
    expect(s.log[0]).toBe('save:3/playing:cause=none:holding=false');
  });

  it('steps 2 to 5 happen in order: cause, knock, Door_Mark, pose', () => {
    const s = setup(attempt2());
    s.c.ctx.dispatch({ t: 'place', pos: W });

    // Step 2: beam from W to X, wick guttering at W, W empty, everything else untouched.
    const beams = s.house.querySelectorAll('.cause-fx .cause-sightline');
    expect(beams).toHaveLength(1);
    expect(s.house.querySelector('.cause-fx .cause-gutter')).not.toBeNull();
    expect(s.c.getRun().candles.has('1,0')).toBe(false);
    expect([...s.c.getRun().candles]).toEqual(['1,2']);
    expect([...s.c.getRun().marks]).toEqual(MARKS);
    expect(CAUSE_MS).toBeGreaterThanOrEqual(600);
    expect(CAUSE_MS).toBeLessThanOrEqual(1200);

    // Door_Mark, pose and knock are all held back while the cause shows.
    expect(s.marks.el.dataset['spent']).toBe('1');
    expect(s.scene.el.dataset['pose']).toBe('pose-gate');
    expect(s.cues).toEqual([]);
    vi.advanceTimersByTime(CAUSE_MS - 1);
    expect(s.house.querySelector('.cause-fx')).not.toBeNull();
    expect(s.cues).toEqual([]);

    // Step 4: one knock, while the old mark and pose are still showing.
    vi.advanceTimersByTime(1);
    expect(s.house.querySelector('.cause-fx')).toBeNull();
    expect(s.cues).toEqual(['knock2']);
    expect(s.marks.el.dataset['spent']).toBe('1');
    expect(s.scene.el.dataset['pose']).toBe('pose-gate');

    // Step 3 and 5: second Door_Mark spent, label changes, scene is pose-glass.
    vi.advanceTimersByTime(KNOCK_BEAT_MS);
    expect(s.marks.el.dataset['spent']).toBe('2');
    expect(s.marks.el.getAttribute('aria-label')).toBe('Attempt 3 of 3');
    expect(s.marks.el.querySelectorAll('.door-mark[data-state="spent"]')).toHaveLength(2);
    expect(s.scene.el.dataset['pose']).toBe('pose-glass');
    expect(s.cues).toEqual(['knock2']); // exactly one knock
    expect(s.log.map((l) => l.split('@')[0])).toEqual(['save:3/playing:cause=none:holding=false', 'cue:knock2']);

    // Step 5: handprint stays, coat gone, gate stays open; Plates stay lit and tappable.
    expect(css).toMatch(/\.street-scene\[data-pose='pose-glass'\] \.vl-glass-print \{ opacity: 1/);
    expect(css).toMatch(/\.vl-coat \{[^}]*\}/); // the coat layer has no pose-glass rule, so it is not shown
    expect(css).not.toMatch(/data-pose='pose-glass'\][^{,]*\.vl-coat/);
    expect(css).toMatch(/data-pose='pose-gate'\] \.vl-coat \{ opacity: 1/);
    expect(css).toMatch(/\.street-scene\[data-pose='pose-glass'\][^{]*\.vl-gate/);
    expect(s.root.dataset['inert']).toBeUndefined();
    const plates = [...s.house.querySelectorAll<HTMLButtonElement>('.plate')];
    expect(plates.length).toBeGreaterThan(0);
    for (const p of plates) expect(p.disabled).toBe(false);
  });

  // Live-region lines of steps 2 and 5, kept apart so a missing announcement does not hide the rest of the sequence.
  it('step 2: the live region says which two Windows see each other', () => {
    const s = setup(attempt2());
    s.c.ctx.dispatch({ t: 'place', pos: W });
    expect(s.root.querySelector('.readout-live')?.textContent).toMatch(/^Candles at .+ and .+ see each other\.$/);
  });

  it('step 5: the live region says "Attempt 3 of 3. A handprint is on the glass."', () => {
    const s = setup(attempt2());
    s.c.ctx.dispatch({ t: 'place', pos: W });
    vi.advanceTimersByTime(CAUSE_MS + KNOCK_BEAT_MS);
    expect(s.root.querySelector('.readout-live')?.textContent).toBe('Attempt 3 of 3. A handprint is on the glass.');
  });
});

describe('Illustration B: the last attempt', () => {
  const at3 = (): RunState => ({ ...attempt2(), record: { attempt: 3, outcome: 'playing' } });

  it('a valid winning move earns 3/3 immediately', () => {
    const run: RunState = { ...at3(), candles: new Set(['0,4', '1,3', '2,1', '2,4']), marks: new Set() };
    const out = step(run, { t: 'place', pos: { r: 3, c: 0 } }, board);
    expect(out.run.record).toEqual({ attempt: 3, outcome: 'escaped' });
    expect(out.events[out.events.length - 1]).toEqual({ t: 'escaped', grade: 3 });
  });

  it('step 6: a rejected placement and a confirmed Snuff both save {3, lost} and show their cause', () => {
    const rejected = step(at3(), { t: 'place', pos: W }, board);
    expect(rejected.run.record).toEqual({ attempt: 3, outcome: 'lost' });
    expect(rejected.events.map((e) => e.t)).toEqual(['rejected', 'knock', 'lost']);
    const snuffed = step(at3(), { t: 'snuff', pos: X }, board);
    expect(snuffed.run.record).toEqual({ attempt: 3, outcome: 'lost' });
    expect(snuffed.events.map((e) => e.t).filter((t) => !t.startsWith('plate'))).toEqual(['snuffed', 'knock', 'lost']);

    const a = setup(at3());
    a.c.ctx.dispatch({ t: 'place', pos: W });
    expect(a.house.querySelector('.cause-fx[data-cause="rejected"] .cause-sightline')).not.toBeNull();
    expect(a.saved[0]!.record).toEqual({ attempt: 3, outcome: 'lost' });
    expect(a.log[0]).toBe('save:3/lost:cause=none:holding=false');

    const b = setup(at3());
    b.c.ctx.dispatch({ t: 'snuff', pos: X });
    expect(b.house.querySelector('.cause-fx[data-cause="snuffed"] .cause-dark')).not.toBeNull();
    expect(b.saved[b.saved.length - 1]!.record).toEqual({ attempt: 3, outcome: 'lost' });
  });

  it('steps 7 to 10: inside knock, handle, floors dark top-down, three marks, the line, then the result', () => {
    const s = setup(at3());
    s.c.ctx.dispatch({ t: 'place', pos: W });
    expect(s.result.hidden).toBe(true);
    expect(s.cues).toEqual([]);
    vi.advanceTimersByTime(CAUSE_MS + KNOCK_BEAT_MS);

    // Step 7: one knock from inside, then the handle turns.
    expect(s.cues).toEqual(['knock3', 'handleTurn']);
    expect(s.scene.el.dataset['pose']).toBe('pose-inside');
    expect(s.scene.el.dataset['perf']).toBe('turn');

    // Step 8: Windows dark one floor at a time from the top; Door_Marks show three spent.
    expect(s.marks.el.dataset['spent']).toBe('3');
    expect(s.marks.el.querySelectorAll('.door-mark[data-state="spent"]')).toHaveLength(3);
    const floorRows = [...new Set([...s.house.querySelectorAll('.lost-dark-win')].map((w) => Number(w.getAttribute('data-r'))))];
    expect(floorRows).toEqual([...floorRows].sort((x, y) => x - y)); // top floor first
    const darkRows = (): number[] => [...new Set([...s.house.querySelectorAll('.lost-dark-win[data-on]')].map((w) => Number(w.getAttribute('data-r'))))];
    expect(darkRows()).toEqual([]);
    vi.advanceTimersByTime(TURN_MS);
    expect(darkRows()).toEqual(floorRows.slice(0, 1));
    vi.advanceTimersByTime(FLOOR_MS);
    expect(darkRows()).toEqual(floorRows.slice(0, 2));
    vi.advanceTimersByTime(FLOOR_MS * (floorRows.length - 2));
    expect(darkRows()).toEqual(floorRows);

    // Step 9: the single line.
    expect(s.root.querySelector('.perf-caption')).toBeNull();
    vi.advanceTimersByTime(FLOOR_MS);
    expect(s.root.querySelectorAll('.perf-caption')).toHaveLength(1);
    expect(s.root.querySelector('.perf-caption')?.textContent).toBe('You let it in.');
    expect(s.result.hidden).toBe(true);

    // Step 10: the result, with Finish in practice; board input is inert until it is used.
    vi.advanceTimersByTime(LOSS_CAPTION_MS);
    expect(s.result.hidden).toBe(false);
    expect(s.result.textContent).toContain('Porchlight #042 · Let in X/3');
    const finish = s.result.querySelector<HTMLButtonElement>('.finish-practice');
    expect(finish?.textContent).toBe('Finish in practice');
    expect(s.root.dataset['inert']).toBe('');
    const before = s.c.getRun();
    expect(s.c.ctx.dispatch({ t: 'place', pos: { r: 3, c: 3 } })).toEqual([]);
    expect(s.c.getRun()).toBe(before);
    finish!.click();
    expect(s.c.getRun().practice).toBe(true);
    expect(s.root.dataset['inert']).toBeUndefined();
  });
});
