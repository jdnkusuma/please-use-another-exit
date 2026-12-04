/**
 * Progress_Readout: one `<p class="readout">` line, plus a fixed-height
 * Caption_Slot beneath it and a polite live region.
 * The readout text is a pure function of Board + Candles (core/plates.ts).
 */
import type { Board } from '../core/board';
import { progress, type Phase, type Progress } from '../core/plates';

export interface ReadoutView {
  /** Wrapper holding the readout line and the Caption_Slot. */
  root: HTMLElement;
  readout: HTMLParagraphElement;
  captionSlot: HTMLElement;
  /** Polite live region (visually hidden). */
  live: HTMLElement;
  /** Re-render from the Board and Candle set; returns the derived Progress. */
  update(b: Board, candles: ReadonlySet<string>): Progress;
  /** Write (or clear with '') the Caption_Slot text. Height never changes. */
  setCaption(text: string): void;
  /** Write (or clear with '') text in the live region used by inspection. */
  announce(text: string): void;
}

/** "All windows lit. K seal open." / "All windows lit. K seals open." (Req 3.11) */
export function litUnfinishedAnnouncement(openSeals: number): string {
  return `All windows lit. ${openSeals} ${openSeals === 1 ? 'seal' : 'seals'} open.`;
}

export function createReadout(doc: Document = document): ReadoutView {
  const root = doc.createElement('div');
  root.className = 'readout-wrap';

  const readout = doc.createElement('p');
  readout.className = 'readout';
  // Not a live region: the announcement is made separately, once.
  root.appendChild(readout);

  const captionSlot = doc.createElement('p');
  captionSlot.className = 'caption-slot';
  root.appendChild(captionSlot);

  const live = doc.createElement('div');
  live.className = 'readout-live';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');
  root.appendChild(live);

  let prevPhase: Phase | null = null;

  return {
    root,
    readout,
    captionSlot,
    live,
    update(b, candles) {
      const p = progress(b, candles);
      if (readout.textContent !== p.text) readout.textContent = p.text;
      readout.dataset.phase = p.phase;
      // Announce once on entering litUnfinished (Req 3.11).
      if (p.phase === 'litUnfinished' && prevPhase !== 'litUnfinished') {
        live.textContent = litUnfinishedAnnouncement(p.openSeals);
      }
      prevPhase = p.phase;
      return p;
    },
    setCaption(text) {
      captionSlot.textContent = text;
    },
    announce(text) {
      live.textContent = text;
    },
  };
}
