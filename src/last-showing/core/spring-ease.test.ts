import { describe, expect, it } from 'vitest';
import { createSpring, setSpringTarget, stepSpring } from './spring';
import { createArrival, createGlide, easeValue, retargetEase, settle, stepEase } from './ease';

describe('spring', () => {
  it('converges to target without overshoot and respects the travel band', () => {
    let s = setSpringTarget(createSpring({ stiffness: 400, travel: [0, 0.03] }), 0.03);
    let max = 0;
    for (let i = 0; i < 120; i++) {
      s = stepSpring(s, 1 / 60);
      max = Math.max(max, s.position);
    }
    expect(max).toBeLessThanOrEqual(0.03);
    expect(s.position).toBeCloseTo(0.03, 6);
  });

  it('is frame-rate independent: 10x16.6ms vs one 166ms', () => {
    let a = setSpringTarget(createSpring({ stiffness: 100 }), 1);
    let b = a;
    for (let i = 0; i < 10; i++) a = stepSpring(a, 0.0166);
    b = stepSpring(b, 0.166);
    expect(Math.abs(a.position - b.position)).toBeLessThan(0.01);
  });
});

describe('ease', () => {
  it('glide is frame-rate independent and ends on target', () => {
    let a = createGlide(0, 10, 1);
    for (let i = 0; i < 10; i++) a = stepEase(a, 0.0166);
    const b = stepEase(createGlide(0, 10, 1), 0.166);
    expect(Math.abs(easeValue(a) - easeValue(b))).toBeLessThan(0.1);
    expect(easeValue(stepEase(a, 5))).toBe(10);
  });

  it('arrival never overshoots by more than 1 degree', () => {
    let e = createArrival(0, 30, 1);
    for (let i = 0; i < 80; i++) {
      e = stepEase(e, 1 / 60);
      expect(easeValue(e)).toBeLessThanOrEqual(31);
    }
  });

  it('settle rebound is capped and rests on target', () => {
    let e = settle(0, 0.1, 0.25, 0.3, 0.005);
    let max = 0;
    for (let i = 0; i < 30; i++) {
      e = stepEase(e, 0.01);
      max = Math.max(max, easeValue(e));
    }
    expect(max).toBeLessThanOrEqual(0.1 + 0.005 + 1e-9);
    expect(easeValue(e)).toBe(0.1);
  });

  it('retarget keeps the current value', () => {
    const e = stepEase(createGlide(0, 10, 1), 0.4);
    expect(easeValue(retargetEase(e, -5, 1))).toBeCloseTo(easeValue(e), 9);
  });
});
