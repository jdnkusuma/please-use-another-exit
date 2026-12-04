// Unit tests for the wired controls (task 7.8): Snuff label, premise lifecycle, Plate taps,
// Plate_Inspection in Pencil_Mode and when lost, and practice.
// Requirements 4.10, 4.11, 4.12, 7.1, 7.3, 7.12, 7.13, 9.3, 9.5, 9.14.
import { beforeEach, describe, expect, it } from 'vitest';
import { boot } from '../boot';
import { parseBoard } from '../core/board';
import { posKey } from '../core/engine';
import { loadRun } from '../core/run-save';
import { snuffLabel } from '../core/run';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT } from '../data/recovery-board';
import { createController, type Controller } from './controller';
import { OPEN_SENTENCE } from './inspect';
import { createPencil, type PencilModule } from './pencil';
import { createResultPart, PRACTICE_COMPLETE_TEXT } from './result';
import { createSnuffPart, SNUFF_CANCEL_TEXT } from './snuff';
import { PREMISE_TEXT } from './view';

const parsed = parseBoard(RECOVERY_BOARD_TEXT);
if (!parsed.ok) throw new Error(parsed.error);
const board = parsed.board;
const keys = (cells: [number, number][]): Set<string> => new Set(cells.map(([r, c]) => posKey(r, c)));
/** All five Windows lit, Plate (1,4) still open: the lit-unfinished position. */
const FULLY_LIT: [number, number][] = [[0, 2], [1, 3], [2, 1], [2, 4], [3, 0]];

interface H {
  c: Controller;
  root: HTMLElement;
  pencil: PencilModule;
  clock: { t: number };
}

function setup(initial: Parameters<typeof createController>[0]['initial']): H {
  document.body.innerHTML = '';
  const root = document.createElement('div');
  document.body.appendChild(root);
  const clock = { t: 10_000 };
  const c = createController({ root, board, boardId: RECOVERY_BOARD_ID, ...(initial ? { initial } : {}), now: () => clock.t });
  const pencil = createPencil();
  c.use({ pencil, snuff: createSnuffPart(), result: createResultPart() });
  return { c, root, pencil, clock };
}

const tap = (h: H, r: number, col: number): void => {
  h.clock.t += 5000;
  const b = h.c.ctx.windowEl({ r, c: col })!;
  b.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
};
const plate = (h: H, key: string): HTMLButtonElement => h.root.querySelector<HTMLButtonElement>(`.plate[data-key="${key}"]`)!;
const tapPlate = (h: H, key: string): void => {
  const b = plate(h, key);
  b.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
};
const caption = (h: H): string => h.c.readout.captionSlot.textContent ?? '';
const inspected = (h: H): string[] =>
  Array.from(h.root.querySelectorAll<HTMLElement>('[data-inspected]')).map((e) => `${e.dataset['r']},${e.dataset['c']}`);
const snuffControl = (h: H): HTMLButtonElement | null => h.root.querySelector<HTMLButtonElement>('.snuff-confirm');

describe('Snuff label by attempt and accessible name (Requirements 7.1, 7.12, 7.13)', () => {
  it.each([
    [1, 'Snuff candle · costs 1 attempt'],
    [2, 'Snuff candle · costs 1 attempt'],
    [3, 'Snuff candle · ends this night.'],
  ] as const)('attempt %i: the visible label is snuffLabel and is the accessible name', (attempt, text) => {
    const h = setup({ candles: keys([[0, 2]]), record: { attempt, outcome: 'playing' } });
    tap(h, 0, 2);
    const el = snuffControl(h)!;
    expect(el.textContent).toBe(snuffLabel({ attempt, outcome: 'playing' }));
    expect(el.textContent).toBe(text);
    // Accessible name comes from content: no aria-label or aria-labelledby that could drift from the visible text.
    expect(el.hasAttribute('aria-label')).toBe(false);
    expect(el.hasAttribute('aria-labelledby')).toBe(false);
    expect(el.tagName).toBe('BUTTON');
    expect(h.c.getRun().record).toEqual({ attempt, outcome: 'playing' });
  });

  it('keeps the label in step with the attempt while open', () => {
    const h = setup({ candles: keys([[0, 2]]), record: { attempt: 2, outcome: 'playing' } });
    tap(h, 0, 2);
    h.c.setRun({ ...h.c.getRun(), record: { attempt: 3, outcome: 'playing' } });
    expect(snuffControl(h)!.textContent).toBe('Snuff candle · ends this night.');
  });
});

