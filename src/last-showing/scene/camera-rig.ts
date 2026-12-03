/**
 * Camera rig: maps the pure station poses from `core/stations.ts` onto a three
 * PerspectiveCamera. three is never imported, the camera is a structural type, so
 * this module loads in jsdom and in tests with a plain stub.
 *
 * - Fit-fov math (Req 4.10): FOV is refitted to the live aspect on every resize.
 * - Eased glide with arrival settle and no overshoot (Req 4.4, 4.11).
 * - Retarget mid-glide continues from the current pose (Req 4.8).
 * - Reduced motion: camera snaps to the target, `fade` carries a <= 0.25 s cross-fade (Req 4.9).
 * - `camera.updateMatrixWorld()` runs every `update`, before picking raycasts (Req 3.6).
 */
import type { StationId } from '../types';
import {
  fitStationPose,
  glideDone,
  glideFade,
  glidePose,
  retargetGlide,
  startGlide,
  stepGlide,
  type CameraGlide,
  type CameraPose,
} from '../core/stations';

/** The slice of THREE.PerspectiveCamera the rig drives. */
export interface RigCamera {
  fov: number;
  aspect: number;
  position: { set(x: number, y: number, z: number): unknown };
  lookAt(x: number, y: number, z: number): void;
  updateProjectionMatrix(): void;
  updateMatrixWorld(force?: boolean): void;
}

export interface CameraRigOptions {
  camera: RigCamera;
  initialStation?: StationId;
  /** Viewport width / height. */
  aspect: number;
  /** Read on each `goTo`, so the Menu override and OS change apply to the next glide. */
  reducedMotion?: () => boolean;
}

export interface CameraRig {
  readonly station: StationId;
  readonly gliding: boolean;
  /** Opacity (1 to 0) of the outgoing-view overlay during a reduced-motion cross-fade; 0 otherwise. */
  readonly fade: number;
  readonly pose: CameraPose;
  /** Glide (or cross-fade) to a station; retargets smoothly if already moving. */
  goTo(station: StationId): void;
  resize(aspect: number): void;
  /** Advance by Frame_Delta seconds and push the pose to the camera. Returns true if anything changed. */
  update(delta: number): boolean;
}

export function createCameraRig(options: CameraRigOptions): CameraRig {
  const { camera } = options;
  const isReduced = options.reducedMotion ?? (() => false);
  let station: StationId = options.initialStation ?? 'door';
  let aspect = Number.isFinite(options.aspect) && options.aspect > 0 ? options.aspect : 1;
  let glide: CameraGlide | null = null;
  let pose: CameraPose = fitStationPose(station, aspect);
  let dirty = true;

  const apply = (p: CameraPose): void => {
    camera.fov = p.fov;
    camera.aspect = aspect;
    camera.position.set(p.position[0], p.position[1], p.position[2]);
    camera.lookAt(p.target[0], p.target[1], p.target[2]);
    camera.updateProjectionMatrix();
  };

  return {
    get station() {
      return station;
    },
    get gliding() {
      return glide !== null;
    },
    get fade() {
      return glide ? glideFade(glide) : 0;
    },
    get pose() {
      return pose;
    },
    goTo(target) {
      if (target === station && !glide) return;
      const reduced = isReduced();
      glide = glide
        ? retargetGlide(glide, station, target, aspect, reduced)
        : startGlide(pose, station, target, aspect, reduced);
      station = target;
      dirty = true;
    },
    resize(next) {
      if (!Number.isFinite(next) || next <= 0 || next === aspect) return;
      aspect = next;
      // Refit the destination only; glide progress is unchanged.
      if (glide) glide = { ...glide, to: fitStationPose(glide.toStation, aspect) };
      else pose = fitStationPose(station, aspect);
      dirty = true;
    },
    update(delta) {
      let changed = dirty;
      if (glide) {
        glide = stepGlide(glide, Number.isFinite(delta) && delta > 0 ? delta : 0);
        pose = glidePose(glide);
        changed = true;
        if (glideDone(glide)) {
          pose = glide.to;
          glide = null;
        }
      }
      if (changed) apply(pose);
      dirty = false;
      // Every frame, even when idle: picking must never ray-test stale matrices (Req 3.6).
      camera.updateMatrixWorld(true);
      return changed;
    },
  };
}
