import type { CaseDefinition, Constraint, Fact, FrameId } from '../types';

/** Finds the clause of a fact id among a frame's direct and glass facts. */
function clauseFor(caseDef: Pick<CaseDefinition, 'evidence'>, frame: FrameId, factId: string): string {
  const entry = caseDef.evidence[frame];
  const all: Fact[] = entry ? [...entry.directFacts, ...entry.glassFacts] : [];
  const found = all.find((f) => f.id === factId);
  if (!found) throw new Error(`Fact ${factId} not found for frame ${frame}`);
  return found.clause;
}

function spokenName(caseDef: Pick<CaseDefinition, 'stamps'>, frame: FrameId): string {
  return caseDef.stamps[frame]?.spokenName ?? frame;
}

/**
 * Builds the wrong-cut feedback sentence. Frames are cited in submitted slot order
 * (lower slot first) with Slot_Numbers and Stamp spoken names, one clause per frame.
 * States nothing about the correct order or a destination slot.
 */
export function buildFeedback(
  constraint: Constraint,
  cut: readonly FrameId[],
  caseDef: Pick<CaseDefinition, 'evidence' | 'stamps'>,
): string {
  const [beforeFact, afterFact] = constraint.derivedFrom;
  const cites = [
    { frame: constraint.before, slot: cut.indexOf(constraint.before) + 1, factId: beforeFact },
    { frame: constraint.after, slot: cut.indexOf(constraint.after) + 1, factId: afterFact },
  ].sort((a, b) => a.slot - b.slot);
  const first = cites[0]!;
  const second = cites[1]!;
  const part = (c: (typeof cites)[number]): string =>
    `slot ${c.slot} (${spokenName(caseDef, c.frame)}) shows ${clauseFor(caseDef, c.frame, c.factId)}`;
  return `In your cut, ${part(first)} and ${part(second)}. ${constraint.rule}, so these two slots cannot stand in that arrangement.`;
}
