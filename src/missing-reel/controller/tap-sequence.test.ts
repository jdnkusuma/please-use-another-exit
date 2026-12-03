import { describe, expect, it } from 'vitest';
import { projectionBooth as c } from '../cases/projection-booth';
import { createBenchController } from './bench-controller';
import { initialState, reduce, type MachineState, type PointerEvt } from './input/pointer-machine';
import { dropIndex, hitTest, type StripLayout } from './input/strip-hit-test';

// Design B3 layout at 320 x 568: bodies y 380..456, grips y 464..508, pitch 62, width 54.
const layout: StripLayout = {
  strip: { x: 0, y: 380, w: 320, h: 128 },
  slots: [0, 1, 2, 3].map((i) => ({
    body: { x: 8 + 62 * i, y: 380, w: 54, h: 76 },
    grip: { x: 8 + 62 * i, y: 464, w: 54, h: 44 },
  })),
};

type Step = ['down' | 'move' | 'up', number, number, number];

// Wires the real pointer-machine to the real bench-controller through a jsdom element.
function setup() {
  const bench = createBenchController(c, { phase: 'playing' });
  const el = document.createElement('div');
  document.body.appendChild(el);
  let ms: MachineState = initialState;
  const scene: string[] = [];
  const feed = (type: PointerEvt['type'], t: number, x: number, y: number) => {
    const r = reduce(ms, {
      type, pointerId: 1, t, x, y, target: hitTest(layout, x, y), dropIndex: dropIndex(layout, x, y),
    });
    ms = r.state;
    for (const e of r.effects) {
      if (e.type === 'preview') {
        bench.preview(e.index);
        scene.push(bench.getState().selected);
      } else if (e.type === 'commitDrag') bench.commitDrag(e.from, e.to);
      else if (e.type === 'beginDrag') bench.beginDrag(e.index);
      else if (e.type === 'dragHover') bench.dragHover(e.index);
      else bench.cancelDrag();
    }
  };
  for (const type of ['down', 'move', 'up'] as const) {
    el.addEventListener(type, (ev) => {
      const { t, x, y } = (ev as CustomEvent).detail;
      feed(type, t, x, y);
    });
  }
  const play = (steps: Step[]) => {
    for (const [type, t, x, y] of steps) el.dispatchEvent(new CustomEvent(type, { detail: { t, x, y } }));
  };
  return { bench, scene, play };
}

describe('B3 tap sequence: wheel, thimble, wheel', () => {
  it('previews in order, leaves the Cut unchanged and history empty', () => {
    const { bench, scene, play } = setup();
    const start = bench.getState().cut.slice();
    expect(start).toEqual(['wheel', 'compass', 'thimble', 'lantern']);
    play([['down', 0, 35, 418], ['move', 40, 37, 419], ['move', 60, 36, 420], ['up', 85, 36, 420]]);
    play([['down', 1000, 160, 410], ['move', 1070, 166, 414], ['up', 1140, 167, 415]]);
    play([['down', 2000, 28, 430], ['up', 2070, 28, 430]]);
    expect(scene).toEqual(['wheel', 'thimble', 'wheel']);
    expect(bench.getState().cut).toEqual(start);
    expect(bench.getState().history).toEqual([]);
    bench.undo();
    expect(bench.getState().cut).toEqual(start);
    expect(bench.getState().history).toHaveLength(0);
  });
});

describe('controller smoke', () => {
  it('shuffle submit gives feedback citing two frames; solution reaches reveal', () => {
    const b = createBenchController(c, { phase: 'playing' });
    b.pull();
    const s = b.getState();
    expect(s.feedback?.cited).toHaveLength(2);
    expect(s.phase).toBe('playing');
    c.solution.forEach((f, i) => { b.previewFrame(f); b.armMove(); b.slotTap(i); });
    expect(b.getState().cut).toEqual(c.solution);
    b.pull();
    expect(b.getState().phase).toBe('revealing');
    b.completeReveal();
    expect(b.getState().phase).toBe('solved');
  });
});
