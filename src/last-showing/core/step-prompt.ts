// Short, non-blocking step prompt shown in the HUD. Pure: derived from controller state only.
import { alignmentError, focusError, isAligned, isFocused } from './projector-math';
import type { ControllerState } from './room-controller';

export const OBJECTIVE_TEXT =
  'Get the street door open.';

/** The next thing to do at the projector, or null when no prompt applies (not at the projector, or done). */
export function stepPrompt(s: ControllerState): string | null {
  if (s.station !== 'projector') {
    if (s.reelSeated && s.switchOn) return 'Go back to the projector.';
    return s.station === 'door' ? 'Tap the projector at the end of the room.' : null;
  }
  const carriedReel = s.carry.carried?.kind === 'reel';
  if (!s.reelSeated) return carriedReel ? 'Put it on the spindle' : 'Pick up the film reel';
  if (!s.switchOn) return 'Flip the switch';
  if (s.motor.phase !== 'full') return 'The projector is warming up';
  const cfg = s.nightConfig;
  const aligned = isAligned(alignmentError(s.carriagePos, cfg.track.alignedAt), cfg.track.toleranceMm);
  if (!aligned) return 'Slide the projector until the doorway fits the frame';
  const focused = isFocused(focusError(s.collarAngleDeg, cfg.focus.sharpAngleDeg), cfg.focus.toleranceDeg);
  if (!focused) return 'Turn the focus ring until it is sharp';
  return 'Hold it steady';
}
