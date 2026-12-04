// Unit tests for the Street_Scene part (task 8.5). Requirements 10.2, 10.12, 13.1, 13.2.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { parseBoard } from '../core/board';
import type { AttemptRecord } from '../core/run';
import { visitorPose } from '../core/visitor';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT } from '../data/recovery-board';
import { createController } from './controller';
import { createDoorMarks } from './door-marks';
import { createScene, VISITOR_LAYERS, BOLT_MS, HOLD_MS, HANDLE_MS, CAUSE_MS, KNOCK_BEAT_MS, TURN_MS, FLOOR_MS, LOSS_CAPTION_MS } from './scene';
import { createResultPart } from './result';

function setup(record: AttemptRecord, candles: string[] = []) {
  document.body.innerHTML = '';
  const root = document.createElement('div');
  document.body.appendChild(root);
  const r = parseBoard(RECOVERY_BOARD_TEXT);
  if (!r.ok) throw new Error(r.error);
  const c = createController({ root, board: r.board, boardId: RECOVERY_BOARD_ID, initial: { record, candles: new Set(candles) } });
  const part = createScene();
  c.use({ scene: part });
  return { c, part };
}

describe('street scene', () => {
  it('draws exactly the six Visitor_Layers in the House frame', () => {
    const { c, part } = setup({ attempt: 1, outcome: 'playing' });
    expect(part.el.parentElement).toBe(c.ctx.house);
    expect([...part.el.querySelectorAll<HTMLElement>('.visitor-layer')].map((l) => l.dataset['layer'])).toEqual([...VISITOR_LAYERS]);
    expect(VISITOR_LAYERS.length).toBe(6);
  });

  it('shows the pose of the saved state at once on load', () => {
    const { part } = setup({ attempt: 3, outcome: 'playing' });
    expect(part.el.dataset['pose']).toBe(visitorPose({ attempt: 3, outcome: 'playing' }, false));
    expect(part.el.hasAttribute('data-instant')).toBe(false);
  });

  it('follows the run after a re-render', () => {
    const { c, part } = setup({ attempt: 1, outcome: 'playing' });
    expect(part.shownPose()).toBe('pose-quiet');
    c.setRun({ ...c.getRun(), record: { attempt: 3, outcome: 'lost' } });
    expect(part.el.dataset['pose']).toBe('pose-inside');
    c.setRun({ ...c.getRun(), record: { attempt: 2, outcome: 'escaped' } });
    expect(part.el.dataset['pose']).toBe('pose-locked-out');
  });

  it('is not mounted for a Legacy_Run', () => {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    const r = parseBoard(RECOVERY_BOARD_TEXT);
    if (!r.ok) throw new Error(r.error);
    const c = createController({ root, board: r.board, boardId: RECOVERY_BOARD_ID, legacy: true });
    const part = createScene();
    c.use({ scene: part });
    expect(root.querySelector('.street-scene')).toBeNull();
  });

  it('CSS keeps layers non-interactive, 300 ms, with instant Reduced_Motion', () => {
    const css = readFileSync(resolve(__dirname, '../porchlight.css'), 'utf8');
    expect(css).toMatch(/\.house > \.street-scene \{[^}]*pointer-events: none/);
    expect(css).toMatch(/\.street-scene \.visitor-layer \{[^}]*pointer-events: none[^}]*opacity 300ms[^}]*transform 300ms/s);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.street-scene \.visitor-layer \{ transition: none/);
  });
});

