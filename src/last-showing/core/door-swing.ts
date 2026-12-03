/**
 * Street_Door swing: hinge weight, Brick_Stop strike, small rebound, settle closed.
 * Pure function of (state, delta, latchReleased); no three, no DOM, no clocks.
 *
 * Angles are radians from closed (0). A push (`pushDoor`) gives the door a slow
 * initial angular velocity; while it moves outward it accelerates (hinge weight).
 * Locked: it strikes the Brick_Stop at `doorAngleLimit(false)`, rebounds with a
 * fraction of its speed and falls back closed. Released: it swings fully open
 * with no strike and stays open (Req 5.2, 5.11, 5.12, 12.6, 17.2).
 */

import type { DoorState } from '../types';

/** Free-edge width of the door from the hinge, in millimetres. */
export const DOOR_WIDTH_MM = 900;
/** Door_Gap reached at the Brick_Stop while locked; inside the 50-120 mm band. */
export const LOCKED_GAP_MM = 80;
export const DOOR_GAP_MIN_MM = 50;
export const DOOR_GAP_MAX_MM = 120;
/** Fully open angle once the Latch is released (past the former gap angle). */
export const DOOR_OPEN_ANGLE = Math.PI / 2;

const PUSH_VELOCITY = 0.15; // rad/s, slow start
const DRIVE_ACCEL = 1.2; // rad/s^2 while moving outward
const CLOSE_ACCEL = 0.8; // rad/s^2 hinge weight pulling closed
const CLOSE_DAMPING = 1.5; // 1/s
const RESTITUTION = 0.25; // fraction of speed kept on the strike
const MAX_SUBSTEP = 1 / 240;
const REST_EPS = 1e-9;

/** Angle at which the free edge opens `mm` millimetres. */
function angleForGapMm(mm: number): number {
  return Math.asin(mm / DOOR_WIDTH_MM);
}

/** Gap at the free edge for a door angle (chord from the closed position). */
export function doorGapMm(angle: number): number {
  return DOOR_WIDTH_MM * Math.sin(Math.max(0, angle));
}

/** Gap angle while locked, full-open angle once released. */
export function doorAngleLimit(latchReleased: boolean): number {
  return latchReleased ? DOOR_OPEN_ANGLE : angleForGapMm(LOCKED_GAP_MM);
}

export const DOOR_CLOSED: DoorState = { angle: 0, angularVelocity: 0 };

/** Start a swing from rest (leading edge of a Push_Bar press). No-op if already moving. */
export function pushDoor(state: DoorState): DoorState {
  if (state.angularVelocity !== 0) return state;
  return { angle: state.angle, angularVelocity: PUSH_VELOCITY };
}

export interface DoorStepResult {
  state: DoorState;
  /** True when the door hit the Brick_Stop during this step. */
  struck: boolean;
}

export function stepDoorSwingWithEvents(
  state: DoorState,
  delta: number,
  latchReleased: boolean,
): DoorStepResult {
  if (!(delta > 0) || !Number.isFinite(delta)) return { state, struck: false };
  const limit = doorAngleLimit(latchReleased);
  let angle = state.angle;
  let v = state.angularVelocity;
  let struck = false;

  const n = Math.max(1, Math.ceil(delta / MAX_SUBSTEP));
  const dt = delta / n;

  for (let i = 0; i < n; i++) {
    if (v === 0 && (angle <= 0 || (latchReleased && angle >= limit - REST_EPS))) break;

    let a: number;
    if (v > 0) a = DRIVE_ACCEL;
    else if (v < 0 || !latchReleased) a = -CLOSE_ACCEL - CLOSE_DAMPING * v;
    else break; // released, stopped part way: hold

    if (v < 0) a = -CLOSE_ACCEL - CLOSE_DAMPING * v;
    v += a * dt;
    angle += v * dt;

    if (angle >= limit) {
      angle = limit;
      if (latchReleased) {
        v = 0; // swung fully open, no strike
      } else {
        v = -Math.abs(v) * RESTITUTION; // strike and rebound
        struck = true;
      }
    } else if (angle <= 0) {
      angle = 0;
      v = 0; // settled closed
    }
  }

  if (angle === state.angle && v === state.angularVelocity) return { state, struck };
  return { state: { angle, angularVelocity: v }, struck };
}

export function stepDoorSwing(state: DoorState, delta: number, latchReleased: boolean): DoorState {
  return stepDoorSwingWithEvents(state, delta, latchReleased).state;
}
