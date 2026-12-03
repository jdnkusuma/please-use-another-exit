// Sequences the solve reveal: four solved-order frame holds, then the case's crude beats.
// Pure timing logic with an injectable scene and timer so it is testable with fake timers.
import type { BoothSceneState, CaseDefinition, FrameId, GlassParams, SceneState } from '../types';

export interface ReconstructionTimers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface ReconstructionScene {
  applyFrameState(frameId: FrameId, state: SceneState): void;
}

export interface ReconstructionPlayerOptions {
  scene: ReconstructionScene;
  timers?: ReconstructionTimers;
  reducedMotion?: boolean;
}

export interface ReconstructionPlayer {
  /** Plays the reveal; `onDone` fires once at the end. Returns a cancel function. */
  play(caseDef: CaseDefinition, onDone: () => void): () => void;
  /** Freezes the running reveal (document hidden). No-op when nothing is playing. */
  pause(): void;
  /** Continues a paused reveal from where it stopped. */
  resume(): void;
}

const defaultTimers: ReconstructionTimers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/** True when the user asks for reduced motion (safe where matchMedia is missing). */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const FRAME_MS = 1000 / 30;
const BOOTH_LID_OPEN = 70;

/**
 * Booth reveal (design E7) as timed steps relative to the end of the frame holds. One continuous
 * shot that starts from the `lantern` state (door wide open, seal torn, bulb base in the socket):
 *  beat 0 (0-500):    key light dims to 35 percent, the housing glass brightens on the closed case,
 *  beat 1 (500-1500): hands lift the lid (0 to 70 degrees) then take the bulb: case open and empty,
 *                     the direct view shows no person,
 *  beat 2 (1500-2500): the real socket glows amber, the hands carry the bulb to the reflected
 *                     socket and seat it,
 *  beat 3 (2500-3400): the door swings shut, the beam ignites, the hands withdraw.
 * Geometry (lid, door) and light (glass, socket, beam) carry every event, so it reads muted.
 */
function boothSteps(caseDef: CaseDefinition): { atMs: number; state: SceneState }[] {
  const final = caseDef.reveal.reducedMotionFinal;
  const beats = caseDef.reveal.beats;
  const start = caseDef.scenes['lantern' as FrameId];
  if (final.kind !== 'projection-booth' || beats.length !== 4) return [];
  const [b0, b1, b2, b3] = beats as [typeof beats[0], typeof beats[0], typeof beats[0], typeof beats[0]];
  const from = start?.kind === 'projection-booth' ? start : final;
  const base: BoothSceneState = {
    ...from, doorDeg: 90, seal: 'torn', beam: false, socketBulb: true,
    keyLight: 0.35, glassBright: 1, socketGlow: 0,
    glass: { shelfCase: { lidDeg: 0, bulbInside: true }, hands: { pose: 'none', t: 0 } },
  };
  const out: { atMs: number; state: SceneState }[] = [];
  const push = (atMs: number, patch: Partial<BoothSceneState>): void => {
    out.push({ atMs, state: { ...base, ...patch } });
  };
  const glass = (lidDeg: number, bulbInside: boolean, pose: GlassParams['hands']['pose'], t: number): GlassParams => (
    { shelfCase: { lidDeg, bulbInside }, hands: { pose, t } }
  );
  const n = (durationMs: number): number => Math.max(1, Math.round(durationMs / FRAME_MS));
  const at = (beat: typeof b0, k: number, steps: number): number => beat.atMs + Math.round((k * beat.durationMs) / steps);

  // Beat 0: light dims, glass brightens (steps include the beat end).
  const s0 = n(b0.durationMs);
  for (let k = 0; k < s0; k++) {
    push(at(b0, k, s0), { keyLight: 1 - 0.65 * ((k + 1) / s0), glassBright: 0.5 + 0.5 * ((k + 1) / s0) });
  }
  // Beat 1: first half lifts the lid, second half takes the bulb (case open and empty).
  const s1 = n(b1.durationMs);
  const h1 = Math.floor(s1 / 2);
  for (let k = 0; k < h1; k++) {
    const t = (k + 1) / h1;
    push(at(b1, k, s1), { glass: glass(BOOTH_LID_OPEN * t, true, 'lift', t) });
  }
  for (let k = h1; k < s1; k++) {
    push(at(b1, k, s1), { glass: glass(BOOTH_LID_OPEN, false, 'carry', (k - h1 + 1) / (s1 - h1)) });
  }
  // Beat 2: the real socket glows and the hands seat the bulb in the reflected socket.
  const s2 = n(b2.durationMs);
  for (let k = 0; k < s2; k++) {
    const t = (k + 1) / s2;
    push(at(b2, k, s2), { socketGlow: Math.min(1, t * 2), glass: glass(BOOTH_LID_OPEN, false, 'seat', t) });
  }
  // Beat 3: the door swings shut (first 2/3), then the beam ignites; hands withdraw throughout.
  const s3 = n(b3.durationMs);
  const swing = Math.max(1, Math.floor((s3 * 2) / 3));
  for (let k = 0; k < s3; k++) {
    const door = 90 * (1 - Math.min(1, (k + 1) / swing));
    push(at(b3, k, s3), {
      doorDeg: door, beam: k >= swing, socketGlow: k >= swing ? 0 : 1,
      glass: glass(BOOTH_LID_OPEN, false, 'withdraw', (k + 1) / s3),
    });
  }
  return out.map((step) => (step.atMs === at(b3, s3 - 1, s3) ? { ...step, state: { ...(step.state as BoothSceneState), packRadius: final.packRadius, hexKeyOnBench: final.hexKeyOnBench, seal: final.seal } } : step));
}


