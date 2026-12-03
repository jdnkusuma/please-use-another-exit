import { describe, expect, it } from 'vitest';
import { keyToIntent } from './keyboard-map';
import { initialState, reduce, type Effect, type MachineEvent, type MachineState, type PointerEvt, type Target } from './pointer-machine';
import { dropIndex, hitTest, type StripLayout } from './strip-hit-test';

const ev = (type: PointerEvt['type'], t: number, x: number, y: number, target: Target = { kind: 'none' },
  dropIndex: number | null = 0, pointerId = 1): PointerEvt => ({ type, pointerId, t, x, y, target, dropIndex });

function run(events: MachineEvent[], s: MachineState = initialState): { state: MachineState; effects: Effect[] } {
  const effects: Effect[] = [];
  for (const e of events) {
    const r = reduce(s, e);
    s = r.state;
    effects.push(...r.effects);
  }
  return { state: s, effects };
}

const body = (i: number): Target => ({ kind: 'body', index: i });
const grip = (i: number): Target => ({ kind: 'grip', index: i });

describe('pointer-machine body tap', () => {
  it('previews at exactly 10 px path and 500 ms', () => {
    const r = run([ev('down', 0, 0, 0, body(2)), ev('move', 250, 10, 0), ev('up', 500, 10, 0)]);
    expect(r.effects).toEqual([{ type: 'preview', index: 2 }]);
    expect(r.state.pointers).toEqual({});
  });
  it('does not preview when path exceeds 10 px', () => {
    const r = run([ev('down', 0, 0, 0, body(2)), ev('move', 50, 10.5, 0), ev('up', 100, 10.5, 0)]);
    expect(r.effects).toEqual([]);
    expect(r.state.pointers).toEqual({});
  });
  it('path counts out-and-back wiggle', () => {
    const r = run([ev('down', 0, 0, 0, body(0)), ev('move', 10, 6, 0), ev('move', 20, 0, 0), ev('up', 30, 0, 0)]);
    expect(r.effects).toEqual([]);
  });
  it('slow release with small path still previews; cancel does nothing', () => {
    expect(run([ev('down', 0, 0, 0, body(1)), ev('up', 900, 0, 0)]).effects).toEqual([{ type: 'preview', index: 1 }]);
    expect(run([ev('down', 0, 0, 0, body(1)), ev('cancel', 5, 0, 0)]).effects).toEqual([]);
  });
  it('down on none stays idle', () => {
    expect(run([ev('down', 0, 0, 0)]).state).toEqual(initialState);
  });
});

describe('pointer-machine grip drag', () => {
  it('starts at 10 px even on a quick swipe', () => {
    expect(run([ev('down', 0, 0, 0, grip(1)), ev('move', 16, 20, 0)]).effects).toEqual([{ type: 'beginDrag', index: 1 }]);
    expect(run([ev('down', 0, 0, 0, grip(1)), ev('move', 300, 9, 0)]).effects).toEqual([]);
    expect(run([ev('down', 0, 0, 0, grip(1)), ev('move', 150, 10, 0)]).effects).toEqual([{ type: 'beginDrag', index: 1 }]);
  });
  it('a grip tap does nothing', () => {
    expect(run([ev('down', 0, 0, 0, grip(1)), ev('up', 50, 0, 0)]).effects).toEqual([]);
  });
  it('commits inside the strip, cancels outside, on cancel and Escape', () => {
    const start = [ev('down', 0, 0, 0, grip(1)), ev('move', 200, 30, 0, { kind: 'none' }, 2)];
    expect(run([...start, ev('move', 250, 60, 0, { kind: 'none' }, 3), ev('up', 300, 60, 0, { kind: 'none' }, 3)]).effects)
      .toEqual([{ type: 'beginDrag', index: 1 }, { type: 'dragHover', index: 3 }, { type: 'commitDrag', from: 1, to: 3 }]);
    expect((a=>a[a.length-1])(run([...start, ev('up', 300, 60, 400, { kind: 'none' }, null)]).effects)).toEqual({ type: 'cancelDrag' });
    expect((a=>a[a.length-1])(run([...start, ev('cancel', 300, 0, 0)]).effects)).toEqual({ type: 'cancelDrag' });
    const esc = run([...start, { type: 'escape' }]);
    expect(esc.effects[esc.effects.length - 1]).toEqual({ type: 'cancelDrag' });
    expect(esc.state.pointers).toEqual({});
  });
  it('a body press never becomes a drag', () => {
    expect(run([ev('down', 0, 0, 0, body(1)), ev('move', 400, 5, 0), ev('move', 500, 50, 0)]).effects).toEqual([]);
  });
  it('second pointer tap during a drag previews without touching the drag', () => {
    const r = run([
      ev('down', 0, 0, 0, grip(0)), ev('move', 200, 30, 0, { kind: 'none' }, 1),
      ev('down', 210, 100, 0, body(3), 3, 2), ev('up', 230, 100, 0, body(3), 3, 2),
      ev('up', 300, 40, 0, { kind: 'none' }, 1),
    ]);
    expect(r.effects).toEqual([
      { type: 'beginDrag', index: 0 }, { type: 'preview', index: 3 }, { type: 'commitDrag', from: 0, to: 1 },
    ]);
  });
});

