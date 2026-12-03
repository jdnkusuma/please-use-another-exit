import { describe, expect, it } from 'vitest';
import {
  DOOR_CLOSED,
  doorAngleLimit,
  doorGapMm,
  pushDoor,
  stepDoorSwing,
  stepDoorSwingWithEvents,
} from './door-swing';
import type { DoorState } from '../types';

function run(state: DoorState, total: number, dt: number, released: boolean) {
  let s = state;
  let peak = s.angle;
  let strikes = 0;
  for (let t = 0; t < total - 1e-9; t += dt) {
    const r = stepDoorSwingWithEvents(s, dt, released);
    s = r.state;
    if (r.struck) strikes++;
    peak = Math.max(peak, s.angle);
  }
  return { s, peak, strikes };
}

describe('door swing', () => {
  it('locked: peaks at a 50-120 mm gap, strikes once, settles closed', () => {
    const { s, peak, strikes } = run(pushDoor(DOOR_CLOSED), 3, 1 / 60, false);
    expect(doorGapMm(peak)).toBeGreaterThanOrEqual(50);
    expect(doorGapMm(peak)).toBeLessThanOrEqual(120);
    expect(peak).toBeLessThanOrEqual(doorAngleLimit(false) + 1e-12);
    expect(strikes).toBe(1);
    expect(s).toEqual(DOOR_CLOSED);
  });

  it('released: swings fully open with no strike and stays open', () => {
    const { s, strikes } = run(pushDoor(DOOR_CLOSED), 5, 1 / 60, true);
    expect(strikes).toBe(0);
    expect(s.angle).toBe(doorAngleLimit(true));
    expect(s.angle).toBeGreaterThan(doorAngleLimit(false));
    expect(s.angularVelocity).toBe(0);
  });

  it('starts slowly and accelerates', () => {
    const a = stepDoorSwing(pushDoor(DOOR_CLOSED), 0.05, true);
    expect(a.angularVelocity).toBeGreaterThan(0.15);
    expect(a.angle).toBeLessThan(0.02);
  });

  it('is frame-rate independent within 1%', () => {
    const start = pushDoor(DOOR_CLOSED);
    let a = start;
    for (let i = 0; i < 10; i++) a = stepDoorSwing(a, 1 / 60, false);
    const b = stepDoorSwing(start, 10 / 60, false);
    expect(Math.abs(a.angle - b.angle)).toBeLessThanOrEqual(0.01 * doorAngleLimit(false));
  });

  it('rest state is unchanged', () => {
    expect(stepDoorSwing(DOOR_CLOSED, 1, false)).toBe(DOOR_CLOSED);
  });
});
