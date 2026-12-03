import { describe, expect, it } from 'vitest';
import { NIGHT_ONE } from '../config/night-one';
import { createHeldItem } from '../ui/held-item';
import {
  COUNTER_LAMP_ID,
  LIGHT_COUNTER_ID,
  PUSH_BAR_ID,
  TICKET_ID,
  TICKET_SLIDE_S,
  onTap,
  resetRun,
  step,
  ticketLight,
  ticketLocation,
  ticketSlideProgress,
  type ControllerState,
} from './room-controller';

const DT = 1 / 60;

function run(s: ControllerState, seconds: number): ControllerState {
  let cur = s;
  for (let i = 0; i < Math.round(seconds / DT); i++) cur = step(cur, DT).state;
  return cur;
}

/** Tap the bar and step until the door strikes the Brick_Stop and the Ticket spawns. */
function spawnTicket(): ControllerState {
  let s = onTap(resetRun(NIGHT_ONE), PUSH_BAR_ID);
  for (let i = 0; i < 1200 && !s.ticketSpawned; i++) s = step(s, DT).state;
  return s;
}

function pickedUp(): ControllerState {
  return onTap(run(spawnTicket(), TICKET_SLIDE_S + 0.1), TICKET_ID);
}

describe('room controller M1', () => {
  it('presses the bar on the next frame and releases it after the hold', () => {
    // Requirements 5.1
    let s = onTap(resetRun(NIGHT_ONE), PUSH_BAR_ID);
    expect(s.pushBar.target).toBeGreaterThan(0);
    s = step(s, DT).state;
    expect(s.pushBar.position).toBeGreaterThan(0);
    s = run(s, 1);
    expect(s.pushBar.target).toBe(0);
    expect(s.pushBar.position).toBeCloseTo(0, 3);
    expect(s.pushBarHold).toBe(0);
  });

  it('door strikes the brick stop, spawns the ticket once, then settles closed', () => {
    // Requirements 5.1, 5.10
    let s = spawnTicket();
    expect(s.ticketSpawned).toBe(true);
    expect(s.pendingCues.some((c) => c.cue === 'door-knock')).toBe(true);
    s = run(s, 5);
    expect(s.door.angle).toBe(0);
    expect(s.door.angularVelocity).toBe(0);
    // Pressing again never spawns a second slide.
    s = onTap(s, PUSH_BAR_ID);
    s = run(s, 5);
    expect(s.ticketSlide).toBeNull();
    expect(ticketLocation(s)).toBe('floor');
  });

  it('slides the ticket to the floor within 1.5 s', () => {
    // Requirement 5.5 (context for 5.10)
    let s = spawnTicket();
    expect(ticketSlideProgress(s)).toBeLessThan(1);
    s = run(s, TICKET_SLIDE_S + 0.1);
    expect(s.ticketSlide).toBeNull();
    expect(ticketSlideProgress(s)).toBe(1);
  });

  it('picks the ticket up mid-slide', () => {
    // Requirements 5.10, 6.4
    let s = run(spawnTicket(), 0.3);
    expect(s.ticketSlide).not.toBeNull();
    s = onTap(s, TICKET_ID);
    expect(s.carry.carried).toEqual({ kind: 'ticket' });
    expect(s.ticketSlide).toBeNull();
    expect(ticketLocation(s)).toBe('hand');
    expect(s.progressLog).toContain('ticketPickedUp');
  });

  it('shows no Ticket_Light for a wrong orientation, and shows it when it fits', () => {
    // Requirements 7.5
    const atCounter = { ...pickedUp(), station: 'counter' as const };
    const wrong = onTap({ ...atCounter, ticketCorner: 0 }, LIGHT_COUNTER_ID);
    expect(wrong.ticketOnCounter).toBe(true);
    expect(ticketLight(wrong)).toBeNull();
    const right = onTap({ ...atCounter, ticketCorner: 2 }, LIGHT_COUNTER_ID);
    expect(ticketLight(right)).toEqual({
      row: NIGHT_ONE.ticketHoles.row,
      column: NIGHT_ONE.ticketHoles.column,
    });
  });

  it('lifting the ticket hides the Ticket_Light', () => {
    // Requirements 7.8, 7.10
    const atCounter = { ...pickedUp(), station: 'counter' as const };
    let s = onTap(atCounter, LIGHT_COUNTER_ID);
    expect(ticketLight(s)).not.toBeNull();
    s = onTap(s, TICKET_ID);
    expect(ticketLight(s)).toBeNull();
    expect(s.ticketOnCounter).toBe(false);
    expect(s.carry.carried).toEqual({ kind: 'ticket' });
  });

  it('empty and unknown taps change nothing', () => {
    const s = resetRun(NIGHT_ONE);
    expect(onTap(s, '')).toBe(s);
    expect(onTap(s, 'nothing-here')).toBe(s);
    expect(onTap(s, TICKET_ID)).toBe(s); // not spawned yet
    // Operating with an empty hand at the counter does nothing.
    const atCounter = { ...s, station: 'counter' as const };
    expect(onTap(atCounter, LIGHT_COUNTER_ID)).toBe(atCounter);
    expect(onTap(atCounter, COUNTER_LAMP_ID)).toBe(atCounter);
  });

  it('held-item silhouette mirrors none, ticket and reel', () => {
    // Requirements 6.4, 16.4
    const el = document.createElement('div');
    const held = createHeldItem(el);
    held.update(resetRun(NIGHT_ONE).carry.carried);
    expect(el.dataset.held).toBe('none');
    expect(el.hidden).toBe(true);
    held.update(pickedUp().carry.carried);
    expect(el.dataset.held).toBe('ticket');
    expect(el.hidden).toBe(false);
    held.update({ kind: 'reel' });
    expect(el.dataset.held).toBe('reel');
    expect(el.hidden).toBe(false);
  });
});
