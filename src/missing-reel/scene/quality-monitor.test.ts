import { describe, expect, it, vi } from 'vitest';
import { createQualityMonitor, isSoftwareRenderer } from './quality-monitor';

function run(m: ReturnType<typeof createQualityMonitor>, count: number, step: number, start = 0): number {
  let t = start;
  for (let i = 0; i < count; i++) m.frame((t += step));
  return t;
}

describe('quality monitor', () => {
  it('latches low after an average over 50 ms lasting more than 500 ms', () => {
    const onLow = vi.fn();
    const m = createQualityMonitor({ onLow });
    m.beginPeriod();
    m.frame(0);
    run(m, 9, 60); // 540 ms of 60 ms frames
    expect(m.tier).toBe('low');
    expect(onLow).toHaveBeenCalledTimes(1);
    run(m, 20, 16, 1000);
    expect(onLow).toHaveBeenCalledTimes(1);
  });

  it('stays standard at 30 fps and for short slow bursts', () => {
    const m = createQualityMonitor({ onLow: vi.fn() });
    m.beginPeriod();
    m.frame(0);
    const t = run(m, 60, 33);
    run(m, 1, 120, t); // one brief hitch, average stays under 50 ms
    expect(m.tier).toBe('standard');
  });

  it('does not sample outside a full-rate period', () => {
    const m = createQualityMonitor({ onLow: vi.fn() });
    run(m, 30, 100);
    expect(m.tier).toBe('standard');
    m.beginPeriod();
    m.endPeriod();
    run(m, 30, 100);
    expect(m.tier).toBe('standard');
  });

  it('ignores 10 frames after a discontinuity', () => {
    const m = createQualityMonitor({ onLow: vi.fn() });
    m.beginPeriod();
    m.frame(0);
    m.discontinuity();
    run(m, 10, 2000); // ten huge frames, all ignored
    expect(m.tier).toBe('standard');
    run(m, 5, 16, 20000);
    expect(m.tier).toBe('standard');
  });

  it('starts low on a software renderer', () => {
    const onLow = vi.fn();
    const m = createQualityMonitor({ onLow, rendererString: 'Google SwiftShader' });
    expect(m.tier).toBe('low');
    expect(onLow).toHaveBeenCalledTimes(1);
    expect(isSoftwareRenderer('llvmpipe (LLVM 15)')).toBe(true);
    expect(isSoftwareRenderer('Apple GPU')).toBe(false);
  });
});
