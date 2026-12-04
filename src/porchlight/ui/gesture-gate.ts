// Gesture de-bounce: folds one physical gesture into at most one Action (Requirements 6.12, 6.13).
// Pure of the DOM: takes minimal event shapes and an injectable clock so it can be tested directly.
import type { Action } from '../core/run';

export interface PointerLike {
  target: unknown;
  pointerId?: number;
  timeStamp?: number;
}
export interface ClickLike {
  target: unknown;
  timeStamp?: number;
}
export interface KeyLike {
  repeat?: boolean;
  timeStamp?: number;
}

export interface GestureGateOptions {
  /** Post-Knock guard in ms (Requirement 6.13). */
  guardMs?: number;
  /** How long after a pointerdown a click on the same target counts as its synthesized twin. */
  foldMs?: number;
  /** Clock used when an event carries no timeStamp. */
  now?: () => number;
}

/** Actions that can spend an attempt. Pencil and startPractice are free and never guarded. */
export function isCostly(a: Action): boolean {
  return a.t === 'place' || a.t === 'snuff';
}

export function makeGestureGate(dispatch: (a: Action) => void, opts: GestureGateOptions = {}) {
  const guardMs = opts.guardMs ?? 300;
  const foldMs = opts.foldMs ?? 1000;
  const clock = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const at = (e?: { timeStamp?: number }) => e?.timeStamp ?? clock();

  let lastKnockAt = -Infinity;
  let pendingTarget: unknown = null;
  let pendingAt = -Infinity;

  function guard(t: number): boolean {
    return t - lastKnockAt < guardMs;
  }

  function emit(a: Action, t: number): boolean {
    if (isCostly(a) && guard(t)) return false;
    dispatch(a);
    return true;
  }

  return {
    onPointerDown(e: PointerLike, toAction: () => Action): boolean {
      const t = at(e);
      pendingTarget = e.target;
      pendingAt = t;
      return emit(toAction(), t);
    },
    /** A click that follows a pointerdown on the same target is swallowed once. Keyboard-origin clicks pass through. */
    onClick(e: ClickLike, toAction: () => Action): boolean {
      const t = at(e);
      if (pendingTarget !== null && pendingTarget === e.target && t - pendingAt <= foldMs) {
        pendingTarget = null;
        return false;
      }
      pendingTarget = null;
      return emit(toAction(), t);
    },
    onKey(e: KeyLike, toAction: () => Action): boolean {
      if (e.repeat) return false;
      return emit(toAction(), at(e));
    },
    /** Record the time of a `knock` GameEvent. */
    noteKnock(t: number): void {
      lastKnockAt = t;
    },
    /** True while a new Costly_Action would be refused. */
    guard,
  };
}

export type GestureGate = ReturnType<typeof makeGestureGate>;
