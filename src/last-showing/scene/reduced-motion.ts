// Reduced_Motion state: the OS `prefers-reduced-motion` query read at startup and kept live via its
// `change` event (15.12), OR-ed with a Menu override (15.11). GPU-free and standalone.

const QUERY = '(prefers-reduced-motion: reduce)';

/** Minimal slice of MediaQueryList used here; supports both modern and legacy listener APIs. */
export interface MotionQuery {
  matches: boolean;
  addEventListener?(type: 'change', listener: (e: { matches: boolean }) => void): void;
  removeEventListener?(type: 'change', listener: (e: { matches: boolean }) => void): void;
  addListener?(listener: (e: { matches: boolean }) => void): void;
  removeListener?(listener: (e: { matches: boolean }) => void): void;
}

export type MatchMediaFn = (query: string) => MotionQuery;

export interface ReducedMotion {
  /** True when the OS preference or the Menu override asks for reduced motion. */
  isActive(): boolean;
  /** Menu override: true forces Reduced_Motion on; false defers to the OS preference. */
  setOverride(on: boolean): void;
  getOverride(): boolean;
  /** Calls `fn` with the new effective value whenever it changes. Returns an unsubscribe function. */
  subscribe(fn: (active: boolean) => void): () => void;
  /** Detaches the media query listener and drops all subscribers. */
  dispose(): void;
}

function defaultMatchMedia(): MatchMediaFn | undefined {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? (q) => window.matchMedia(q)
    : undefined;
}

/** True when the OS asks for reduced motion (false where matchMedia is missing). */
export function prefersReducedMotion(matchMedia: MatchMediaFn | undefined = defaultMatchMedia()): boolean {
  return matchMedia ? matchMedia(QUERY).matches : false;
}

export function createReducedMotion(
  options: { matchMedia?: MatchMediaFn; override?: boolean } = {},
): ReducedMotion {
  const mm = options.matchMedia ?? defaultMatchMedia();
  const query = mm ? mm(QUERY) : undefined;
  let os = query ? query.matches : false;
  let override = options.override ?? false;
  const subscribers = new Set<(active: boolean) => void>();
  let last = os || override;

  const emitIfChanged = (): void => {
    const now = os || override;
    if (now === last) return;
    last = now;
    for (const fn of [...subscribers]) fn(now);
  };

  const onChange = (e: { matches: boolean }): void => {
    os = e.matches;
    emitIfChanged();
  };

  if (query) {
    if (query.addEventListener) query.addEventListener('change', onChange);
    else query.addListener?.(onChange);
  }

  return {
    isActive: () => os || override,
    setOverride(on) {
      override = on;
      emitIfChanged();
    },
    getOverride: () => override,
    subscribe(fn) {
      subscribers.add(fn);
      return () => {
        subscribers.delete(fn);
      };
    },
    dispose() {
      if (query) {
        if (query.removeEventListener) query.removeEventListener('change', onChange);
        else query.removeListener?.(onChange);
      }
      subscribers.clear();
    },
  };
}
