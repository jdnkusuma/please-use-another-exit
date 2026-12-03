/**
 * Critically damped spring driven by Frame_Delta (seconds).
 * Pure: no three, no DOM, no clocks. Uses the closed-form solution, so any
 * split of the same total elapsed time lands on the same state (Req 16.8).
 */

export interface SpringConfig {
  /** Stiffness k (1/s^2). Natural frequency w = sqrt(k). Damping is always critical. */
  stiffness: number;
  /** Inclusive travel band [min, max]; position is clamped into it (Req 17.1). */
  travel?: readonly [number, number];
  position?: number;
  target?: number;
}

export interface SpringState {
  readonly stiffness: number;
  readonly travel: readonly [number, number] | null;
  readonly position: number;
  readonly velocity: number;
  readonly target: number;
}

const REST_POSITION_EPS = 1e-5;
const REST_VELOCITY_EPS = 1e-4;

function clampBand(x: number, travel: readonly [number, number] | null): number {
  if (!travel) return x;
  return Math.min(travel[1], Math.max(travel[0], x));
}

export function createSpring(config: SpringConfig): SpringState {
  const travel = config.travel ?? null;
  const position = clampBand(config.position ?? 0, travel);
  const target = clampBand(config.target ?? position, travel);
  return { stiffness: config.stiffness, travel, position, velocity: 0, target };
}

/** Change the target without touching position or velocity (no jump). */
export function setSpringTarget(state: SpringState, target: number): SpringState {
  return { ...state, target: clampBand(target, state.travel) };
}

/** Add an instantaneous velocity kick (e.g. a tap on the Push_Bar). */
export function kickSpring(state: SpringState, velocity: number): SpringState {
  return { ...state, velocity: state.velocity + velocity };
}

export function isSpringAtRest(state: SpringState): boolean {
  return (
    Math.abs(state.position - state.target) <= REST_POSITION_EPS &&
    Math.abs(state.velocity) <= REST_VELOCITY_EPS
  );
}

/** Advance by `delta` seconds. Negative or non-finite delta is treated as 0. */
export function stepSpring(state: SpringState, delta: number): SpringState {
  if (!(delta > 0) || !Number.isFinite(delta)) return state;
  if (isSpringAtRest(state)) {
    return state.position === state.target && state.velocity === 0
      ? state
      : { ...state, position: state.target, velocity: 0 };
  }
  const w = Math.sqrt(Math.max(0, state.stiffness));
  const d = state.position - state.target;
  const decay = Math.exp(-w * delta);
  const c = state.velocity + w * d;
  let position = state.target + (d + c * delta) * decay;
  let velocity = (state.velocity - w * c * delta) * decay;

  if (state.travel) {
    const clamped = clampBand(position, state.travel);
    if (clamped !== position) {
      // Hit an end stop: stop pushing outward.
      if ((clamped === state.travel[0] && velocity < 0) || (clamped === state.travel[1] && velocity > 0)) {
        velocity = 0;
      }
      position = clamped;
    }
  }
  if (
    Math.abs(position - state.target) <= REST_POSITION_EPS &&
    Math.abs(velocity) <= REST_VELOCITY_EPS
  ) {
    return { ...state, position: state.target, velocity: 0 };
  }
  return { ...state, position, velocity };
}
