import { describe, expect, it } from 'vitest';
import { lobbyLeak } from '../cases/lobby-leak';
import { projectionBooth } from '../cases/projection-booth';
import type { CaseDefinition } from '../types';
import { evaluateCut } from './case-evaluator';
import { buildFeedback } from './feedback';

// Verbatim texts from Requirements 15.8, 16.10 and 16.11.
const REQ_15_8 =
  'In your cut, slot 1 (Ladder) shows the waterline past the tile seam and slot 4 (Anchor) shows the waterline short of the tile seam. A waterline does not retreat across a seam, so these two slots cannot stand in that arrangement.';
const REQ_16_10 =
  'In your cut, slot 2 (Wheel) shows an empty shelf case with a torn paper band in the housing glass and slot 3 (Lantern) shows the bulb in a shelf case with an intact paper band in the housing glass. A torn paper band cannot seal itself, so these two slots cannot stand in that arrangement.';
const REQ_16_11 =
  'In your cut, slot 1 (Lantern) shows the paper seal torn and hanging and slot 4 (Thimble) shows the paper seal whole across the door edge. A torn seal does not mend, so these two slots cannot stand in that arrangement.';

function run(def: CaseDefinition, cut: string[]) {
  const r = evaluateCut(cut, def);
  if (r.correct) throw new Error('expected a wrong cut');
  const slots = [r.constraint.before, r.constraint.after].map((f) => cut.indexOf(f) + 1).sort();
  return { id: r.constraint.id, slots, text: buildFeedback(r.constraint, cut, def) };
}

describe('regression: quoted contradictions', () => {
  it('lobby-leak ladder, comet, key, anchor returns lobby-seam (Req 15.8, 15.9)', () => {
    const r = run(lobbyLeak, ['ladder', 'comet', 'key', 'anchor']);
    expect(r.id).toBe('lobby-seam');
    expect(r.text).toBe(REQ_15_8);
    expect(r.slots).toEqual([1, 4]);
    expect(r.slots[1]! - r.slots[0]!).toBeGreaterThan(1);
  });

  it('projection-booth thimble, wheel, lantern, compass returns booth-glass-case (Req 16.10)', () => {
    const r = run(projectionBooth, ['thimble', 'wheel', 'lantern', 'compass']);
    expect(r.id).toBe('booth-glass-case');
    expect(r.text).toBe(REQ_16_10);
    expect(r.slots).toEqual([2, 3]);
  });

  it('projection-booth lantern, wheel, compass, thimble returns booth-seal-lantern (Req 16.11)', () => {
    const r = run(projectionBooth, ['lantern', 'wheel', 'compass', 'thimble']);
    expect(r.id).toBe('booth-seal-lantern');
    expect(r.text).toBe(REQ_16_11);
    expect(r.slots).toEqual([1, 4]);
    expect(r.slots[1]! - r.slots[0]!).toBeGreaterThan(1);
  });
});
