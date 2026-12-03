import { describe, expect, it } from 'vitest';
import { projectionBooth as c } from '../cases/projection-booth';
import { moveFrame } from '../core/move-frame';
import { createBenchController } from './bench-controller';

const make = () => createBenchController(c, { phase: 'playing' });

describe('bench-controller', () => {
  it('preview changes the selection only', () => {
    const b = make();
    const cut = b.getState().cut.slice();
    b.preview(2); b.preview(0); b.preview(2);
    expect(b.getState().cut).toEqual(cut);
    expect(b.getState().history).toEqual([]);
    expect(b.getState().selected).toBe(cut[2]);
  });

  it('drag, armed move, step and keyboard agree with moveFrame', () => {
    for (let from = 0; from < 4; from++) {
      for (let to = 0; to < 4; to++) {
        if (from === to) continue;
        const expected = moveFrame(c.initialShuffle, from, to);
        const d = make(); d.commitDrag(from, to);
        const m = make(); m.preview(from); m.armMove(); m.slotTap(to);
        const s = make(); s.preview(from);
        for (let i = 0; i < Math.abs(to - from); i++) s.step(to > from ? 1 : -1);
        const k = make(); k.pickUp(from);
        const dir = to > from ? 1 : -1;
        for (let i = from + dir; i !== to + dir; i += dir) k.moveTo(i);
        k.drop();
        for (const x of [d, m, s, k]) expect(x.getState().cut).toEqual(expected);
        expect(k.getState().history).toHaveLength(1);
      }
    }
  });

  it('undo restores, cancel does nothing, no-op moves push nothing', () => {
    const b = make();
    const start = b.getState().cut.slice();
    b.commitDrag(1, 1);
    expect(b.getState().history).toEqual([]);
    b.beginDrag(0); b.cancelDrag();
    expect(b.getState().cut).toEqual(start);
    b.commitDrag(0, 3);
    b.undo();
    expect(b.getState().cut).toEqual(start);
    b.pickUp(0); b.moveTo(2); b.cancelPickup();
    expect(b.getState().cut).toEqual(start);
    expect(b.getState().history).toEqual([]);
  });

  it('step at the end leaves the cut unchanged', () => {
    const b = make();
    b.preview(0); b.step(-1);
    expect(b.getState().cut).toEqual(c.initialShuffle);
    expect(b.getState().history).toEqual([]);
  });

  it('wrong pull counts once, cites slots, preview keeps the clue and a new edit clears the old slot references', () => {
    const b = make();
    b.commitDrag(0, 1);
    b.pull();
    const s = b.getState();
    expect(s.submittedCuts).toBe(1);
    expect(s.feedback?.cited).toHaveLength(2);
    expect(s.highlightedSlots).toHaveLength(2);
    expect(s.history).toHaveLength(1);
    const hl = s.highlightedSlots.slice();
    b.preview(1);
    expect(b.getState().highlightedSlots).toEqual(hl);
    b.commitDrag(0, 2);
    expect(b.getState().feedback).toBeNull();
    expect(b.getState().highlightedSlots).toEqual([]);
    b.pull();
    expect(b.getState().submittedCuts).toBe(2);
  });

  it('correct pull moves to revealing with no feedback; session reset clears history', () => {
    const b = make();
    c.solution.forEach((f, i) => { b.preview(b.getState().cut.indexOf(f)); b.armMove(); b.slotTap(i); });
    b.pull();
    expect(b.getState().phase).toBe('revealing');
    expect(b.getState().submittedCuts).toBe(1);
    expect(b.getState().feedback).toBeNull();
    b.pull();
    expect(b.getState().submittedCuts).toBe(1);
    b.newSession(c);
    expect(b.getState().history).toEqual([]);
    expect(b.getState().submittedCuts).toBe(0);
  });

  it('notifies subscribers', () => {
    const b = make();
    let n = 0;
    const off = b.subscribe(() => n++);
    b.preview(1); off(); b.preview(2);
    expect(n).toBe(1);
  });
});
