import type { CaseDefinition, FrameId } from '../types';

export const GLASS_LABEL = 'Seen in the housing glass';

const GLASS_SUFFIX = /,? seen in the housing glass\.?$/i;

/** Turns a glass fact observation into a separate labelled line. */
export function glassLine(observation: string): string {
  const body = observation.replace(GLASS_SUFFIX, '').replace(/\.$/, '');
  return `${GLASS_LABEL}: ${body}.`;
}

/**
 * Observation lines for a frame: direct facts first, then each glass fact as its own
 * line labelled "Seen in the housing glass".
 */
export function observationLines(
  caseDef: Pick<CaseDefinition, 'evidence'>,
  frame: FrameId,
): string[] {
  const entry = caseDef.evidence[frame];
  if (!entry) return [];
  return [...entry.directFacts.map((f) => f.observation), ...entry.glassFacts.map((f) => glassLine(f.observation))];
}

/** Accessible label for a slot: "Slot N of 4: [spoken name]. [Observations]". */
export function slotAriaLabel(
  caseDef: Pick<CaseDefinition, 'evidence' | 'stamps'>,
  cut: readonly FrameId[],
  slotIndex: number,
): string {
  const frame = cut[slotIndex] as FrameId;
  const name = caseDef.stamps[frame]?.spokenName ?? frame;
  return `Slot ${slotIndex + 1} of ${cut.length}: ${name}. ${observationLines(caseDef, frame).join(' ')}`.trimEnd();
}

/** Labels for every slot of the cut; rebuilt on every Cut change. */
export function slotAriaLabels(
  caseDef: Pick<CaseDefinition, 'evidence' | 'stamps'>,
  cut: readonly FrameId[],
): string[] {
  return cut.map((_, i) => slotAriaLabel(caseDef, cut, i));
}