describe('keyboard-map', () => {
  const ctx = { pickedUp: false, slot: 1, slotCount: 4 };
  it('maps strip keys', () => {
    expect(keyToIntent(ctx, { key: ' ' })).toEqual({ type: 'pickUp' });
    expect(keyToIntent(ctx, { key: 'Enter' })).toEqual({ type: 'preview' });
    expect(keyToIntent(ctx, { key: 'p' })).toEqual({ type: 'preview' });
    expect(keyToIntent(ctx, { key: 'ArrowRight' })).toEqual({ type: 'focus', index: 2 });
  });
  it('maps picked-up keys and does not wrap', () => {
    const p = { ...ctx, pickedUp: true };
    expect(keyToIntent(p, { key: 'ArrowLeft' })).toEqual({ type: 'move', to: 0 });
    expect(keyToIntent({ ...p, slot: 0 }, { key: 'ArrowLeft' })).toBeNull();
    expect(keyToIntent({ ...p, slot: 3 }, { key: 'ArrowRight' })).toBeNull();
    expect(keyToIntent(p, { key: ' ' })).toEqual({ type: 'drop' });
    expect(keyToIntent(p, { key: 'Enter' })).toEqual({ type: 'drop' });
    expect(keyToIntent(p, { key: 'Escape' })).toEqual({ type: 'cancel' });
    expect(keyToIntent(p, { key: 'p' })).toBeNull();
  });
  it('undo on Ctrl/Cmd+Z outside text fields only', () => {
    expect(keyToIntent(ctx, { key: 'z', ctrlKey: true })).toEqual({ type: 'undo' });
    expect(keyToIntent(ctx, { key: 'Z', metaKey: true })).toEqual({ type: 'undo' });
    expect(keyToIntent({ ...ctx, inTextField: true }, { key: 'z', ctrlKey: true })).toBeNull();
    expect(keyToIntent(ctx, { key: 'z', ctrlKey: true, shiftKey: true })).toBeNull();
  });
});

describe('strip-hit-test', () => {
  const slot = (x: number) => ({ body: { x, y: 0, w: 40, h: 50 }, grip: { x, y: 50, w: 40, h: 10 } });
  const layout: StripLayout = { strip: { x: 0, y: 0, w: 200, h: 60 }, slots: [slot(0), slot(50), slot(100), slot(150)] };
  it('hits exact rectangles with no slop', () => {
    expect(hitTest(layout, 0, 0)).toEqual({ kind: 'body', index: 0 });
    expect(hitTest(layout, 39.9, 49.9)).toEqual({ kind: 'body', index: 0 });
    expect(hitTest(layout, 40, 10)).toEqual({ kind: 'none' });
    expect(hitTest(layout, 50, 50)).toEqual({ kind: 'grip', index: 1 });
    expect(hitTest(layout, 10, 60)).toEqual({ kind: 'none' });
  });
  it('drop index is null outside the strip and nearest slot in gaps', () => {
    expect(dropIndex(layout, 10, 60)).toBeNull();
    expect(dropIndex(layout, -1, 10)).toBeNull();
    expect(dropIndex(layout, 120, 10)).toBe(2);
    expect(dropIndex(layout, 44, 10)).toBe(0);
    expect(dropIndex(layout, 46, 10)).toBe(1);
  });
});
