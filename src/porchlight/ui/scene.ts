// Street_Scene: the six Visitor_Layers and pose transitions (task 8.5).
// Requirements 10.2, 10.12, 10.13, 10.14, 10.16, 13.1, 13.2, 13.5.
// The pose is a pure function of the run (core/visitor.ts). This part only sets one `data-pose` attribute on
// the scene element; CSS maps it to layer opacity and transform values (300 ms, instant under Reduced_Motion).
// The scene sits in the House frame outside the grid, with pointer-events: none, so it never covers a Window or Plate.
import type { Pos } from '../core/engine';
import type { AttemptRecord, GameEvent, RunState } from '../core/run';
import { visitorPose, type VisitorPose } from '../core/visitor';
import { ART, cellRect } from './art';
import type { ControllerContext } from './controller';
import type { PorchCue } from './audio';
import { runPerformance, type PerformanceControl } from './fx';

/** Escape performance timings (Requirement 12; design 'Door-handle performances'). */
export const BOLT_MS = 250;
/** The quiet beat after the bolt is thrown: 800 to 1500 ms (Requirement 12.2). */
export const HOLD_MS = 1100;
/** Handle depress (180 ms) and spring back (180 ms). */
export const HANDLE_MS = 360;
export const SKIP_LABEL = 'Skip';

/** Loss performance timings (Requirement 11.5; design 'Door-handle performances'). */
export const TURN_MS = 200;
/** One floor of House Windows going dark, top floor first. */
export const FLOOR_MS = 150;
/** How long "You let it in." is held before the result appears. */
export const LOSS_CAPTION_MS = 900;
export const LOSS_CAPTION = 'You let it in.';

