/**
 * Camera stations, glides and the back stack. Pure: no three, no DOM, no clocks.
 * `scene/camera-rig.ts` maps these poses onto a PerspectiveCamera.
 * Units are metres; y is up; the room opens toward -z.
 */
import type { StationId } from '../types';
import {
  createArrival,
  easeValue,
  isEaseDone,
  stepEase,
  type EaseState,
} from './ease';

export type { StationId };

export type Vec3 = readonly [number, number, number];

export const STATION_IDS: readonly StationId[] = ['door', 'counter', 'cabinet', 'projector'];

export type LandmarkId = 'streetDoor' | 'lightCounter' | 'filmCabinet' | 'projector';

export interface StationPose {
  position: Vec3;
  target: Vec3;
  /** Base vertical field of view in degrees (used when the viewport is wide). */
  fov: number;
  /** Half width in metres, measured at the target distance, that must stay visible. */
  minHalfWidth: number;
}

/** Req 4.1. */
export const STATION_POSES: Readonly<Record<StationId, StationPose>> = {
  door: { position: [0, 1.5, 3.5], target: [0, 1.3, -5.5], fov: 43, minHalfWidth: 3.35 },
  counter: { position: [1.52, 2.0, -0.85], target: [1.52, 0.91, -2], fov: 46, minHalfWidth: 0.65 },
  cabinet: { position: [-1.02, 1.43, -0.75], target: [-1.02, 0.79, -2.65], fov: 44, minHalfWidth: 0.67 },
  projector: { position: [1.02, 1.65, -0.88], target: [1.02, 1.29, -3.68], fov: 44, minHalfWidth: 1.18 },
};

/** World position and bounding radius of each landmark. */
export const LANDMARKS: Readonly<Record<LandmarkId, { position: Vec3; radius: number }>> = {
  projector: { position: [1.02, 1.25, -3.68], radius: .52 },
  streetDoor: { position: [0, 1.2, -5.5], radius: 0.6 },
  lightCounter: { position: [1.52, 1.0, -2], radius: 0.5 },
  filmCabinet: { position: [-1.02, 1.0, -2.85], radius: 0.5 },
};

export const stationLandmark: Record<StationId,LandmarkId> = {
  door:'streetDoor', counter:'lightCounter', cabinet:'filmCabinet', projector:'projector',
};

/** Req 4.2 / 4.3: a tap either glides or operates, never both. */
export function dispatchTap(current: StationId, target: StationId): 'glide' | 'operate' {
  return current === target ? 'operate' : 'glide';
}

export const GLIDE_MIN_S = 0.8;
export const GLIDE_MAX_S = 1.4;
export const REDUCED_FADE_MAX_S = 0.25;

/**
 * Req 4.4 / 4.9. Normal glide 0.8 to 1.4 s (`distance01` 0..1 picks a point in the
 * range, default 0.5 = 1.1 s). Reduced motion: a cross-fade of at most 0.25 s.
 */
export function glideDuration(reduced: boolean, distance01 = 0.5): number {
  if (reduced) return REDUCED_FADE_MAX_S;
  const w = Number.isFinite(distance01) ? Math.min(1, Math.max(0, distance01)) : 0.5;
  return Math.min(GLIDE_MAX_S, Math.max(GLIDE_MIN_S, GLIDE_MIN_S + (GLIDE_MAX_S - GLIDE_MIN_S) * w));
}

// ---------------------------------------------------------------------------
// Fit and frustum helpers (Req 4.5, 4.10)
// ---------------------------------------------------------------------------

const DEG = Math.PI / 180;
const MAX_FOV = 120;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vec3): Vec3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/**
 * Vertical FOV (degrees) for a pose at the given aspect (width / height) so the
 * required half width is visible. Never narrower than the pose's base FOV.
 */
export function fitFov(pose: StationPose, aspect: number): number {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const dist = Math.max(0.01, len(sub(pose.target, pose.position)));
  const tanH = pose.minHalfWidth / dist;
  const needed = 2 * Math.atan(tanH / a) / DEG;
  return Math.min(MAX_FOV, Math.max(pose.fov, needed));
}

export interface CameraPose {
  position: Vec3;
  target: Vec3;
  /** Vertical field of view, degrees. */
  fov: number;
}

/** Station pose fitted to a viewport aspect (Req 4.10). */
export function fitStationPose(id: StationId, aspect: number): CameraPose {
  const p = STATION_POSES[id];
  return { position: p.position, target: p.target, fov: fitFov(p, aspect) };
}

