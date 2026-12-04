// Result block, "Finish in practice" and practice completion (task 7.4).
// Requirements 9.4 to 9.8, 9.10, 9.11, 9.14, 9.15, 15.5, 15.7.
//
// Mounts into `ctx.mounts.result`. The text and share line come from core/share.ts and the grade from
// core/run.ts, so the scored result (X/3) never changes during practice. Windows are inert while the
// night is lost: the controller handles that; this module only offers the free `startPractice` action.
// "Practice complete" appears only after the engine raises `practiceSolved` (every Window Lit, every Seal
// exact, no Conflict); a Conflict stays visible in the House and blocks it.
import { computeState } from '../core/engine';
import { grade, spentMarks, type GameEvent, type RunState } from '../core/run';
import { shareText } from '../core/share';
import { fillDoorMarks } from './door-marks';
import { mountShare } from './share';
import type { ControllerContext, ResultPart } from './controller';

export interface ResultOptions {
  /** Puzzle_Number for the share line. Omit (or 'reference') for the Reference and Recovery boards. */
  puzzle?: number | 'reference';
  collection?: boolean;
}

export const PRACTICE_LABEL = 'Practice';
export const PRACTICE_COMPLETE_TEXT = 'Practice complete. Every window is lit and every seal is finished.';
export const LOST_LINE = 'You let it in.';

export function createResultPart(opts: ResultOptions = {}): ResultPart {
  const puzzle = opts.puzzle ?? 'reference';
  let el: HTMLElement | null = null;
  let solved = false;

  function marks(doc: Document, spent: 0 | 1 | 2 | 3): HTMLElement {
    const row = doc.createElement('span');
    row.className = 'result-marks';
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', `${spent} of 3 door marks spent`);
    fillDoorMarks(row, spent);
    return row;
  }

  return {
    mount(ctx: ControllerContext) {
      el = ctx.mounts.result;
    },
    render(run: RunState, events: readonly GameEvent[], ctx: ControllerContext) {
      const host = el ?? ctx.mounts.result;
      const doc = host.ownerDocument;
      const g = grade(run.record);

      if (events.some((e) => e.t === 'practiceSolved')) solved = true;
      else if (events.some((e) => e.t === 'placed' || e.t === 'snuffed')) solved = false;
      else if (events.length === 0) solved = run.practice && computeState(ctx.board, run.candles).solved;
      if (!run.practice) solved = false;

      host.replaceChildren();
      if (g === null) {
        host.hidden = true;
        host.removeAttribute('data-result');
        return;
      }
      host.hidden = false;
      host.dataset['result'] = run.record.outcome;
      host.dataset['practice'] = String(run.practice);

      const line = shareText(puzzle, run.record);
      if (run.record.outcome === 'lost' && !run.practice) {
        const p = doc.createElement('p');
        p.className = 'result-line';
        p.textContent = LOST_LINE;
        host.appendChild(p);
      }
      if (line) {
        const t = doc.createElement('p');
        t.className = 'result-text';
        t.textContent = opts.collection ? line.replace('Porchlight #', 'Collection #') : line;
        host.appendChild(t);
        if (!opts.collection) {
          const slot = doc.createElement('div');
          slot.className = 'share-slot';
          slot.dataset['shareSlot'] = '';
          host.appendChild(slot);
          mountShare(slot, line, spentMarks(run.record));
        }
      }

      if (run.record.outcome === 'lost') {
        if (run.practice) {
          const label = doc.createElement('p');
          label.className = 'practice-label';
          label.append(doc.createTextNode(PRACTICE_LABEL), marks(doc, spentMarks(run.record)));
          host.appendChild(label);
          if (solved) {
            const done = doc.createElement('p');
            done.className = 'practice-complete';
            done.setAttribute('role', 'status');
            done.textContent = PRACTICE_COMPLETE_TEXT;
            host.appendChild(done);
          }
        } else {
          const b = doc.createElement('button');
          b.type = 'button';
          b.className = 'finish-practice';
          b.textContent = 'Finish in practice';
          b.addEventListener('click', () => {
            ctx.dispatch({ t: 'startPractice' });
            ctx.announce('Practice. Your candles are relit. The result stays as it was.');
          });
          host.appendChild(b);
        }
      }

      if (events.some((e) => e.t === 'practiceSolved')) ctx.announce(PRACTICE_COMPLETE_TEXT);
    },
  };
}
