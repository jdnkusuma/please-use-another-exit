// Porchlight feedback layer (task 4.3).
// Everything that moves lives in a second, unfiltered <svg> stacked over the house art, so the
// paper-grain filter on #art is never re-rasterised by an animation frame. The art itself changes
// state instantly (the light wave is CSS on the window art, see view.ts and wave.ts); this layer draws conflict
// marks, and flickers the flames with CSS transform/opacity.
import type { Board } from '../core/board';
import { posKey, type BoardState, type Pos } from '../core/engine';
import { ART, cellRect } from './art';
import { WAVE_STEP_MS } from './wave';

/**
 * The window that shows the drawn-back curtain for a sightline. An adjacent pair has no window in
 * between, so the first of the two is used; otherwise the middle of the windows between them.
 */
export function conflictWindow(a: Pos, b: Pos): Pos {
  const dr = Math.sign(b.r - a.r);
  const dc = Math.sign(b.c - a.c);
  const gap = Math.max(Math.abs(b.r - a.r), Math.abs(b.c - a.c)) - 1;
  if (gap <= 0) return { r: a.r, c: a.c };
  const k = Math.floor((gap + 1) / 2);
  return { r: a.r + dr * k, c: a.c + dc * k };
}

const NS = 'http://www.w3.org/2000/svg';
const cellKey = posKey;

// ---------- marks (cell space is 60 x 66, same as art.ts) ----------

/** A tall silhouette holding a curtain back. `right` mirrors it so the pair does not look stamped. */
function figureMark(right: boolean, hasCandle: boolean): string {
  const inner =
    // drawn-back drape: parchment cloth with a dark edge and folds
    `<g class="cm-drape"><path d="M11 16H22.4C21.4 24 18.6 31 18.8 38C19 44 15.6 49 13 53H11Z" fill="#EAD9B6" stroke="#131827" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M15 18C15.4 28 14.6 40 13 51M19 20C19.6 28 17.4 34 17.8 40" fill="none" stroke="#131827" stroke-opacity=".45" stroke-width=".9"/></g>` +
    // the figure: head, long coat, one raised arm hauling the cloth
    `<g class="cm-figure"><circle cx="25.4" cy="24" r="3.5" fill="#131827"/>` +
    `<path d="M20.6 31.4Q25.4 27.4 30.4 31.4L31.4 53H19.6Z" fill="#131827"/>` +
    `<path d="M21.4 32L19.6 25.4" stroke="#131827" stroke-width="2.2" stroke-linecap="round" fill="none"/></g>`;
  // with a candle on this sill, step the figure out of its way
  const body = hasCandle ? `<g transform="translate(-6 0)">${inner}</g>` : inner;
  return right ? `<g transform="translate(60 0) scale(-1 1)">${body}</g>` : body;
}

/**
 * The paired Conflict mark, scored into the sill itself: a jagged crack running the full sill width plus a bold
 * "///" at both ends that reaches above and below the ledge (clear of the glass, which ends at y 53). Parchment
 * strokes on a dark keyline, so it reads by shape and value, not by colour. Both sills of a pair carry the same mark.
 */
function scratchMark(): string {
  const crack = 'M3 60.4L9 58.2L14 62L19 58.4L24 62.2L30 58.6L36 62L41 58.4L46 62.2L51 58.6L57 61';
  const slashes = (x: number): string => {
    const d = [0, 4.6, 9.2].map((o) => `M${x + o} 65.6L${x + o + 3.4} 54.6`).join('');
    return (
      `<path d="${d}" stroke="#131827" stroke-width="4.4" stroke-linecap="butt" fill="none"/>` +
      `<path d="${d}" stroke="#EAD9B6" stroke-width="2.4" stroke-linecap="butt" fill="none"/>`
    );
  };
  return (
    `<g clip-path="url(#fx-sill-clip)">` +
    `<path d="${crack}" stroke="#131827" stroke-width="3.2" stroke-linejoin="miter" fill="none"/>` +
    `<path d="${crack}" stroke="#EAD9B6" stroke-width="1.5" stroke-linejoin="miter" fill="none"/>` +
    `${slashes(4)}${slashes(41)}</g>`
  );
}

