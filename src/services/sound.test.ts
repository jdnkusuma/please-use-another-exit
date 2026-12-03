import { describe, it, expect, vi, afterEach } from 'vitest';
import { TheatreSound, CUES } from './sound';

function param(v = 0) {
  return { value: v, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() };
}
function node(extra: object = {}): any {
  const n: any = { connect: vi.fn(() => n), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), ...extra };
  return n;
}
const made: any[] = [];
class FakeCtx {
  currentTime = 1; sampleRate = 100; destination = node();
  resume = vi.fn(async () => {}); suspend = vi.fn(async () => {});
  createGain() { return node({ gain: param() }); }
  createOscillator() { const o = node({ frequency: param(), type: 'sine' }); made.push(o); return o; }
  createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
  createBufferSource() { return node({ loop: false, buffer: null }); }
  createBiquadFilter() { return node({ frequency: param(), type: '' }); }
}

afterEach(() => { vi.unstubAllGlobals(); made.length = 0; });

describe('TheatreSound', () => {
  it('keeps the five original cues exactly', () => {
    expect(CUES.latch).toEqual({ notes: [740, 121], type: 'triangle', length: .08, stagger: .12, endRatio: .38 });
    expect(CUES.escape.notes).toEqual([220, 277.18, 329.63]);
    expect(CUES.loop.notes).toEqual([68, 65]);
    expect(CUES.advance.notes).toEqual([132, 198]);
    expect(CUES.tape.notes).toEqual([980, 410]);
  });

  it('defines the new cues', () => {
    expect(CUES['film-touch']).toMatchObject({ notes: [2800], length: .06 });
    expect(CUES.splice.notes[0]).toBe(740);
    expect(CUES.splice.noise).toBeDefined();
    expect(CUES['projection-start']).toMatchObject({ droneTo: 61.74, length: .8 });
    expect(CUES.reveal.notes).toEqual([55, 82.5, 880]);
  });

  it('enable() returns false when AudioContext fails, true otherwise', async () => {
    vi.stubGlobal('AudioContext', function () { throw new Error('no audio'); });
    expect(await new TheatreSound().enable()).toBe(false);
    vi.stubGlobal('AudioContext', FakeCtx);
    expect(await new TheatreSound().enable()).toBe(true);
  });

  it('cue() is silent before enable and plays one oscillator per note after', async () => {
    vi.stubGlobal('AudioContext', FakeCtx);
    const s = new TheatreSound();
    s.cue('reveal');
    expect(made.length).toBe(0);
    await s.enable();
    made.length = 0;
    s.cue('reveal');
    expect(made.length).toBe(3);
  });

  it('visibilityChanged() suspends when hidden and resumes when visible', async () => {
    vi.stubGlobal('AudioContext', FakeCtx);
    const s = new TheatreSound();
    await s.enable();
    const ctx = (s as any).context as FakeCtx;
    ctx.resume.mockClear();
    const hidden = vi.spyOn(document, 'hidden', 'get');
    hidden.mockReturnValue(true);
    s.visibilityChanged();
    expect(ctx.suspend).toHaveBeenCalled();
    hidden.mockReturnValue(false);
    s.visibilityChanged();
    expect(ctx.resume).toHaveBeenCalled();
    hidden.mockRestore();
  });
});
