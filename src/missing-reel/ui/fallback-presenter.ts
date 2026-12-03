// Fallback_Presenter: SVG and HTML view of one frame, drawn from the same SceneState and GlassParams as the
// WebGL scene (Requirements 16.8, 18.3, 18.4, 19.6, 19.7). No three.js, no canvas: jsdom-safe.
// It is stateless about the game: Cut, Selected_Frame, Move_History and the submitted-cut count stay in the controller.
import type { CaseDefinition, FrameId, GlassParams, SceneState } from '../types';
import { observationLines } from '../core/describe';
import { clampLid, computeGlassLayout, HAND_PROFILE } from '../scene/glass-reflection';
import { FLOOR_MAX, FLOOR_MIN, FLOOR_SPAN } from '../scene/lobby-props';

const SVG_NS = 'http://www.w3.org/2000/svg';

type Attrs = Record<string, string | number>;
function svg(tag: string, attrs: Attrs = {}, parent?: Element): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  parent?.appendChild(el);
  return el as SVGElement;
}

const fmt = (n: number): string => String(Math.round(n * 1000) / 1000);

/** Lobby floor drawn in metres: viewBox is the floor square. */
function drawLobby(root: SVGElement, s: Extract<SceneState, { kind: 'lobby-leak' }>): void {
  svg('rect', { x: FLOOR_MIN, y: FLOOR_MIN, width: FLOOR_SPAN, height: FLOOR_SPAN, fill: '#2b2420', 'data-part': 'floor' }, root);
  svg('line', { x1: FLOOR_MIN, y1: 0, x2: FLOOR_MAX, y2: 0, stroke: '#b89a52', 'stroke-width': 0.05, 'data-part': 'seam' }, root);
  if (s.water.outline.length >= 3) {
    const pts = s.water.outline.map(([x, z]) => `${fmt(x)},${fmt(z)}`).join(' ');
    svg('polygon', { points: pts, fill: 'rgba(40,78,104,0.62)', stroke: '#bee4f5', 'stroke-width': 0.03, 'data-part': 'water' }, root);
  }
  if (s.dry) {
    // The dry footprint stays whether or not the umbrella is still there.
    svg('ellipse', { cx: s.dry.cx, cy: s.dry.cz, rx: s.dry.rx, ry: s.dry.rz, fill: '#2b2420', stroke: '#e8d9b0',
      'stroke-width': 0.02, 'stroke-dasharray': '0.08 0.06', 'data-part': 'dry' }, root);
    if (s.umbrella.present) {
      svg('ellipse', { cx: s.dry.cx, cy: s.dry.cz, rx: s.dry.rx, ry: s.dry.rz, fill: '#7a2e3a', 'fill-opacity': 0.9,
        'data-part': 'umbrella' }, root);
    }
  }
  // Ticket: a small slip whose end curls as `curl` rises.
  const curl = Math.min(1, Math.max(0, s.ticket.curl));
  svg('path', {
    d: `M 1.2 1.5 h 0.5 q ${fmt(0.12 + 0.2 * curl)} ${fmt(-0.05 * curl)} ${fmt(0.1 * curl)} ${fmt(-0.2 * curl)} v 0.2 h -0.6 z`,
    fill: '#e9dcb8', stroke: '#8a7a50', 'stroke-width': 0.015, 'data-part': 'ticket', 'data-curl': fmt(curl),
  }, root);
  if (s.drop) svg('circle', { cx: 0.2, cy: -1.8, r: 0.08, fill: '#9cc7dd', 'data-part': 'drop' }, root);
  if (s.shoeprint) {
    svg('ellipse', { cx: -0.4, cy: -0.1, rx: 0.12, ry: 0.28, fill: '#9cc7dd', 'fill-opacity': Math.min(1, s.shoeprint.progress),
      'data-part': 'shoeprint' }, root);
  }
  if (s.secondPrint) svg('ellipse', { cx: 0.7, cy: -1.0, rx: 0.1, ry: 0.24, fill: '#7aa3b8', 'data-part': 'second-print' }, root);
}

function drawGlassPanel(parent: SVGElement, glass: GlassParams, x: number, y: number, w: number): void {
  const L = computeGlassLayout(glass);
  const k = w / 256;
  const g = svg('g', { transform: `translate(${x} ${y}) scale(${fmt(k)})`, 'data-part': 'glass' }, parent);
  svg('rect', { width: 256, height: 256, fill: '#2a2226' }, g);
  svg('rect', { x: L.shelf.x, y: L.shelf.y, width: L.shelf.w, height: L.shelf.h, fill: '#6b5236' }, g);
  svg('rect', { x: L.body.x, y: L.body.y, width: L.body.w, height: L.body.h, fill: '#8a6a42' }, g);
  svg('rect', { x: L.body.x + 6, y: L.body.y + 6, width: L.body.w - 12, height: L.body.h - 12, fill: '#120a0c' }, g);
  if (L.bulb) svg('circle', { cx: L.bulb.x, cy: L.bulb.y, r: L.bulb.r, fill: '#ffb830', 'data-part': 'glass-bulb' }, g);
  svg('rect', { x: -L.lidLength, y: -L.lidThickness, width: L.lidLength, height: L.lidThickness, fill: '#bcd4e6',
    'fill-opacity': 0.45, stroke: '#bcd4e6', 'stroke-width': 2,
    transform: `translate(${L.hinge.x} ${L.hinge.y}) rotate(${clampLid(glass.shelfCase.lidDeg)})`, 'data-part': 'glass-lid' }, g);
  for (const band of L.paperBand) svg('rect', { x: band.x, y: band.y, width: band.w, height: band.h, fill: '#d4bd91' }, g);
  if (L.carriedBulb) svg('circle', { cx: L.carriedBulb.x, cy: L.carriedBulb.y, r: L.carriedBulb.r, fill: '#ffb830' }, g);
  L.hands.forEach((hand, side) => svg('polygon', {
    points: HAND_PROFILE.map(([x,y]) => [hand.x + (side ? -x : x)*hand.r, hand.y + y*hand.r].join(',')).join(' '),
    fill: '#e8dccb',
  }, g));
  svg('rect', { width: 256, height: 256, fill: 'rgb(40,60,90)', 'fill-opacity': 0.2 }, g);
  svg('rect', { width: 256, height: 256, fill: 'none', stroke: '#bcd4e6', 'stroke-width': 4 }, g);
}