/** Where the wick tip sits in cell space (the candle symbol is drawn at 18.5,20.6 scaled 1.15; wick top is 10,9.4). */
const WICK = { x: 30, y: 31.4 };
/** Ignition phases (design: spark 0-80 ms, catch 80-200 ms, settle 200-400 ms); the keyframes in the CSS use the same times. */
export const SPARK_MS = 80;
export const CATCH_MS = 200;
export const SETTLE_MS = 400;
/** Time the snuffed flame and its wisp stay on screen after a candle is removed. */
export const SNUFF_MS = 300;
const SPARKS: ReadonlyArray<readonly [number, number]> = [
  [-4.2, -5],
  [3.6, -6.4],
  [0.6, -8.2],
];
function flameMarkup(): string {
  const sparks = SPARKS.map(
    ([dx, dy]) => `<circle class="fl-spark" cx="${WICK.x}" cy="${WICK.y}" r=".85" fill="#FFF0BE" style="--sx:${dx}px;--sy:${dy}px"/>`,
  ).join('');
  return (
    `<g class="fl-sparks">${sparks}</g>` +
    `<g class="fl-glow-in"><ellipse class="fl-glow" cx="30" cy="30" rx="15" ry="13" fill="url(#fx-glow)"/></g>` +
    `<g class="fl-body"><g class="fl-flick"><use href="#fx-flame" x="18.5" y="20.6" width="23" height="34.5"/></g></g>`
  );
}
/** The flame of a removed candle: it shrinks away and a faint wisp of smoke rises. */
function snuffMarkup(): string {
  return (
    `<g class="sn-flame"><use href="#fx-flame" x="18.5" y="20.6" width="23" height="34.5"/></g>` +
    `<path class="sn-wisp" d="M${WICK.x} ${WICK.y - 1.4}C27.6 ${WICK.y - 5} 32.4 ${WICK.y - 8} 29.8 ${WICK.y - 12}S30.6 ${WICK.y - 16} 29.6 ${WICK.y - 18.6}" fill="none" stroke="#EAD9B6" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round"/>`
  );
}
function defs(): string {
  return (
    `<defs>` +
    `<linearGradient id="fx-cool" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#394459"/><stop offset="1" stop-color="#131827"/></linearGradient>` +
    `<radialGradient id="fx-amber" cx=".5" cy=".62" r=".78"><stop offset="0" stop-color="#EDAC58"/><stop offset=".55" stop-color="#EDAC58"/><stop offset="1" stop-color="#42333F"/></radialGradient>` +
    `<radialGradient id="fx-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#EAD9B6" stop-opacity=".5"/><stop offset="1" stop-color="#EAD9B6" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="fx-cloth-l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#EDAC58"/><stop offset="1" stop-color="#EAD9B6"/></linearGradient>` +
    `<linearGradient id="fx-cloth-r" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#EDAC58"/><stop offset="1" stop-color="#EAD9B6"/></linearGradient>` +
    `<linearGradient id="fx-folds" x1="0" y1="0" x2=".34" y2="0" spreadMethod="repeat"><stop offset="0" stop-color="#42333F" stop-opacity="0"/><stop offset=".5" stop-color="#42333F" stop-opacity=".2"/><stop offset="1" stop-color="#42333F" stop-opacity="0"/></linearGradient>` +
    `<radialGradient id="fx-warm" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF0BE" stop-opacity=".85"/><stop offset=".45" stop-color="#FFF0BE" stop-opacity=".35"/><stop offset="1" stop-color="#EDAC58" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="fx-wax" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF0BE" stop-opacity=".55"/><stop offset=".45" stop-color="#FFF0BE" stop-opacity=".95"/><stop offset="1" stop-color="#EDAC58" stop-opacity=".7"/></linearGradient>` +
    `<clipPath id="fx-sill-clip"><rect x="1" y="54" width="58" height="12.5"/></clipPath>` +
    `<symbol id="fx-flame" viewBox="0 0 20 30" overflow="visible">` +
    `<path d="M10 11.4C5.9 9.2 7.2 4.6 9.2 .8C11.9 4.3 14 8.6 10 11.4Z" fill="#EAD9B6" stroke="#131827" stroke-opacity=".75" stroke-width=".7"/>` +
    `<path d="M10 10.4C8.5 9 8.8 6.6 9.6 4.6C10.8 6.5 11.7 8.8 10 10.4Z" fill="#FFF0BE"/></symbol>` +
    `</defs>`
  );
}

