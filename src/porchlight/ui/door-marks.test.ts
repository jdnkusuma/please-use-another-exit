// Unit tests for Door_Marks (task 8.1). Requirements 9.1, 9.2, 9.13, 11.6.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { parseBoard } from '../core/board';
import { attemptLabel, type AttemptRecord } from '../core/run';
import { RECOVERY_BOARD_ID, RECOVERY_BOARD_TEXT } from '../data/recovery-board';
import { createController } from './controller';
import { createDoorMarks, renderDoorMarks } from './door-marks';

const recs: AttemptRecord[] = [
  { attempt: 1, outcome: 'playing' },
  { attempt: 2, outcome: 'playing' },
  { attempt: 3, outcome: 'playing' },
  { attempt: 2, outcome: 'escaped' },
  { attempt: 3, outcome: 'lost' },
];
const spentOf = [0, 1, 2, 1, 3];

describe('door marks', () => {
  it('draws three marks, spent ones by shape, labelled by attemptLabel', () => {
    recs.forEach((r, i) => {
      const el = document.createElement('div');
      renderDoorMarks(el, r);
      expect(el.querySelectorAll('.door-mark').length).toBe(3);
      expect(el.querySelectorAll('.door-mark.spent').length).toBe(spentOf[i]);
      expect(el.getAttribute('aria-label')).toBe(attemptLabel(r));
      expect(el.querySelectorAll('.door-mark.spent path').length).toBe(spentOf[i]);
      expect(el.querySelectorAll('.door-mark:not(.spent) circle[fill="none"]').length).toBe(3 - spentOf[i]!);
    });
  });

  it('mounts on the House and follows the run', () => {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    const r = parseBoard(RECOVERY_BOARD_TEXT);
    if (!r.ok) throw new Error(r.error);
    const c = createController({ root, board: r.board, boardId: RECOVERY_BOARD_ID, initial: { record: { attempt: 2, outcome: 'playing' } } });
    const part = createDoorMarks();
    c.use({ doorMarks: part });
    expect(part.el.parentElement).toBe(c.ctx.house);
    expect(part.el.getAttribute('aria-label')).toBe('Attempt 2 of 3');
    expect(part.el.querySelectorAll('.door-mark.spent').length).toBe(1);
    c.setRun({ ...c.getRun(), record: { attempt: 3, outcome: 'lost' } });
    expect(part.el.getAttribute('aria-label')).toBe('Night over: 3 of 3 attempts used');
    expect(part.el.querySelectorAll('.door-mark.spent').length).toBe(3);
  });

  it('is not mounted for a Legacy_Run', () => {
    document.body.innerHTML = '';
    const root = document.createElement('div');
    document.body.appendChild(root);
    const r = parseBoard(RECOVERY_BOARD_TEXT);
    if (!r.ok) throw new Error(r.error);
    const c = createController({ root, board: r.board, boardId: 'legacy:x', legacy: true });
    const part = createDoorMarks();
    c.use({ doorMarks: part });
    expect(root.querySelector('.door-marks')).toBeNull();
  });

  it('CSS keeps every mark at least 24x24 CSS px', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/porchlight/porchlight.css'), 'utf8');
    expect(css).toMatch(/\.door-mark \{[^}]*min-width: 24px; min-height: 24px;/);
  });
});
