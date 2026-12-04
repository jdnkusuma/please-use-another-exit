// Unit tests for the anchored Snuff_Confirmation (task 7.3). Requirements 4.11, 7.1 to 7.13.
import { beforeEach, describe, expect, it } from 'vitest';
import { parseBoard } from '../core/board';
import { posKey, type Pos } from '../core/engine';
import { snuffLabel, type GameEvent } from '../core/run';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT } from '../data/recovery-board';
import { createController, type Controller } from './controller';
import { createSnuffPart, placeControl, SNUFF_CANCEL_TEXT } from './snuff';

const at = (r: number, c: number): Pos => ({ r, c });

interface H {
  c: Controller;
  root: HTMLElement;
  events: GameEvent[];
  clock: { t: number };
}

function setup(attempt: 1 | 2 | 3 = 1): H {
  document.body.innerHTML = '';
  const root = document.createElement('div');
  document.body.appendChild(root);
  const parsed = parseBoard(RECOVERY_BOARD_TEXT);
  if (!parsed.ok) throw new Error(parsed.error);
  const clock = { t: 10_000 };
  const events: GameEvent[] = [];
  const c = createController({
    root,
    board: parsed.board,
    boardId: RECOVERY_BOARD_ID,
    initial: { candles: new Set([posKey(0, 0), posKey(2, 4)]), record: { attempt, outcome: 'playing' } },
    now: () => clock.t,
    onEvents: (es) => events.push(...es),
  });
  c.use({ snuff: createSnuffPart() });
  return { c, root, events, clock };
}

const win = (h: H, p: Pos): HTMLButtonElement => h.c.ctx.windowEl(p)!;
const control = (h: H): HTMLButtonElement | null => h.root.querySelector<HTMLButtonElement>('.snuff-confirm');
const ev = (el: Element, type: string, init: object = {}): void =>
  void el.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, ...init }));
const live = (h: H): string => h.root.querySelector('.readout-live')?.textContent ?? '';

describe('Snuff_Confirmation', () => {
  let h: H;
  beforeEach(() => {
    h = setup();
  });

  it('opens on a burning Candle with no Action, labelled by snuffLabel with matching accessible name', () => {
    ev(win(h, at(0, 0)), 'pointerdown');
    ev(win(h, at(0, 0)), 'click', { detail: 1 });
    const el = control(h)!;
    expect(el).not.toBeNull();
    expect(el.textContent).toBe(snuffLabel(h.c.getRun().record));
    expect(el.textContent).toBe('Snuff candle · costs 1 attempt');
    expect(el.hasAttribute('aria-label')).toBe(false);
    expect(h.events).toHaveLength(0);
    expect(h.c.getRun().candles.has(posKey(0, 0))).toBe(true);
  });

  it('uses the ending label on attempt 3', () => {
    h = setup(3);
    ev(win(h, at(0, 0)), 'click', { detail: 0 });
    expect(control(h)!.textContent).toBe('Snuff candle · ends this night.');
  });

  it('moves focus to the control when opened by keyboard, and Escape returns it to the Window with an announcement', () => {
    const w = win(h, at(0, 0));
    w.focus();
    ev(w, 'click', { detail: 0 });
    const el = control(h)!;
    expect(document.activeElement).toBe(el);
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(control(h)).toBeNull();
    expect(document.activeElement).toBe(w);
    expect(live(h)).toContain(SNUFF_CANCEL_TEXT);
    expect(h.events).toHaveLength(0);
    expect(h.c.getRun().record).toEqual({ attempt: 1, outcome: 'playing' });
  });

  it('cancels for free on another Window, a Plate tap and an outside tap', () => {
    const open = (): void => ev(win(h, at(0, 0)), 'click', { detail: 0 });
    open();
    ev(win(h, at(1, 1)), 'pointerdown');
    expect(control(h)).toBeNull();
    open();
    h.root.querySelector<HTMLElement>('.plate')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(control(h)).toBeNull();
    open();
    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(control(h)).toBeNull();
    expect(live(h)).toContain(SNUFF_CANCEL_TEXT);
    expect(h.events.filter((e) => e.t === 'knock' || e.t === 'snuffed')).toHaveLength(0);
  });

  it('moves to another burning Candle instead of opening a second control', () => {
    ev(win(h, at(0, 0)), 'click', { detail: 0 });
    ev(win(h, at(2, 4)), 'click', { detail: 0 });
    expect(h.root.querySelectorAll('.snuff-confirm')).toHaveLength(1);
    expect(control(h)!.dataset['r']).toBe('2');
    expect(control(h)!.dataset['c']).toBe('4');
    expect(document.activeElement).toBe(control(h));
  });

  it('sends exactly one snuff Action for rapid activations and returns focus to the Window', () => {
    ev(win(h, at(0, 0)), 'click', { detail: 0 });
    const el = control(h)!;
    ev(el, 'pointerdown');
    ev(el, 'click', { detail: 1 });
    ev(el, 'pointerdown');
    ev(el, 'click', { detail: 1 });
    expect(h.events.filter((e) => e.t === 'snuffed')).toHaveLength(1);
    expect(h.c.getRun().candles.has(posKey(0, 0))).toBe(false);
    expect(control(h)).toBeNull();
    expect(document.activeElement).toBe(win(h, at(0, 0)));
  });
});

describe('placeControl', () => {
  const size = { w: 100, h: 44 };
  const vp = { w: 400, h: 400 };
  const anchor = { left: 150, top: 150, right: 200, bottom: 200 };

  it('prefers below when it fits', () => {
    expect(placeControl(anchor, size, vp, []).side).toBe('below');
  });

  it('skips a side that would cover a Plate, then one outside the viewport', () => {
    const plate = { left: 150, top: 200, right: 200, bottom: 230 };
    expect(placeControl(anchor, size, vp, [plate]).side).toBe('above');
    const low = { left: 150, top: 360, right: 200, bottom: 400 };
    expect(placeControl(low, size, vp, []).side).toBe('above');
    const corner = { left: 0, top: 360, right: 40, bottom: 400 };
    expect(placeControl(corner, size, vp, []).side).toBe('above');
  });

  it('always stays inside the viewport', () => {
    const p = placeControl({ left: 0, top: 0, right: 10, bottom: 10 }, size, { w: 105, h: 50 }, [
      { left: 0, top: 0, right: 105, bottom: 50 },
    ]);
    expect(p.left).toBeGreaterThanOrEqual(0);
    expect(p.top).toBeGreaterThanOrEqual(0);
    expect(p.left + size.w).toBeLessThanOrEqual(105);
  });
});
