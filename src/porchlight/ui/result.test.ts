// Unit tests for the result block and practice (task 7.4). Requirements 9.4 to 9.8, 9.14, 9.15, 15.5, 15.7.
import { describe, it, expect } from 'vitest';
import { parseBoard } from '../core/board';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT } from '../data/recovery-board';
import { createController, type Controller } from './controller';
import { createResultPart, PRACTICE_COMPLETE_TEXT } from './result';

const parsed = parseBoard(RECOVERY_BOARD_TEXT);
if (!parsed.ok) throw new Error(parsed.error);
const board = parsed.board;
const keys = (cells: [number, number][]) => new Set(cells.map(([a, b]) => `${a},${b}`));

function setup(initial: Parameters<typeof createController>[0]['initial'], puzzle?: number | 'reference'): { c: Controller; slot: HTMLElement } {
  document.body.innerHTML = '';
  const root = document.createElement('div');
  document.body.appendChild(root);
  const c = createController({ root, board, boardId: RECOVERY_BOARD_ID, ...(initial ? { initial } : {}) });
  c.use({ result: createResultPart(puzzle === undefined ? {} : { puzzle }) });
  return { c, slot: c.ctx.mounts.result };
}
const lost = { candles: keys([[0, 2]]), record: { attempt: 3 as const, outcome: 'lost' as const }, practice: false };

describe('result block', () => {
  it('is hidden while playing', () => {
    const { slot } = setup({});
    expect(slot.hidden).toBe(true);
  });

  it('shows the lost result with X/3, the share text and Finish in practice; Windows stay inert', () => {
    const { c, slot } = setup(lost, 42);
    expect(slot.textContent).toContain('Porchlight #042 · Let in X/3');
    expect(slot.querySelector('.finish-practice')).not.toBeNull();
    expect(c.ctx.root.dataset['inert']).toBe('');
  });

  it('shows the escaped result with the grade', () => {
    const { slot } = setup({ record: { attempt: 2, outcome: 'escaped' } });
    expect(slot.textContent).toContain('Porchlight Reference · Escaped 2/3');
    expect(slot.querySelector('.finish-practice')).toBeNull();
  });

  it('Finish in practice keeps candles, reactivates input, shows Practice with three spent marks, keeps X/3', () => {
    const { c, slot } = setup(lost);
    slot.querySelector<HTMLButtonElement>('.finish-practice')!.click();
    expect(c.getRun().practice).toBe(true);
    expect(c.getRun().candles.has('0,2')).toBe(true);
    expect(c.ctx.root.dataset['inert']).toBeUndefined();
    expect(slot.querySelector('.practice-label')?.textContent).toContain('Practice');
    expect(slot.querySelectorAll('.door-mark.spent').length).toBe(3);
    expect(slot.textContent).toContain('Let in X/3');
    expect(slot.querySelector('.finish-practice')).toBeNull();
  });

  it('shows practice completion only on a full solve, and not with a Conflict', () => {
    const { c, slot } = setup({ ...lost, candles: keys([[0, 2], [1, 3], [2, 1], [2, 4], [3, 0]]) });
    slot.querySelector<HTMLButtonElement>('.finish-practice')!.click();
    expect(slot.textContent).not.toContain(PRACTICE_COMPLETE_TEXT);
    // Move to the solution: add (0,4) and remove (0,2) is a snuff; practice snuff is free.
    c.ctx.dispatch({ t: 'snuff', pos: { r: 0, c: 2 } });
    expect(slot.textContent).not.toContain(PRACTICE_COMPLETE_TEXT);
    c.ctx.dispatch({ t: 'place', pos: { r: 0, c: 4 } });
    expect(slot.textContent).toContain(PRACTICE_COMPLETE_TEXT);
    expect(slot.textContent).toContain('Let in X/3');
    expect(c.getRun().record).toEqual({ attempt: 3, outcome: 'lost' });
  });

  it('a practice Conflict raises no completion', () => {
    const { c, slot } = setup({ ...lost, candles: keys([[0, 2], [1, 3], [2, 1], [2, 4], [3, 0]]) });
    slot.querySelector<HTMLButtonElement>('.finish-practice')!.click();
    c.ctx.dispatch({ t: 'place', pos: { r: 0, c: 4 } }); // (0,2) and (0,4) see each other
    expect(slot.textContent).not.toContain(PRACTICE_COMPLETE_TEXT);
  });
});
