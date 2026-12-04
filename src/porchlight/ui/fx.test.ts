// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { parseBoard } from '../core/board';
import { computeState } from '../core/engine';
import { REFERENCE_BOARD } from '../data/boards';
import { CATCH_MS, CURTAIN_CLOSE_MS, SNUFF_MS, SPARK_MS, WIN_HOLD_MS, curtainDelay, conflictWindow, mountFx } from './fx';

describe('conflictWindow', () => {
  it('uses one of the two windows for an adjacent pair', () => {
    expect(conflictWindow({ r: 2, c: 1 }, { r: 2, c: 2 })).toEqual({ r: 2, c: 1 });
  });
  it('uses a window strictly between a distant pair, in a row or a column', () => {
    expect(conflictWindow({ r: 0, c: 0 }, { r: 0, c: 4 })).toEqual({ r: 0, c: 2 });
    expect(conflictWindow({ r: 0, c: 3 }, { r: 4, c: 3 })).toEqual({ r: 2, c: 3 });
    expect(conflictWindow({ r: 1, c: 0 }, { r: 1, c: 2 })).toEqual({ r: 1, c: 1 });
  });
});

describe('ending timing', () => {
  it('holds at least 1.5 s and ripples row by row', () => {
    expect(WIN_HOLD_MS).toBeGreaterThanOrEqual(1500);
    expect(WIN_HOLD_MS).toBeLessThanOrEqual(2000);
    expect(curtainDelay(1, 0)).toBeGreaterThan(curtainDelay(0, 0));
    expect(curtainDelay(0, 4)).toBeGreaterThan(curtainDelay(0, 0));
    expect(curtainDelay(4, 4) + CURTAIN_CLOSE_MS).toBeLessThan(1500);
  });
});
// Candle contact (task 14.2): sparks, catch, settle; snuff on removal.
describe('candle contact', () => {
  const setup = () => {
    const parsed = parseBoard(REFERENCE_BOARD);
    if (!parsed.ok) throw new Error(parsed.error);
    const house = document.createElement('div');
    document.body.appendChild(house);
    const fx = mountFx(house, parsed.board);
    const run = (keys: string[], animate: boolean) => {
      const set = new Set(keys);
      fx.update(computeState(parsed.board, set), set, animate);
    };
    return { house, run };
  };
  it('a placed candle starts at spark with three sparks, then catch at 80 ms and settle at 200 ms', () => {
    vi.useFakeTimers();
    const { house, run } = setup();
    run(['1,1'], true);
    const flame = house.querySelector('.flame-fx')!;
    expect(flame.classList.contains('steady')).toBe(false);
    expect(flame.querySelectorAll('.fl-spark')).toHaveLength(3);
    expect(flame.getAttribute('data-phase')).toBe('spark');
    vi.advanceTimersByTime(SPARK_MS);
    expect(flame.getAttribute('data-phase')).toBe('catch');
    vi.advanceTimersByTime(CATCH_MS - SPARK_MS);
    expect(flame.getAttribute('data-phase')).toBe('settle');
    vi.useRealTimers();
  });
  it('a restored candle burns steadily without sparks', () => {
    const { house, run } = setup();
    run(['1,1'], false);
    const flame = house.querySelector('.flame-fx')!;
    expect(flame.classList.contains('steady')).toBe(true);
    expect(flame.getAttribute('data-phase')).toBe('settle');
  });
  it('removing a candle leaves a snuffed flame with a wisp that is cleaned up', () => {
    vi.useFakeTimers();
    const { house, run } = setup();
    run(['1,1'], true);
    run([], true);
    expect(house.querySelector('.flame-fx')).toBeNull();
    expect(house.querySelectorAll('.snuff-fx .sn-wisp')).toHaveLength(1);
    vi.advanceTimersByTime(SNUFF_MS);
    expect(house.querySelector('.snuff-fx')).toBeNull();
    vi.useRealTimers();
  });
});
