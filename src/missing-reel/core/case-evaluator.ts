import type { CaseDefinition, Constraint, FrameId } from '../types';

export type EvaluationResult = { correct: true } | { correct: false; constraint: Constraint };

/**
 * Pure evaluation of a submitted cut. Each constraint's two frames are located
 * independently with indexOf; constraints are checked by ascending priority and
 * the first violated one is returned. Takes no discovery state (Requirement 11.10).
 */
export function evaluateCut(
  cut: readonly FrameId[],
  caseDef: Pick<CaseDefinition, 'constraints'>,
): EvaluationResult {
  const ordered = [...caseDef.constraints].sort((a, b) => a.priority - b.priority);
  for (const constraint of ordered) {
    const beforeSlot = cut.indexOf(constraint.before);
    const afterSlot = cut.indexOf(constraint.after);
    if (beforeSlot === -1 || afterSlot === -1 || beforeSlot > afterSlot) {
      return { correct: false, constraint };
    }
  }
  return { correct: true };
}