describe('tapping a Plate closes an open Snuff_Confirmation for free (Requirements 4.11, 7.3)', () => {
  it('closes on the Plate click, announces the cancel, and spends nothing', () => {
    const h = setup({ candles: keys(FULLY_LIT) });
    tap(h, 0, 2);
    expect(snuffControl(h)).not.toBeNull();
    const before = h.c.getRun();
    tapPlate(h, '1,4');
    expect(snuffControl(h)).toBeNull();
    expect(h.root.querySelector('.readout-live')?.textContent).toContain(caption(h));
    expect(h.c.getRun()).toBe(before);
    expect(h.c.getRun().candles.has('0,2')).toBe(true);
    expect(h.c.getRun().record).toEqual({ attempt: 1, outcome: 'playing' });
  });

  // Observed: the Plate's pointerdown announces SNUFF_CANCEL_TEXT, then the House layer's pointerdown handler
  // (inspector.clear) bubbles and empties the live region, so the cancel text is never left standing.
  // Requirement 7.11 asks for the announcement; the click that follows then writes the Plate caption instead.
  it('announces the cancellation when a Plate pointerdown closes the confirmation (Requirement 7.11)', () => {
    const h = setup({ candles: keys(FULLY_LIT) });
    tap(h, 0, 2);
    plate(h, '2,2').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    expect(snuffControl(h)).toBeNull();
    expect(h.root.querySelector('.readout-live')?.textContent).toContain(SNUFF_CANCEL_TEXT);
  });

  it('closes on Plate pointerdown alone', () => {
    const h = setup({ candles: keys(FULLY_LIT) });
    tap(h, 0, 2);
    plate(h, '2,2').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    expect(snuffControl(h)).toBeNull();
    expect(h.c.getRun().candles.has('0,2')).toBe(true);
  });
});

describe('Plate_Inspection while Pencil_Mode is on (Requirement 4.10)', () => {
  let h: H;
  beforeEach(() => {
    h = setup({ candles: keys(FULLY_LIT) });
    h.pencil.toggle();
  });

  it('shows the caption and outlines, and sends no pencil action', () => {
    expect(h.pencil.isOn()).toBe(true);
    const before = h.c.getRun();
    tapPlate(h, '1,4');
    expect(caption(h)).toContain(OPEN_SENTENCE);
    expect(inspected(h).length).toBeGreaterThan(0);
    expect(h.c.getRun()).toBe(before);
    expect(h.c.getRun().marks.size).toBe(0);
    expect(h.pencil.isOn()).toBe(true);
  });
});

describe('Plate_Inspection while lost (Requirement 4.12)', () => {
  it('works with Windows inert, and changes nothing', () => {
    const h = setup({ candles: keys(FULLY_LIT), record: { attempt: 3, outcome: 'lost' } });
    expect(h.root.dataset['inert']).toBe('');
    const before = h.c.getRun();
    tapPlate(h, '1,4');
    expect(caption(h)).toContain(OPEN_SENTENCE);
    expect(inspected(h).length).toBeGreaterThan(0);
    expect(h.c.getRun()).toBe(before);
    // Windows are still inert.
    tap(h, 4, 4);
    expect(h.c.getRun()).toBe(before);
  });
});

