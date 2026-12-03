// Pure pointer classifier, design B2. Uses event timestamps, never timers.

export const TAP_MAX_PATH = 10;
export const DRAG_MIN_DISPLACEMENT = 10;

export type Target =
  | { kind: 'body'; index: number }
  | { kind: 'grip'; index: number }
  | { kind: 'none' };

export interface PointerEvt {
  type: 'down' | 'move' | 'up' | 'cancel';
  pointerId: number;
  t: number;
  x: number;
  y: number;
  /** Hit-tested target under the pointer (used on `down`). */
  target: Target;
  /** Drop index under the pointer, or null when outside the strip rect. */
  dropIndex: number | null;
}

export interface EscapeEvt { type: 'escape' }
export type MachineEvent = PointerEvt | EscapeEvt;

interface Origin { t0: number; x0: number; y0: number; lastX: number; lastY: number; path: number }
export type PointerState =
  | ({ kind: 'bodyDown'; index: number } & Origin)
  | ({ kind: 'gripDown'; index: number } & Origin)
  | { kind: 'dragging'; index: number; hover: number | null }
  | { kind: 'ignored' };

export interface MachineState { pointers: Readonly<Record<number, PointerState>> }

export type Effect =
  | { type: 'preview'; index: number }
  | { type: 'beginDrag'; index: number }
  | { type: 'dragHover'; index: number | null }
  | { type: 'commitDrag'; from: number; to: number }
  | { type: 'cancelDrag' };

export const initialState: MachineState = { pointers: {} };

export interface Result { state: MachineState; effects: Effect[] }

function setPointer(s: MachineState, id: number, p: PointerState | null): MachineState {
  const pointers = { ...s.pointers };
  if (p === null) delete pointers[id]; else pointers[id] = p;
  return { pointers };
}

function isDragging(s: MachineState): boolean {
  return Object.values(s.pointers).some((p) => p.kind === 'dragging');
}

export function reduce(state: MachineState, e: MachineEvent): Result {
  if (e.type === 'escape') {
    const entry = Object.entries(state.pointers).find(([, p]) => p.kind === 'dragging');
    if (!entry) return { state, effects: [] };
    return { state: setPointer(state, Number(entry[0]), null), effects: [{ type: 'cancelDrag' }] };
  }

  const cur = state.pointers[e.pointerId];

  if (e.type === 'down') {
    if (cur) return { state, effects: [] };
    const o: Origin = { t0: e.t, x0: e.x, y0: e.y, lastX: e.x, lastY: e.y, path: 0 };
    if (e.target.kind === 'body') {
      return { state: setPointer(state, e.pointerId, { kind: 'bodyDown', index: e.target.index, ...o }), effects: [] };
    }
    // A second pointer cannot start a drag while one is already dragging.
    if (e.target.kind === 'grip' && !isDragging(state)) {
      return { state: setPointer(state, e.pointerId, { kind: 'gripDown', index: e.target.index, ...o }), effects: [] };
    }
    return { state, effects: [] };
  }

  if (!cur) return { state, effects: [] };

  if (e.type === 'cancel') {
    const effects: Effect[] = cur.kind === 'dragging' ? [{ type: 'cancelDrag' }] : [];
    return { state: setPointer(state, e.pointerId, null), effects };
  }

  switch (cur.kind) {
    case 'bodyDown': {
      const path = cur.path + Math.hypot(e.x - cur.lastX, e.y - cur.lastY);
      if (e.type === 'move') {
        if (path > TAP_MAX_PATH) return { state: setPointer(state, e.pointerId, { kind: 'ignored' }), effects: [] };
        return { state: setPointer(state, e.pointerId, { ...cur, path, lastX: e.x, lastY: e.y }), effects: [] };
      }
      // up: a slower release with the same path also previews (Preview never changes the Cut).
      const effects: Effect[] = path <= TAP_MAX_PATH ? [{ type: 'preview', index: cur.index }] : [];
      return { state: setPointer(state, e.pointerId, null), effects };
    }
    case 'gripDown': {
      if (e.type === 'up') return { state: setPointer(state, e.pointerId, null), effects: [] };
      const path = cur.path + Math.hypot(e.x - cur.lastX, e.y - cur.lastY);
      const disp = Math.hypot(e.x - cur.x0, e.y - cur.y0);
      if (disp >= DRAG_MIN_DISPLACEMENT) {
        return {
          state: setPointer(state, e.pointerId, { kind: 'dragging', index: cur.index, hover: e.dropIndex }),
          effects: [{ type: 'beginDrag', index: cur.index }],
        };
      }
      return { state: setPointer(state, e.pointerId, { ...cur, path, lastX: e.x, lastY: e.y }), effects: [] };
    }
    case 'dragging': {
      if (e.type === 'move') {
        if (e.dropIndex === cur.hover) return { state, effects: [] };
        return {
          state: setPointer(state, e.pointerId, { ...cur, hover: e.dropIndex }),
          effects: [{ type: 'dragHover', index: e.dropIndex }],
        };
      }
      const to = e.dropIndex;
      const effects: Effect[] = to === null
        ? [{ type: 'cancelDrag' }]
        : [{ type: 'commitDrag', from: cur.index, to }];
      return { state: setPointer(state, e.pointerId, null), effects };
    }
    case 'ignored':
      return e.type === 'up' ? { state: setPointer(state, e.pointerId, null), effects: [] } : { state, effects: [] };
  }
}
