import { describe, expect, it } from 'vitest';
import { LAUNCH_SET } from '../cases';
import { evaluateCut } from './case-evaluator';
import { buildFeedback } from './feedback';
import { permutations } from './permutations';
import type { Fact } from '../types';

// Validates: Requirements 8.9, 8.10, 8.11, 9.1, 9.2, 9.3, 9.4, 9.5, 9.10, 13.3, 20.1
describe.each(LAUNCH_SET.map((c) => [c.caseId, c] as const))('exhaustive 24 orders: %s', (_id, caseDef) => {
  const orders = permutations(Object.keys(caseDef.evidence));
  const solution = [...caseDef.solution];

  const factOf = (frame: string, factId: string): Fact => {
    const e = caseDef.evidence[frame]!;
    return [...e.directFacts, ...e.glassFacts].find((f) => f.id === factId)!;
  };

  it('enumerates 24 distinct orders', () => {
    expect(orders).toHaveLength(24);
    expect(new Set(orders.map((o) => o.join())).size).toBe(24);
  });

  // Property 4
  it('accepts exactly the solution', () => {
    const correct = orders.filter((o) => evaluateCut(o, caseDef).correct);
    expect(correct).toHaveLength(1);
    expect(correct[0]).toEqual(solution);
  });

  it('returns the lowest-priority violated constraint for each of the 23 wrong orders', () => {
    const wrong = orders.filter((o) => o.join() !== solution.join());
    expect(wrong).toHaveLength(23);
    for (const cut of wrong) {
      const result = evaluateCut(cut, caseDef);
      if (result.correct) throw new Error(`wrong cut accepted: ${cut.join()}`);
      const violated = caseDef.constraints.filter(
        (c) => cut.indexOf(c.before) > cut.indexOf(c.after),
      );
      expect(violated.length).toBeGreaterThan(0);
      const lowest = [...violated].sort((a, b) => a.priority - b.priority)[0]!;
      expect(result.constraint.id).toBe(lowest.id);
    }
  });

  // Property 6
  it('feedback cites both frames at their real submitted slots with their clauses and rule', () => {
    const wrong = orders.filter((o) => o.join() !== solution.join());
    for (const cut of wrong) {
      const result = evaluateCut(cut, caseDef);
      if (result.correct) throw new Error('unexpected correct');
      const c = result.constraint;
      const text = buildFeedback(c, cut, caseDef);
      const bSlot = cut.indexOf(c.before) + 1;
      const aSlot = cut.indexOf(c.after) + 1;
      // violated direction: the frame that must come first sits later in the cut
      expect(bSlot).toBeGreaterThan(aSlot);
      const bPart = `slot ${bSlot} (${caseDef.stamps[c.before]!.spokenName}) shows ${factOf(c.before, c.derivedFrom[0]).clause}`;
      const aPart = `slot ${aSlot} (${caseDef.stamps[c.after]!.spokenName}) shows ${factOf(c.after, c.derivedFrom[1]).clause}`;
      expect(text).toContain(bPart);
      expect(text).toContain(aPart);
      // lower slot cited first
      expect(text.indexOf(aPart)).toBeLessThan(text.indexOf(bPart));
      expect(text).toContain(c.rule);
      // only the two cited slots are named
      expect((text.match(/slot \d/g) ?? []).sort()).toEqual([`slot ${aSlot}`, `slot ${bSlot}`].sort());
    }
  });
});
