import { describe, expect, it } from 'vitest';
import { projectionBooth as c } from '../cases/projection-booth';
import { buildFeedback } from './feedback';
import { evaluateCut } from './case-evaluator';
import { glassLine, observationLines, slotAriaLabel, slotAriaLabels } from './describe';
import { permutations } from './permutations';

const REQ_16_10 =
  'In your cut, slot 2 (Wheel) shows an empty shelf case with a torn paper band in the housing glass and slot 3 (Lantern) shows the bulb in a shelf case with an intact paper band in the housing glass. A torn paper band cannot seal itself, so these two slots cannot stand in that arrangement.';
const REQ_16_11 =
  'In your cut, slot 1 (Lantern) shows the paper seal torn and hanging and slot 4 (Thimble) shows the paper seal whole across the door edge. A torn seal does not mend, so these two slots cannot stand in that arrangement.';

function feedbackFor(cut: string[]) {
  const r = evaluateCut(cut, c);
  if (r.correct) throw new Error('expected wrong cut');
  return { id: r.constraint.id, text: buildFeedback(r.constraint, cut, c) };
}

describe('buildFeedback', () => {
  it('produces the Requirement 16.10 text verbatim', () => {
    const r = feedbackFor(['thimble', 'wheel', 'lantern', 'compass']);
    expect(r.id).toBe('booth-glass-case');
    expect(r.text).toBe(REQ_16_10);
  });

  it('produces the Requirement 16.11 text verbatim', () => {
    const r = feedbackFor(['lantern', 'wheel', 'compass', 'thimble']);
    expect(r.id).toBe('booth-seal-lantern');
    expect(r.text).toBe(REQ_16_11);
  });

  it('cites the lower submitted slot first and never names a destination', () => {
    for (const cut of permutations(c.solution)) {
      const r = evaluateCut(cut, c);
      if (r.correct) continue;
      const text = buildFeedback(r.constraint, cut, c);
      const slots = [...text.matchAll(/slot (\d) \(/g)].map((m) => Number(m[1]));
      expect(slots).toHaveLength(2);
      expect(slots[0]).toBeLessThan(slots[1]!);
      expect(slots[0]).toBe(cut.indexOf(r.constraint.after) + 1);
      expect(slots[1]).toBe(cut.indexOf(r.constraint.before) + 1);
      expect(text).not.toMatch(/should|belongs|correct order|instead/i);
    }
  });
});

describe('describe', () => {
  it('builds the slot aria-label with a separate glass line', () => {
    const label = slotAriaLabel(c, ['wheel', 'thimble', 'lantern', 'compass'], 0);
    expect(label.startsWith('Slot 1 of 4: Wheel. ')).toBe(true);
    expect(label).toContain('Seen in the housing glass: The shelf case is open and empty with its paper band torn.');
    expect(slotAriaLabels(c, ['wheel', 'thimble', 'lantern', 'compass'])).toHaveLength(4);
  });

  it('lists every glass fact as its own labelled line', () => {
    for (const f of Object.keys(c.evidence)) {
      const lines = observationLines(c, f);
      const glass = lines.filter((l) => l.startsWith('Seen in the housing glass: '));
      expect(glass).toHaveLength(c.evidence[f]!.glassFacts.length);
      expect(lines).toHaveLength(c.evidence[f]!.directFacts.length + glass.length);
    }
    expect(glassLine('The shelf case is closed with its bulb inside, seen in the housing glass.')).toBe(
      'Seen in the housing glass: The shelf case is closed with its bulb inside.',
    );
  });
});
