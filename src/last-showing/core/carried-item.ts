// Single-slot carried-item reducer. Pure: no three, no DOM.
import type { CarrySlots, Place } from '../types';

export type ItemKind = 'ticket' | 'reel';

export const EMPTY_CARRY: CarrySlots = { carried: null, ticketRestPlace: null, reelRestPlace: null };

function withRest(state: CarrySlots, kind: ItemKind, place: Place | null): CarrySlots {
  return kind === 'ticket' ? { ...state, ticketRestPlace: place } : { ...state, reelRestPlace: place };
}

/**
 * Pick up `kind` from `atPlace`. At most one item is carried.
 * - Empty hand: carry it; remember `atPlace` as its last resting place.
 * - Already carrying `kind`: no-op.
 * - Carrying the other item: that item returns to its last resting place (it stays
 *   recorded there, or at `atPlace` if none was recorded) and the new item is picked
 *   up on the same call.
 */
export function pickUp(state: CarrySlots, kind: ItemKind, atPlace: Place): CarrySlots {
  const current = state.carried;
  if (current !== null && current.kind === kind) return state;

  let next = state;
  if (current !== null) {
    const rest = current.kind === 'ticket' ? state.ticketRestPlace : state.reelRestPlace;
    next = withRest(next, current.kind, rest ?? atPlace);
  }
  next = withRest(next, kind, atPlace);
  return { ...next, carried: { kind } };
}

/** The Spindle accepts only a carried Reel. */
export function spindleAccepts(state: CarrySlots): boolean {
  return state.carried !== null && state.carried.kind === 'reel';
}

/** Seat the carried Reel on the Spindle (hand empties); anything else is a no-op. */
export function seatOnSpindle(state: CarrySlots): CarrySlots {
  return spindleAccepts(state) ? { ...state, carried: null } : state;
}
