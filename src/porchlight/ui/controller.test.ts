// Unit tests for the shared input path (task 7.1).
// Requirements 1.11, 5.1, 6.9, 6.10, 6.11, 6.12, 6.13, 13.13.
import { describe, it, expect, beforeEach } from 'vitest';
import { parseBoard, type Board } from '../core/board';
import { posKey, type Pos } from '../core/engine';
import type { GameEvent, RunState } from '../core/run';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT } from '../data/recovery-board';
import { CONTRADICTION_MS, createController, type Controller, type PencilPart, type SnuffPart } from './controller';

function board(text: string): Board {
  const r = parseBoard(text);
  if (!r.ok) throw new Error(r.error);
  return r.board;
}

interface Harness {
  c: Controller;
  root: HTMLElement;
  clock: { t: number };
  saved: RunState[];
  order: string[];
  events: GameEvent[];
}

function setup(initial?: Parameters<typeof createController>[0]['initial']): Harness {
  document.body.innerHTML = '';
  const root = document.createElement('div');
  document.body.appendChild(root);
  const clock = { t: 10_000 };
  const saved: RunState[] = [];
  const order: string[] = [];
  const events: GameEvent[] = [];
  const c = createController({
    root,
    board: board(RECOVERY_BOARD_TEXT),
    boardId: RECOVERY_BOARD_ID,
    ...(initial ? { initial } : {}),
    now: () => clock.t,
    onChange: (run) => {
      saved.push(run);
      order.push('change');
    },
    onEvents: (es) => {
      events.push(...es);
      order.push('events');
    },
  });
  return { c, root, clock, saved, order, events };
}

const btn = (h: Harness, p: Pos): HTMLButtonElement => h.c.ctx.windowEl(p)!;
const down = (el: Element): void => void el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
const click = (el: Element, detail = 1): void => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
/** One physical tap: pointerdown, then its synthesized click. */
function tap(h: Harness, p: Pos): void {
  down(btn(h, p));
  click(btn(h, p));
}
const at = (r: number, c: number): Pos => ({ r, c });
const keyOf = (r: number, c: number): string => posKey(r, c);

describe('shared input path', () => {
  let h: Harness;
  beforeEach(() => {
    h = setup();
  });

  it('starts a fresh Scored_Night and renders plates, readout and a window button per window', () => {
    expect(h.c.getRun().record).toEqual({ attempt: 1, outcome: 'playing' });
    expect(h.root.querySelectorAll('.plate')).toHaveLength(3);
    expect(h.root.querySelector('.readout')!.textContent).toBe('Windows 0/22 · Seals 1/3');
    expect(h.root.dataset['outcome']).toBe('playing');
  });

  it('one tap (pointerdown plus its click) places one Candle with no Knock (Req 5.1, 6.12)', () => {
    tap(h, at(0, 2));
    const run = h.c.getRun();
    expect([...run.candles]).toEqual([keyOf(0, 2)]);
    expect(run.record).toEqual({ attempt: 1, outcome: 'playing' });
    expect(h.events.filter((e) => e.t === 'knock')).toHaveLength(0);
  });

  it('saves before the events play (onChange runs before onEvents)', () => {
    tap(h, at(0, 2));
    expect(h.order).toEqual(['change', 'events']);
    expect(h.saved[h.saved.length - 1]!.candles.has(keyOf(0, 2))).toBe(true);
  });

  it('a rejected placement spends exactly one attempt, and the Window ignores Gestures while its display shows (Req 6.9, 6.11)', () => {
    tap(h, at(0, 0));
    h.clock.t += 1000;
    tap(h, at(0, 4)); // sees (0,0) along the row: rejected
    expect(h.c.getRun().record.attempt).toBe(2);
    expect(h.c.getRun().candles.has(keyOf(0, 4))).toBe(false);
    h.clock.t += 400; // past the 300 ms Knock guard, inside the contradiction display
    tap(h, at(0, 4));
    expect(h.c.getRun().record.attempt).toBe(2);
    h.clock.t += CONTRADICTION_MS;
    tap(h, at(0, 4));
    expect(h.c.getRun().record.attempt).toBe(3);
  });

  it('refuses a Costly_Action within 300 ms of the previous Knock and costs nothing (Req 6.13)', () => {
    tap(h, at(0, 0));
    h.clock.t += 1000;
    tap(h, at(0, 4));
    expect(h.c.getRun().record.attempt).toBe(2);
    h.clock.t += 100;
    tap(h, at(0, 1)); // would be rejected too
    expect(h.c.getRun().record.attempt).toBe(2);
    expect(h.c.getRun().candles.size).toBe(1);
  });

  it('a double tap on one Window never spends two attempts (Req 6.9, 6.10)', () => {
    tap(h, at(0, 0));
    h.clock.t += 1000;
    tap(h, at(0, 4));
    tap(h, at(0, 4));
    expect(h.c.getRun().record.attempt).toBe(2);
  });

  it('a held Enter key is one Gesture: auto-repeat clicks are dropped (Req 6.12)', () => {
    const el = btn(h, at(0, 2));
    h.root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: false, bubbles: true }));
    click(el, 0);
    h.root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }));
    click(el, 0); // repeat of a key that is now a candle: would be a snuff request
    expect([...h.c.getRun().candles]).toEqual([keyOf(0, 2)]);
    h.root.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));
  });

  it('keyboard activation (click with detail 0, no keydown) places a Candle', () => {
    click(btn(h, at(1, 3)), 0);
    expect(h.c.getRun().candles.has(keyOf(1, 3))).toBe(true);
  });

  it('inspecting a Plate spends nothing, saves nothing and outlines its windows', () => {
    const before = h.saved.length;
    h.root.querySelector<HTMLButtonElement>('.plate[data-key="1,4"]')!.click();
    expect(h.saved.length).toBe(before);
    expect(h.c.getRun().record.attempt).toBe(1);
    expect(h.root.querySelectorAll('[data-inspected]').length).toBeGreaterThan(0);
    expect(h.c.readout.captionSlot.textContent).toBe('0 of 3 candles beside this seal.');
  });

  it('Plate counts follow the run: placing beside a Plate fills its socket', () => {
    tap(h, at(1, 3));
    const plate = h.root.querySelector<HTMLButtonElement>('.plate[data-key="1,4"]')!;
    expect(plate.dataset['count']).toBe('1');
  });

  it('a lost night is inert: Windows ignore input and nothing is saved', () => {
    const lost = setup({ candles: new Set([keyOf(0, 2)]), record: { attempt: 3, outcome: 'lost' } });
    const saves = lost.saved.length;
    tap(lost, at(1, 3));
    expect(lost.saved.length).toBe(saves);
    expect(lost.c.getRun().candles.size).toBe(1);
    expect(lost.root.dataset['inert']).toBeDefined();
  });

  it('resumes from an initial run', () => {
    const r = setup({ candles: new Set([keyOf(0, 2)]), record: { attempt: 2, outcome: 'playing' } });
    expect(r.root.dataset['attempt']).toBe('2');
    expect(r.root.querySelector('.readout')!.textContent).toMatch(/^Windows /);
  });

  it('dispose detaches input', () => {
    h.c.dispose();
    tap(h, at(0, 2));
    expect(h.c.getRun().candles.size).toBe(0);
  });
});