/** Booth drawn in a 200 x 140 box. */
function drawBooth(root: SVGElement, s: Extract<SceneState, { kind: 'projection-booth' }>): void {
  svg('rect', { width: 200, height: 140, fill: '#1c1517' }, root);
  // Lamphouse with its hinged door; the door swings about the left edge.
  svg('rect', { x: 20, y: 30, width: 50, height: 50, fill: '#4a4448', 'data-part': 'lamphouse' }, root);
  svg('rect', { x: 20, y: 28, width: 30, height: 6, fill: '#9a8f94', 'data-part': 'door', 'data-door-deg': s.doorDeg,
    transform: `rotate(${-s.doorDeg} 20 31)` }, root);
  svg('rect', { x: 52, y: 52, width: 14, height: 6, fill: s.seal === 'whole' ? '#3f8f4f' : '#b33a2e', 'data-part': 'seal', 'data-seal': s.seal }, root);
  if (s.socketBulb) svg('circle', { cx: 45, cy: 62, r: 5, fill: '#ffb830', 'data-part': 'socket-bulb' }, root);
  if (s.beam) svg('polygon', { points: '70,55 140,30 140,90', fill: '#ffe9a8', 'fill-opacity': 0.4, 'data-part': 'beam' }, root);
  // Take-up reel pack: outer ring is the pack, flange is the reel edge.
  svg('circle', { cx: 100, cy: 100, r: 30, fill: 'none', stroke: '#777', 'stroke-width': 1.5, 'data-part': 'flange' }, root);
  svg('circle', { cx: 100, cy: 100, r: fmt(30 * s.packRadius), fill: '#262226', stroke: '#c9b88a', 'stroke-width': 1.5,
    'data-part': 'pack-ring', 'data-pack-radius': s.packRadius }, root);
  // Bench with an optional hex key.
  svg('rect', { x: 20, y: 118, width: 70, height: 8, fill: '#6b5236', 'data-part': 'bench' }, root);
  if (s.hexKeyOnBench) svg('path', { d: 'M 40 117 h 12 v -8', fill: 'none', stroke: '#cfcfcf', 'stroke-width': 2, 'data-part': 'hex-key' }, root);
  drawGlassPanel(root, s.glass, 138, 4, 56);
}

export interface FallbackPresenter {
  readonly active: boolean;
  /** Shows the frame; the SVG and the observation list are rebuilt from scratch every call. */
  render(frame: FrameId, state: SceneState): void;
  /** Makes the presenter visible (WebGL unavailable or context lost). */
  activate(): void;
  /** Hides it again (context restored). */
  deactivate(): void;
}

export function createFallbackPresenter(host: HTMLElement, caseDef: CaseDefinition): FallbackPresenter {
  host.classList.add('fallback-presenter');
  host.hidden = true;
  let active = false;
  let last: { frame: FrameId; state: SceneState } | null = null;

  const cached = new Map<FrameId, Element[]>();
  const build = (frame: FrameId, state: SceneState): void => {
    const isPhoto = state === caseDef.scenes[frame];
    const nodes = isPhoto ? cached.get(frame) : undefined;
    if (nodes) {
      if (nodes[0] !== host.firstElementChild) host.replaceChildren(...nodes);
      return;
    }
    host.replaceChildren();
    const lobby = state.kind === 'lobby-leak';
    const root = svg('svg', {
      viewBox: lobby ? `${FLOOR_MIN} ${FLOOR_MIN} ${FLOOR_SPAN} ${FLOOR_SPAN}` : '0 0 200 140',
      role: 'img', 'aria-label': caseDef.accessibleDescription[frame] ?? '', 'data-frame-view': '',
    });
    root.setAttribute('class', 'fallback-svg');
    if (state.kind === 'lobby-leak') drawLobby(root, state);
    else drawBooth(root, state);
    host.appendChild(root);
    const list = document.createElement('ul');
    list.className = 'fallback-observations';
    for (const line of observationLines(caseDef, frame)) {
      const li = document.createElement('li');
      li.textContent = line;
      list.appendChild(li);
    }
    host.appendChild(list);
    if (isPhoto) cached.set(frame,[root,list]);
  };

  return {
    get active() {
      return active;
    },
    render(frame, state) {
      last = { frame, state };
      build(frame, state);
    },
    activate() {
      active = true;
      host.hidden = false;
      if (last) build(last.frame, last.state);
    },
    deactivate() {
      active = false;
      host.hidden = true;
    },
  };
}
