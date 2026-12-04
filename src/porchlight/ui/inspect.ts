// Plate inspection. Outlines a Plate's adjacent Windows and writes a neutral caption.
// Holds only view state (which Plate is inspected). Never calls the reducer and saves nothing.
import type { Pos } from '../core/engine';
import { posKey } from '../core/engine';
import type { Phase, PlateState } from '../core/plates';

export const INSPECT_MS = 3000;
export const OPEN_SENTENCE = 'An existing candle needs to move.';

/** "N of T candles beside this seal." plus the fixed second sentence for an open Plate in litUnfinished. */
export function inspectCaption(p: PlateState, phase: Phase): string {
  const first = `${p.candleCount} of ${p.target} ${p.target === 1 ? 'candle' : 'candles'} beside this seal.`;
  if (phase === 'litUnfinished' && p.candleCount < p.target) return `${first} ${OPEN_SENTENCE}`;
  return first;
}

/** Exactly the Plate's Adjacent_Windows, whatever their state. */
export function inspectTargets(p: PlateState): Pos[] {
  return p.adjacent.map((a) => ({ r: a.r, c: a.c }));
}

export interface InspectorDeps {
  /** Element for the Window at `p`, or null. */
  windowEl: (p: Pos) => Element | null;
  /** Reserved Caption_Slot. */
  caption: HTMLElement;
  /** Polite live region (aria-live="polite"). */
  live: HTMLElement;
  /** Current Plate state by key ("r,c"). */
  getPlate: (key: string) => PlateState | undefined;
  getPhase: () => Phase;
}

export interface Inspector {
  /** Tap, click, Enter or Space: show and start the 3000 ms timer. */
  activate(key: string): void;
  /** Keyboard focus: show, no timer; persists until blur or Escape. */
  focus(key: string): void;
  /** blur, Escape, or a Gesture on another control. */
  clear(): void;
  /** Re-render the current inspection after a state change. */
  refresh(): void;
  current(): string | null;
}

export function createInspector(d: InspectorDeps): Inspector {
  let cur: string | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let outlined: Element[] = [];

  const stopTimer = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const unoutline = (): void => {
    for (const el of outlined) el.removeAttribute('data-inspected');
    outlined = [];
  };
  const show = (key: string): boolean => {
    const p = d.getPlate(key);
    if (!p) return false;
    unoutline();
    for (const t of inspectTargets(p)) {
      const el = d.windowEl(t);
      if (el) {
        el.setAttribute('data-inspected', '');
        outlined.push(el);
      }
    }
    const text = inspectCaption(p, d.getPhase());
    d.caption.textContent = text;
    d.live.textContent = text;
    cur = key;
    return true;
  };
  const clear = (): void => {
    stopTimer();
    unoutline();
    cur = null;
    d.caption.textContent = '';
    d.live.textContent = '';
  };

  return {
    activate(key) {
      stopTimer();
      if (!show(key)) return;
      timer = setTimeout(clear, INSPECT_MS);
    },
    focus(key) {
      stopTimer();
      show(key);
    },
    clear,
    refresh() {
      if (cur === null) return;
      if (!show(cur)) clear();
    },
    current: () => cur,
  };
}

/** Accessible name for a Plate. Same sentences as the caption. */
export function plateAccessibleName(p: PlateState, phase: Phase): string {
  return `Seal ${p.target}, row ${p.pos.r + 1} column ${p.pos.c + 1}: ${inspectCaption(p, phase)}`;
}

export { posKey };
