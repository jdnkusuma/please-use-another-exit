// Porchlight view: the SVG house plus one transparent button per window, laid over the art
// with the same ART/cellRect constants. Bricks get no button, so they cannot be tapped.
import type { Board } from '../core/board';
import { computeState, posKey, type BoardState, type Pos } from '../core/engine';
import { ART, cellRect, renderHouse, type WindowVisual } from './art';
import { mountFx, type WinControl, type WinPhase } from './fx';
import { planWave } from './wave';

export type PlayState = 'playing' | 'conflict' | 'solved';

export interface View {
  /** Apply a new candle set to the art and buttons. Returns the computed state. */
  update(candles: ReadonlySet<string>, origin?: Pos): BoardState;
  /**
   * Run the first tap's one-time work (style recalc for the new rules, flame markup parsing, wave planning)
   * once, in one synchronous task with no frame in between, then restore the exact state. No-op after a tap.
   */
  prewarm(): void;
  /** The element the ending listens on for a skip tap. */
  house: HTMLElement;
  /** Start the ending (see Fx.playWin). */
  playWin(onPhase: (p: WinPhase) => void): WinControl;
}

function visualsFor(board: Board, candles: ReadonlySet<string>, st: BoardState): WindowVisual[][] {
  return board.cells.map((row, r) =>
    row.map((_, c) => (candles.has(posKey(r, c)) ? 'candle' : st.lit[r]![c] ? 'lit' : 'unlit')),
  );
}

function label(r: number, c: number, v: WindowVisual, conflict: boolean): string {
  const what = v === 'candle' ? 'candle' : v === 'lit' ? 'lit' : 'unlit';
  return `Row ${r + 1}, column ${c + 1}, ${what}${conflict ? ', in conflict' : ''}`;
}
const where = (k: string): string => {
  const [r, c] = k.split(',').map(Number) as [number, number];
  return `row ${r + 1}, column ${c + 1}`;
};