// ---------- scripted performances (task 8.6) ----------
export interface PerformanceStep {
  /** Called when the step starts. */
  enter(): void;
  /** How long the step lasts before the next one starts. */
  ms: number;
}
export interface PerformanceOptions {
  /** Reduced_Motion: no step plays; `onDone` runs at once and only the final still pose shows. */
  reducedMotion: boolean;
  /** Runs exactly once, after the last step, after a skip, or at once under Reduced_Motion. */
  onDone(): void;
  /** Runs before `onDone` when the performance ends early (skip, stop or Reduced_Motion). Sets the final still pose. */
  onFinal?(): void;
}
export interface PerformanceControl {
  /** Jump to the final still pose and the hand-off. No effect once done. */
  skip(): void;
  /** Same as `skip`; used when the run changes under the performance. */
  stop(): void;
  isDone(): boolean;
}

/** Chain timed steps with timers, then hand off. Pure timing: the steps change attributes, CSS animates. */
export function runPerformance(steps: readonly PerformanceStep[], opts: PerformanceOptions): PerformanceControl {
  let done = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const finish = (early: boolean): void => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    if (early) opts.onFinal?.();
    opts.onDone();
  };
  const go = (i: number): void => {
    if (done) return;
    const s = steps[i];
    if (!s) return finish(false);
    s.enter();
    timer = setTimeout(() => go(i + 1), s.ms);
  };
  if (opts.reducedMotion || steps.length === 0) finish(true);
  else go(0);
  return { skip: () => finish(true), stop: () => finish(true), isDone: () => done };
}

