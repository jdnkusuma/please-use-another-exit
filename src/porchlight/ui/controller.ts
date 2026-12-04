// Shared input path (Requirements 1.11, 5.1, 6.9 to 6.13, 13.13).
// The only code that turns Window clicks, pointer events and keys into Actions: every gesture goes
// through gesture-gate.ts, then core/run.ts `step`. The same controller serves the Reference_Board,
// Recovery_Board and daily routes; they differ only in the board, boardId and hooks passed in.
//
// Order after every accepted Action: (1) the new RunState becomes current, (2) `onChange` runs
// (the save hook, Requirement 6.14), (3) the view is rendered, (4) `onEvents` receives the GameEvents
// so effects play only after the state is saved.
//
// Pencil, Snuff and Result are attached with `use()` and mount into the slots in `ctx.mounts`, so
// tasks 7.2 to 7.4 add their modules without editing this file.
import type { Board } from '../core/board';
import { computeState, posKey, toggle, type Pos } from '../core/engine';
import { derivePlates, progress, type Phase, type PlateState } from '../core/plates';
import { step, type Action, type GameEvent, type RunState } from '../core/run';
import { cellRect, ART } from './art';
import { makeGestureGate, type GestureGate } from './gesture-gate';
import type { DoorMarksPart } from './door-marks';
import { createInspector, type Inspector } from './inspect';
import { renderPlates } from './plate-view';
import { createReadout, type ReadoutView } from './readout';
import type { ScenePart } from './scene';
import { mountView, type View } from './view';

/** How long a rejected Window ignores further Gestures (contradiction display, 600 to 1200 ms). */
export const CONTRADICTION_MS = 900;

export type CloseReason = 'outside' | 'escape' | 'window' | 'plate' | 'state';
export type GestureKind = 'pointerdown' | 'click' | 'key';

export interface GestureInput {
  kind: GestureKind;
  target?: unknown;
  /** Key auto-repeat. */
  repeat?: boolean;
}

export interface ControllerMounts {
  /** Slot for the Pencil toggle. */
  pencil: HTMLElement;
  /** Layer over the House (same coordinates as the Window buttons) for the anchored Snuff_Confirmation. */
  snuff: HTMLElement;
  /** Slot for the result block. */
  result: HTMLElement;
}

export interface ControllerContext {
  root: HTMLElement;
  board: Board;
  boardId: string;
  house: HTMLElement;
  mounts: ControllerMounts;
  getRun(): RunState;
  /** Send an Action directly, with no gate. Free actions such as `startPractice` use this. */
  dispatch(a: Action): GameEvent[];
  /** Send an Action through the gesture gate as one gesture. The Snuff_Confirmation control uses this. */
  gesture(input: GestureInput, a: Action): boolean;
  windowEl(p: Pos): HTMLButtonElement | null;
  /** Re-render only the Door_Marks and the Street_Scene. The scene calls it when a Knock sequence reveals the new state. */
  refreshReveal(): void;
  /** Write to the polite live region. */
  announce(text: string): void;
  now(): number;
}

/** Pencil toggle (task 7.2). */
export interface PencilPart {
  mount?(ctx: ControllerContext): void;
  /** True while Pencil_Mode is on. */
  isOn(): boolean;
  render?(run: RunState, ctx: ControllerContext): void;
}

/** Anchored Snuff_Confirmation (task 7.3). */
export interface SnuffPart {
  mount?(ctx: ControllerContext): void;
  /** Open (or move) the confirmation on the burning Candle at `pos`. Free. */
  open(pos: Pos, via: 'pointer' | 'key'): void;
  /** Close with no cost. The controller calls it for a tap outside, Escape, another Window or a Plate. */
  close(reason: CloseReason): void;
  isOpen(): boolean;
  render?(run: RunState, ctx: ControllerContext): void;
}

/** Result block and practice (task 7.4). */
export interface ResultPart {
  mount?(ctx: ControllerContext): void;
  render(run: RunState, events: readonly GameEvent[], ctx: ControllerContext): void;
}

export interface ControllerParts {
  pencil?: PencilPart;
  snuff?: SnuffPart;
  result?: ResultPart;
  /** Door_Marks on the door hardware (task 8.1). Ignored for a Legacy_Run. */
  doorMarks?: DoorMarksPart;
  /** Street_Scene Visitor_Layers (task 8.5). Ignored for a Legacy_Run. */
  scene?: ScenePart;
}