describe('mount points for Pencil, Snuff and Result', () => {
  it('exposes slots and routes a tap by part state without editing the controller', () => {
    const h = setup();
    expect(h.c.ctx.mounts.pencil.isConnected).toBe(true);
    expect(h.c.ctx.mounts.result.isConnected).toBe(true);
    expect(h.c.ctx.mounts.snuff.classList.contains('hit-layer')).toBe(true);

    let pencilOn = false;
    const opened: Pos[] = [];
    const closed: string[] = [];
    let open = false;
    const rendered: string[] = [];
    const pencil: PencilPart = { isOn: () => pencilOn };
    const snuff: SnuffPart = {
      open: (p) => {
        opened.push(p);
        open = true;
      },
      close: (reason) => {
        closed.push(reason);
        open = false;
      },
      isOpen: () => open,
    };
    h.c.use({ pencil, snuff, result: { render: (run) => rendered.push(run.record.outcome) } });
    expect(rendered).toEqual(['playing']);

    pencilOn = true;
    tap(h, at(2, 1));
    expect([...h.c.getRun().marks]).toEqual([keyOf(2, 1)]);
    expect(h.c.getRun().candles.size).toBe(0);
    expect(h.saved.length).toBe(1); // marks are saved too

    pencilOn = false;
    tap(h, at(0, 2));
    expect(h.c.getRun().candles.has(keyOf(0, 2))).toBe(true);

    // Tapping a burning Candle opens the confirmation instead of spending anything (Req 7.x, 8.8).
    pencilOn = true;
    h.clock.t += 1000;
    tap(h, at(0, 2));
    expect(opened).toEqual([at(0, 2)]);
    expect(h.c.getRun().candles.has(keyOf(0, 2))).toBe(true);
    expect(h.c.getRun().record.attempt).toBe(1);

    // Another empty Window, a Plate and Escape each close it for free.
    h.clock.t += 1000;
    tap(h, at(3, 0));
    h.root.querySelector<HTMLButtonElement>('.plate')!.click();
    h.root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(closed).toEqual(expect.arrayContaining(['window', 'plate', 'escape']));

    // The confirmed Snuff goes through the gate once, however many activations arrive.
    h.clock.t += 1000;
    pencilOn = false;
    const sent = h.c.ctx.gesture({ kind: 'pointerdown', target: 'confirm' }, { t: 'snuff', pos: at(0, 2) });
    h.c.ctx.gesture({ kind: 'click', target: 'confirm' }, { t: 'snuff', pos: at(0, 2) });
    h.c.ctx.gesture({ kind: 'key' }, { t: 'snuff', pos: at(0, 2) });
    expect(sent).toBe(true);
    expect(h.c.getRun().candles.has(keyOf(0, 2))).toBe(false);
    expect(h.c.getRun().record.attempt).toBe(2);
    expect(rendered[rendered.length - 1]).toBe('playing');
  });

  it('a burning Candle in practice is removed at once for free', () => {
    const h = setup({ candles: new Set([keyOf(0, 2)]), record: { attempt: 3, outcome: 'lost' }, practice: true });
    h.c.use({ snuff: { open: () => { throw new Error('no confirmation in practice'); }, close: () => {}, isOpen: () => false } });
    tap(h, at(0, 2));
    expect(h.c.getRun().candles.size).toBe(0);
    expect(h.c.getRun().record).toEqual({ attempt: 3, outcome: 'lost' });
  });
});
