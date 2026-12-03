import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { NIGHT_ONE } from '../config/night-one';
import {
  COUNTER_GUIDE_ID,
  PUSH_BAR_ID,
  TICKET_ID,
  onTap,
  resetRun,
  step,
  type ControllerState,
} from './room-controller';

type Action =
  | { kind: 'tap'; id: string }
  | { kind: 'step'; delta: number };

const tapArb: fc.Arbitrary<Action> = fc.record({
  kind: fc.constant('tap' as const),
  id: fc.constantFrom(PUSH_BAR_ID, PUSH_BAR_ID, TICKET_ID, TICKET_ID, COUNTER_GUIDE_ID),
});
const stepArb: fc.Arbitrary<Action> = fc.record({
  kind: fc.constant('step' as const),
  delta: fc.oneof(
    fc.double({ min: 0.0001, max: 0.05, noNaN: true }),
    fc.double({ min: 0.0001, max: 2, noNaN: true }),
    fc.constantFrom(0, -1, 0.016, 0.033, 5),
  ),
});
const actionsArb = fc.array(fc.oneof(tapArb, stepArb, stepArb), { maxLength: 150 });

function apply(state: ControllerState, a: Action): ControllerState {
  return a.kind === 'tap' ? onTap(state, a.id) : step(state, a.delta).state;
}

describe('room-controller ticket property tests', () => {
  it('the Ticket spawns at most once per run', () => {
    // Feature: the-last-showing, Property 3: The Ticket spawns at most once per run
    fc.assert(
      fc.property(actionsArb, (actions) => {
        let state = resetRun(NIGHT_ONE);
        let spawns = 0;
        let slideStarts = 0;
        for (const a of actions) {
          const prev = state;
          state = apply(state, a);
          if (!prev.ticketSpawned && state.ticketSpawned) spawns++;
          // Once spawned, the Ticket never un-spawns within a run.
          if (prev.ticketSpawned) expect(state.ticketSpawned).toBe(true);
          if (prev.ticketSlide === null && state.ticketSlide !== null) slideStarts++;
          // A slide only exists for a spawned Ticket.
          if (state.ticketSlide !== null) expect(state.ticketSpawned).toBe(true);
          // The one Ticket is in exactly one place.
          expect(!(state.carry.carried?.kind === 'ticket' && state.ticketOnCounter)).toBe(true);
        }
        expect(spawns).toBeLessThanOrEqual(1);
        expect(slideStarts).toBeLessThanOrEqual(1);
        // A large delta can start and finish the slide inside one step, so it may go unobserved.
        expect(slideStarts).toBeLessThanOrEqual(spawns);
      }),
      { numRuns: 200 },
    );
  });

  it('repeated bar taps and long steps never spawn a second Ticket after pickup', () => {
    // Feature: the-last-showing, Property 3: The Ticket spawns at most once per run (post-pickup taps)
    fc.assert(
      fc.property(fc.array(fc.double({ min: 0.001, max: 1, noNaN: true }), { minLength: 1, maxLength: 60 }), (deltas) => {
        let state = resetRun(NIGHT_ONE);
        state = onTap(state, PUSH_BAR_ID);
        for (let i = 0; i < 200 && !state.ticketSpawned; i++) state = step(state, 0.016).state;
        expect(state.ticketSpawned).toBe(true);
        state = onTap(state, TICKET_ID); // may glide first
        state = onTap(state, TICKET_ID);
        let spawns = 0;
        for (const d of deltas) {
          const prev = state;
          state = onTap(state, PUSH_BAR_ID);
          state = step(state, d).state;
          if (!prev.ticketSpawned && state.ticketSpawned) spawns++;
          expect(state.ticketSlide).toBeNull();
        }
        expect(spawns).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});