// ---------- ending (task 4.4) ----------
/** Solved house is held untouched this long before the curtains start (requirement: at least 1.5 s). */
export const WIN_HOLD_MS = 1800;
/** One curtain closing. */
export const CURTAIN_CLOSE_MS = 320;
const CURTAIN_ROW_MS = 140;
const CURTAIN_COL_MS = 40;
/** The hand waves this long before the result is offered. */
export const WIN_HAND_MS = 2000;
export type WinPhase = 'hold' | 'curtains' | 'hand' | 'result';
/** Delay before the curtain of window (r, c) starts closing: a ripple down the house, row by row. */
export function curtainDelay(r: number, c: number): number {
  return r * CURTAIN_ROW_MS + c * CURTAIN_COL_MS;
}
/** Time from the start of the curtain phase until the last curtain is shut. */
export function curtainsTotalMs(board: Board): number {
  let last = 0;
  for (let r = 0; r < board.rows; r++)
    for (let c = 0; c < board.cols; c++) if (board.cells[r]![c]!.kind === 'window') last = Math.max(last, curtainDelay(r, c));
  return last + CURTAIN_CLOSE_MS;
}
/** A candle seen through the closed cloth: a dim wax shadow, a lighter backlit wax body and a flame bloom. */
function candleThroughCloth(): string {
  return (
    `<g class="cu-glow cu-candle">` +
    `<rect x="22.4" y="33.4" width="15.2" height="20" rx="5" fill="#42333F" fill-opacity=".3"/>` +
    `<rect x="24.7" y="35" width="10.6" height="18" rx="1.6" fill="url(#fx-wax)"/>` +
    `<path d="M24.7 35H35.3" stroke="#42333F" stroke-opacity=".45" stroke-width="1"/>` +
    `<ellipse cx="30" cy="29" rx="12" ry="13" fill="url(#fx-warm)"/>` +
    `<ellipse cx="30" cy="28.4" rx="3.6" ry="6.2" fill="#FFF0BE" fill-opacity=".95"/>` +
    `</g>`
  );
}
function curtainMarkup(candle: boolean): string {
  // Backlit cloth: honey at the outer edge warming to parchment where the candle shines through,
  // with broad soft folds (repeating low-opacity gradient), not bars.
  const panel = (x: number, side: 'l' | 'r'): string =>
    `<g class="cu-panel cu-${side}">` +
    `<rect x="${x}" y="16" width="19.6" height="37" fill="url(#fx-cloth-${side})"/>` +
    `<rect x="${x}" y="16" width="19.6" height="37" fill="url(#fx-folds)"/>` +
    `<path d="M${x} 52.2H${x + 19.6}" stroke="#EDAC58" stroke-opacity=".9" stroke-width="1.6"/></g>`;
  return (
    panel(11, 'l') +
    panel(29.4, 'r') +
    `<ellipse class="cu-glow" cx="30" cy="35" rx="17" ry="18" fill="url(#fx-warm)"/>` +
    (candle ? candleThroughCloth() : '') +
    `<path d="M30 17V52" stroke="#42333F" stroke-opacity=".22" stroke-width=".8"/>`
  );
}
/** A dormer in the roof with a lit window; the hand comes up from its sill. */
function atticMarkup(): string {
  return (
    `<g class="attic-fx">` +
    `<polygon points="222,144 241,127 260,144" fill="#394459" stroke="#131827" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<rect x="226" y="143" width="30" height="26" fill="#42333F" stroke="#131827" stroke-width="1.2"/>` +
    `<rect x="230" y="147" width="22" height="19" fill="#EDAC58"/>` +
    `<path d="M241 147V166M230 156.5H252" stroke="#131827" stroke-width="1.2"/>` +
    `<clipPath id="attic-clip"><rect x="230" y="147" width="22" height="19"/></clipPath>` +
    `<g clip-path="url(#attic-clip)"><g transform="translate(246 168)"><g class="hand-fx">` +
    `<path d="M-3.4 2V-7.2H3.4V2Z" fill="#EAD9B6" stroke="#131827" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M-3 -7.2V-13M-1 -7.2V-14.6M1 -7.2V-14.2M3 -7.2V-12.4" stroke="#131827" stroke-width="2.9" stroke-linecap="round"/>` +
    `<path d="M-3 -7.2V-13M-1 -7.2V-14.6M1 -7.2V-14.2M3 -7.2V-12.4" stroke="#EAD9B6" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M-3.4 -3L-6.6 -6.4" stroke="#131827" stroke-width="2.9" stroke-linecap="round"/>` +
    `<path d="M-3.4 -3L-6.6 -6.4" stroke="#EAD9B6" stroke-width="1.5" stroke-linecap="round"/>` +
    `</g></g></g>` +
    `<rect x="224" y="168" width="34" height="3" fill="#EAD9B6" stroke="#131827" stroke-width="1"/>` +
    `</g>`
  );
}
// ---------- ambient (task 14.3) ----------
/** At most one ambient event per this long, plus jitter. Rare enough that every nearby change reads as the player's own. */
export const AMBIENT_MIN_MS = 20_000;
export const AMBIENT_JITTER_MS = 12_000;
export const AMBIENT_SHOW_MS = 3200;
/** Extra wait after a conflict mark's light reaches its window, so the figure arrives with the light, not before. */
const MARK_LAG_MS = 120;
/** A distant attic window, above the playable grid (art y < 188): a faint flicker, or a figure crossing it. */
function ambientMarkup(figure: boolean): string {
  return (
    `<g class="amb-fx ${figure ? 'amb-figure' : 'amb-flicker'}">` +
    `<polygon points="222,144 241,127 260,144" fill="#394459" stroke="#131827" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<rect x="226" y="143" width="30" height="26" fill="#42333F" stroke="#131827" stroke-width="1.2"/>` +
    `<rect class="amb-pane" x="230" y="147" width="22" height="19" fill="#EDAC58"/>` +
    (figure ? `<g class="amb-who"><circle cx="241" cy="154" r="2.6" fill="#131827"/><path d="M236 166Q241 158 246 166Z" fill="#131827"/></g>` : '') +
    `<path d="M241 147V166M230 156.5H252" stroke="#131827" stroke-width="1.2"/>` +
    `</g>`
  );
}
export interface WinControl {
  /** Jump to the final frame (closed curtains, hand, result). */
  skip(): void;
  /** Cancel timers without changing the picture. */
  stop(): void;
}
export interface Fx {
  /**
   * Run the ending: hold, curtain ripple, attic hand, result. `onPhase` is called for each phase,
   * synchronously for the first. With reduced motion the final frame is shown at once.
   */
  playWin(onPhase: (p: WinPhase) => void): WinControl;
  /**
   * Show the new state: flames, conflict figures and scratches. With `animate`, a new candle sparks, catches and settles
   * and a removed one is snuffed with a wisp; without it (first render, restore) flames appear already burning.
   */
  update(st: BoardState, candles: ReadonlySet<string>, animate?: boolean, origin?: Pos): void;
}

