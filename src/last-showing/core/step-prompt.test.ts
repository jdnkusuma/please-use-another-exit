import { describe, expect, it } from 'vitest';
import { NIGHT_ONE } from '../config/night-one';
import { resetRun } from './room-controller';
import { stepPrompt } from './step-prompt';

describe('stepPrompt', () => {
  const at = { ...resetRun(NIGHT_ONE), station: 'projector' as const };
  it('walks the projector steps in order', () => {
    expect(stepPrompt(at)).toBe('Pick up the film reel');
    const held = { ...at, carry: { carried: { kind: 'reel' as const } } } as typeof at;
    expect(stepPrompt(held)).toBe('Put it on the spindle');
    const seated = { ...at, reelSeated: true };
    expect(stepPrompt(seated)).toBe('Flip the switch');
    const full = { ...seated, switchOn: true, motor: { speed: 1, phase: 'full' as const } };
    expect(stepPrompt(full)).toBe('Slide the projector until the doorway fits the frame');
    const aligned = { ...full, carriagePos: NIGHT_ONE.track.alignedAt };
    expect(stepPrompt(aligned)).toBe('Turn the focus ring until it is sharp');
    expect(stepPrompt({ ...aligned, collarAngleDeg: NIGHT_ONE.focus.sharpAngleDeg })).toBe('Hold it steady');
  });
});
