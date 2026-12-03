import { describe, expect, it } from 'vitest';
import { projectionBooth } from '../cases/projection-booth';
import { permutations } from '../core/permutations';
import type { CaseDefinition, FrameId } from '../types';
import { createBenchController } from './bench-controller';
import { keyToIntent } from './input/keyboard-map';

// Feature: the-missing-reel, Property 1: Move inserts the frame at the destination
// Feature: the-missing-reel, Property 2: All input methods produce the same Cut
// **Validates: Requirements 5.4, 5.6, 5.7, 5.9, 5.10, 5.11, 6.1, 6.3, 6.5, 6.6, 20.3, 20.7**

const frames = projectionBooth.initialShuffle.slice() as FrameId[];
const starts = permutations(frames);
const pairs: Array<[number, number]> = [];
for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) pairs.push([a, b]);

/** Independent oracle: remove at `from`, insert at `to` of the shortened array. */
const oracle = (cut: readonly FrameId[], from: number, to: number): FrameId[] => {
  const copy = cut.slice();
  const [f] = copy.splice(from, 1);
  copy.splice(to, 0, f as FrameId);
  return copy;
};

const caseFor = (start: FrameId[]): CaseDefinition => ({ ...projectionBooth, initialShuffle: start.slice() });
const make = (start: FrameId[]) => createBenchController(caseFor(start), { phase: 'playing' });

type Controller = ReturnType<typeof make>;

function keyboardMove(k: Controller, from: number, to: number): void {
  k.pickUp(from);
  const key = to > from ? 'ArrowRight' : 'ArrowLeft';
  for (let guard = 0; guard < 8; guard++) {
    const held = k.getState().pickup!.from;
    if (held === to) break;
    const intent = keyToIntent({ pickedUp: true, slot: held, slotCount: 4 }, { key });
    expect(intent?.type).toBe('move');
    if (intent?.type === 'move') k.moveTo(intent.to);
  }
  const drop = keyToIntent({ pickedUp: true, slot: to, slotCount: 4 }, { key: ' ' });
  expect(drop?.type).toBe('drop');
  k.drop();
}

describe('exhaustive move parity', () => {
  it('covers 24 starts and 12 ordered pairs', () => {
    expect(starts).toHaveLength(24);
    expect(pairs).toHaveLength(12);
  });

  it('drag, Move toggle, Step and keyboard all equal the splice oracle', () => {
    for (const start of starts) {
      for (const [from, to] of pairs) {
        const expected = oracle(start, from, to);
        const moved = start[from] as FrameId;

        const d = make(start);
        d.beginDrag(from); d.dragHover(to); d.commitDrag(from, to);

        const m = make(start);
        m.preview(from); m.armMove(); m.slotTap(to);

        const s = make(start);
        s.preview(from);
        for (let i = 0; i < Math.abs(to - from); i++) s.step(to > from ? 1 : -1);

        const k = make(start);
        keyboardMove(k, from, to);

        const label = `${start.join(',')} ${from}->${to}`;
        for (const x of [d, m, s, k]) {
          const st = x.getState();
          expect(st.cut, label).toEqual(expected);
          expect(st.cut.indexOf(moved), label).toBe(to);
        }
        // Drag, Move and keyboard commit one history entry; Step records one per step.
        for (const x of [d, m, k]) expect(x.getState().history, label).toEqual([start]);
        expect(s.getState().history, label).toHaveLength(Math.abs(to - from));
        expect(s.getState().history[0], label).toEqual(start);
      }
    }
  });

  it('a Step at either end leaves the Cut and history unchanged', () => {
    for (const start of starts) {
      const first = make(start); first.preview(0); first.step(-1);
      const last = make(start); last.preview(3); last.step(1);
      for (const x of [first, last]) {
        expect(x.getState().cut).toEqual(start);
        expect(x.getState().history).toEqual([]);
      }
    }
  });

  it('keyboard arrows stop at the ends without wrapping', () => {
    expect(keyToIntent({ pickedUp: true, slot: 0, slotCount: 4 }, { key: 'ArrowLeft' })).toBeNull();
    expect(keyToIntent({ pickedUp: true, slot: 3, slotCount: 4 }, { key: 'ArrowRight' })).toBeNull();
    expect(keyToIntent({ pickedUp: false, slot: 0, slotCount: 4 }, { key: 'ArrowLeft' })).toBeNull();
    expect(keyToIntent({ pickedUp: false, slot: 3, slotCount: 4 }, { key: 'ArrowRight' })).toBeNull();
    for (const start of starts) {
      const k = make(start);
      k.pickUp(0);
      k.moveTo(-1);
      k.moveTo(4);
      expect(k.getState().cut).toEqual(start);
    }
  });

  it('Escape restores the Cut and records no history', () => {
    for (const start of starts) {
      for (const [from, to] of pairs) {
        const k = make(start);
        k.pickUp(from);
        k.moveTo(to);
        const esc = keyToIntent({ pickedUp: true, slot: to, slotCount: 4 }, { key: 'Escape' });
        expect(esc?.type).toBe('cancel');
        k.cancelPickup();
        expect(k.getState().cut).toEqual(start);
        expect(k.getState().pickup).toBeNull();
        expect(k.getState().history).toEqual([]);
      }
    }
  });

  it('Undo retains at least 20 changes and restores each prior Cut in order', () => {
    const start = starts[0] as FrameId[];
    const b = make(start);
    const seen: FrameId[][] = [];
    for (let i = 0; i < 30; i++) {
      const [from, to] = pairs[i % pairs.length] as [number, number];
      const before = b.getState().cut.slice();
      b.commitDrag(from, to);
      if (b.getState().history.length > seen.length) seen.push(before);
    }
    expect(seen.length).toBeGreaterThanOrEqual(20);
    for (let i = seen.length - 1; i >= seen.length - 20; i--) {
      b.undo();
      expect(b.getState().cut).toEqual(seen[i]);
    }
  });
});