describe('knock sequence ordering (task 9.1)', () => {
  afterEach(() => vi.useRealTimers());

  function knockSetup(reducedMotion = false, candles: string[] = ['1,2']) {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    const r = parseBoard(RECOVERY_BOARD_TEXT);
    if (!r.ok) throw new Error(r.error);
    const log: string[] = [];
    const scene = createScene({
      reducedMotion: () => reducedMotion,
      cue: (n) => log.push(`cue:${n}@${Date.now() - t0}:pose=${scene.shownPose()}`),
    });
    const marks = createDoorMarks();
    const c = createController({
      root,
      board: r.board,
      boardId: RECOVERY_BOARD_ID,
      initial: { candles: new Set(candles) },
      onEvents: (ev, run) => scene.onEvents(ev, run),
    });
    c.use({ scene, doorMarks: marks });
    const t0 = Date.now();
    return { c, scene, marks, log, house: c.ctx.house, t0 };
  }
  const spent = (m: { el: HTMLElement }): string | undefined => m.el.dataset['spent'];

  it('holds pose and marks, shows the sightline, then cues, then reveals within 100 ms', () => {
    const { c, scene, marks, log, house } = knockSetup();
    expect(spent(marks)).toBe('0');
    const events = c.ctx.dispatch({ t: 'place', pos: { r: 1, c: 0 } }); // sees (1,2) along row 1
    expect(events.map((e) => e.t)).toEqual(['rejected', 'knock']);
    expect(c.getRun().record.attempt).toBe(2);
    expect(c.getRun().candles.has('1,0')).toBe(false); // restored: never looks accepted
    expect(house.querySelectorAll('.cause-fx .cause-sightline').length).toBe(1);
    expect(house.querySelector('.cause-fx')?.querySelector('.cause-gutter')).not.toBeNull();
    // previous pose and marks held, no cue yet
    expect(scene.holding()).toBe(true);
    expect(scene.el.dataset['pose']).toBe('pose-shoes');
    expect(spent(marks)).toBe('0');
    expect(marks.el.getAttribute('aria-label')).toBe('Attempt 1 of 3');
    expect(log).toEqual([]);
    vi.advanceTimersByTime(CAUSE_MS - 1);
    expect(log).toEqual([]);
    expect(house.querySelector('.cause-fx')).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(house.querySelector('.cause-fx')).toBeNull();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatch(/^cue:knock1@900:pose=pose-shoes$/); // cue first, pose still the old one
    expect(spent(marks)).toBe('0');
    vi.advanceTimersByTime(KNOCK_BEAT_MS);
    expect(KNOCK_BEAT_MS).toBeLessThanOrEqual(100);
    expect(scene.holding()).toBe(false);
    expect(scene.el.dataset['pose']).toBe('pose-gate');
    expect(spent(marks)).toBe('1');
    expect(marks.el.getAttribute('aria-label')).toBe('Attempt 2 of 3');
    expect(log).toHaveLength(1); // exactly one cue
    expect(CAUSE_MS).toBeGreaterThanOrEqual(600);
    expect(CAUSE_MS).toBeLessThanOrEqual(1200);
  });

  it('marks an Overfilled_Plate without color or a lit Candle', () => {
    const { c, house } = knockSetup(false, ['1,2']);
    c.ctx.dispatch({ t: 'place', pos: { r: 2, c: 1 } }); // second candle beside the 1 plate at (2,2)
    const mark = house.querySelector('.cause-fx .cause-overfilled');
    expect(mark?.getAttribute('data-r')).toBe('2');
    expect(mark?.getAttribute('data-c')).toBe('2');
    expect(c.getRun().candles.has('2,1')).toBe(false);
  });

  it('shows darkness for a confirmed Snuff, then cue, then reveal', () => {
    const { c, scene, marks, log, house } = knockSetup();
    c.ctx.dispatch({ t: 'snuff', pos: { r: 1, c: 2 } });
    expect(house.querySelector('.cause-fx[data-cause="snuffed"] .cause-dark')).not.toBeNull();
    expect(spent(marks)).toBe('0');
    vi.advanceTimersByTime(CAUSE_MS + KNOCK_BEAT_MS);
    expect(log).toHaveLength(1);
    expect(spent(marks)).toBe('1');
    expect(scene.holding()).toBe(false);
  });

  it('a later Gesture jumps to the current pose and keeps the earlier cause display for its full time', () => {
    const { c, scene, marks, log, house } = knockSetup();
    c.ctx.dispatch({ t: 'place', pos: { r: 1, c: 0 } });
    vi.advanceTimersByTime(300);
    c.ctx.dispatch({ t: 'pencil', pos: { r: 4, c: 4 } });
    expect(scene.holding()).toBe(false);
    expect(scene.el.dataset['pose']).toBe('pose-gate');
    expect(spent(marks)).toBe('1');
    expect(log).toHaveLength(1); // the owed cue is not lost
    expect(house.querySelector('.cause-fx')).not.toBeNull();
    vi.advanceTimersByTime(CAUSE_MS - 301);
    expect(house.querySelector('.cause-fx')).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(house.querySelector('.cause-fx')).toBeNull();
    expect(log).toHaveLength(1);
  });

  it('Reduced_Motion keeps the same cause duration, no extra animation, and the cue order', () => {
    const { c, scene, marks, log, house } = knockSetup(true);
    c.ctx.dispatch({ t: 'place', pos: { r: 1, c: 0 } });
    vi.advanceTimersByTime(CAUSE_MS - 1);
    expect(house.querySelector('.cause-fx')).not.toBeNull();
    expect(scene.el.dataset['pose']).toBe('pose-shoes');
    vi.advanceTimersByTime(1 + KNOCK_BEAT_MS);
    expect(scene.el.dataset['pose']).toBe('pose-gate');
    expect(scene.el.hasAttribute('data-instant')).toBe(false);
    expect(spent(marks)).toBe('1');
    expect(log).toHaveLength(1);
  });

  it('a placement with no Knock starts no sequence', () => {
    const { c, scene, house } = knockSetup(false, []);
    c.ctx.dispatch({ t: 'place', pos: { r: 1, c: 0 } });
    expect(scene.holding()).toBe(false);
    expect(house.querySelector('.cause-fx')).toBeNull();
  });

  it('a reload mid-sequence shows the saved (final) state at once', () => {
    const first = knockSetup();
    first.c.ctx.dispatch({ t: 'place', pos: { r: 1, c: 0 } });
    const saved = first.c.getRun();
    const second = knockSetup(false, [...saved.candles]);
    second.c.setRun(saved);
    expect(second.scene.holding()).toBe(false);
    expect(second.scene.el.dataset['pose']).toBe('pose-gate');
    expect(second.marks.el.dataset['spent']).toBe('1');
  });
});