/** Knock sequence (Requirement 11.1, 11.6): cause display, then one knock cue, then the Door_Mark and pose change. */
/** The cause display stays visible 600 to 1200 ms (Requirements 5.4, 5.5, 11.10). */
export const CAUSE_MS = 900;
/** From the knock cue to the reveal of the new Door_Marks and Visitor_Pose. The reveal lands within 100 ms of the cause ending. */
export const KNOCK_BEAT_MS = 60;

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(doc: Document, tag: string, attrs: Record<string, string | number>): SVGElement {
  const e = doc.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

const center = (p: Pos): { x: number; y: number } => {
  const r = cellRect(p.r, p.c);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
};

/**
 * The cause display of a Costly_Action, drawn over the House. It never draws a Candle on the rejected Window, so the
 * restored board cannot look accepted. Marks differ by shape and weight, not by color alone.
 *  - rejected, Conflict: the beam from the new wick to each Candle that sees it, and a guttering wick on the new Window
 *  - rejected, Overfilled_Plate: a cracked-disc-and-cross indicator on each Overfilled_Plate
 *  - snuffed: a darkened Window where the flame went out
 */
export function buildCauseDisplay(doc: Document, events: readonly GameEvent[]): SVGSVGElement | null {
  const rejected = events.find((e): e is Extract<GameEvent, { t: 'rejected' }> => e.t === 'rejected');
  const snuffed = events.find((e): e is Extract<GameEvent, { t: 'snuffed' }> => e.t === 'snuffed');
  if (!rejected && !snuffed) return null;
  const svg = doc.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
  svg.setAttribute('class', 'cause-fx');
  svg.setAttribute('viewBox', `0 0 ${ART.W} ${ART.H}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (rejected) {
    svg.dataset['cause'] = 'rejected';
    for (const s of rejected.sightlines) {
      const a = center(s.a);
      const b = center(s.b);
      const g = svgEl(doc, 'g', { class: 'cause-sightline' });
      g.appendChild(svgEl(doc, 'line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#131827', 'stroke-width': 7, 'stroke-linecap': 'round' }));
      g.appendChild(svgEl(doc, 'line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#FFF0BE', 'stroke-width': 3.2, 'stroke-linecap': 'round', 'stroke-dasharray': '9 5' }));
      svg.appendChild(g);
    }
    if (rejected.sightlines.length > 0) {
      // The new wick gutters: a small bent flame with a slash, not a lit Candle.
      const n = center(rejected.pos);
      const g = svgEl(doc, 'g', { class: 'cause-gutter', transform: `translate(${n.x} ${n.y})` });
      g.appendChild(svgEl(doc, 'path', { d: 'M0 8C-6 4 -4 -3 -1 -9C0 -4 5 -1 0 8Z', fill: '#EAD9B6', stroke: '#131827', 'stroke-width': 1.4, 'stroke-linejoin': 'round' }));
      g.appendChild(svgEl(doc, 'path', { d: 'M-8 10L8 -10', stroke: '#131827', 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
      svg.appendChild(g);
    }
    for (const p of rejected.overfilled) {
      const c = center(p);
      const g = svgEl(doc, 'g', { class: 'cause-overfilled', transform: `translate(${c.x} ${c.y})`, 'data-r': p.r, 'data-c': p.c });
      g.appendChild(svgEl(doc, 'circle', { r: 20, fill: 'none', stroke: '#131827', 'stroke-width': 6 }));
      g.appendChild(svgEl(doc, 'circle', { r: 20, fill: 'none', stroke: '#FFF0BE', 'stroke-width': 3 }));
      g.appendChild(svgEl(doc, 'path', { d: 'M-11 -11L11 11M11 -11L-11 11', stroke: '#131827', 'stroke-width': 6, 'stroke-linecap': 'round' }));
      g.appendChild(svgEl(doc, 'path', { d: 'M-11 -11L11 11M11 -11L-11 11', stroke: '#FFF0BE', 'stroke-width': 3, 'stroke-linecap': 'round' }));
      svg.appendChild(g);
    }
  } else if (snuffed) {
    svg.dataset['cause'] = 'snuffed';
    const r = cellRect(snuffed.pos.r, snuffed.pos.c);
    svg.appendChild(svgEl(doc, 'rect', { class: 'cause-dark', x: r.x + 2, y: r.y + 2, width: r.w - 4, height: r.h - 4, rx: 3, fill: '#131827', 'fill-opacity': 0.85 }));
  }
  return svg;
}

/** The six Visitor_Layers, in paint order. */
export const VISITOR_LAYERS = ['lamp-pool', 'gate', 'shoes', 'coat', 'glass-print', 'handle'] as const;
export type VisitorLayerName = (typeof VISITOR_LAYERS)[number];

export interface ScenePart {
  mount(ctx: ControllerContext): void;
  render(run: RunState, ctx: ControllerContext): void;
  readonly el: HTMLElement;
  /** The pose currently shown, or null before the first render. */
  shownPose(): VisitorPose | null;
  /**
   * Effects entry point for the controller's `onEvents`. On `escaped` it plays the escape performance and holds
   * the result block back until it ends (Requirements 12.1 to 12.3, 12.6). Other events are ignored.
   */
  onEvents(events: readonly GameEvent[], run: RunState): void;
  /**
   * Called by the controller after the state is saved and before it renders the new run. A Costly_Action starts the
   * Knock sequence: the scene holds the previous pose and Door_Marks, shows the cause, plays one knock cue, then reveals.
   * Any later Gesture jumps the scene to the current pose; the earlier cause display keeps its own timer (Requirement 11.9).
   */
  begin(events: readonly GameEvent[], prev: RunState, run: RunState): void;
  /** The run the Door_Marks should show: the previous record while a Knock sequence is holding, else `run`. */
  display(run: RunState): RunState;
  /** True while a Knock sequence is holding the previous pose and marks. */
  holding(): boolean;
  /** True while the escape performance is playing. */
  performing(): boolean;
  /** Skip the performance: final still pose and result at once. */
  skip(): void;
}

export interface SceneOptions {
  /** Reduced_Motion check. Defaults to the `prefers-reduced-motion` media query. */
  reducedMotion?: () => boolean;
  holdMs?: number;
  /** Cause display length, clamped to 600 to 1200 ms. */
  causeMs?: number;
  /** Sound hook: the deadbolt cue plays as the bolt slides, the handlePress cue as the handle depresses (never under Reduced_Motion). */
  cue?: (cue: PorchCue) => void;
}

export function createScene(opts: SceneOptions = {}): ScenePart {
  let ctxRef: ControllerContext | null = null;
  let perf: PerformanceControl | null = null;
  let skipBtn: HTMLButtonElement | null = null;
  const reduced = (): boolean =>
    opts.reducedMotion ? opts.reducedMotion() : typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hold = Math.min(1500, Math.max(800, opts.holdMs ?? HOLD_MS));
  let el: HTMLElement | null = null;
  let shown: VisitorPose | null = null;
  const causeMs = Math.min(1200, Math.max(600, opts.causeMs ?? CAUSE_MS));
  interface Hold {
    record: AttemptRecord;
    anyCandle: boolean;
    n: 1 | 2 | 3;
    cuePlayed: boolean;
    timers: Array<ReturnType<typeof setTimeout>>;
  }
  let kh: Hold | null = null;
  /** The outcome the running performance belongs to; a run that no longer has it stops the performance. */
  let perfOutcome: 'escaped' | 'lost' | null = null;
  /** True from the third Knock until the loss performance starts (or is skipped to its final state). */
  let lossQueued = false;
  let dark: { svg: SVGSVGElement; floors: SVGElement[][] } | null = null;
  let caption: HTMLElement | null = null;
  const removeDark = (): void => {
    dark?.svg.remove();
    dark = null;
  };
  /** One overlay rect per Window, grouped by floor (top first). Windows in a floor go dark together. */
  const ensureDark = (): { svg: SVGSVGElement; floors: SVGElement[][] } | null => {
    if (dark) return dark;
    if (!ctxRef) return null;
    const doc = ctxRef.house.ownerDocument;
    const svg = doc.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
    svg.setAttribute('class', 'lost-dark');
    svg.setAttribute('viewBox', `0 0 ${ART.W} ${ART.H}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const floors: SVGElement[][] = [];
    const b = ctxRef.board;
    for (let r = 0; r < b.rows; r++) {
      const row: SVGElement[] = [];
      for (let c = 0; c < b.cols; c++) {
        if (b.cells[r]![c]!.kind !== 'window') continue;
        const q = cellRect(r, c);
        const rect = svgEl(doc, 'rect', { class: 'lost-dark-win', x: q.x + 2, y: q.y + 2, width: q.w - 4, height: q.h - 4, rx: 3, 'data-r': r });
        svg.appendChild(rect);
        row.push(rect);
      }
      if (row.length > 0) floors.push(row);
    }
    ctxRef.house.appendChild(svg);
    dark = { svg, floors };
    return dark;
  };
  const setDark = (upTo: number): void => {
    const d = ensureDark();
    d?.floors.forEach((f, i) => f.forEach((w) => (i < upTo ? w.setAttribute('data-on', '') : w.removeAttribute('data-on'))));
  };
  /** The lost, non-practice final still state: every Window dark (Requirement 11.10). */
  const showLostFinal = (): void => setDark(Number.MAX_SAFE_INTEGER);
  /** End the Knock sequence: cue (if still owed), then show the current pose and Door_Marks. */
  const settle = (refresh: boolean): void => {
    const h = kh;
    if (!h) return;
    kh = null;
    h.timers.forEach(clearTimeout);
    if (!h.cuePlayed) opts.cue?.(h.n === 1 ? 'knock1' : h.n === 2 ? 'knock2' : 'knock3');
    if (refresh) ctxRef?.refreshReveal();
    const now = ctxRef?.getRun().record;
    if (now && now.outcome === 'playing' && now.attempt !== h.record.attempt && now.attempt > 1) {
      ctxRef?.announce(now.attempt === 2 ? 'Attempt 2 of 3. The gate is open.' : 'Attempt 3 of 3. A handprint is on the glass.');
    }
    if (lossQueued) startLoss();
  };
  /** The loss performance: handle turns, floors darken top-down, caption, then the result. */
  const startLoss = (): void => {
    const ctx = ctxRef;
    if (!ctx || !el) return;
    lossQueued = false;
    if (perf && !perf.isDone()) return;
    const scene = el;
    const host = ctx.mounts.result;
    const doc = host.ownerDocument;
    host.hidden = true;
    host.dataset['pending'] = '';
    setDark(0);
    perfOutcome = 'lost';
    const end = (): void => {
      delete scene.dataset['perf'];
      if (ctx.getRun().record.outcome === 'lost' && !ctx.getRun().practice) showLostFinal();
      else removeDark();
      caption?.remove();
      caption = null;
      host.hidden = false;
      delete host.dataset['pending'];
      skipBtn?.remove();
      skipBtn = null;
      perfOutcome = null;
    };
    if (!reduced()) {
      skipBtn = doc.createElement('button');
      skipBtn.type = 'button';
      skipBtn.className = 'perf-skip';
      skipBtn.textContent = SKIP_LABEL;
      skipBtn.addEventListener('click', () => perf?.skip());
      host.parentElement?.insertBefore(skipBtn, host);
    }
    const floors = ensureDark()?.floors.length ?? 0;
    const steps = [
      { enter: () => { scene.dataset['perf'] = 'turn'; opts.cue?.('handleTurn'); }, ms: TURN_MS },
      ...Array.from({ length: floors }, (_, i) => ({ enter: () => { scene.dataset['perf'] = 'dark'; setDark(i + 1); }, ms: FLOOR_MS })),
      {
        enter: () => {
          scene.dataset['perf'] = 'caption';
          caption = doc.createElement('p');
          caption.className = 'perf-caption';
          caption.setAttribute('role', 'status');
          caption.textContent = LOSS_CAPTION;
          host.parentElement?.insertBefore(caption, host);
        },
        ms: LOSS_CAPTION_MS,
      },
    ];
    perf = runPerformance(steps, { reducedMotion: reduced(), onFinal: showLostFinal, onDone: end });
  };
  const make = (doc: Document): HTMLElement => {
    const d = doc.createElement('div');
    d.className = 'street-scene';
    d.setAttribute('aria-hidden', 'true');
    for (const name of VISITOR_LAYERS) {
      const l = doc.createElement('div');
      l.className = `visitor-layer vl-${name}`;
      l.dataset['layer'] = name;
      d.appendChild(l);
    }
    // The deadbolt is not a Visitor_Layer: it is thrown in pose-locked-out and moves only during the performance.
    const bolt = doc.createElement('div');
    bolt.className = 'door-bolt';
    d.appendChild(bolt);
    return d;
  };
  return {
    get el(): HTMLElement {
      if (!el) el = make(document);
      return el;
    },
    mount(ctx) {
      ctxRef = ctx;
      if (!el) el = make(ctx.house.ownerDocument);
      if (el.parentElement !== ctx.house) ctx.house.insertBefore(el, ctx.house.firstChild);
    },
    render(run) {
      if (!el) return;
      if (perf && !perf.isDone() && (run.record.outcome !== perfOutcome || run.practice)) perf.stop();
      // Lost, not practice: the final still state is every Window dark. A reload shows it at once.
      if (run.record.outcome === 'lost' && !run.practice) {
        if (!kh && !lossQueued && !(perf && !perf.isDone())) showLostFinal();
      } else if (dark && !(perf && !perf.isDone())) removeDark();
      const pose = kh ? visitorPose(kh.record, kh.anyCandle) : visitorPose(run.record, run.candles.size > 0);
      if (pose === shown) return;
      // The first pose (initial load or reload) is shown at once, with no transition from an earlier state.
      const first = shown === null;
      if (first) el.dataset['instant'] = '';
      el.dataset['pose'] = pose;
      shown = pose;
      if (first) {
        void el.offsetWidth; // flush styles so the pose applies before transitions come back
        delete el.dataset['instant'];
      }
    },
    shownPose: () => shown,
    holding: () => kh !== null,
    display: (run) => (kh ? { ...run, record: kh.record } : run),
    begin(events, prev, run) {
      if (!el || !ctxRef) return;
      settle(false); // a Gesture during a sequence jumps to the current pose; earlier cause displays keep their own timers
      const knock = events.find((e): e is Extract<GameEvent, { t: 'knock' }> => e.t === 'knock');
      if (!knock || run.practice) return;
      if (events.some((e) => e.t === 'lost')) lossQueued = true;
      const doc = ctxRef.house.ownerDocument;
      const cause = buildCauseDisplay(doc, events);
      const rej = events.find((e): e is Extract<GameEvent, { t: 'rejected' }> => e.t === 'rejected');
      if (rej) {
        const at = (p: { r: number; c: number }): string => `row ${p.r + 1}, column ${p.c + 1}`;
        const parts = [
          ...rej.sightlines.map((l) => `Candles at ${at(l.a)} and ${at(l.b)} see each other.`),
          ...rej.overfilled.map((p) => `The plate at ${at(p)} has too many candles beside it.`),
        ];
        if (parts.length > 0) ctxRef.announce(parts.join(' '));
      }
      if (cause) {
        ctxRef.house.appendChild(cause);
        setTimeout(() => cause.remove(), causeMs); // its own timer: a later Gesture never cuts it short
      }
      const h: Hold = { record: prev.record, anyCandle: prev.candles.size > 0, n: knock.n, cuePlayed: false, timers: [] };
      kh = h;
      h.timers.push(
        setTimeout(() => {
          h.cuePlayed = true;
          opts.cue?.(h.n === 1 ? 'knock1' : h.n === 2 ? 'knock2' : 'knock3');
          h.timers.push(setTimeout(() => kh === h && settle(true), KNOCK_BEAT_MS));
        }, causeMs),
      );
    },
    performing: () => perf !== null && !perf.isDone(),
    skip: () => perf?.skip(),
    onEvents(events, run) {
      if (el && ctxRef && !run.practice && run.record.outcome === 'lost' && events.some((e) => e.t === 'lost')) {
        // Hold the result back until the loss performance ends (Requirement 11.5). The third Knock plays first.
        const host = ctxRef.mounts.result;
        host.hidden = true;
        host.dataset['pending'] = '';
        lossQueued = true;
        if (!kh) startLoss();
        return;
      }
      if (!el || !ctxRef || run.practice || run.record.outcome !== 'escaped') return;
      if (!events.some((e) => e.t === 'escaped')) return;
      if (perf && !perf.isDone()) return;
      const ctx = ctxRef;
      const scene = el;
      const host = ctx.mounts.result;
      const doc = host.ownerDocument;
      // The result waits for the performance; the solved House stays visible (Requirement 12.4).
      host.hidden = true;
      host.dataset['pending'] = '';
      const end = (): void => {
        delete scene.dataset['perf'];
        host.hidden = false;
        delete host.dataset['pending'];
        skipBtn?.remove();
        skipBtn = null;
        perfOutcome = null;
      };
      if (!reduced()) {
        skipBtn = doc.createElement('button');
        skipBtn.type = 'button';
        skipBtn.className = 'perf-skip';
        skipBtn.textContent = SKIP_LABEL;
        skipBtn.addEventListener('click', () => perf?.skip());
        host.parentElement?.insertBefore(skipBtn, host);
      }
      perfOutcome = 'escaped';
      perf = runPerformance(
        [
          { enter: () => { scene.dataset['perf'] = 'start'; void scene.offsetWidth; scene.dataset['perf'] = 'bolt'; opts.cue?.('deadbolt'); }, ms: BOLT_MS },
          { enter: () => { scene.dataset['perf'] = 'hold'; }, ms: hold },
          { enter: () => { scene.dataset['perf'] = 'handle'; opts.cue?.('handlePress'); }, ms: HANDLE_MS },
        ],
        { reducedMotion: reduced(), onDone: end },
      );
    },
  };
}
