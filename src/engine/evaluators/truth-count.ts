import type { TruthCountParams, DoorId } from '../types';

export function evaluate(params: TruthCountParams, candidate: DoorId): boolean {
  const trueCount = params.statements.filter(s => s.evaluate(candidate)).length;
  return trueCount === params.requiredTrueCount;
}
