/**
 * Time-based eases driven by Frame_Delta (seconds). Pure: no three, no DOM, no clocks.
 * State holds accumulated elapsed time, so any split of the same total time gives
 * the same value (Req 16.8).
 */

export type EaseKind = 'glide' | 'settle' | 'arrival';

export interface EaseState {
  readonly kind: EaseKind;
  readonly from: number;
  readonly to: number;
  readonly duration: number;
  readonly elapsed: number;
  /** Peak overshoot past `to` as a fraction of |to - from| (settle only). */
  readonly rebound: number;
  /** Absolute cap on overshoot past `to`, in value units (Infinity = none). */
  readonly maxOvershoot: number;
}

export const ARRIVAL_MAX_OVERSHOOT_DEG = 1;

const clamp01 = (p: number): number => Math.min(1, Math.max(0, p));
const smoothstep = (p: number): number => p * p * (3 - 2 * p);
const smootherstep = (p: number): number => p * p * p * (p * (p * 6 - 15) + 10);
const easeOutQuad = (p: number): number => 1 - (1 - p) * (1 - p);

/** Slow start, slow end, no overshoot. */
export function glideCurve(p: number): number {
  return smootherstep(clamp01(p));
}

/**
 * Hits the target at 60% of the time, overshoots by `rebound` (fraction of the
 * distance), then returns and rests exactly on the target. rebound 0 = plain ease-out.
 */
export function settleCurve(p: number, rebound: number): number {
  const q = clamp01(p);
  const r = Math.max(0, rebound);
  const split = 0.6;
  if (q < split) return (1 + r) * easeOutQuad(q / split);
  return 1 + r * (1 - smoothstep((q - split) / (1 - split)));
}

function create(
  kind: EaseKind,
  from: number,
  to: number,
  duration: number,
  rebound: number,
  maxOvershoot: number,
): EaseState {
  return { kind, from, to, duration: Math.max(0, duration), elapsed: 0, rebound, maxOvershoot };
}

/** Eased glide (camera, slides). Monotonic, never overshoots. */
export function createGlide(from: number, to: number, duration: number): EaseState {
  return create('glide', from, to, duration, 0, 0);
}

/**
 * Camera arrival: slow terminal approach that never passes `to` by more than
 * `maxOvershoot` (default 1 degree, Req 4.11). The curve is monotonic, so the
 * real overshoot is 0; the cap is enforced in `easeValue` regardless.
 */
export function createArrival(
  from: number,
  to: number,
  duration: number,
  maxOvershoot: number = ARRIVAL_MAX_OVERSHOOT_DEG,
): EaseState {
  return create('arrival', from, to, duration, 0, maxOvershoot);
}

/**
 * Settle from `from` into `clampRange` (e.g. carriage release, Req 10.3) or onto a
 * single value, with an optional small rebound. `maxReboundAbs` caps the overshoot
 * in value units (drawer: 5 mm, Req 17.4).
 */
export function settle(
  from: number,
  clampRange: readonly [number, number] | number,
  duration: number = 0.25,
  rebound = 0,
  maxReboundAbs: number = Infinity,
): EaseState {
  const to =
    typeof clampRange === 'number'
      ? clampRange
      : Math.min(clampRange[1], Math.max(clampRange[0], from));
  const dist = Math.abs(to - from);
  const r = dist === 0 ? 0 : Math.min(Math.max(0, rebound), maxReboundAbs / dist);
  return create('settle', from, to, duration, r, maxReboundAbs);
}

/** Current value. */
export function easeValue(state: EaseState): number {
  const { from, to, duration, kind } = state;
  const p = duration <= 0 ? 1 : clamp01(state.elapsed / duration);
  if (p >= 1) return to;
  const f = kind === 'settle' ? settleCurve(p, state.rebound) : glideCurve(p);
  const v = from + (to - from) * f;
  // Hard cap on overshoot past the target.
  const dir = Math.sign(to - from);
  if (dir !== 0 && (v - to) * dir > state.maxOvershoot) return to + dir * state.maxOvershoot;
  return v;
}

export function isEaseDone(state: EaseState): boolean {
  return state.duration <= 0 || state.elapsed >= state.duration;
}

/** Advance by `delta` seconds. Negative or non-finite delta is treated as 0. */
export function stepEase(state: EaseState, delta: number): EaseState {
  if (!(delta > 0) || !Number.isFinite(delta) || isEaseDone(state)) return state;
  return { ...state, elapsed: Math.min(state.duration, state.elapsed + delta) };
}

/**
 * Replace the target mid-ease, keeping the current value as the new start so
 * there is no position jump (Req 4.8).
 */
export function retargetEase(state: EaseState, to: number, duration: number): EaseState {
  return { ...state, from: easeValue(state), to, duration: Math.max(0, duration), elapsed: 0 };
}
