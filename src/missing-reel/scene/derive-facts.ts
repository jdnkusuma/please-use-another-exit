// Pure: turns scene parameters into the fact ids they visibly encode.
// No three, no DOM. Tests compare the result with the declared evidence.
import type { FactId, FrameId, GlassParams, SceneState } from '../types';

/** The brass seam sits at z = 0. Rows are 0.4 m deep; "deep" means beyond row two. */
const SEAM_Z = 0;
const DEEP_Z = -0.9;
const CURLED_MIN = 0.5;

/** Facts the glass parameters encode (shared by the standard and low-quality paths). */
export function deriveGlassFacts(frame: FrameId, glass: GlassParams): FactId[] {
  const { lidDeg, bulbInside } = glass.shelfCase;
  if (lidDeg <= 0 && bulbInside) return [`${frame}.glass-case-closed-bulb`];
  if (lidDeg > 0 && !bulbInside) return [`${frame}.glass-case-open-empty`];
  return [];
}

/**
 * @param glass optional override, e.g. `caseDef.lowGlass[frame]` for the low-quality path.
 */
export function deriveFactIds(scene: SceneState, frame: FrameId, glass?: GlassParams): FactId[] {
  const ids: FactId[] = [];
  const add = (suffix: string): void => {
    ids.push(`${frame}.${suffix}`);
  };

  if (scene.kind === 'lobby-leak') {
    const outline = scene.water.outline;
    if (outline.length === 0) {
      add('floor-dry');
    } else {
      const minZ = Math.min(...outline.map((p) => p[1]));
      if (minZ > SEAM_Z) add('waterline-short');
      else if (minZ > DEEP_Z) add('waterline-past');
      else add('waterline-deep');
      if (scene.dry) add(scene.umbrella.present ? 'dry-canopy' : 'dry-footprint');
    }
    add(scene.umbrella.present ? 'umbrella' : 'no-umbrella');
    add(scene.ticket.curl >= CURLED_MIN ? 'ticket-curled' : 'ticket-flat');
    if (scene.drop) add('drop');
    return ids.sort();
  }

  add(scene.doorDeg <= 0 ? 'door-closed' : scene.doorDeg < 90 ? 'door-half' : 'door-wide');
  add(scene.seal === 'whole' ? 'seal-whole' : 'seal-torn');
  add(scene.beam ? 'beam-on' : 'beam-off');
  add(scene.packRadius < 0.4 ? 'pack-small' : scene.packRadius < 0.7 ? 'pack-medium' : 'pack-large');
  // The bulb base is only visible in the socket when the lamphouse door is open.
  if (scene.socketBulb && scene.doorDeg > 0) add('socket-bulb');
  if (scene.hexKeyOnBench) add('hex-key');
  else add('bench-clear');
  ids.push(...deriveGlassFacts(frame, glass ?? scene.glass));
  return ids.sort();
}
