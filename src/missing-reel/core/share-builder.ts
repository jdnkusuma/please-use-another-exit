// Spoiler-free share text. Format is stable across versions (Requirement 14.6):
//   "The Missing Reel · <caseId> · <n> cut(s)[ · discovery found]"
export interface ShareInput {
  caseId: string;
  cuts: number;
  discoveryFound: boolean;
}

export function buildShareText({ caseId, cuts, discoveryFound }: ShareInput): string {
  const parts = ['The Missing Reel', caseId, `${cuts} ${cuts === 1 ? 'cut' : 'cuts'}`];
  if (discoveryFound) parts.push('discovery found');
  return parts.join(' · ');
}
