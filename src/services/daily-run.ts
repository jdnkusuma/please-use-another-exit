export interface RunManifest {
  runs: Array<{ id: string; rooms: string[] }>;
}

/**
 * Returns a deterministic index into the manifest for a given UTC timestamp.
 * Formula: Math.floor(ts / 86_400_000) % length
 */
export function getPuzzleIndexForTimestamp(ts: number, length: number): number {
  return Math.floor(ts / 86_400_000) % length;
}

/**
 * Returns the run from the manifest for today's UTC date.
 */
export function getRunForToday(manifest: RunManifest): { id: string; rooms: string[] } {
  const index = getPuzzleIndexForTimestamp(Date.now(), manifest.runs.length);
  const run = manifest.runs[index];
  if (!run) throw new Error('The daily run manifest has no run for this date.');
  return run;
}

/**
 * A sample manifest always available for testing, independent of the current date.
 */
export const SAMPLE_MANIFEST: RunManifest = {
  runs: [
    { id: 'sample', rooms: ['lobby', 'security-desk', 'stairwell'] },
  ],
};
