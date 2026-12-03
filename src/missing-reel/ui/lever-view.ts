import type { BenchController, BenchControllerState } from '../controller/bench-controller';

export const LEVER_READY_LABEL = 'Check order: submit your cut';
export const LEVER_BUSY_LABEL = 'Lever disabled — playback in progress';
export const LEVER_DRAG_PX = 40;
export const LEVER_TRAVEL_PX = 56;

const reducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const LEVER_RETURN_MS = 160;
export function createLeverView(host: HTMLElement, controller: BenchController): { render(s: BenchControllerState): void } {
  const lever = document.createElement('button');
  lever.type = 'button';
  lever.className = 'lever';
  const handle = document.createElement('span');
  handle.className = 'lever-handle';
  handle.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'lever-label';
  label.textContent = 'Check order';
  lever.append(handle,label);
  host.appendChild(lever);

  let startY: number | null = null;
  let pulled = false; // a drag already submitted
  let suppressClick = false;

  // Under reduced motion the handle never travels.
  const setHandle = (px: number): void => { handle.style.transform = `translateY(${reducedMotion() ? 0 : px}px)`; };
  let returnTimer: ReturnType<typeof setTimeout> | undefined;
  const submit = (): void => {
    setHandle(LEVER_TRAVEL_PX);
    controller.pull();
    // A wrong cut leaves the game in 'playing': the handle returns to raised.
    if (controller.getState().phase === 'playing') {
      clearTimeout(returnTimer);
      returnTimer = setTimeout(() => { if (startY === null) setHandle(0); }, LEVER_RETURN_MS);
    }
  };

  lever.addEventListener('pointerdown', (e) => {
    if (lever.disabled) return;
    startY = e.clientY;
    pulled = false;
    lever.setPointerCapture?.(e.pointerId);
  });
  lever.addEventListener('pointermove', (e) => {
    if (startY === null || lever.disabled) return;
    const dy = e.clientY - startY;
    setHandle(Math.max(0, Math.min(LEVER_TRAVEL_PX, dy)));
    if (!pulled && dy >= LEVER_DRAG_PX) {
      pulled = true;
      suppressClick = true;
      submit();
    }
  });
  const release = (): void => {
    startY = null;
    const phase = controller.getState().phase;
    setHandle(phase === 'revealing' || phase === 'solved' ? LEVER_TRAVEL_PX : 0);
  };
  lever.addEventListener('pointerup', release);
  lever.addEventListener('pointercancel', () => { suppressClick = false; release(); });
  // click covers tap, Enter and Space.
  lever.addEventListener('click', () => {
    if (suppressClick) { suppressClick = false; return; }
    if (!lever.disabled) submit();
  });

  return {
    render(s) {
      const ready = s.phase === 'playing';
      lever.disabled = !ready;
      lever.setAttribute('aria-label', ready ? LEVER_READY_LABEL : LEVER_BUSY_LABEL);
      if (s.phase === 'revealing' || s.phase === 'solved') setHandle(LEVER_TRAVEL_PX);
      else if (!ready) setHandle(0);
    },
  };
}
