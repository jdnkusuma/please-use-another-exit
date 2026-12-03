import { describe, expect, it } from 'vitest';
import { NIGHT_ONE } from '../config/night-one';
import type { GestureEvent } from '../types';
import { pickUp } from './carried-item';
import { alignmentError, isAligned } from './projector-math';
import {
  ARCHIVE_REEL_PLACE,
  PROJECTOR_SWITCH_ID,
  REEL_ID,
  SPINDLE_ID,
  TICKET_FLOOR_PLACE,
  onTap,
  reduceEvent,
  resetRun,
  step,
  type ControllerState,
} from './room-controller';

const DT = 1 / 60;

function atProjector(): ControllerState {
  return { ...resetRun(NIGHT_ONE), ticketLightSeen: true, station: 'projector' };
}

/** Step until `done` holds; returns elapsed seconds (fails the test if it never does). */
function timeUntil(s: ControllerState, done: (s: ControllerState) => boolean): { s: ControllerState; t: number } {
  let cur = s;
  let n = 0;
  while (!done(cur) && n < 60 * 10) {
    cur = step(cur, DT).state;
    n++;
  }
  expect(done(cur)).toBe(true);
  return { s: cur, t: n * DT };
}

function withReelSeated(): ControllerState {
  let s = onTap(atProjector(), 'drawer-moon-bell');
  s = onTap(s, 'drawer-moon-bell');
  s = onTap(s, REEL_ID);
  s = onTap(s, SPINDLE_ID);
  return onTap(s, SPINDLE_ID);
}

function gesture(s: ControllerState, event: GestureEvent, target?: 'carriage' | 'collar'): ControllerState {
  return reduceEvent(s, { type: 'gesture', event, ...(target ? { target } : {}) });
}

const down = (id: number, x: number): GestureEvent => ({ type: 'down', pointerId: id, x, y: 0, t: 0 });
const move = (id: number, x: number): GestureEvent => ({ type: 'move', pointerId: id, x, y: 0, t: 0 });

describe('room controller M2 (projector)', () => {
  it('Spindle stays empty when nothing is carried', () => {
    // Requirements 9.2
    const s = atProjector();
    expect(onTap(s, SPINDLE_ID)).toBe(s);
    expect(s.reelSeated).toBe(false);
  });

  it('Spindle stays empty when a Ticket is carried', () => {
    // Requirements 9.2
    const base = atProjector();
    const s = { ...base, carry: pickUp(base.carry, 'ticket', TICKET_FLOOR_PLACE) };
    const after = onTap(s, SPINDLE_ID);
    expect(after.reelSeated).toBe(false);
    expect(after.carry.carried).toEqual({ kind: 'ticket' });
  });

  it('seats a carried Reel and empties the hand', () => {
    // Requirements 9.2
    const base = atProjector();
    const s = { ...base, carry: pickUp(base.carry, 'reel', ARCHIVE_REEL_PLACE) };
    const after = onTap(s, SPINDLE_ID);
    expect(after.reelSeated).toBe(true);
    expect(after.carry.carried).toBeNull();
  });

  it('switch without a Reel toggles but the motor stays off', () => {
    // Requirements 9.3, 9.5
    let s = atProjector();
    s = onTap(s, PROJECTOR_SWITCH_ID);
    expect(s.switchOn).toBe(true);
    s = step(s, 1).state;
    expect(s.motor).toEqual({ speed: 0, phase: 'off' });
    s = onTap(s, PROJECTOR_SWITCH_ID);
    expect(s.switchOn).toBe(false);
    expect(s.motor.phase).toBe('off');
  });

  it('spins up in 1.2 to 2.0 s, then coasts down in 2.0 to 3.5 s', () => {
    // Requirements 9.4 (context), 9.6, 10.9 (context)
    let s = withReelSeated();
    s = onTap(s, PROJECTOR_SWITCH_ID);
    expect(s.motor.phase).toBe('spinningUp');
    const up = timeUntil(s, (c) => c.motor.phase === 'full');
    expect(up.t).toBeGreaterThanOrEqual(1.2);
    expect(up.t).toBeLessThanOrEqual(2.0 + DT);
    expect(up.s.motor.speed).toBe(1);

    const off = onTap(up.s, PROJECTOR_SWITCH_ID);
    expect(off.motor.phase).toBe('coastingDown');
    const down = timeUntil(off, (c) => c.motor.phase === 'off');
    expect(down.t).toBeGreaterThanOrEqual(2.0);
    expect(down.t).toBeLessThanOrEqual(3.5 + DT);
    expect(down.s.motor.speed).toBe(0);
  });

  it('seating a Reel with the switch already on starts the motor', () => {
    // Requirements 9.3
    let s = atProjector();
    s = onTap(s, PROJECTOR_SWITCH_ID);
    s = onTap(s, 'drawer-moon-bell');
    s = onTap(s, 'drawer-moon-bell');
    s = onTap(s, REEL_ID);
    s = onTap(s, SPINDLE_ID);
    s = onTap(s, SPINDLE_ID);
    expect(s.motor.phase).toBe('spinningUp');
  });

  it('dragging the carriage past the aligned position and back never locks', () => {
    // Requirements 10.9
    const aligned = NIGHT_ONE.track.alignedAt;
    let s = atProjector();
    s = gesture(s, down(1, 100), 'carriage');
    s = gesture(s, move(1, aligned));
    expect(s.carriagePos).toBe(aligned);
    expect(isAligned(alignmentError(s.carriagePos))).toBe(true);
    s = gesture(s, move(1, aligned + 100));
    expect(s.carriagePos).toBe(aligned + 100);
    expect(isAligned(alignmentError(s.carriagePos))).toBe(false);
    s = gesture(s, move(1, aligned - 100));
    expect(s.carriagePos).toBe(aligned - 100);
    s = gesture(s, move(1, aligned));
    expect(s.carriagePos).toBe(aligned);
    s = gesture(s, { type: 'up', pointerId: 1, t: 0 });
    expect(s.dragTarget).toBeNull();
    expect(step(s, 1).state.carriagePos).toBe(aligned);
  });

  it('ignores a second pointer while one is dragging', () => {
    // Requirements 10.11
    let s = atProjector();
    s = gesture(s, down(1, 200), 'carriage');
    const before = gesture(s, move(1, 250));
    expect(before.carriagePos).toBe(250);

    const afterDown = gesture(before, down(2, 500), 'carriage');
    expect(afterDown.gesture.activePointerId).toBe(1);
    expect(afterDown.carriagePos).toBe(250);

    const afterMove = gesture(afterDown, move(2, 550));
    expect(afterMove.carriagePos).toBe(250);

    const afterUp = gesture(afterMove, { type: 'up', pointerId: 2, t: 0 });
    expect(afterUp.gesture.activePointerId).toBe(1);
    expect(afterUp.dragTarget).toBe('carriage');

    expect(gesture(afterUp, move(1, 300)).carriagePos).toBe(300);
  });
});
