import type { BenchState, CaseDefinition, FrameId } from '../types';
import { evaluateCut } from '../core/case-evaluator';
import { popHistory, pushHistory } from '../core/cut-history';
import { buildFeedback } from '../core/feedback';
import { moveFrame } from '../core/move-frame';

/** BenchState plus view-only bench data owned by the controller. */
export interface BenchControllerState extends BenchState {
  /** Slots cited by the last submission. An edit clears that submission’s feedback. */
  highlightedSlots: number[];
  /** Slot a drag is hovering over, or null. Never changes the Cut. */
  dragHover: number | null;
  /** Slot being dragged, or null. */
  dragFrom: number | null;
}

export interface BenchControllerOptions {
  mode?: BenchState['mode'];
  phase?: BenchState['phase'];
}

export interface BenchController {
  getState(): BenchControllerState;
  subscribe(listener: (state: BenchControllerState) => void): () => void;
  setPhase(phase: BenchState['phase']): void;
  /** Start a new case session: resets cut, selection, history, count and feedback. */
  newSession(caseDef: CaseDefinition, options?: BenchControllerOptions): void;
  preview(slot: number): void;
  previewFrame(frame: FrameId): void;
  beginDrag(from: number): void;
  dragHover(to: number | null): void;
  commitDrag(from: number, to: number): void;
  cancelDrag(): void;
  armMove(armed?: boolean): void;
  /** Slot tap: moves the Selected_Frame there when Move is armed, otherwise previews. */
  slotTap(slot: number): void;
  step(direction: -1 | 1): void;
  pickUp(slot: number): void;
  moveTo(to: number): void;
  drop(): void;
  cancelPickup(): void;
  undo(): void;
  pull(): void;
  completeReveal(): void;
  markDiscoveryFound(): void;
}

const inRange = (i: number, n: number): boolean => Number.isInteger(i) && i >= 0 && i < n;

function freshState(caseDef: CaseDefinition, o: BenchControllerOptions): BenchControllerState {
  const cut = caseDef.initialShuffle.slice();
  return {
    phase: o.phase ?? 'entry',
    caseId: caseDef.caseId,
    mode: o.mode ?? 'daily',
    cut,
    selected: cut[0] as FrameId,
    moveArmed: false,
    pickup: null,
    history: [],
    submittedCuts: 0,
    feedback: null,
    discoveryFound: false,
    highlightedSlots: [],
    dragHover: null,
    dragFrom: null,
  };
}

export function createBenchController(
  initialCase: CaseDefinition,
  options: BenchControllerOptions = {},
): BenchController {
  let caseDef = initialCase;
  let state = freshState(caseDef, options);
  const listeners = new Set<(s: BenchControllerState) => void>();

  const set = (patch: Partial<BenchControllerState>): void => {
    state = { ...state, ...patch };
    for (const l of [...listeners]) l(state);
  };
  const playing = (): boolean => state.phase === 'playing';

  /** Applies one committed move through moveFrame and records history. */
  function applyMove(from: number, to: number): void {
    const n = state.cut.length;
    if (from === to || !inRange(from, n) || !inRange(to, n)) return;
    const before = state.cut;
    const after = moveFrame(before, from, to);
    set({ cut: after, feedback: null, highlightedSlots: [], history: pushHistory(state.history, before, after) });
  }

  const selectedIndex = (): number => state.cut.indexOf(state.selected);

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    setPhase(phase) { set({ phase }); },
    newSession(next, o = {}) {
      caseDef = next;
      state = freshState(caseDef, { phase: 'playing', ...o });
      for (const l of [...listeners]) l(state);
    },
    preview(slot) {
      if (!inRange(slot, state.cut.length)) return;
      if (state.phase !== 'playing' && state.phase !== 'inspecting') return;
      set({ selected: state.cut[slot] as FrameId });
    },
    previewFrame(frame) {
      if (state.cut.indexOf(frame) === -1) return;
      if (state.phase !== 'playing' && state.phase !== 'inspecting') return;
      set({ selected: frame });
    },
    beginDrag(from) {
      if (!playing() || state.pickup || !inRange(from, state.cut.length)) return;
      set({ dragFrom: from, dragHover: from });
    },
    dragHover(to) {
      if (state.dragFrom === null) return;
      set({ dragHover: to });
    },
    commitDrag(from, to) {
      if (!playing() || state.pickup) return;
      set({ dragFrom: null, dragHover: null });
      applyMove(from, to);
    },
    cancelDrag() {
      if (state.dragFrom === null && state.dragHover === null) return;
      set({ dragFrom: null, dragHover: null });
    },
    armMove(armed) {
      if (!playing()) return;
      set({ moveArmed: armed ?? !state.moveArmed });
    },
    slotTap(slot) {
      if (!playing() || !inRange(slot, state.cut.length)) return;
      if (!state.moveArmed) { this.preview(slot); return; }
      set({ moveArmed: false });
      applyMove(selectedIndex(), slot);
    },
    step(direction) {
      if (!playing() || state.pickup) return;
      const from = selectedIndex();
      const to = from + direction;
      if (!inRange(to, state.cut.length)) return; // already at the end
      applyMove(from, to);
    },
    pickUp(slot) {
      if (!playing() || state.pickup || !inRange(slot, state.cut.length)) return;
      set({ pickup: { from: slot, cutAtPickup: state.cut.slice() }, selected: state.cut[slot] as FrameId });
    },
    moveTo(to) {
      const p = state.pickup;
      if (!p || !inRange(to, state.cut.length) || to === p.from) return;
      // Live move while held; history is recorded once on drop.
      set({ cut: moveFrame(state.cut, p.from, to), feedback:null, highlightedSlots:[], pickup: { ...p, from: to } });
    },
    drop() {
      const p = state.pickup;
      if (!p) return;
      set({ pickup: null, history: pushHistory(state.history, p.cutAtPickup, state.cut) });
    },
    cancelPickup() {
      const p = state.pickup;
      if (!p) return;
      set({ pickup: null, cut: p.cutAtPickup.slice() });
    },
    undo() {
      if (!playing() || state.pickup) return;
      const r = popHistory(state.history);
      if (r.cut === null) return;
      set({ cut: r.cut, feedback: null, highlightedSlots: [], history: r.history });
    },
    pull() {
      if (!playing() || state.pickup) return;
      const cut = state.cut.slice();
      const result = evaluateCut(cut, caseDef);
      const submittedCuts = state.submittedCuts + 1;
      if (result.correct) {
        set({ submittedCuts, feedback: null, highlightedSlots: [], phase: 'revealing', moveArmed: false });
        return;
      }
      const c = result.constraint;
      const cited = [c.before, c.after].sort((a, b) => cut.indexOf(a) - cut.indexOf(b)) as [FrameId, FrameId];
      set({
        submittedCuts,
        moveArmed: false,
        feedback: { constraintId: c.id, cited, text: buildFeedback(c, cut, caseDef) },
        highlightedSlots: cited.map((f) => cut.indexOf(f)),
      });
    },
    completeReveal() {
      if (state.phase === 'revealing') set({ phase: 'solved' });
    },
    markDiscoveryFound() { set({ discoveryFound: true }); },
  };
}