describe('practice (Requirements 9.5, 9.14)', () => {
  it('Finish in practice relights, lets Windows accept input, and keeps the lost grade', () => {
    const h = setup({ candles: keys([[0, 2]]), record: { attempt: 3, outcome: 'lost' } });
    tap(h, 4, 4);
    expect(h.c.getRun().candles.has('4,4')).toBe(false); // inert while lost
    h.c.ctx.mounts.result.querySelector<HTMLButtonElement>('.finish-practice')!.click();
    expect(h.root.dataset['inert']).toBeUndefined();
    expect(h.c.getRun().candles.has('0,2')).toBe(true);
    tap(h, 3, 0);
    expect(h.c.getRun().candles.has('3,0')).toBe(true);
    expect(h.c.getRun().record).toEqual({ attempt: 3, outcome: 'lost' });
  });

  it('shows no completion while a Conflict stands, even with every Window lit', () => {
    const h = setup({
      candles: keys([...FULLY_LIT, [0, 4]]), // (0,2) and (0,4) see each other
      record: { attempt: 3, outcome: 'lost' },
    });
    h.c.ctx.mounts.result.querySelector<HTMLButtonElement>('.finish-practice')!.click();
    expect(h.c.ctx.mounts.result.textContent).not.toContain(PRACTICE_COMPLETE_TEXT);
    expect(h.c.getRun().candles.size).toBe(6);
  });

  // Observed defect: core/run.ts raises `practiceSolved` only on a practice `place`, and result.ts clears the
  // flag on `snuffed`. Snuffing the Conflicting Candle leaves the exact solution on the board, which satisfies
  // computeState().solved, but no completion is shown. Requirement 9.16 / Property 17 say completion holds
  // if and only if the solved condition holds. Remove `.fails` once fixed.
  it('shows completion when a practice Snuff removes the last Conflict and the board is solved (Requirement 9.16)', () => {
    const h = setup({ candles: keys([...FULLY_LIT, [0, 4]]), record: { attempt: 3, outcome: 'lost' } });
    h.c.ctx.mounts.result.querySelector<HTMLButtonElement>('.finish-practice')!.click();
    h.c.ctx.dispatch({ t: 'snuff', pos: { r: 0, c: 2 } });
    expect(h.c.ctx.mounts.result.textContent).toContain(PRACTICE_COMPLETE_TEXT);
  });
});

describe('premise lifecycle in boot (Requirement 9.3)', () => {
  const premise = (root: HTMLElement): HTMLElement | null => root.querySelector<HTMLElement>('.premise');
  const bootRoute = (): { root: HTMLElement; c: Controller } => {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    return { root, c: boot(root) };
  };

  beforeEach(() => {
    localStorage.clear();
    history.replaceState(null, '', '/?board=recovery');
  });

  it('is shown once as plain text with no controls, and the House is playable at once', () => {
    const { root, c } = bootRoute();
    const el = premise(root)!;
    expect(el).not.toBeNull();
    expect(el.textContent).toBe(PREMISE_TEXT);
    expect(el.querySelector('button, a, input, [tabindex]')).toBeNull();
    // It blocks no input: a placement goes through while it is showing.
    const w = c.ctx.windowEl({ r: 0, c: 2 })!;
    w.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    w.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(c.getRun().candles.has('0,2')).toBe(true);
  });

  it('records premiseSeen when shown', () => {
    expect(loadRun(undefined, 'recovery')).toBeNull();
    bootRoute();
    expect(loadRun(undefined, 'recovery')?.premiseSeen).toBe(true);
  });

  it('is retired on the first Gesture on the House', () => {
    const { root, c } = bootRoute();
    c.ctx.windowEl({ r: 1, c: 1 })!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    expect(premise(root)).toBeNull();
  });

  it('is retired by a key Gesture', () => {
    const { root } = bootRoute();
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(premise(root)).toBeNull();
  });

  it('is not shown again on the next load', () => {
    bootRoute();
    const { root } = bootRoute();
    expect(premise(root)).toBeNull();
  });
});
