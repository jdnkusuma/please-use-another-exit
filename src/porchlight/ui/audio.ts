// Porchlight sound: original synthesized cues only. Feedback, never information: every clue and
// state change is also shown visually. Pattern follows src/services/sound.ts (lazy AudioContext
// after a user gesture, try/catch init, silenced and suspended while hidden).
import type { GameEvent } from '../core/run';

export type PorchCue =
  | 'match'
  | 'curtain'
  | 'settle'
  | 'latch' // one short click, unlike every other cue (Requirement 2.11)
  | 'tick' // soft tick on entering the Lit_Unfinished_State (Requirement 3.4)
  | 'knock1' // low, distant
  | 'knock2' // nearer
  | 'knock3' // inside
  | 'handleTurn'
  | 'handlePress'
  | 'deadbolt';

/** Pure mapping from controller GameEvents to cues (Requirements 2.11, 3.4, 13.7). */
export function cuesForEvents(events: readonly GameEvent[]): PorchCue[] {
  const out: PorchCue[] = [];
  for (const e of events) {
    if (e.t === 'plateLatched') {
      if (!out.includes('latch')) out.push('latch'); // several Plates latching at once make one click
    } else if (e.t === 'litUnfinished') out.push('tick');
    else if (e.t === 'knock') out.push(e.n === 1 ? 'knock1' : e.n === 2 ? 'knock2' : 'knock3');
  }
  return out;
}

/** Pure cue mapping: which cues a candle toggle produces. */
export function cuesForChange(prevCandles: number, nextCandles: number, prevConflicts: number, nextConflicts: number): PorchCue[] {
  const out: PorchCue[] = [];
  if (nextCandles > prevCandles) out.push('match');
  if (nextConflicts > prevConflicts) out.push('curtain');
  return out;
}

export const MUTE_KEY = 'porchlight.muted';

/** Persisted preference (localStorage). Failure to read or write degrades to "sound on". */
export function readMuted(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): boolean | null {
  try {
    const v = storage?.getItem(MUTE_KEY);
    return v === '1' ? true : v === '0' ? false : null;
  } catch {
    return null;
  }
}
export function writeMuted(muted: boolean, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try {
    storage?.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* storage unavailable: keep playing */
  }
}
function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function soundLabel(muted: boolean): string {
  return muted ? 'Sound off' : 'Sound on';
}

export interface PorchAudio {
  /** Call from a user gesture: creates and resumes the AudioContext once. Never throws. */
  unlock(): Promise<boolean>;
  cue(name: PorchCue): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  /** Mute and suspend while hidden; resume when visible. */
  visibilityChanged(): void;
}

export function createAudio(
  initialMuted = false,
  ctor: (new () => AudioContext) | undefined = typeof AudioContext === 'undefined' ? undefined : AudioContext,
  isHidden: () => boolean = () => document.hidden,
): PorchAudio {
  let ctx: AudioContext | undefined;
  let master: GainNode | undefined;
  let muted = initialMuted;
  let failed = false;

  const apply = (): void => {
    if (ctx && master) master.gain.setTargetAtTime(muted || isHidden() ? 0 : 0.5, ctx.currentTime, 0.05);
  };

  function noise(c: AudioContext, start: number, length: number, freq: number, peak: number, shape: 'decay' | 'swell'): void {
    const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * length)), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      data[i] = (Math.random() * 2 - 1) * (shape === 'decay' ? 1 - t : Math.sin(Math.PI * t));
    }
    const src = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const env = c.createGain();
    src.buffer = buf;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    env.gain.value = peak;
    src.connect(filter).connect(env).connect(master!);
    src.start(start);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      env.disconnect();
    };
  }
  function tone(c: AudioContext, start: number, freq: number, end: number, length: number, peak: number, type: OscillatorType = 'sine', attack = 0.02): void {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(end, start + length);
    env.gain.setValueAtTime(0.001, start);
    env.gain.exponentialRampToValueAtTime(peak, start + attack);
    env.gain.exponentialRampToValueAtTime(0.001, start + length);
    osc.connect(env).connect(master!);
    osc.start(start);
    osc.stop(start + length + 0.02);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
  }

  function play(c: AudioContext, name: PorchCue): void {
    const t = c.currentTime;
    if (name === 'match') {
      noise(c, t, 0.16, 3200, 0.3, 'decay'); // scratch
      noise(c, t + 0.16, 0.35, 900, 0.18, 'swell'); // flame catch
      tone(c, t + 0.16, 140, 90, 0.3, 0.06, 'triangle', 0.08);
    } else if (name === 'curtain') {
      noise(c, t + 0.12, 0.5, 700, 0.07, 'swell'); // faint cloth movement
    } else if (name === 'latch') {
      tone(c, t, 1900, 1100, 0.03, 0.12, 'square', 0.002); // metal click
      noise(c, t, 0.025, 4200, 0.12, 'decay');
    } else if (name === 'tick') {
      tone(c, t, 620, 540, 0.05, 0.05, 'sine', 0.005); // soft, lower and rounder than the latch
    } else if (name === 'knock1') {
      tone(c, t, 95, 70, 0.22, 0.12, 'sine', 0.01); // low, distant
      noise(c, t, 0.12, 300, 0.05, 'decay');
    } else if (name === 'knock2') {
      tone(c, t, 130, 90, 0.2, 0.2, 'sine', 0.008); // nearer
      noise(c, t, 0.1, 500, 0.12, 'decay');
    } else if (name === 'knock3') {
      tone(c, t, 170, 110, 0.18, 0.28, 'triangle', 0.005); // inside
      noise(c, t, 0.09, 900, 0.2, 'decay');
    } else if (name === 'handleTurn') {
      tone(c, t, 420, 300, 0.25, 0.05, 'triangle', 0.05);
      noise(c, t, 0.25, 1400, 0.05, 'swell');
    } else if (name === 'handlePress') {
      tone(c, t, 260, 180, 0.12, 0.1, 'triangle', 0.01);
      noise(c, t, 0.06, 2000, 0.1, 'decay');
    } else if (name === 'deadbolt') {
      tone(c, t, 160, 70, 0.14, 0.2, 'square', 0.004); // heavy slide and stop
      noise(c, t, 0.08, 1200, 0.18, 'decay');
      tone(c, t + 0.16, 90, 60, 0.12, 0.18, 'triangle', 0.004);
    } else {
      tone(c, t, 82, 70, 1.4, 0.1, 'sine', 0.25); // house settling
      tone(c, t + 0.1, 123, 104, 1.1, 0.04, 'sine', 0.25);
      noise(c, t + 0.2, 0.9, 260, 0.05, 'swell');
    }
  }

  return {
    async unlock() {
      if (failed || !ctor) return false;
      // While muted no AudioContext is ever created; unmuting (a gesture) unlocks it later.
      if (muted && !ctx) return false;
      try {
        if (!ctx) {
          const c = new ctor();
          const m = c.createGain();
          m.gain.value = 0;
          m.connect(c.destination);
          ctx = c;
          master = m;
        }
        await ctx.resume();
        apply();
        return true;
      } catch {
        failed = true;
        ctx = undefined;
        master = undefined;
        return false;
      }
    },
    cue(name) {
      if (!ctx || !master || muted || isHidden()) return;
      try {
        play(ctx, name);
      } catch {
        /* silent fallback */
      }
    },
    setMuted(m) {
      muted = m;
      apply();
    },
    isMuted: () => muted,
    visibilityChanged() {
      apply();
      if (!ctx) return;
      void Promise.resolve(isHidden() ? ctx.suspend() : ctx.resume()).catch(() => {});
    },
  };
}
