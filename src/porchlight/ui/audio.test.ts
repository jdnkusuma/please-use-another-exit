import { describe, expect, it, vi } from 'vitest';
import { createAudio, cuesForChange, cuesForEvents, MUTE_KEY, readMuted, soundLabel, writeMuted } from './audio';

function fakeCtor(opts: { throwOnNew?: boolean } = {}) {
  const log = { created: 0, oscillators: 0, sources: 0, resume: 0, suspend: 0, gains: [] as number[] };
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn((v: number) => log.gains.push(v)),
  });
  const node = (extra: object = {}) => {
    const n: Record<string, unknown> = { connect: (x: unknown) => x, disconnect: vi.fn(), ...extra };
    return n;
  };
  class FakeCtx {
    currentTime = 0;
    sampleRate = 8000;
    destination = node();
    constructor() {
      if (opts.throwOnNew) throw new Error('no audio');
      log.created++;
    }
    createGain() { return node({ gain: param() }); }
    createOscillator() { log.oscillators++; return node({ frequency: param(), start: vi.fn(), stop: vi.fn() }); }
    createBuffer(_c: number, len: number) { return { getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { log.sources++; return node({ start: vi.fn() }); }
    createBiquadFilter() { return node({ frequency: param() }); }
    async resume() { log.resume++; }
    async suspend() { log.suspend++; }
  }
  return { ctor: FakeCtx as unknown as new () => AudioContext, log };
}

describe('cue mapping', () => {
  it('maps placements, conflicts and removals', () => {
    expect(cuesForChange(0, 1, 0, 0)).toEqual(['match']);
    expect(cuesForChange(1, 2, 0, 2)).toEqual(['match', 'curtain']);
    expect(cuesForChange(2, 1, 2, 0)).toEqual([]);
    expect(cuesForChange(2, 3, 2, 2)).toEqual(['match']);
  });
});

describe('mute persistence', () => {
  it('round-trips and tolerates missing or throwing storage', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(readMuted(st)).toBeNull();
    writeMuted(true, st);
    expect(mem.get(MUTE_KEY)).toBe('1');
    expect(readMuted(st)).toBe(true);
    writeMuted(false, st);
    expect(readMuted(st)).toBe(false);
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    expect(readMuted(bad)).toBeNull();
    expect(() => writeMuted(true, bad)).not.toThrow();
    expect(soundLabel(false)).toBe('Sound on');
    expect(soundLabel(true)).toBe('Sound off');
  });
});

describe('audio engine', () => {
  it('creates no context until unlock, and plays cues after it', async () => {
    const { ctor, log } = fakeCtor();
    const a = createAudio(false, ctor, () => false);
    a.cue('match');
    expect(log.created).toBe(0);
    expect(await a.unlock()).toBe(true);
    expect(log.created).toBe(1);
    a.cue('match');
    a.cue('curtain');
    a.cue('settle');
    expect(log.oscillators).toBeGreaterThan(0);
    expect(log.sources).toBeGreaterThan(0);
  });

  it('is silent when muted or hidden', async () => {
    const { ctor, log } = fakeCtor();
    let hidden = false;
    const a = createAudio(false, ctor, () => hidden);
    await a.unlock();
    a.setMuted(true);
    a.cue('settle');
    a.setMuted(false);
    hidden = true;
    a.cue('settle');
    expect(log.oscillators + log.sources).toBe(0);
    a.visibilityChanged();
    expect(log.suspend).toBe(1);
    expect(log.gains[log.gains.length - 1]).toBe(0);
    hidden = false;
    a.visibilityChanged();
    expect(log.gains[log.gains.length - 1]).toBeGreaterThan(0);
  });

  it('never creates a context while muted, and does after unmuting', async () => {
    const { ctor, log } = fakeCtor();
    const a = createAudio(true, ctor, () => false);
    expect(await a.unlock()).toBe(false);
    expect(log.created).toBe(0);
    a.setMuted(false);
    expect(await a.unlock()).toBe(true);
    expect(log.created).toBe(1);
  });

  it('continues silently when init fails or AudioContext is missing', async () => {
    const bad = fakeCtor({ throwOnNew: true });
    const a = createAudio(false, bad.ctor, () => false);
    expect(await a.unlock()).toBe(false);
    expect(() => a.cue('match')).not.toThrow();
    const none = createAudio(false, undefined, () => false);
    expect(await none.unlock()).toBe(false);
    expect(() => none.cue('settle')).not.toThrow();
  });
});

describe('event cue mapping', () => {
  it('maps latch, tick and knocks, ignoring other events', () => {
    expect(cuesForEvents([{ t: 'plateLatched', key: '0,1' }, { t: 'plateLatched', key: '1,1' }])).toEqual(['latch']);
    expect(cuesForEvents([{ t: 'litUnfinished', openSeals: 1 }])).toEqual(['tick']);
    expect(cuesForEvents([{ t: 'knock', n: 1 }])).toEqual(['knock1']);
    expect(cuesForEvents([{ t: 'knock', n: 2 }])).toEqual(['knock2']);
    expect(cuesForEvents([{ t: 'knock', n: 3 }, { t: 'lost' }])).toEqual(['knock3']);
    expect(cuesForEvents([{ t: 'plateUnlatched', key: 'a' }, { t: 'litUnfinishedEnded' }, { t: 'escaped', grade: 1 }])).toEqual([]);
  });
});

describe('new cues', () => {
  const names = ['latch', 'tick', 'knock1', 'knock2', 'knock3', 'handleTurn', 'handlePress', 'deadbolt'] as const;
  it('each plays after unlock and is silent when muted', async () => {
    for (const n of names) {
      const { ctor, log } = fakeCtor();
      const a = createAudio(false, ctor, () => false);
      a.cue(n);
      expect(log.oscillators + log.sources).toBe(0); // before first interaction
      await a.unlock();
      a.cue(n);
      expect(log.oscillators + log.sources).toBeGreaterThan(0);
      const before = log.oscillators + log.sources;
      a.setMuted(true);
      a.cue(n);
      expect(log.oscillators + log.sources).toBe(before);
    }
  });
  it('latch differs from tick', async () => {
    const count = async (n: 'latch' | 'tick') => {
      const { ctor, log } = fakeCtor();
      const a = createAudio(false, ctor, () => false);
      await a.unlock();
      a.cue(n);
      return [log.oscillators, log.sources];
    };
    expect(await count('latch')).not.toEqual(await count('tick'));
  });
  it('continues silently when init fails', async () => {
    const a = createAudio(false, fakeCtor({ throwOnNew: true }).ctor, () => false);
    expect(await a.unlock()).toBe(false);
    for (const n of names) expect(() => a.cue(n)).not.toThrow();
  });
});
