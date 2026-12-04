// Pencil toggle and visible Pencil_Marks (task 7.2, Requirement 8).
// One toggle button (aria-pressed, 44x44 CSS px) in `ctx.mounts.pencil`. Click, Enter, Space (native button
// activation) and the key `P` switch Pencil_Mode. Marks live in `RunState.marks` (the run module places and
// erases them); this module only draws them from the run, so they survive every Knock and every reload.
import { posKey } from '../core/engine';
import type { RunState } from '../core/run';
import type { ControllerContext, PencilPart } from './controller';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Off: hollow pencil outline. On: solid pencil with an underline stroke. Different shapes, not only colors. */
const ICON_OFF =
  `<svg class="pencil-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">` +
  `<path d="M4 20 L5 15 L16 4 L20 8 L9 19 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
const ICON_ON =
  `<svg class="pencil-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">` +
  `<path d="M4 17 L5 12 L15 2 L19 6 L9 16 Z" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>` +
  `<path d="M3 21 H21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;

export const PENCIL_LABEL = 'Pencil on';

export const markDescription = (r: number, c: number): string => `Row ${r + 1}, column ${c + 1}: marked in pencil.`;

/** A keydown is ignored when it comes from a text field, a dialog, or while a dialog is open. */
function inDialog(doc: Document, target: EventTarget | null): boolean {
  const el = target instanceof Element ? target : null;
  if (el?.closest('dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"]')) return true;
  return doc.querySelector('dialog[open], [role="dialog"]:not([hidden]), [aria-modal="true"]:not([hidden])') !== null;
}

export interface PencilModule extends PencilPart {
  readonly button: HTMLButtonElement;
  set(on: boolean): void;
  toggle(): boolean;
  dispose(): void;
}

export function createPencil(): PencilModule {
  let on = false;
  let ctx: ControllerContext | null = null;
  let doc: Document = document;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pencil-toggle';
  button.setAttribute('aria-label', 'Pencil');
  button.setAttribute('aria-pressed', 'false');
  button.dataset['on'] = 'false';
  button.innerHTML = ICON_OFF;

  const label = document.createElement('span');
  label.className = 'pencil-label';
  label.textContent = PENCIL_LABEL;
  label.hidden = true;

  const active = (): boolean => {
    if (!ctx) return true;
    const r = ctx.getRun();
    return r.record.outcome === 'playing' || r.practice;
  };

  function paint(): void {
    button.setAttribute('aria-pressed', String(on));
    button.dataset['on'] = String(on);
    button.innerHTML = on ? ICON_ON : ICON_OFF;
    label.hidden = !on;
    if (active()) button.removeAttribute('aria-disabled');
    else button.setAttribute('aria-disabled', 'true');
    ctx?.root.classList.toggle('pencil-on', on);
  }

  function set(next: boolean): void {
    if (!active() || next === on) return;
    on = next;
    paint();
  }
  const toggle = (): boolean => {
    set(!on);
    return on;
  };

  const onClick = (): void => {
    toggle();
    button.focus(); // the toggle keeps focus (Safari does not focus buttons on click)
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'p' && e.key !== 'P') return;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const t = e.target as Element | null;
    if (t instanceof Element && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return;
    if (inDialog(doc, e.target)) return;
    if (!active()) return;
    toggle();
  };

  button.addEventListener('click', onClick);

  function drawMarks(run: RunState, c: ControllerContext): void {
    for (const key of run.marks) {
      const [r, col] = key.split(',').map(Number) as [number, number];
      const b = c.windowEl({ r, c: col });
      if (!b || run.candles.has(key)) continue;
      const desc = markDescription(r, col);
      if (!b.querySelector('.pencil-mark')) {
        const m = document.createElementNS(SVG_NS, 'svg');
        m.setAttribute('class', 'pencil-mark');
        m.setAttribute('viewBox', '0 0 10 10');
        m.setAttribute('aria-hidden', 'true');
        m.setAttribute('focusable', 'false');
        m.innerHTML = '<path d="M2 2 L8 8 M8 2 L2 8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>';
        b.appendChild(m);
      }
      b.dataset['pencil'] = 'marked';
      b.setAttribute('aria-description', desc);
      const base = b.getAttribute('aria-label') ?? '';
      if (!base.includes('marked in pencil')) b.setAttribute('aria-label', `${base}, marked in pencil`);
    }
    // Remove marks that are gone (erased, or replaced by a Candle).
    c.house.querySelectorAll<HTMLElement>('.win-btn[data-pencil="marked"]').forEach((b) => {
      const k = posKey(Number(b.dataset['r']), Number(b.dataset['c']));
      if (run.marks.has(k) && !run.candles.has(k)) return;
      b.querySelector('.pencil-mark')?.remove();
      delete b.dataset['pencil'];
      b.removeAttribute('aria-description');
      const l = b.getAttribute('aria-label');
      if (l) b.setAttribute('aria-label', l.replace(', marked in pencil', ''));
    });
  }

  return {
    button,
    mount(c) {
      ctx = c;
      doc = c.root.ownerDocument;
      c.mounts.pencil.append(button, label);
      doc.addEventListener('keydown', onKey);
      paint();
    },
    isOn: () => on,
    render(run, c) {
      ctx = c;
      paint();
      drawMarks(run, c);
    },
    set,
    toggle,
    dispose() {
      doc.removeEventListener('keydown', onKey);
      button.removeEventListener('click', onClick);
    },
  };
}
