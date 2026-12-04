// Plate view: renders a PlateState as one <button class="plate"> with an engraved numeral,
// a socket row, a latch and (for a Zero_Plate) the Zero_Glyph. DOM only; all counts come from
// core/plates.ts. The latch and sockets are SVG inside the button, so no extra hit target exists.
import type { PlateState, Phase } from '../core/plates';

export type PlateVisual = 'open' | 'latched' | 'zero' | 'overfilled';

export interface PlateViewOptions {
  /** Current phase. In 'litUnfinished' an open plate's accessible name gains the fixed second sentence. */
  phase?: Phase;
}

const NS = 'http://www.w3.org/2000/svg';

/** Visual state per the design table. Overfilled is transient and wins; a Zero_Plate is closed from the first frame. */
export function plateVisual(p: PlateState): PlateVisual {
  if (p.overfilled) return 'overfilled';
  if (p.target === 0) return 'zero';
  return p.latched ? 'latched' : 'open';
}

/** Accessible name, rebuilt from PlateState after every state change. */
export function plateLabel(p: PlateState, phase: Phase = 'building'): string {
  const base =
    `Seal ${p.target}, row ${p.pos.r + 1} column ${p.pos.c + 1}: ` +
    `${p.candleCount} of ${p.target} ${p.target === 1 ? 'candle' : 'candles'} beside this seal.`;
  const open = p.candleCount < p.target;
  return phase === 'litUnfinished' && open ? `${base} An existing candle needs to move.` : base;
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

const SOCKET_STEP = 8;
const SOCKET_R = 3;
const SOCKET_Y = 31;

function buildSvg(p: PlateState, visual: PlateVisual): SVGSVGElement {
  const svg = el('svg', { viewBox: '0 0 44 44', width: '100%', height: '100%', 'aria-hidden': 'true', focusable: 'false' });
  svg.classList.add('plate-art');

  // Numeral: same position, size and weight in every state. Zero_Plate gets a ring and a slash
  // so it cannot be read as the letter O.
  const numeral = el('text', { x: 22, y: 21, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 700 });
  numeral.classList.add('plate-numeral');
  numeral.textContent = String(p.target);
  svg.appendChild(numeral);
  if (p.target === 0) {
    const g = el('g', {});
    g.classList.add('zero-glyph');
    g.appendChild(el('circle', { cx: 22, cy: 15.5, r: 10.5, fill: 'none', 'stroke-width': 1.6 }));
    g.appendChild(el('line', { x1: 17, y1: 21, x2: 27, y2: 10, 'stroke-width': 1.6, 'stroke-linecap': 'round' }));
    svg.appendChild(g);
  }

  // Socket row: filled brass discs first, then hollow rings. Overfilled adds one cracked disc outside the row.
  const extra = visual === 'overfilled' ? 1 : 0;
  const slots = p.target + extra;
  const x0 = 22 - ((slots - 1) * SOCKET_STEP) / 2;
  const sockets = el('g', {});
  sockets.classList.add('sockets');
  for (let i = 0; i < p.target; i++) {
    const filled = i < p.filledSockets;
    const s = el('circle', { cx: x0 + i * SOCKET_STEP, cy: SOCKET_Y, r: SOCKET_R });
    s.classList.add('socket', filled ? 'socket-filled' : 'socket-hollow');
    sockets.appendChild(s);
  }
  if (extra) {
    const cx = x0 + p.target * SOCKET_STEP;
    const crack = el('g', {});
    crack.classList.add('socket-cracked');
    crack.appendChild(el('circle', { cx, cy: SOCKET_Y, r: SOCKET_R }));
    crack.appendChild(el('path', { d: `M${cx - 1} ${SOCKET_Y - 3} L${cx + 1} ${SOCKET_Y} L${cx - 1} ${SOCKET_Y + 3}`, fill: 'none', 'stroke-width': 1 }));
    crack.appendChild(el('path', { d: `M${cx - 2.2} ${SOCKET_Y - 2.2} L${cx + 2.2} ${SOCKET_Y + 2.2} M${cx + 2.2} ${SOCKET_Y - 2.2} L${cx - 2.2} ${SOCKET_Y + 2.2}`, fill: 'none', 'stroke-width': 1 }));
    sockets.appendChild(crack);
  }
  svg.appendChild(sockets);

  // Latch: bar pivots at its left end. Raised (~35 deg) unless latched or zero; closed adds a bolt head.
  const closed = visual === 'latched' || visual === 'zero';
  const latch = el('g', { transform: `translate(10 39)` });
  latch.classList.add('latch');
  const bar = el('line', { x1: 0, y1: 0, x2: 24, y2: 0, 'stroke-width': 2.4, 'stroke-linecap': 'round' });
  bar.classList.add('latch-bar');
  bar.style.transformOrigin = '0 0';
  bar.style.transformBox = 'view-box';
  bar.setAttribute('transform', closed ? 'rotate(0)' : 'rotate(-35)');
  latch.appendChild(bar);
  latch.appendChild(el('circle', { cx: 0, cy: 0, r: 1.8 }));
  if (closed) {
    const bolt = el('circle', { cx: 24, cy: 0, r: 2.4 });
    bolt.classList.add('latch-bolt');
    latch.appendChild(bolt);
  }
  svg.appendChild(latch);
  return svg;
}

/** Fill `btn` with the art and attributes for `p`. Safe to call again after every state change. */
export function updatePlate(btn: HTMLButtonElement, p: PlateState, opts: PlateViewOptions = {}): void {
  const visual = plateVisual(p);
  btn.dataset['state'] = visual;
  btn.dataset['r'] = String(p.pos.r);
  btn.dataset['c'] = String(p.pos.c);
  btn.dataset['key'] = p.key;
  btn.dataset['count'] = String(p.candleCount);
  btn.dataset['target'] = String(p.target);
  btn.setAttribute('aria-label', plateLabel(p, opts.phase));
  btn.replaceChildren(buildSvg(p, visual));
}

/** Create the button for one Plate. */
export function createPlateButton(p: PlateState, opts: PlateViewOptions = {}): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'plate';
  updatePlate(btn, p, opts);
  return btn;
}

/**
 * Reconcile a map of plate buttons with freshly derived plates. Creates missing buttons, updates the rest.
 * Returns the map so the caller can place new buttons in the DOM.
 */
export function renderPlates(
  buttons: Map<string, HTMLButtonElement>,
  plates: readonly PlateState[],
  opts: PlateViewOptions = {},
): Map<string, HTMLButtonElement> {
  for (const p of plates) {
    const existing = buttons.get(p.key);
    if (existing) updatePlate(existing, p, opts);
    else buttons.set(p.key, createPlateButton(p, opts));
  }
  return buttons;
}