export interface ControllerDeps {
  /** Element the House, readout and slots are mounted in. */
  root: HTMLElement;
  board: Board;
  boardId: string;
  /** Starting run (resume). Defaults to a fresh night. */
  initial?: Partial<Omit<RunState, 'boardId'>>;
  /** Called with every new RunState before its events play: the save hook (Requirement 6.14). */
  onChange?: (run: RunState, events: readonly GameEvent[], prev: RunState) => void;
  /** Receives the GameEvents of each Action, after `onChange`. Effects, audio and scene play from here. */
  onEvents?: (events: readonly GameEvent[], run: RunState, prev: RunState) => void;
  /**
   * Legacy_Run (Requirement 14.9): the finished spec's rules. A tap toggles a Candle, Conflicts are allowed,
   * there are no Knocks, no Snuff_Confirmation and no Door_Marks. `step` and the Judge are never called.
   */
  legacy?: boolean;
  /** Injected clock in ms. */
  now?: () => number;
  /** Post-Knock guard passed to the gesture gate. */
  guardMs?: number;
}

export interface Controller {
  readonly ctx: ControllerContext;
  readonly view: View;
  readonly readout: ReadoutView;
  readonly inspector: Inspector;
  readonly gate: GestureGate;
  getRun(): RunState;
  /** Attach Pencil, Snuff and Result modules. May be called once per part. */
  use(parts: ControllerParts): void;
  /** Replace the current run (resume) and render it without events. */
  setRun(run: RunState): void;
  /** Re-render from the current run. */
  render(): void;
  dispose(): void;
}

export function freshRun(boardId: string): RunState {
  return { boardId, candles: new Set(), marks: new Set(), record: { attempt: 1, outcome: 'playing' }, practice: false };
}

const isActive = (r: RunState): boolean => r.record.outcome === 'playing' || r.practice;

const percent = (cell: { x: number; y: number; w: number; h: number }) => ({
  left: `${(cell.x / ART.W) * 100}%`,
  top: `${(cell.y / ART.H) * 100}%`,
  width: `${(cell.w / ART.W) * 100}%`,
  height: `${(cell.h / ART.H) * 100}%`,
});

