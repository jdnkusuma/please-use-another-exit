// Door_Marks: three marks on the door hardware (task 8.1). Requirements 9.1, 9.2, 9.13, 11.6.
// An unspent mark is an open knocker ring. A spent mark is a filled ring with a strike line, so the two
// differ by shape and fill, not by color alone. The group's accessible name is attemptLabel(record).
// Pure view of the single Attempt_Record: nothing here counts attempts.
import { attemptLabel, spentMarks, type AttemptRecord, type RunState } from '../core/run';
import type { ControllerContext } from './controller';

const SVG_NS = 'http://www.w3.org/2000/svg';

function markSvg(doc: Document, spent: boolean): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const ring = doc.createElementNS(SVG_NS, 'circle');
  ring.setAttribute('cx', '12');
  ring.setAttribute('cy', '12');
  ring.setAttribute('r', '8');
  ring.setAttribute('stroke', 'currentColor');
  ring.setAttribute('stroke-width', '2.5');
  ring.setAttribute('fill', spent ? 'currentColor' : 'none');
  svg.appendChild(ring);
  if (spent) {
    // Strike line, drawn in the door's dark color so it reads against the filled ring.
    const strike = doc.createElementNS(SVG_NS, 'path');
    strike.setAttribute('d', 'M7 17L17 7');
    strike.setAttribute('stroke', 'var(--ink, #111)');
    strike.setAttribute('stroke-width', '2.5');
    strike.setAttribute('stroke-linecap', 'round');
    svg.appendChild(strike);
  }
  return svg;
}

/** Fill `host` with three marks, `spent` of them spent. Does not touch `host`'s own attributes. */
export function fillDoorMarks(host: HTMLElement, spent: 0 | 1 | 2 | 3): void {
  const doc = host.ownerDocument;
  host.replaceChildren();
  for (let i = 0; i < 3; i++) {
    const isSpent = i < spent;
    const m = doc.createElement('span');
    m.className = isSpent ? 'door-mark spent' : 'door-mark';
    m.dataset['state'] = isSpent ? 'spent' : 'unspent';
    m.appendChild(markSvg(doc, isSpent));
    host.appendChild(m);
  }
}

/** Re-render a marks group from the record: marks, accessible name and state attribute. */
export function renderDoorMarks(host: HTMLElement, record: AttemptRecord): void {
  const spent = spentMarks(record);
  host.setAttribute('role', 'img');
  host.setAttribute('aria-label', attemptLabel(record));
  host.dataset['spent'] = String(spent);
  fillDoorMarks(host, spent);
}

export interface DoorMarksPart {
  mount(ctx: ControllerContext): void;
  render(run: RunState, ctx: ControllerContext): void;
  readonly el: HTMLElement;
}

/** Controller part: the marks sit over the door in the House frame, inside the hit layer's sibling space. */
export function createDoorMarks(): DoorMarksPart {
  let el: HTMLElement | null = null;
  const make = (doc: Document): HTMLElement => {
    const d = doc.createElement('div');
    d.className = 'door-marks';
    return d;
  };
  return {
    get el(): HTMLElement {
      if (!el) el = make(document);
      return el;
    },
    mount(ctx) {
      if (!el) el = make(ctx.house.ownerDocument);
      if (el.parentElement !== ctx.house) ctx.house.appendChild(el);
    },
    render(run) {
      if (el) renderDoorMarks(el, run.record);
    },
  };
}
