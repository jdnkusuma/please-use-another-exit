// Pure scene parameter helpers. No three, no DOM: safe to import anywhere.
import type { BoothSceneState, CameraPose, FrameId, GlassParams, SceneState } from '../types';

export type { BoothSceneState, CameraPose, GlassParams, LobbySceneState, SceneState } from '../types';

/** Fully resolved values the booth greybox assigns on every applyFrameState call. */
export interface BoothRenderParams {
  doorRad: number;
  sealColor: number;
  beamVisible: boolean;
  packRadius: number; // metres, flange radius is PACK_FLANGE
  socketBulbVisible: boolean;
  hexKeyVisible: boolean;
  glassCaseColor: number;
  glassLidDeg: number;
  glassBulbInside: boolean;
  glassHands: string;
  glassBright: number;
  socketGlow: number;
  /** The one GlassParams object both reflection paths read. */
  glass: GlassParams;
}

export const PACK_FLANGE = 0.5;
export const SEAL_WHOLE_COLOR = 0x3f8f4f;
export const SEAL_TORN_COLOR = 0xb33a2e;
export const GLASS_CLOSED_COLOR = 0x4a6fa5;
export const GLASS_OPEN_COLOR = 0xd9a441;

export function resolveBoothParams(state: BoothSceneState): BoothRenderParams {
  const open = state.glass.shelfCase.lidDeg > 0;
  return {
    doorRad: (state.doorDeg * Math.PI) / 180,
    sealColor: state.seal === 'whole' ? SEAL_WHOLE_COLOR : SEAL_TORN_COLOR,
    beamVisible: state.beam,
    packRadius: state.packRadius * PACK_FLANGE,
    socketBulbVisible: state.socketBulb,
    hexKeyVisible: state.hexKeyOnBench,
    glassCaseColor: open ? GLASS_OPEN_COLOR : GLASS_CLOSED_COLOR,
    glassLidDeg: state.glass.shelfCase.lidDeg,
    glassBulbInside: state.glass.shelfCase.bulbInside,
    glassHands: state.glass.hands.pose,
    glassBright: state.glassBright ?? 1,
    socketGlow: state.socketGlow ?? 0,
    glass: state.glass,
  };
}

/** Vertical FOV (degrees) that keeps `minHalfWidth` visible at the given aspect. */
export function fitFov(pose: CameraPose, aspect: number): number {
  const base = Math.tan((pose.fov * Math.PI) / 360);
  const needed = pose.minHalfWidth / Math.max(aspect, 0.01);
  return (2 * Math.atan(Math.max(base, needed)) * 180) / Math.PI;
}

/** Minimal surface the controller/boot depends on, so tests can substitute it. */
export interface FrameSceneApi {
  init(canvas: HTMLCanvasElement): Promise<boolean>;
  setPose(pose: CameraPose): void;
  applyFrameState(frameId: FrameId, state: SceneState): void;
  dispose(): void;
}

/** Fixed chrome heights in CSS px (design B1): HUD bottom 52 + 8 gap, dock 196, Feedback_Panel 116, gaps 8. */
export const HUD_BOTTOM = 52;
export const BAND_GAP = 8;
export const DOCK_HEIGHT = 196;
export const FEEDBACK_HEIGHT = 116;

/** The free vertical band between the HUD and the Feedback_Panel (y 60 to 240 at 320 x 568). */
export function freeBand(viewportHeight: number): { top: number; bottom: number } {
  const top = HUD_BOTTOM + BAND_GAP;
  const bottom = viewportHeight - DOCK_HEIGHT - FEEDBACK_HEIGHT - 2 * BAND_GAP;
  return { top, bottom: Math.max(top + 1, bottom) };
}

export interface ViewOffset {
  fullWidth: number;
  fullHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Arguments for `camera.setViewOffset` that move the centre of `evidenceRect` (percent of the free
 * band) onto the centre of the evidence rect's place in that band. Unshifted, the camera target
 * projects to the viewport centre; the image is moved by (dx, dy), so the sub-view starts at (-dx, -dy).
 */
export function evidenceViewOffset(pose: CameraPose, width: number, height: number): ViewOffset {
  const band = freeBand(height);
  const bandH = band.bottom - band.top;
  const r = pose.evidenceRect;
  const targetX = ((r.x + r.w / 2) / 100) * width;
  const targetY = band.top + ((r.y + r.h / 2) / 100) * bandH;
  // The evidence is centred on the camera target, so the target must land on the rect's centre.
  const dx = targetX - width / 2;
  const dy = targetY - height / 2;
  return { fullWidth: width, fullHeight: height, x: -dx, y: -dy, width, height };
}
