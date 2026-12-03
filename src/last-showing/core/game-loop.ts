/**
 * The single requestAnimationFrame chain for Last_Showing (Requirement 16.1).
 * Pure of Three.js: rendering and state advance are injected.
 */

export const DEFAULT_MAX_DELTA = 0.1;

export interface GameLoopDeps {
  /** Advance every animation by deltaSeconds. Returns true if a render is needed. Called every frame. */
  onFrame(deltaSeconds: number): boolean;
  render(): void;
  /** Maximum Frame_Delta in seconds (default 0.1, Requirement 16.5). */
  maxDelta?: number;
}

export interface GameLoop {
  start(): void;
  pause(): void;
}

export function createGameLoop(deps: GameLoopDeps): GameLoop {
  let raf = 0;
  let last: number | null = null;
  let running = false;

  const tick = (ts: number): void => {
    if (!running) return;
    const deltaMs = last === null ? 0 : ts - last;
    last = ts;
    const max = deps.maxDelta ?? DEFAULT_MAX_DELTA;
    const delta = Math.min(max, Math.max(0, deltaMs / 1000));
    // onFrame always runs so the Stuck_Timer advances even when nothing is dirty (16.6).
    const dirty = deps.onFrame(delta);
    if (dirty) deps.render();
    if (running) raf = requestAnimationFrame(tick);
  };

  return {
    start() {
      if (running) return;
      running = true;
      last = null;
      raf = requestAnimationFrame(tick);
    },
    pause() {
      running = false;
      cancelAnimationFrame(raf);
      last = null;
    },
  };
}
