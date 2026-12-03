import type { GestureEvent, GestureState } from '../types';

export type { GestureEvent, GestureState };

export const INITIAL_GESTURE: GestureState = {
  activePointerId: null,
  lastX: 0,
  lastY: 0,
  dragging: false,
};

/**
 * Pure pointer reducer. One active pointer at a time; a `down` while a pointer
 * is active is ignored. `up`, `cancel` and `leave` of the active pointer end the
 * drag and keep the last reported position. Events for other pointers are ignored.
 */
export function reduceGesture(state: GestureState, event: GestureEvent): GestureState {
  switch (event.type) {
    case 'down':
      if (state.activePointerId !== null) return state;
      return { activePointerId: event.pointerId, lastX: event.x, lastY: event.y, dragging: true };
    case 'move':
      if (state.activePointerId !== event.pointerId) return state;
      return { ...state, lastX: event.x, lastY: event.y };
    case 'up':
    case 'cancel':
    case 'leave':
      if (state.activePointerId !== event.pointerId) return state;
      return { activePointerId: null, lastX: state.lastX, lastY: state.lastY, dragging: false };
  }
}

/** Fold same-frame events strictly in arrival order. */
export function foldGestures(state: GestureState, events: readonly GestureEvent[]): GestureState {
  return events.reduce(reduceGesture, state);
}