describe('escape performance (task 8.6)', () => {
  afterEach(() => vi.useRealTimers());

  function play(reducedMotion: boolean, attempt: 1 | 2 | 3 = 1) {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    const r = parseBoard(RECOVERY_BOARD_TEXT);
    if (!r.ok) throw new Error(r.error);
    const scene = createScene({ reducedMotion: () => reducedMotion });
    const c = createController({
      root,
      board: r.board,
      boardId: RECOVERY_BOARD_ID,
      onEvents: (ev, run) => scene.onEvents(ev, run),
    });
    c.use({ scene, result: createResultPart({ puzzle: 'reference' }) });
    const next = { ...c.getRun(), record: { attempt, outcome: 'escaped' as const } };
    c.setRun(next);
    scene.onEvents([{ t: 'escaped', grade: attempt }], next);
    return { c, scene, root, result: c.ctx.mounts.result };
  }

  it('slides the bolt, holds, presses the handle, then shows the result', () => {
    const { scene, result } = play(false, 2);
    expect(scene.el.dataset['perf']).toBe('bolt');
    expect(result.hidden).toBe(true);
    vi.advanceTimersByTime(BOLT_MS);
    expect(scene.el.dataset['perf']).toBe('hold');
    expect(result.hidden).toBe(true);
    vi.advanceTimersByTime(HOLD_MS - 1);
    expect(scene.el.dataset['perf']).toBe('hold');
    vi.advanceTimersByTime(1);
    expect(scene.el.dataset['perf']).toBe('handle');
    expect(HOLD_MS).toBeGreaterThanOrEqual(800);
    expect(HOLD_MS).toBeLessThanOrEqual(1500);
    vi.advanceTimersByTime(HANDLE_MS);
    expect(scene.performing()).toBe(false);
    expect(scene.el.hasAttribute('data-perf')).toBe(false);
    expect(result.hidden).toBe(false);
    expect(result.textContent).toContain('Porchlight Reference · Escaped 2/3');
    expect(scene.el.dataset['pose']).toBe('pose-locked-out');
  });

  it('Skip jumps to the final pose and the result', () => {
    const { scene, result, root } = play(false);
    const skip = root.querySelector<HTMLButtonElement>('.perf-skip')!;
    expect(skip.textContent).toBe('Skip');
    skip.click();
    expect(scene.performing()).toBe(false);
    expect(result.hidden).toBe(false);
    expect(root.querySelector('.perf-skip')).toBeNull();
    expect(scene.el.hasAttribute('data-perf')).toBe(false);
  });

  it('Reduced_Motion shows the final still pose and the result at once, with no Skip', () => {
    const { scene, result, root } = play(true);
    expect(scene.performing()).toBe(false);
    expect(result.hidden).toBe(false);
    expect(scene.el.dataset['pose']).toBe('pose-locked-out');
    expect(scene.el.hasAttribute('data-perf')).toBe(false);
    expect(root.querySelector('.perf-skip')).toBeNull();
  });

  it('cues the deadbolt at the bolt step and handlePress at the handle step; none under Reduced_Motion', () => {
    vi.useFakeTimers();
    const run = (reduced: boolean): string[] => {
      document.body.innerHTML = '';
      const root = document.createElement('div');
      document.body.appendChild(root);
      const r = parseBoard(RECOVERY_BOARD_TEXT);
      if (!r.ok) throw new Error(r.error);
      const cues: string[] = [];
      const scene = createScene({ reducedMotion: () => reduced, cue: (n) => cues.push(n) });
      const c = createController({ root, board: r.board, boardId: RECOVERY_BOARD_ID });
      c.use({ scene, result: createResultPart({ puzzle: 'reference' }) });
      const next = { ...c.getRun(), record: { attempt: 1 as const, outcome: 'escaped' as const } };
      c.setRun(next);
      scene.onEvents([{ t: 'escaped', grade: 1 }], next);
      expect(cues).toEqual(reduced ? [] : ['deadbolt']);
      vi.advanceTimersByTime(BOLT_MS + HOLD_MS);
      return cues;
    };
    expect(run(false)).toEqual(['deadbolt', 'handlePress']);
    expect(run(true)).toEqual([]);
  });

  it('ignores events other than escaped', () => {
    const { scene, c, result } = play(false);
    scene.skip();
    c.setRun({ ...c.getRun(), record: { attempt: 3, outcome: 'lost' } });
    scene.onEvents([{ t: 'practiceStarted' }], c.getRun());
    expect(scene.performing()).toBe(false);
    expect(result.hidden).toBe(false);
  });
});