/**
 * Lobby beats as timed steps (ms after the frame holds). Every state derives from the case's
 * reducedMotionFinal, so the sequence ends where the still begins:
 *  beat 0: key light dims to 40 percent and the footprint rim brightens,
 *  beat 1: a wet shoeprint forms inside the dry footprint (shoeprint.progress ramps 0 to 1) in an empty room,
 *  beat 2: a drop falls (dropFall 0 to 1), then a ripple ring spreads (ripple 0 to 1).
 * Geometry and light carry each event, so the sequence reads with sound off.
 */
function lobbySteps(caseDef: CaseDefinition): { atMs: number; state: SceneState }[] {
  const final = caseDef.reveal.reducedMotionFinal;
  const beats = caseDef.reveal.beats;
  if (final.kind !== 'lobby-leak' || beats.length !== 3) return [];
  const [b0, b1, b2] = beats as [typeof beats[0], typeof beats[0], typeof beats[0]];
  const dimLight = final.keyLight ?? 0.4;
  const rim = final.footprintRim ?? 1;
  const base = { ...final, keyLight: 1, footprintRim: 0, dropFall: 0, ripple: 0, drop: false, shoeprint: null };
  const dimmed = { ...base, keyLight: dimLight, footprintRim: rim };
  const steps: { atMs: number; state: SceneState }[] = [{ atMs: b0.atMs, state: dimmed }];
  const printSteps = Math.max(1,Math.round(b1.durationMs / FRAME_MS));
  for (let k = 1; k <= printSteps; k++) {
    steps.push({
      atMs: b1.atMs + Math.round(((k - 1) * b1.durationMs) / printSteps),
      state: { ...dimmed, shoeprint: { progress: k / printSteps } },
    });
  }
  const printed = { ...dimmed, shoeprint: { progress: 1 } };
  const fallMs = Math.round(b2.durationMs * 0.5);
  const fallSteps = Math.max(1,Math.round(fallMs / FRAME_MS));
  for (let k = 1; k <= fallSteps; k++) {
    const progress = k / fallSteps;
    steps.push({atMs:b2.atMs + Math.round((k-1)*fallMs/fallSteps),
      state:{...printed,drop:true,dropFall:progress*progress}});
  }
  const rippleSteps = Math.max(1,Math.round((b2.durationMs-fallMs) / FRAME_MS));
  for (let k = 1; k <= rippleSteps; k++) {
    steps.push({
      atMs: b2.atMs + fallMs + Math.round(((k - 1) * (b2.durationMs - fallMs)) / rippleSteps),
      state: { ...printed, drop: false, ripple: k / rippleSteps },
    });
  }
  return steps;
}

/** Timed beat steps for a case, relative to the end of the frame holds. */
export function beatSteps(caseDef: CaseDefinition): { atMs: number; state: SceneState }[] {
  if (caseDef.reveal.reducedMotionFinal.kind === 'lobby-leak') return lobbySteps(caseDef);
  return boothSteps(caseDef);
}

export function createReconstructionPlayer(options: ReconstructionPlayerOptions): ReconstructionPlayer {
  const timers = options.timers ?? defaultTimers;
  // Pause state of the one active play(): unfired entries are rescheduled relative to elapsed time.
  let active: { pause(): void; resume(): void } | null = null;
  return {
    pause() { active?.pause(); },
    resume() { active?.resume(); },
    play(caseDef, onDone) {
      let handle: unknown;
      let cancelled = false;
      const entries: { ms: number; fn: () => void }[] = [];
      let startedAt = Date.now();
      let elapsed = 0;
      let cursor = 0;
      let paused = false;
      const clock = () => elapsed + Date.now() - startedAt;
      const schedule = (): void => {
        const entry = entries[cursor];
        if (!entry || paused || cancelled) return;
        handle = timers.setTimeout(() => {
          if (paused || cancelled) return;
          // Skip obsolete poses on a busy device. Draw only the current playhead.
          const now = clock();
          while (entries[cursor+1] && entries[cursor+1]!.ms <= now) cursor++;
          entries[cursor++]!.fn();
          schedule();
        }, Math.max(0,entry.ms-clock()));
      };
      const at = (ms: number, fn: () => void): void => { entries.push({ ms, fn }); };
      const { holdMs, beats, reducedMotionFinal } = caseDef.reveal;
      const hold = Math.max(holdMs, 400);
      const solved = caseDef.solution;
      solved.forEach((frame, i) => {
        at(i * hold, () => {
          const s = caseDef.scenes[frame];
          if (s) options.scene.applyFrameState(frame, s);
        });
      });
      const framesEnd = solved.length * hold;
      const lastFrame = solved[solved.length - 1] as FrameId;
      if (options.reducedMotion) {
        // No transitions: frames, then the final state as a still.
        at(framesEnd, () => {
          options.scene.applyFrameState(lastFrame, reducedMotionFinal);
          onDone();
        });
      } else {
        let end = framesEnd;
        beatSteps(caseDef).forEach(({ atMs, state }) => {
          at(framesEnd + atMs, () => options.scene.applyFrameState(lastFrame, state));
        });
        beats.forEach((beat) => {
          end = Math.max(end, framesEnd + beat.atMs + beat.durationMs);
        });
        at(end, () => {
          options.scene.applyFrameState(lastFrame, reducedMotionFinal);
          onDone();
        });
      }
      startedAt = Date.now();
      schedule();
      const control = {
        pause(): void {
          if (paused || cancelled) return;
          paused = true;
          elapsed += Date.now() - startedAt;
          timers.clearTimeout(handle);
        },
        resume(): void {
          if (!paused || cancelled) return;
          paused = false;
          startedAt = Date.now();
          schedule();
        },
      };
      active = control;
      return () => {
        cancelled = true;
        timers.clearTimeout(handle);
        if (active === control) active = null;
      };
    },
  };
}