export function mountView(
  root: HTMLElement,
  board: Board,
  initial: ReadonlySet<string>,
  onToggle: (r: number, c: number) => void,
  /** Show only this part of the façade (art units). Used for the small Practice_House. */
  crop?: { x: number; y: number; w: number; h: number },
): View {
  const vb = crop ?? { x: 0, y: 0, w: ART.W, h: ART.H };
  const st0 = computeState(board, initial);
  const exceeded0 = new Set<string>();
  st0.clues.forEach((v, k) => v.exceeded && exceeded0.add(k));

  const house = document.createElement('div');
  house.className = 'house house-frame';
  house.style.aspectRatio = `${vb.w} / ${vb.h}`;
  // Baked facade image under the live art; Practice (crop) keeps the self-contained flat art.
  const baked = !crop;
  house.innerHTML =
    (baked ? '<img class="facade" src="/porchlight/facade.webp" alt="" aria-hidden="true" draggable="false" fetchpriority="high">' : '') +
    renderHouse({ board, visuals: visualsFor(board, initial, st0), exceeded: exceeded0 }, { baked });
  const fx = mountFx(house, board);
  if (crop) house.querySelectorAll('svg').forEach((el) => el.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`));
  const layer = document.createElement('div');
  layer.className = 'hit-layer';
  house.appendChild(layer);
  root.appendChild(house);

  const buttons = new Map<string, HTMLButtonElement>();
  // Visually hidden live region: conflicts, exceeded clues and the solve are spoken, not just drawn.
  const live = document.createElement('div');
  live.className = 'sr-live';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');
  root.appendChild(live);
  let prevConflicts = new Set<string>();
  let prevExceeded = new Set<string>(exceeded0);
  let prevSolved = st0.solved;
  let rover = '';
  function setRover(k: string): void {
    rover = k;
    buttons.forEach((btn, key) => btn.tabIndex = key === k ? 0 : -1);
  }
  function onArrow(e: KeyboardEvent, r: number, c: number): void {
    const dir: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    let target: string | null = null;
    if (e.key === 'Home' || e.key === 'End') {
      const keys = [...buttons.keys()];
      target = e.key === 'Home' ? keys[0]! : keys[keys.length - 1]!;
    } else if (dir[e.key]) {
      const [dr, dc] = dir[e.key]!;
      let best = Infinity;
      buttons.forEach((_, k) => {
        const [kr, kc] = k.split(',').map(Number) as [number, number];
        const along = (kr - r) * dr + (kc - c) * dc;
        if (along <= 0) return;
        const across = Math.abs((kr - r) * dc) + Math.abs((kc - c) * dr);
        const score = along + across * 100; // stay in the line first, then the nearest line
        if (score < best) { best = score; target = k; }
      });
    } else return;
    e.preventDefault();
    if (target) buttons.get(target)?.focus();
  }
  for (let r = 0; r < board.rows; r++) {
    for (let c = 0; c < board.cols; c++) {
      if (board.cells[r]![c]!.kind !== 'window') continue;
      const rect = cellRect(r, c);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'win-btn';
      b.dataset['r'] = String(r);
      b.dataset['c'] = String(c);
      b.style.left = `${((rect.x - vb.x) / vb.w) * 100}%`;
      b.style.top = `${((rect.y - vb.y) / vb.h) * 100}%`;
      b.style.width = `${(rect.w / vb.w) * 100}%`;
      b.style.height = `${(rect.h / vb.h) * 100}%`;
      // The candle appears on press, not on release.
      b.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        onToggle(r, c);
      });
      // Keyboard activation arrives as a click with detail 0; pointer clicks were handled above.
      b.addEventListener('click', (e) => {
        if (e.detail === 0) onToggle(r, c);
      });
      b.tabIndex = -1;
      b.addEventListener('focus', () => setRover(posKey(r, c)));
      b.addEventListener('keydown', (e) => onArrow(e, r, c));
      layer.appendChild(b);
      buttons.set(posKey(r, c), b);
      if (!rover) rover = posKey(r, c);
    }
  }

  if (rover) setRover(rover);
  const wins = new Map<string, Element>();
  house.querySelectorAll('.win').forEach((el) => wins.set(`${el.getAttribute('data-r')},${el.getAttribute('data-c')}`, el));
  const spills = new Map<string, Element>();
  house.querySelectorAll('.spill').forEach((el) => spills.set(`${el.getAttribute('data-r')},${el.getAttribute('data-c')}`, el));
  const clues = new Map<string, Element>();
  house.querySelectorAll('.clue').forEach((el) => clues.set(`${el.getAttribute('data-r')},${el.getAttribute('data-c')}`, el));

  // Light wave. The art only ever receives the final state plus a per-window delay; CSS transitions
  // (opacity only) draw the travel. Windows outside the plan keep their attributes, so their running
  // transitions are neither restarted nor retargeted, and a retargeted window continues from its
  // current computed opacity.
  const reducedMq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let prevCandles = new Set(initial);
  function update(candles: ReadonlySet<string>, origin?: Pos): BoardState {
    const st = computeState(board, candles);
    const vis = visualsFor(board, candles, st);
    const conflictKeys = new Set(st.conflicts.map((p) => posKey(p.r, p.c)));
    const instant = !origin || reducedMq?.matches === true;
    const plan = new Map<string, { delay: number; dir: string; dark: boolean }>();
    if (origin && !instant) {
      for (const s of planWave(board, prevCandles, candles, origin)) {
        plan.set(posKey(s.pos.r, s.pos.c), { delay: s.delay, dir: s.dir, dark: s.kind === 'dark' });
      }
    }
    const originKey = origin ? posKey(origin.r, origin.c) : '';
    if (instant) house.classList.add('wave-off');
    buttons.forEach((btn, k) => {
      const [r, c] = k.split(',').map(Number) as [number, number];
      const v = vis[r]![c]!;
      const win = wins.get(k) as HTMLElement | undefined;
      const step = plan.get(k);
      if (win) {
        if (step) {
          win.style.setProperty('--wd', `${step.delay}ms`);
          // Darkness retreats the way the light came, so the facing side keeps its old direction.
          if (!step.dark) win.setAttribute('data-from', step.dir);
        } else {
          win.style.setProperty('--wd', '0ms');
          if (k === originKey || instant) win.setAttribute('data-from', 'X');
        }
        win.setAttribute('data-state', v);
      }
      spills.get(k)?.setAttribute('data-state', v);
      btn.setAttribute('aria-label', label(r, c, v, conflictKeys.has(k)));
    });
    if (instant) {
      void house.offsetWidth; // commit the final state with transitions off, then re-enable them
      house.classList.remove('wave-off');
    }
    prevCandles = new Set(candles);
    st.clues.forEach((cl, k) => clues.get(k)?.setAttribute('data-exceeded', cl.exceeded ? '1' : '0'));
    root.dataset['state'] = (st.solved ? 'solved' : st.conflicts.length > 0 ? 'conflict' : 'playing') satisfies PlayState;
    fx.update(st, candles, !!origin, origin);
    const nowConflicts = new Set(conflictKeys);
    const nowExceeded = new Set<string>();
    st.clues.forEach((cl, k) => cl.exceeded && nowExceeded.add(k));
    if (origin) {
      const parts: string[] = [];
      const newC = [...nowConflicts].filter((k) => !prevConflicts.has(k));
      if (newC.length) parts.push(`Conflict: candles in ${newC.map(where).join(' and ')} can see each other.`);
      for (const k of nowExceeded) if (!prevExceeded.has(k)) parts.push(`Clue at ${where(k)} exceeded: ${st.clues.get(k)!.count} candles, needs ${st.clues.get(k)!.target}.`);
      if (st.solved && !prevSolved) parts.push('Solved. Every window is lit.');
      if (parts.length) live.textContent = parts.join(' ');
      else if (prevConflicts.size && !nowConflicts.size) live.textContent = 'No conflicts.';
    }
    prevConflicts = nowConflicts;
    prevExceeded = nowExceeded;
    prevSolved = st.solved;
    return st;
  }

  update(initial);
  let touched = false;
  function prewarm(): void {
    const first = buttons.keys().next().value;
    if (touched || !first || !house.isConnected) return;
    const [r, c] = first.split(',').map(Number) as [number, number];
    const alt = new Set(prevCandles);
    if (alt.has(first)) alt.delete(first);
    else alt.add(first);
    const keep = live.textContent;
    const back = new Set(prevCandles);
    house.classList.add('wave-off'); // no transitions: nothing may be left fading after the dry run
    update(alt, { r, c });
    void house.offsetWidth; // force style recalc and layout for the candle state
    update(back, { r, c });
    void house.offsetWidth;
    house.classList.remove('wave-off');
    live.textContent = keep;
    // drop everything the dry run created
    house.querySelectorAll('.snuff-fx').forEach((el) => el.remove());
    house.querySelectorAll('.win').forEach((el) => {
      (el as HTMLElement).style.setProperty('--wd', '0ms');
      el.setAttribute('data-from', 'X');
    });
  }
  const origUpdate = update;
  return { update: (cs, o) => ((touched ||= !!o), origUpdate(cs, o)), prewarm, house, playWin: (onPhase) => fx.playWin(onPhase) };
}

export const PREMISE_TEXT =
  'Light every window. Match each seal with candles beside it. Candles that see each other bring a knock.';

export interface PremiseOptions {
  /** Called once, when the premise is first shown. The controller records `premiseSeen` here. */
  onSeen?: () => void;
}

export interface PremiseHandle {
  /** Remove the premise. Call on the first Gesture. Safe to call twice. */
  retire(): void;
  /** The premise element, or null once retired. */
  readonly el: HTMLElement | null;
}

/**
 * The one-time premise: one line of plain text. It takes no input (pointer-events are off in CSS and
 * it holds no controls), so the House is playable at once. It stays until `retire()` is called.
 */
export function mountPremise(host: HTMLElement, opts: PremiseOptions = {}): PremiseHandle {
  let el: HTMLElement | null = document.createElement('div');
  el.className = 'premise';
  el.setAttribute('role', 'note');
  const line = document.createElement('p');
  line.className = 'premise-line';
  line.textContent = PREMISE_TEXT;
  line.style.whiteSpace = 'normal'; // longer than the old short lines, so it must wrap
  el.appendChild(line);
  host.appendChild(el);
  opts.onSeen?.();
  return {
    retire() {
      el?.remove();
      el = null;
    },
    get el() {
      return el;
    },
  };
}