describe('loss performance (task 9.2)', () => {
  afterEach(() => vi.useRealTimers());

  function lose(reducedMotion = false) {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    const r = parseBoard(RECOVERY_BOARD_TEXT);
    if (!r.ok) throw new Error(r.error);
    const cues: string[] = [];
    const scene = createScene({ reducedMotion: () => reducedMotion, cue: (n) => cues.push(n) });
    const c = createController({
      root,
      board: r.board,
      boardId: RECOVERY_BOARD_ID,
      initial: { record: { attempt: 3, outcome: 'playing' }, candles: new Set(['1,2']) },
      onEvents: (ev, run) => scene.onEvents(ev, run),
    });
    c.use({ scene, doorMarks: createDoorMarks(), result: createResultPart({ puzzle: 'reference' }) });
    const events = c.ctx.dispatch({ t: 'place', pos: { r: 1, c: 0 } });
    return { c, scene, root, cues, events, result: c.ctx.mounts.result, house: c.ctx.house };
  }
  const floors = (house: HTMLElement): number => new Set([...house.querySelectorAll('.lost-dark-win')].map((w) => w.getAttribute('data-r'))).size;
  const darkOn = (house: HTMLElement): number => new Set([...house.querySelectorAll('.lost-dark-win[data-on]')].map((w) => w.getAttribute('data-r'))).size;

  it('holds the result through the knock, turns the handle, darkens top-down, shows the line, then the result', () => {
    const { c, scene, result, house, cues, root } = lose();
    expect(c.getRun().record.outcome).toBe('lost');
    expect(result.hidden).toBe(true);
    vi.advanceTimersByTime(CAUSE_MS + KNOCK_BEAT_MS);
    expect(cues).toEqual(['knock3', 'handleTurn']); // inside knock first, then the handle
    expect(scene.el.dataset['pose']).toBe('pose-inside');
    expect(scene.el.dataset['perf']).toBe('turn');
    expect(scene.performing()).toBe(true);
    expect(result.hidden).toBe(true);
    expect(darkOn(house)).toBe(0);
    const n = floors(house);
    expect(n).toBeGreaterThan(1);
    vi.advanceTimersByTime(TURN_MS);
    expect(darkOn(house)).toBe(1);
    const topRow = house.querySelector('.lost-dark-win[data-on]')!.getAttribute('data-r');
    expect(topRow).toBe(house.querySelector('.lost-dark-win')!.getAttribute('data-r'));
    vi.advanceTimersByTime(FLOOR_MS);
    expect(darkOn(house)).toBe(2);
    vi.advanceTimersByTime(FLOOR_MS * (n - 2));
    expect(darkOn(house)).toBe(n);
    expect(root.querySelector('.perf-caption')).toBeNull();
    vi.advanceTimersByTime(FLOOR_MS);
    expect(root.querySelector('.perf-caption')?.textContent).toBe('You let it in.');
    expect(result.hidden).toBe(true);
    vi.advanceTimersByTime(LOSS_CAPTION_MS);
    expect(scene.performing()).toBe(false);
    expect(result.hidden).toBe(false);
    expect(root.querySelector('.perf-caption')).toBeNull();
    expect(result.textContent).toContain('Porchlight Reference · Let in X/3');
    expect(result.querySelector('.finish-practice')?.textContent).toBe('Finish in practice');
    expect(darkOn(house)).toBe(n);
  });

  it('Skip jumps to the final dark state and the result', () => {
    const { scene, result, house, root } = lose();
    vi.advanceTimersByTime(CAUSE_MS + KNOCK_BEAT_MS + TURN_MS);
    root.querySelector<HTMLButtonElement>('.perf-skip')!.click();
    expect(scene.performing()).toBe(false);
    expect(result.hidden).toBe(false);
    expect(darkOn(house)).toBe(floors(house));
    expect(root.querySelector('.perf-skip')).toBeNull();
  });

  it('Reduced_Motion: cause stays, then final still pose (handle turned, Windows dark) and the result, no Skip or cue', () => {
    const { scene, result, house, root, cues } = lose(true);
    vi.advanceTimersByTime(CAUSE_MS - 1);
    expect(result.hidden).toBe(true);
    expect(house.querySelector('.cause-fx')).not.toBeNull();
    vi.advanceTimersByTime(1 + KNOCK_BEAT_MS);
    expect(scene.el.dataset['pose']).toBe('pose-inside');
    expect(darkOn(house)).toBe(floors(house));
    expect(result.hidden).toBe(false);
    expect(root.querySelector('.perf-skip')).toBeNull();
    expect(cues).toEqual(['knock3']);
  });

  it('a reload of a lost run shows the final still state and the result at once', () => {
    const { c, house, result, scene } = lose();
    vi.advanceTimersByTime(10000);
    const saved = c.getRun();
    const again = lose();
    again.c.setRun(saved);
    expect(again.scene.performing()).toBe(false);
    expect(again.result.hidden).toBe(false);
    expect(darkOn(again.house)).toBe(floors(again.house));
    void house; void result; void scene;
  });

  it('Finish in practice clears the darkness', () => {
    const { c, house, result } = lose();
    vi.advanceTimersByTime(10000);
    result.querySelector<HTMLButtonElement>('.finish-practice')!.click();
    expect(c.getRun().practice).toBe(true);
    expect(house.querySelector('.lost-dark')).toBeNull();
  });
});
