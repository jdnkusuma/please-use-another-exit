/**
 * Projector math: motor ramp, carriage track, focus collar, alignment and focus
 * error. Pure (no three, no DOM, no clocks) and driven by Frame_Delta seconds, so
 * any split of the same total time gives the same result (Req 16.8).
 */
import { NIGHT_ONE } from '../config/night-one';
import { createGlide, easeValue, stepEase, type EaseState } from './ease';
import type { MotorPhase } from '../types';

// ---------------------------------------------------------------------------
// Motor (Req 9.4, 9.6, 9.7, 9.8, 11.8)
// ---------------------------------------------------------------------------

/** Spin-up lasts 1.6 s, inside the 1.2 to 2.0 s window (Req 9.4). */
export const SPIN_UP_SECONDS = 1.6;
/** Coast-down lasts 2.8 s, inside the 2.0 to 3.5 s window (Req 9.6). */
export const COAST_DOWN_SECONDS = 2.8;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Spin-up: ease-out quadratic. Fast start, gentle arrival at full speed. */
const spinUpSpeed = (p: number): number => 1 - (1 - p) * (1 - p);
const spinUpProgress = (s: number): number => 1 - Math.sqrt(1 - clamp01(s));

/** Coast-down: cubic decay. Quick initial drop, long slow tail (different from spin-up, Req 9.8). */
const coastSpeed = (p: number): number => (1 - p) * (1 - p) * (1 - p);
const coastProgress = (s: number): number => 1 - Math.cbrt(clamp01(s));

export interface MotorStep {
  speed: number;
  phase: MotorPhase;
}

/**
 * Advance the motor. `speed` is 0..1. 'off' and 'full' are rest phases and do not
 * change; 'spinningUp' ramps to exactly 1 then becomes 'full'; 'coastingDown'
 * ramps to exactly 0 then becomes 'off'. Progress is recovered from `speed`, so
 * a reversal mid-ramp continues from the current speed without a jump.
 */
export function stepMotor(speed: number, phase: MotorPhase, delta: number): MotorStep {
  const s = clamp01(Number.isFinite(speed) ? speed : 0);
  const d = delta > 0 && Number.isFinite(delta) ? delta : 0;
  if (phase === 'spinningUp') {
    const p = spinUpProgress(s) + d / SPIN_UP_SECONDS;
    if (p >= 1) return { speed: 1, phase: 'full' };
    return { speed: spinUpSpeed(p), phase };
  }
  if (phase === 'coastingDown') {
    const p = coastProgress(s) + d / COAST_DOWN_SECONDS;
    if (p >= 1) return { speed: 0, phase: 'off' };
    return { speed: coastSpeed(p), phase };
  }
  if (phase === 'full') return { speed: 1, phase };
  return { speed: 0, phase: 'off' };
}

/** The Projected_Doorway and beam show only at exactly full speed (Req 9.7, 11.8). */
export function doorwayVisible(speed: number): boolean {
  return speed === 1;
}

// ---------------------------------------------------------------------------
// Carriage track (Req 10.2, 10.3, 10.5, 10.6, 10.7, 10.9, 10.12)
// ---------------------------------------------------------------------------

export interface Track {
  min: number;
  max: number;
}

/** Night one track and focus configuration. */
export const NIGHT_ONE_TRACK: Track = { min: NIGHT_ONE.track.min, max: NIGHT_ONE.track.max };
export const ALIGNMENT_TARGET_MM = NIGHT_ONE.track.alignedAt;
export const ALIGNMENT_TOLERANCE_MM = NIGHT_ONE.track.toleranceMm;
export const SHARP_ANGLE_DEG = NIGHT_ONE.focus.sharpAngleDeg;
export const FOCUS_TOLERANCE_DEG = NIGHT_ONE.focus.toleranceDeg;

/** Carriage tap and key steps, as fractions of track length. */
export const TAP_STEP_FRACTION = 0.05;
export const KEY_STEP_FRACTION = 0.02;
export const KEY_SHIFT_STEP_FRACTION = 0.1;
/** Collar tap and key steps in degrees. */
export const COLLAR_TAP_STEP_DEG = 6;
export const COLLAR_KEY_STEP_DEG = 2;
export const COLLAR_KEY_SHIFT_STEP_DEG = 10;