export function createController(deps: ControllerDeps): Controller {
  const { root, board, boardId } = deps;
  const clock = deps.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  let run: RunState = { ...freshRun(boardId), ...deps.initial, boardId };
  let parts: ControllerParts = {};
  let phase: Phase = 'building';
  const plateByKey = new Map<string, PlateState>();
  const plateButtons = new Map<string, HTMLButtonElement>();
  let plateDown = false;
  /** Windows that ignore Gestures while their contradiction display is visible (Requirement 6.11). */
  const lockedUntil = new Map<string, number>();
  /** Where the Action now passing through the gate came from. Set and read synchronously. */
  let source: 'window' | 'part' = 'window';
  let keyRepeat = false;
  let tracking = true;

  // --- DOM -----------------------------------------------------------------------------------
  const view = mountView(root, board, run.candles, () => {
    /* All input is handled below, through the gesture gate. */
  });
  const house = view.house;
  const layer = house.querySelector<HTMLElement>('.hit-layer')!;
  const readout = createReadout(root.ownerDocument);
  root.appendChild(readout.root);
  const mounts: ControllerMounts = {
    pencil: Object.assign(root.ownerDocument.createElement('div'), { className: 'pencil-slot' }),
    snuff: layer,
    result: Object.assign(root.ownerDocument.createElement('div'), { className: 'result-slot' }),
  };
  root.appendChild(mounts.pencil);
  root.appendChild(mounts.result);

  const windowEl = (p: Pos): HTMLButtonElement | null =>
    layer.querySelector<HTMLButtonElement>(`.win-btn[data-r="${p.r}"][data-c="${p.c}"]`);

  const inspector = createInspector({
    windowEl,
    caption: readout.captionSlot,
    live: readout.live,
    getPlate: (k) => plateByKey.get(k),
    getPhase: () => phase,
  });

  // --- dispatch ------------------------------------------------------------------------------
  const posOf = (a: Action): Pos | null => (a.t === 'startPractice' ? null : a.pos);

  /** Legacy_Run reducer: toggle a Candle, finish when the board is solved. Never spends an attempt. */
  function legacyStep(prev: RunState, a: Action): { run: RunState; events: GameEvent[] } {
    if (a.t === 'startPractice' || a.t === 'pencil' || prev.record.outcome !== 'playing') return { run: prev, events: [] };
    const candles = toggle(prev.candles, a.pos, board);
    if (candles.size === prev.candles.size && [...candles].every((k) => prev.candles.has(k))) return { run: prev, events: [] };
    const solved = computeState(board, candles).solved;
    const event: GameEvent = prev.candles.has(posKey(a.pos.r, a.pos.c)) ? { t: 'snuffed', pos: a.pos } : { t: 'placed', pos: a.pos };
    return { run: { ...prev, candles, record: { attempt: 1, outcome: solved ? 'escaped' : 'playing' } }, events: [event] };
  }

  function apply(a: Action): GameEvent[] {
    const prev = run;
    const out = deps.legacy ? legacyStep(prev, a) : step(prev, a, board);
    if (out.run === prev && out.events.length === 0) return [];
    run = out.run;
    const at = clock();
    for (const e of out.events) {
      if (e.t === 'knock') gate.noteKnock(at);
      if (e.t === 'rejected') lockedUntil.set(posKey(e.pos.r, e.pos.c), at + CONTRADICTION_MS);
    }
    // Save before anything plays (Requirement 6.14). A failing hook must not stop play.
    try {
      deps.onChange?.(run, out.events, prev);
    } catch {
      /* storage problems never block the game */
    }
    // The Knock sequence holds the previous pose and Door_Marks until the cause display and the cue are done (Requirement 11.1).
    if (!deps.legacy) parts.scene?.begin(out.events, prev, run);
    const origin = out.events.find((e) => e.t === 'placed' || e.t === 'snuffed');
    render(origin && 'pos' in origin ? origin.pos : undefined);
    parts.result?.render(run, out.events, ctx);
    deps.onEvents?.(out.events, run, prev);
    return out.events;
  }

  function render(origin?: Pos): void {
    view.update(run.candles, origin);
    const p = progress(board, run.candles);
    phase = p.phase;
    readout.update(board, run.candles);
    const plates = derivePlates(board, run.candles);
    plateByKey.clear();
    for (const pl of plates) plateByKey.set(pl.key, pl);
    const before = plateButtons.size;
    renderPlates(plateButtons, plates, { phase });
    if (plateButtons.size !== before) placePlates(plates);
    inspector.refresh();
    const d = root.dataset;
    d['attempt'] = String(run.record.attempt);
    d['outcome'] = run.record.outcome;
    d['practice'] = String(run.practice);
    d['phase'] = phase;
    if (isActive(run)) delete d['inert'];
    else d['inert'] = '';
    parts.pencil?.render?.(run, ctx);
    parts.snuff?.render?.(run, ctx);
    refreshReveal();
    // A Snuff_Confirmation never outlives the state it was opened in.
    if (!isActive(run) && parts.snuff?.isOpen()) parts.snuff.close('state');
  }

  function refreshReveal(): void {
    parts.doorMarks?.render(parts.scene?.display(run) ?? run, ctx);
    parts.scene?.render(run, ctx);
  }

  function placePlates(plates: readonly PlateState[]): void {
    for (const pl of plates) {
      const btn = plateButtons.get(pl.key)!;
      if (btn.parentElement === layer) continue;
      const s = percent(cellRect(pl.pos.r, pl.pos.c));
      Object.assign(btn.style, { position: 'absolute', pointerEvents: 'auto', ...s });
      btn.addEventListener('pointerdown', () => {
        inspector.clear(); // a Gesture on another control ends an inspection
        plateDown = true; // the House layer's pointerdown must not clear the live region again
        parts.snuff?.close('plate'); // tapping a Plate closes a Snuff_Confirmation for free (Requirement 4.11)
      });
      btn.addEventListener('click', () => {
        parts.snuff?.close('plate');
        inspector.activate(pl.key);
      });
      btn.addEventListener('focus', () => inspector.focus(pl.key));
      btn.addEventListener('blur', () => {
        if (inspector.current() === pl.key) inspector.clear();
      });
      layer.appendChild(btn);
    }
  }

  // --- gestures ------------------------------------------------------------------------------
  const gate = makeGestureGate((a) => route(a), { now: clock, ...(deps.guardMs !== undefined ? { guardMs: deps.guardMs } : {}) });

  /** What the gate hands over. A Window tap on a burning Candle in a Scored_Night only opens the confirmation. */
  function route(a: Action): void {
    const pos = posOf(a);
    if (pos) {
      const until = lockedUntil.get(posKey(pos.r, pos.c));
      if (until !== undefined) {
        if (clock() < until) return;
        lockedUntil.delete(posKey(pos.r, pos.c));
      }
    }
    if (!deps.legacy && source === 'window' && a.t === 'snuff' && !run.practice) {
      if (isActive(run) && parts.snuff) parts.snuff.open(a.pos, lastVia);
      return;
    }
    apply(a);
  }

  let lastVia: 'pointer' | 'key' = 'pointer';

  /** The Action a tap on the Window at `p` stands for, or null when input is inert. */
  function actionFor(p: Pos): Action | null {
    if (!isActive(run)) return null;
    if (run.candles.has(posKey(p.r, p.c))) return { t: 'snuff', pos: p };
    if (parts.pencil?.isOn()) return { t: 'pencil', pos: p };
    return { t: 'place', pos: p };
  }

  function send(input: GestureInput, toAction: () => Action | null, from: 'window' | 'part'): boolean {
    const a = toAction();
    if (!a) return false; // inert input: nothing to send, nothing spent
    source = from;
    const ev = { target: input.target };
    let sent: boolean;
    if (input.kind === 'pointerdown') sent = gate.onPointerDown(ev, () => a);
    else if (input.kind === 'click') sent = gate.onClick(ev, () => a);
    else sent = gate.onKey({ repeat: input.repeat === true }, () => a);
    source = 'window';
    return sent;
  }

  const posFromEvent = (e: Event): { btn: HTMLButtonElement; pos: Pos } | null => {
    const btn = (e.target as Element | null)?.closest?.<HTMLButtonElement>('.win-btn');
    if (!btn || !layer.contains(btn)) return null;
    return { btn, pos: { r: Number(btn.dataset['r']), c: Number(btn.dataset['c']) } };
  };

  const onPointerDown = (e: Event): void => {
    const pe = e as PointerEvent;
    if (plateDown) plateDown = false;
    else inspector.clear(); // a Gesture on another control ends an inspection
    const hit = posFromEvent(e);
    if (!hit) return;
    if (pe.button !== undefined && pe.button !== 0) return;
    if (parts.snuff?.isOpen() && !run.candles.has(posKey(hit.pos.r, hit.pos.c))) parts.snuff.close('window');
    lastVia = 'pointer';
    send({ kind: 'pointerdown', target: hit.btn }, () => actionFor(hit.pos), 'window');
  };

  const onClick = (e: Event): void => {
    const hit = posFromEvent(e);
    if (!hit) return;
    const detail = (e as MouseEvent).detail;
    if (parts.snuff?.isOpen() && !run.candles.has(posKey(hit.pos.r, hit.pos.c))) parts.snuff.close('window');
    if (detail === 0) {
      // Keyboard or assistive-technology activation. Held keys repeat the click; repeats are one Gesture.
      lastVia = 'key';
      send({ kind: 'key', repeat: keyRepeat }, () => actionFor(hit.pos), 'window');
    } else {
      lastVia = 'pointer';
      send({ kind: 'click', target: hit.btn }, () => actionFor(hit.pos), 'window');
    }
  };

  const onKeyDown = (e: Event): void => {
    const ke = e as KeyboardEvent;
    if (ke.key === 'Enter' || ke.key === ' ') keyRepeat = ke.repeat;
    if (ke.key === 'Escape') {
      inspector.clear();
      parts.snuff?.close('escape');
    }
  };
  const onKeyUp = (): void => {
    keyRepeat = false;
  };
  const onDocPointerDown = (e: Event): void => {
    // Tapping outside the House closes a Snuff_Confirmation for free.
    const t = e.target as Node | null;
    if (!parts.snuff?.isOpen()) return;
    if (t && house.contains(t)) return;
    if (t instanceof Element && t.closest('[data-snuff-control]')) return;
    parts.snuff.close('outside');
  };

  layer.addEventListener('pointerdown', onPointerDown);
  layer.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', onKeyUp);
  root.ownerDocument.addEventListener('pointerdown', onDocPointerDown);

  // --- public --------------------------------------------------------------------------------
  const ctx: ControllerContext = {
    root,
    board,
    boardId,
    house,
    mounts,
    getRun: () => run,
    dispatch: (a) => apply(a),
    gesture: (input, a) => send(input, () => a, 'part'),
    windowEl,
    refreshReveal,
    announce: (text) => readout.announce(text),
    now: clock,
  };

  const controller: Controller = {
    ctx,
    view,
    readout,
    inspector,
    gate,
    getRun: () => run,
    use(p) {
      parts = { ...parts, ...p };
      if (deps.legacy) {
        // a Legacy_Run has no Door_Marks (Requirement 14.9) and no Visitor_Layers
        delete parts.doorMarks;
        delete parts.scene;
      }
      p.pencil?.mount?.(ctx);
      p.snuff?.mount?.(ctx);
      p.result?.mount?.(ctx);
      if (!deps.legacy) {
        p.doorMarks?.mount(ctx);
        p.scene?.mount(ctx);
      }
      render();
      p.result?.render(run, [], ctx);
    },
    setRun(next) {
      run = { ...next, boardId };
      render();
      parts.result?.render(run, [], ctx);
    },
    render: () => render(),
    dispose() {
      if (!tracking) return;
      tracking = false;
      layer.removeEventListener('pointerdown', onPointerDown);
      layer.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
      root.ownerDocument.removeEventListener('pointerdown', onDocPointerDown);
    },
  };

  render();
  return controller;
}
