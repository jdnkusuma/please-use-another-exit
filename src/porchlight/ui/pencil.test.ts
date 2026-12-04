// Unit tests for the Pencil toggle and marks (task 7.2). Requirements 8.1 to 8.11.
import { describe, it, expect, beforeEach } from 'vitest';
import { parseBoard } from '../core/board';
import { posKey } from '../core/engine';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT } from '../data/recovery-board';
import { createController, type Controller } from './controller';
import { createPencil, type PencilModule } from './pencil';

let c: Controller;
let p: PencilModule;
let t = 10_000;

function setup(initial?: Parameters<typeof createController>[0]['initial']): void {
  document.body.innerHTML = '';
  const root = document.createElement('div');
  document.body.appendChild(root);
  const r = parseBoard(RECOVERY_BOARD_TEXT);
  if (!r.ok) throw new Error(r.error);
  c = createController({ root, board: r.board, boardId: RECOVERY_BOARD_ID, ...(initial ? { initial } : {}), now: () => t });
  p = createPencil();
  c.use({ pencil: p });
}
const tap = (r: number, col: number): void => {
  t += 5000;
  const b = c.ctx.windowEl({ r, c: col })!;
  b.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
};
const press = (key: string, target: EventTarget = document.body): void => {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
};

describe('pencil toggle', () => {
  beforeEach(() => setup());

  it('is one aria-pressed button that click switches', () => {
    expect(p.button.getAttribute('aria-pressed')).toBe('false');
    p.button.click();
    expect(p.isOn()).toBe(true);
    expect(p.button.getAttribute('aria-pressed')).toBe('true');
    expect(c.ctx.root.querySelector('.pencil-label')!.hasAttribute('hidden')).toBe(false);
    expect(document.activeElement).toBe(p.button);
    p.button.click();
    expect(p.isOn()).toBe(false);
  });

  it('on and off differ by shape', () => {
    const off = p.button.innerHTML;
    p.toggle();
    expect(p.button.innerHTML).not.toBe(off);
  });

  it('P switches the mode, ignoring repeats and dialogs', () => {
    press('p');
    expect(p.isOn()).toBe(true);
    press('P');
    expect(p.isOn()).toBe(false);
    document.body.insertAdjacentHTML('beforeend', '<div role="dialog" id="d"></div>');
    press('p');
    expect(p.isOn()).toBe(false);
    document.getElementById('d')!.remove();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', repeat: true }));
    expect(p.isOn()).toBe(false);
  });

  it('P is ignored while lost outside practice', () => {
    setup({ record: { attempt: 3, outcome: 'lost' } });
    press('p');
    expect(p.isOn()).toBe(false);
    expect(p.button.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('pencil marks', () => {
  beforeEach(() => setup());

  it('places and erases a mark with no Knock, and describes it', () => {
    p.toggle();
    tap(0, 0);
    const b = c.ctx.windowEl({ r: 0, c: 0 })!;
    expect(c.getRun().marks.has(posKey(0, 0))).toBe(true);
    expect(b.querySelector('.pencil-mark')).not.toBeNull();
    expect(b.getAttribute('aria-description')).toBe('Row 1, column 1: marked in pencil.');
    expect(c.getRun().record).toEqual({ attempt: 1, outcome: 'playing' });
    tap(0, 0);
    expect(c.getRun().marks.size).toBe(0);
    expect(b.querySelector('.pencil-mark')).toBeNull();
    expect(b.getAttribute('aria-description')).toBeNull();
  });

  it('draws marks of a resumed run and keeps them across a Knock', () => {
    setup({ marks: new Set([posKey(0, 0)]) });
    expect(c.ctx.windowEl({ r: 0, c: 0 })!.querySelector('.pencil-mark')).not.toBeNull();
    c.ctx.dispatch({ t: 'place', pos: { r: 0, c: 1 } });
    expect(c.getRun().marks.has(posKey(0, 0))).toBe(true);
    expect(c.ctx.windowEl({ r: 0, c: 0 })!.querySelector('.pencil-mark')).not.toBeNull();
  });
});