/** Time to settle on release, cancel, or a tap/key glide (Req 10.3). */
export const CARRIAGE_SETTLE_SECONDS = 0.25;

export function clampToTrack(x: number, track: Track = NIGHT_ONE_TRACK): number {
  if (!Number.isFinite(x)) return track.min;
  return Math.min(track.max, Math.max(track.min, x));
}

/** Pure clamp, with no special case at the aligned position, so it never locks (Req 10.9, 10.12). */
export function carriageFromPointer(pointerAxisValue: number, track: Track = NIGHT_ONE_TRACK): number {
  return clampToTrack(pointerAxisValue, track);
}

/** Step size in track units for a fraction of the track length. */
export function trackStep(track: Track, fraction: number): number {
  return (track.max - track.min) * fraction;
}

/**
 * Move `pos` by `stepSize` toward `direction` (-1 left, +1 right), clamped to the
 * domain. Shared by the carriage (percent of track) and the collar (degrees).
 */
export function stepByFixedAmount(
  pos: number,
  stepSize: number,
  direction: -1 | 1,
  track: Track = NIGHT_ONE_TRACK,
): number {
  return clampToTrack(pos + direction * Math.abs(stepSize), track);
}

/** Collar step: same helper, over the collar's 0..360 domain. */
export const COLLAR_DOMAIN: Track = { min: 0, max: 360 };
export function stepCollarByFixedAmount(angleDeg: number, stepDeg: number, direction: -1 | 1): number {
  return stepByFixedAmount(angleDeg, stepDeg, direction, COLLAR_DOMAIN);
}

/**
 * Start a settle from `from` to `to` (clamped to the track). Release and
 * pointer-cancel pass `to = from` so the carriage rests where it is with no jump
 * (Req 10.10); tap and key steps pass the stepped target.
 */
export function createCarriageSettle(from: number, to: number, track: Track = NIGHT_ONE_TRACK): EaseState {
  return createGlide(clampToTrack(from, track), clampToTrack(to, track), CARRIAGE_SETTLE_SECONDS);
}

/** Advance a carriage settle. The result is always inside the track and finishes within 0.25 s. */
export function stepCarriage(state: EaseState, delta: number): EaseState {
  return stepEase(state, delta);
}

export function carriagePosition(state: EaseState, track: Track = NIGHT_ONE_TRACK): number {
  return clampToTrack(easeValue(state), track);
}

/** Alignment_Error in mm on the wall plane (absolute). */
export function alignmentError(carriagePos: number, targetPos: number = ALIGNMENT_TARGET_MM): number {
  return Math.abs(carriagePos - targetPos);
}

export function isAligned(error: number, toleranceMm: number = ALIGNMENT_TOLERANCE_MM): boolean {
  return Math.abs(error) <= toleranceMm;
}

// ---------------------------------------------------------------------------
// Focus collar (Req 11.1 to 11.5, 11.7)
// ---------------------------------------------------------------------------

/** Pointer angle in degrees to collar angle, tracked 1:1 and wrapped to [0, 360). */
export function collarFromPointerAngle(angleDeg: number): number {
  if (!Number.isFinite(angleDeg)) return 0;
  const a = ((angleDeg % 360) + 360) % 360;
  return a >= 360 ? 0 : a;
}

/** Focus_Error: shortest-arc absolute difference in degrees, in [0, 180]. */
export function focusError(collarAngleDeg: number, sharpAngleDeg: number = SHARP_ANGLE_DEG): number {
  const diff = Math.abs(collarFromPointerAngle(collarAngleDeg) - collarFromPointerAngle(sharpAngleDeg));
  return Math.min(diff, 360 - diff);
}

export function isFocused(error: number, toleranceDeg: number = FOCUS_TOLERANCE_DEG): boolean {
  return Math.abs(error) <= toleranceDeg;
}

/** Blur 0..1, monotonic: 0 at error 0, 1 at error >= 60 degrees (Req 11.2). */
export const MAX_BLUR_ERROR_DEG = 60;
export function blurAmount(error: number): number {
  if (!(error > 0)) return 0;
  return Math.min(1, error / MAX_BLUR_ERROR_DEG);
}
