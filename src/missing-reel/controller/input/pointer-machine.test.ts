import { describe, expect, it } from 'vitest';
import { projectionBooth as c } from '../../cases/projection-booth';
import { createBenchController } from '../bench-controller';
import {
  initialState, reduce, TAP_MAX_PATH, DRAG_MIN_DISPLACEMENT,
  type Effect, type MachineEvent, type MachineState, type PointerEvt, type Target,
} from './pointer-machine';

const ev = (
  type: PointerEvt['type'], t: number, x: number, y = 0,
  target: Target = { kind: 'none' }, dropIndex: number | null = null, pointerId = 1,
): PointerEvt => ({ type, pointerId, t, x, y, target, dropIndex });

function run(events: MachineEvent[]) {
  let state: MachineState = initialState;
  const effects: Effect[] = [];
  for (const e of events) {
    const r = reduce(state, e);
    state = r.state;
    effects.push(...r.effects);
  }
  return { state, effects };
}

const last = <T,>(a: T[]): T | undefined => a[a.length - 1];
const body = (i: number): Target => ({ kind: 'body', index: i });
const grip = (i: number): Target => ({ kind: 'grip', index: i });

/** Apply machine effects to a real controller. */
function apply(b: ReturnType<typeof createBenchController>, effects: Effect[]): void {
  for (const f of effects) {
    if (f.type === 'preview') b.preview(f.index);
    else if (f.type === 'beginDrag') b.beginDrag(f.index);
    else if (f.type === 'dragHover') b.dragHover(f.index);
    else if (f.type === 'commitDrag') b.commitDrag(f.from, f.to);
    else b.cancelDrag();
  }
}

describe('pointer-machine tap vs drag thresholds', () => {
  const tapCases: Array<[string, number, number, boolean]> = [
    ['exactly 500 ms and 10 px', 500, TAP_MAX_PATH, true],
    ['just over 500 ms, 10 px (design B2: still previews)', 501, TAP_MAX_PATH, true],
    ['500 ms, just over 10 px', 500, TAP_MAX_PATH + 0.01, false],
    ['short and still', 50, 0, true],
  ];
  it.each(tapCases)('body press %s', (_n, ms, px, previews) => {
    const { effects } = run([
      ev('down', 0, 0, 0, body(2)),
      ev('move', ms / 2, px / 2),
      ev('move', ms - 1, px),
      ev('up', ms, px),
    ]);
    expect(effects).toEqual(previews ? [{ type: 'preview', index: 2 }] : []);
  });

  it('preview never changes the Cut or history for any of the four frames', () => {
    for (let i = 0; i < 4; i++) {
      for (const ms of [100, 500, 900]) {
        const b = createBenchController(c, { phase: 'playing' });
        const cut = b.getState().cut.slice();
        const { effects } = run([ev('down', 0, 0, 0, body(i)), ev('up', ms, 0)]);
        expect(effects).toEqual([{ type: 'preview', index: i }]);
        apply(b, effects);
        expect(b.getState().cut).toEqual(cut);
        expect(b.getState().history).toEqual([]);
        expect(b.getState().selected).toBe(cut[i]);
      }
    }
  });

  const gripCases: Array<[string, number, number, boolean]> = [
    ['at 150 ms and 10 px', 150, DRAG_MIN_DISPLACEMENT, true],
    ['quick deliberate swipe', 16, 50, true],
    ['under 10 px', 500, DRAG_MIN_DISPLACEMENT - 0.5, false],
  ];
  it.each(gripCases)('grip press %s', (_n, ms, px, drags) => {
    const { effects } = run([ev('down', 0, 0, 0, grip(1)), ev('move', ms, px, 0, { kind: 'none' }, 1)]);
    expect(effects.some((f) => f.type === 'beginDrag')).toBe(drags);
  });

  it('grip released without dragging does nothing', () => {
    const { effects, state } = run([ev('down', 0, 0, 0, grip(1)), ev('up', 100, 3)]);
    expect(effects).toEqual([]);
    expect(state.pointers).toEqual({});
  });

  it('drag released outside the strip restores the Cut at press', () => {
    const b = createBenchController(c, { phase: 'playing' });
    const cut = b.getState().cut.slice();
    const { effects } = run([
      ev('down', 0, 0, 0, grip(0)),
      ev('move', 200, 40, 0, { kind: 'none' }, 1),
      ev('move', 250, 80, 0, { kind: 'none' }, 2),
      ev('up', 300, 80, 200, { kind: 'none' }, null),
    ]);
    expect(last(effects)).toEqual({ type: 'cancelDrag' });
    expect(effects.some((f) => f.type === 'commitDrag')).toBe(false);
    apply(b, effects);
    expect(b.getState().cut).toEqual(cut);
    expect(b.getState().history).toEqual([]);
    expect(b.getState().dragFrom).toBeNull();
  });

  it('drag released on a slot commits a move', () => {
    const b = createBenchController(c, { phase: 'playing' });
    const { effects } = run([
      ev('down', 0, 0, 0, grip(0)),
      ev('move', 200, 40, 0, { kind: 'none' }, 1),
      ev('up', 300, 80, 0, { kind: 'none' }, 2),
    ]);
    expect(last(effects)).toEqual({ type: 'commitDrag', from: 0, to: 2 });
    apply(b, effects);
    expect(b.getState().history).toHaveLength(1);
  });

  it('pointer cancel mid-drag cancels and restores; cancel mid-press does nothing', () => {
    const b = createBenchController(c, { phase: 'playing' });
    const cut = b.getState().cut.slice();
    const d = run([
      ev('down', 0, 0, 0, grip(0)),
      ev('move', 200, 40, 0, { kind: 'none' }, 1),
      ev('cancel', 250, 40),
    ]);
    expect(last(d.effects)).toEqual({ type: 'cancelDrag' });
    expect(d.state.pointers).toEqual({});
    apply(b, d.effects);
    expect(b.getState().cut).toEqual(cut);
    expect(b.getState().dragFrom).toBeNull();

    const p = run([ev('down', 0, 0, 0, body(1)), ev('cancel', 10, 0)]);
    expect(p.effects).toEqual([]);
    expect(p.state.pointers).toEqual({});
  });

  it('second pointer tap during a drag previews without changing the Cut', () => {
    const b = createBenchController(c, { phase: 'playing' });
    const cut = b.getState().cut.slice();
    const { effects, state } = run([
      ev('down', 0, 0, 0, grip(0), null, 1),
      ev('move', 200, 40, 0, { kind: 'none' }, 1, 1),
      ev('down', 210, 100, 0, body(3), null, 2),
      ev('up', 260, 100, 0, body(3), null, 2),
    ]);
    expect(last(effects)).toEqual({ type: 'preview', index: 3 });
    expect(state.pointers[1]?.kind).toBe('dragging');
    apply(b, effects);
    expect(b.getState().selected).toBe(cut[3]);
    expect(b.getState().cut).toEqual(cut);
    expect(b.getState().history).toEqual([]);
  });

  it('a second grip press during a drag cannot start another drag', () => {
    const { state } = run([
      ev('down', 0, 0, 0, grip(0), null, 1),
      ev('move', 200, 40, 0, { kind: 'none' }, 1, 1),
      ev('down', 210, 100, 0, grip(2), null, 2),
    ]);
    expect(state.pointers[2]).toBeUndefined();
  });
});