export function mountFx(house: HTMLElement, board: Board): Fx {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'fx-art');
  svg.setAttribute('viewBox', `0 0 ${ART.W} ${ART.H}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = defs() + `<g class="fx-conflicts"></g><g class="fx-curtains"></g><g class="fx-flames"></g><g class="fx-snuffs"></g><g class="fx-scratches"></g><g class="fx-attic"></g><g class="fx-ambient"></g>`;
  house.appendChild(svg);
  const conflicts = svg.querySelector('.fx-conflicts')!;
  const flames = svg.querySelector('.fx-flames')!;
  const snuffs = svg.querySelector('.fx-snuffs')!;
  const scratches = svg.querySelector('.fx-scratches')!;
  const curtains = svg.querySelector('.fx-curtains')!;
  const attic = svg.querySelector('.fx-attic')!;
  const ambient = svg.querySelector('.fx-ambient')!;

  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = (): boolean => mq?.matches ?? false;
  const syncPause = (): void => {
    svg.classList.toggle('paused', document.hidden);
  };
  document.addEventListener('visibilitychange', syncPause);
  syncPause();

  const flameEls = new Map<string, Element>();
  const figureEls = new Map<string, Element>();
  const scratchEls = new Map<string, Element>();

  const place = (parent: Element, r: number, c: number, cls: string, markup: string, extra = ''): Element => {
    const g = document.createElementNS(NS, 'g');
    const { x, y } = cellRect(r, c);
    g.setAttribute('class', cls);
    g.setAttribute('transform', `translate(${x} ${y})`);
    g.setAttribute('data-r', String(r));
    g.setAttribute('data-c', String(c));
    if (extra) g.setAttribute('style', extra);
    g.innerHTML = markup;
    parent.appendChild(g);
    return g;
  };

  /** Keep `have` in step with `want`: drop stale entries at once, create missing ones. */
  const sync = (have: Map<string, Element>, want: Set<string>, make: (k: string) => Element, gone?: (k: string) => void): void => {
    for (const [k, el] of have) {
      if (!want.has(k)) {
        el.remove();
        have.delete(k);
        gone?.(k);
      }
    }
    for (const k of want) if (!have.has(k)) have.set(k, make(k));
  };
  const rc = (k: string): [number, number] => k.split(',').map(Number) as [number, number];

  const phaseTimers = new Map<string, Array<ReturnType<typeof setTimeout>>>();
  const clearPhases = (k: string): void => {
    phaseTimers.get(k)?.forEach(clearTimeout);
    phaseTimers.delete(k);
  };
  function update(st: BoardState, candles: ReadonlySet<string>, animate = false, origin?: Pos): void {
    // A conflict mark appears when the light wave reaches it: its distance from the tapped window, at wave speed.
    const lag = (r: number, c: number): string =>
      animate && origin && !reduced() ? `--cd:${Math.max(Math.abs(r - origin.r), Math.abs(c - origin.c)) * WAVE_STEP_MS + MARK_LAG_MS}ms` : '--cd:0ms';
    // flames: flicker is CSS; phase offset per window so they do not pulse in step. A candle placed by the
    // player ignites (data-phase spark -> catch -> settle, drawn by CSS keyframes of the same length).
    const ignite = animate && !reduced();
    sync(
      flameEls,
      new Set(candles),
      (k) => {
        const [r, c] = rc(k);
        const g = place(flames, r, c, ignite ? 'flame-fx' : 'flame-fx steady', flameMarkup(), `--fl-delay:-${((r * 5 + c * 3) % 7) * 0.37}s`);
        g.setAttribute('data-phase', ignite ? 'spark' : 'settle');
        if (ignite) {
          const set = (ph: string) => () => g.setAttribute('data-phase', ph);
          phaseTimers.set(k, [setTimeout(set('catch'), SPARK_MS), setTimeout(set('settle'), CATCH_MS)]);
        }
        return g;
      },
      (k) => {
        clearPhases(k);
        if (!animate || reduced()) return;
        // snuff: the flame shrinks, a wisp rises, then the ghost is removed
        const [r, c] = rc(k);
        const ghost = place(snuffs, r, c, 'snuff-fx', snuffMarkup());
        setTimeout(() => ghost.remove(), SNUFF_MS);
      },
    );
    // conflicts: a drawn-back curtain in one window on each shared sightline...
    const figures = new Set<string>();
    for (const [a, b] of st.sightlines) {
      const w = conflictWindow(a, b);
      figures.add(cellKey(w.r, w.c));
    }
    sync(figureEls, figures, (k) => {
      const [r, c] = rc(k);
      return place(conflicts, r, c, 'conflict-fx', figureMark((r + c) % 2 === 1, candles.has(k)), lag(r, c));
    });
    // ...and a paired scratch on the sill of both candles that see each other.
    sync(scratchEls, new Set(st.conflicts.map((p) => cellKey(p.r, p.c))), (k) => {
      const [r, c] = rc(k);
      return place(scratches, r, c, 'scratch-fx', scratchMark(), lag(r, c));
    });
  }

  // Ambient: one rare, faint event in the attic window, never inside a playable window. Off for reduced motion,
  // while hidden and once the ending starts.
  let ambientTimer: ReturnType<typeof setTimeout> | undefined;
  let ambientOff = false;
  const stopAmbient = (): void => {
    clearTimeout(ambientTimer);
    ambientTimer = undefined;
    ambient.replaceChildren();
  };
  const scheduleAmbient = (): void => {
    clearTimeout(ambientTimer);
    if (ambientOff || reduced() || document.hidden) return;
    ambientTimer = setTimeout(() => {
      if (ambientOff || document.hidden) return;
      ambient.innerHTML = ambientMarkup(Math.random() < 0.5);
      ambientTimer = setTimeout(() => {
        ambient.replaceChildren();
        scheduleAmbient();
      }, AMBIENT_SHOW_MS);
    }, AMBIENT_MIN_MS + Math.random() * AMBIENT_JITTER_MS);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAmbient();
    else scheduleAmbient();
  });
  scheduleAmbient();

  let winTimers: Array<ReturnType<typeof setTimeout>> = [];
  const stopWin = (): void => {
    winTimers.forEach(clearTimeout);
    winTimers = [];
  };
  function closeCurtains(animated: boolean): void {
    curtains.replaceChildren();
    for (let r = 0; r < board.rows; r++) {
      for (let c = 0; c < board.cols; c++) {
        if (board.cells[r]![c]!.kind !== 'window') continue;
        const g = place(
          curtains,
          r,
          c,
          animated ? 'curtain-fx' : 'curtain-fx static',
          curtainMarkup(flameEls.has(cellKey(r, c))),
          animated ? `animation-delay:${curtainDelay(r, c)}ms` : '',
        );
        g.setAttribute('data-delay', String(curtainDelay(r, c)));
      }
    }
  }
  function showHand(animated: boolean): void {
    attic.innerHTML = atticMarkup();
    attic.setAttribute('class', animated ? 'fx-attic attic-in' : 'fx-attic static');
  }
  function playWin(onPhase: (p: WinPhase) => void): WinControl {
    stopWin();
    ambientOff = true;
    stopAmbient();
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      stopWin();
      closeCurtains(false);
      showHand(false);
      onPhase('result');
    };
    if (reduced()) {
      finish();
      return { skip: () => undefined, stop: stopWin };
    }
    const after = (ms: number, fn: () => void): void => {
      winTimers.push(setTimeout(fn, ms));
    };
    onPhase('hold');
    after(WIN_HOLD_MS, () => {
      if (done) return;
      onPhase('curtains');
      closeCurtains(true);
      after(curtainsTotalMs(board), () => {
        if (done) return;
        onPhase('hand');
        showHand(true);
        after(WIN_HAND_MS, finish);
      });
    });
    return {
      skip: finish,
      stop: stopWin,
    };
  }
  return { update, playWin };
}
