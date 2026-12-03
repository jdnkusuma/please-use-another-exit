import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  COAST_DOWN_SECONDS,
  SPIN_UP_SECONDS,
  doorwayVisible,
  stepMotor,
  type MotorStep,
} from './projector-math';
import type { MotorPhase } from '../types';

const deltas = fc.double({ min: 0, max: 0.1, noNaN: true });
const toggle = fc.boolean(); // true = switch on (spin up), false = switch off (coast down)

/** Apply a switch toggle the way a controller would: only change phase when it differs. */
function applySwitch(m: MotorStep, on: boolean): MotorStep {
  if (on) return m.phase === 'full' || m.phase === 'spinningUp' ? m : { speed: m.speed, phase: 'spinningUp' };
  return m.phase === 'off' || m.phase === 'coastingDown' ? m : { speed: m.speed, phase: 'coastingDown' };
}

const ops = fc.array(fc.tuple(toggle, deltas), { minLength: 1, maxLength: 80 });

describe('Property 18: Projected_Doorway visibility is exactly full motor speed', () => {
  it('doorwayVisible is true iff speed === 1 across arbitrary deltas and switch toggles', () => {
    // Feature: the-last-showing, Property 18: Projected_Doorway visibility is exactly full motor speed
    fc.assert(
      fc.property(ops, (seq) => {
        let m: MotorStep = { speed: 0, phase: 'off' };
        for (const [on, d] of seq) {
          m = stepMotor(applySwitch(m, on).speed, applySwitch(m, on).phase, d);
          expect(m.speed).toBeGreaterThanOrEqual(0);
          expect(m.speed).toBeLessThanOrEqual(1);
          expect(doorwayVisible(m.speed)).toBe(m.speed === 1);
          if (m.phase !== 'full') expect(doorwayVisible(m.speed)).toBe(false);
          if (m.phase === 'full') expect(doorwayVisible(m.speed)).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('doorwayVisible is false for any speed below 1 and true only at exactly 1', () => {
    // Feature: the-last-showing, Property 18: Projected_Doorway visibility is exactly full motor speed
    fc.assert(
      fc.property(fc.double({ min: -1, max: 2, noNaN: true }), (s) => {
        expect(doorwayVisible(s)).toBe(s === 1);
      }),
      { numRuns: 200 },
    );
  });

  it('spin-up reaches full within 1.2 to 2.0 s and coast-down reaches off within 2.0 to 3.5 s', () => {
    // Feature: the-last-showing, Property 18: Projected_Doorway visibility is exactly full motor speed
    expect(SPIN_UP_SECONDS).toBeGreaterThanOrEqual(1.2);
    expect(SPIN_UP_SECONDS).toBeLessThanOrEqual(2.0);
    expect(COAST_DOWN_SECONDS).toBeGreaterThanOrEqual(2.0);
    expect(COAST_DOWN_SECONDS).toBeLessThanOrEqual(3.5);

    const run = (phase: MotorPhase, start: number, total: number, frame: number) => {
      const rampEnd = total - 0.01;
      let m: MotorStep = { speed: start, phase };
      let t = 0;
      let visibleBeforeEnd = false;
      while (t < total - 1e-9) {
        const d = Math.min(frame, total - t);
        m = stepMotor(m.speed, m.phase, d);
        t += d;
        if (t < rampEnd - 1e-6 && doorwayVisible(m.speed)) visibleBeforeEnd = true;
      }
      return { m, visibleBeforeEnd };
    };

    // Allow a hair of float slack on the total.
    fc.assert(
      fc.property(fc.double({ min: 0.005, max: 0.1, noNaN: true }), (frame) => {
        const up = run('spinningUp', 0, SPIN_UP_SECONDS + 0.01, frame);
        expect(up.m).toEqual({ speed: 1, phase: 'full' });
        expect(up.visibleBeforeEnd).toBe(false);
        const down = run('coastingDown', 1, COAST_DOWN_SECONDS + 0.01, frame);
        expect(down.m).toEqual({ speed: 0, phase: 'off' });
        expect(doorwayVisible(down.m.speed)).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('visibility is independent of how the speed was reached (interrupted ramps)', () => {
    // Feature: the-last-showing, Property 18: Projected_Doorway visibility is exactly full motor speed
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.constantFrom<MotorPhase>('spinningUp', 'coastingDown'),
        fc.array(deltas, { maxLength: 100 }),
        (start, phase, ds) => {
          let m: MotorStep = { speed: start, phase };
          for (const d of ds) {
            m = stepMotor(m.speed, m.phase, d);
            expect(doorwayVisible(m.speed)).toBe(m.speed === 1);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
