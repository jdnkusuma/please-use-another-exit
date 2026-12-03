import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLeverView, LEVER_TRAVEL_PX } from './lever-view';

function setup(reduced: boolean, phaseAfter: string) {
  window.matchMedia = ((q: string) => ({ matches: reduced && q.includes('reduce') })) as never;
  const state = { phase: 'playing' };
  const controller = { pull: vi.fn(() => { state.phase = phaseAfter; }), getState: () => state } as never;
  const host = document.createElement('div');
  const view = createLeverView(host, controller);
  view.render({ phase: 'playing' } as never);
  const lever = host.querySelector('.lever') as HTMLButtonElement;
  const handle = host.querySelector('.lever-handle') as HTMLElement;
  return { lever, handle, view };
}

describe('lever view', () => {
  afterEach(() => vi.useRealTimers());
  it('lowers 56px on a pull and returns to raised after a wrong cut', () => {
    vi.useFakeTimers();
    const { lever, handle } = setup(false, 'playing');
    lever.click();
    expect(handle.style.transform).toBe(`translateY(${LEVER_TRAVEL_PX}px)`);
    vi.advanceTimersByTime(300);
    expect(handle.style.transform).toBe('translateY(0px)');
  });
  it('stays lowered when the cut is right', () => {
    vi.useFakeTimers();
    const { lever, handle, view } = setup(false, 'revealing');
    lever.click();
    view.render({ phase: 'revealing' } as never);
    vi.advanceTimersByTime(300);
    expect(handle.style.transform).toBe(`translateY(${LEVER_TRAVEL_PX}px)`);
  });
  it('does not travel under reduced motion', () => {
    const { lever, handle } = setup(true, 'revealing');
    lever.click();
    expect(handle.style.transform).toBe('translateY(0px)');
  });
});
