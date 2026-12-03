import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { GestureEvent, GestureState } from '../types';
import { foldGestures, INITIAL_GESTURE, reduceGesture } from './gesture';

const pointerId = fc.integer({ min: 1, max: 2 });
const coord = fc.double({ min: -1000, max: 1000, noNaN: true });
const time = fc.nat(100000);

const eventArb: fc.Arbitrary<GestureEvent> = fc.oneof(
  fc.record({ type: fc.constantFrom('down' as const, 'move' as const), pointerId, x: coord, y: coord, t: time }),
  fc.record({ type: fc.constantFrom('up' as const, 'cancel' as const, 'leave' as const), pointerId, t: time }),
);
const eventsArb = fc.array(eventArb, { maxLength: 40 });

const RUNS = { numRuns: 200 };

describe('Property 30: gesture state machine', () => {
  it('cancel/leave end the active drag at the exact last reported position', () => {
    // Feature: the-last-showing, Property 30: Gesture state machine handles cancel, leave, and concurrent pointers correctly
    fc.assert(
      fc.property(eventsArb, fc.constantFrom('cancel' as const, 'leave' as const), time, (events, kind, t) => {
        const state = foldGestures(INITIAL_GESTURE, events);
        if (state.activePointerId === null) return;
        const next = reduceGesture(state, { type: kind, pointerId: state.activePointerId, t });
        expect(next.dragging).toBe(false);
        expect(next.activePointerId).toBeNull();
        expect(next.lastX).toBe(state.lastX);
        expect(next.lastY).toBe(state.lastY);
      }),
      RUNS,
    );
  });

  it('a down for a second pointer never changes the active pointer or position', () => {
    // Feature: the-last-showing, Property 30: Gesture state machine handles cancel, leave, and concurrent pointers correctly
    fc.assert(
      fc.property(eventsArb, coord, coord, time, (events, x, y, t) => {
        const state = foldGestures(INITIAL_GESTURE, events);
        if (state.activePointerId === null) return;
        const other = state.activePointerId === 1 ? 2 : 1;
        const next = reduceGesture(state, { type: 'down', pointerId: other, x, y, t });
        expect(next).toEqual(state);
      }),
      RUNS,
    );
  });

  it('events from a non-active pointer never alter an active drag', () => {
    // Feature: the-last-showing, Property 30: Gesture state machine handles cancel, leave, and concurrent pointers correctly
    fc.assert(
      fc.property(eventsArb, eventArb, (events, ev) => {
        const state = foldGestures(INITIAL_GESTURE, events);
        if (state.activePointerId === null || ev.pointerId === state.activePointerId) return;
        expect(reduceGesture(state, ev)).toEqual(state);
      }),
      RUNS,
    );
  });

  it('same-frame batches equal folding the events one at a time in arrival order', () => {
    // Feature: the-last-showing, Property 30: Gesture state machine handles cancel, leave, and concurrent pointers correctly
    fc.assert(
      fc.property(eventsArb, eventsArb, (a, b) => {
        let stepwise: GestureState = INITIAL_GESTURE;
        for (const e of [...a, ...b]) stepwise = reduceGesture(stepwise, e);
        const batched = foldGestures(foldGestures(INITIAL_GESTURE, a), b);
        expect(batched).toEqual(stepwise);
        expect(foldGestures(INITIAL_GESTURE, [...a, ...b])).toEqual(stepwise);
      }),
      RUNS,
    );
  });
});
