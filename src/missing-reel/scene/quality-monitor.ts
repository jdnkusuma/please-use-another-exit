// Frame-time monitor (design G, Requirements 19.2 to 19.4). Pure: no DOM, no timers. The caller feeds it
// requestAnimationFrame timestamps, and only during full-rate periods (transition, reveal, drag).
export type QualityTier = 'standard' | 'low';

export const SLOW_AVERAGE_MS = 50;
export const SLOW_WINDOW_MS = 500;
export const IGNORE_FRAMES_AFTER_DISCONTINUITY = 10;

/** True for software rasterisers (SwiftShader, llvmpipe, generic "software"). */
export function isSoftwareRenderer(renderer: string | null | undefined): boolean {
  return !!renderer && /swiftshader|llvmpipe|software/i.test(renderer);
}

export interface QualityMonitorOptions {
  /** Called once, when the session latches into the low tier. */
  onLow: () => void;
  /** Unmasked renderer string; a software renderer starts the session in low. */
  rendererString?: string | null;
}

export interface QualityMonitor {
  readonly tier: QualityTier;
  /** A full-rate period begins. Discards stale samples. */
  beginPeriod(): void;
  /** The full-rate period ended (frames stop being sampled). */
  endPeriod(): void;
  /** One requestAnimationFrame timestamp (ms). Ignored outside a period or once latched. */
  frame(timestampMs: number): void;
  /** Visibility change or restored context: drops the next 10 frames. */
  discontinuity(): void;
}

export function createQualityMonitor(opts: QualityMonitorOptions): QualityMonitor {
  let tier: QualityTier = 'standard';
  let active = false;
  let last: number | null = null;
  let skip = 0;
  let deltas: number[] = [];
  let sum = 0;

  const latch = (): void => {
    if (tier === 'low') return;
    tier = 'low';
    active = false;
    deltas = [];
    opts.onLow();
  };

  const reset = (): void => {
    last = null;
    deltas = [];
    sum = 0;
  };

  if (isSoftwareRenderer(opts.rendererString)) latch();

  return {
    get tier() {
      return tier;
    },
    beginPeriod() {
      if (tier === 'low') return;
      active = true;
      reset();
    },
    endPeriod() {
      active = false;
      reset();
    },
    discontinuity() {
      skip = IGNORE_FRAMES_AFTER_DISCONTINUITY;
      reset();
    },
    frame(ts) {
      if (!active || tier === 'low') return;
      if (skip > 0) {
        skip--;
        last = ts;
        return;
      }
      if (last === null) {
        last = ts;
        return;
      }
      const d = ts - last;
      last = ts;
      if (!(d >= 0) || !Number.isFinite(d)) return;
      deltas.push(d);
      sum += d;
      // Keep the shortest trailing window that still spans more than 500 ms.
      while (deltas.length > 1 && sum - (deltas[0] as number) > SLOW_WINDOW_MS) sum -= deltas.shift() as number;
      if (sum > SLOW_WINDOW_MS && sum / deltas.length > SLOW_AVERAGE_MS) latch();
    },
  };
}