/** True if a point (optionally a sphere of `radius`) is inside the view frustum. */
export function landmarkInFrustum(
  pose: CameraPose,
  aspect: number,
  point: Vec3,
  radius = 0,
): boolean {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const f = norm(sub(pose.target, pose.position));
  let r = cross(f, [0, 1, 0]);
  if (len(r) < 1e-6) r = [1, 0, 0];
  r = norm(r);
  const u = cross(r, f);
  const v = sub(point, pose.position);
  const z = dot(v, f);
  if (z <= 0) return false;
  const dist = len(v);
  const margin = Math.asin(Math.min(1, Math.max(0, radius) / Math.max(dist, 1e-6)));
  const halfV = (pose.fov * DEG) / 2;
  const halfH = Math.atan(Math.tan(halfV) * a);
  const ah = Math.atan2(Math.abs(dot(v, r)), z);
  const av = Math.atan2(Math.abs(dot(v, u)), z);
  return ah - margin <= halfH && av - margin <= halfV;
}

export function landmarkVisible(id: LandmarkId, pose: CameraPose, aspect: number): boolean {
  const l = LANDMARKS[id];
  return landmarkInFrustum(pose, aspect, l.position, l.radius);
}

// ---------------------------------------------------------------------------
// Glides (Req 4.4, 4.8, 4.9, 4.11)
// ---------------------------------------------------------------------------

export interface CameraGlide {
  readonly from: CameraPose;
  readonly to: CameraPose;
  readonly toStation: StationId;
  readonly landmark: LandmarkId | null;
  readonly reduced: boolean;
  /** Progress 0..1 on an arrival ease (slow terminal approach, never overshoots). */
  readonly ease: EaseState;
}

export function startGlide(
  fromPose: CameraPose,
  _fromStation: StationId,
  toStation: StationId,
  aspect: number,
  reduced: boolean,
): CameraGlide {
  return {
    from: fromPose,
    to: fitStationPose(toStation, aspect),
    toStation,
    landmark: stationLandmark[toStation],
    reduced,
    ease: createArrival(0, 1, glideDuration(reduced)),
  };
}

export function stepGlide(glide: CameraGlide, delta: number): CameraGlide {
  const ease = stepEase(glide.ease, delta);
  return ease === glide.ease ? glide : { ...glide, ease };
}

export function glideDone(glide: CameraGlide): boolean {
  return isEaseDone(glide.ease);
}

export function glideProgress(glide: CameraGlide): number {
  return Math.min(1, Math.max(0, easeValue(glide.ease)));
}

/**
 * Camera pose now. Reduced motion has no travelling camera: the pose is the
 * target from the first frame and `glideFade` carries the transition.
 */
export function glidePose(glide: CameraGlide): CameraPose {
  if (glide.reduced || glideDone(glide)) return glide.to;
  const t = glideProgress(glide);
  return {
    position: lerp3(glide.from.position, glide.to.position, t),
    target: lerp3(glide.from.target, glide.to.target, t),
    fov: glide.from.fov + (glide.to.fov - glide.from.fov) * t,
  };
}

/** Overlay opacity of the outgoing view during a reduced-motion cross-fade (1 to 0). */
export function glideFade(glide: CameraGlide): number {
  if (!glide.reduced) return 0;
  return 1 - glideProgress(glide);
}

/**
 * Req 4.8: retarget during a glide. The new glide starts from the current pose,
 * so position, target and FOV are continuous at the retarget instant.
 */
export function retargetGlide(
  glide: CameraGlide,
  fromStation: StationId,
  toStation: StationId,
  aspect: number,
  reduced: boolean,
): CameraGlide {
  const now = glidePose(glide);
  return startGlide(now, fromStation, toStation, aspect, reduced);
}

// ---------------------------------------------------------------------------
// Back stack (Req 4.6, 4.7)
// ---------------------------------------------------------------------------

export interface Navigation {
  station: StationId;
  history: StationId[];
}

/** Push the current station onto the history. */
export function pushStation(history: readonly StationId[], current: StationId): StationId[] {
  return [...history, current];
}

/** Pop the previous station, or null if there is none. */
export function popStation(
  history: readonly StationId[],
): { station: StationId; history: StationId[] } | null {
  if (history.length === 0) return null;
  return { station: history[history.length - 1]!, history: history.slice(0, -1) };
}

/** Glide to `target`: the current station goes on the stack. No-op if already there. */
export function navigateTo(nav: Navigation, target: StationId): Navigation {
  if (nav.station === target) return nav;
  return { station: target, history: pushStation(nav.history, nav.station) };
}

/** Back action. With an empty stack it falls back to the Door_Station. */
export function goBack(nav: Navigation): Navigation {
  const popped = popStation(nav.history);
  if (popped) return { station: popped.station, history: popped.history };
  return nav.station === 'door' ? nav : { station: 'door', history: [] };
}

/** Req 4.6: the back control shows whenever the current station is not the door. */
export function backControlVisible(station: StationId): boolean {
  return station !== 'door';
}
