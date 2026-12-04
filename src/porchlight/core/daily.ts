// Daily mapping: each UTC calendar date selects one of seven boards in a fixed cycle.
// Pure module: no clock, storage or DOM access. Callers pass the date in.

/** Number of boards in the rotation. Equals DAILY_BOARDS.length (asserted in boards tests). */
export const ROTATION_SIZE = 7;

const DAY_MS = 86_400_000;
/** Epoch for the rotation: 2025-01-01 UTC, which is puzzle number 1 and index 0. */
const EPOCH_MS = Date.UTC(2025, 0, 1);
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** YYYY-MM-DD for the UTC calendar date of `now`. */
export function utcDateString(now: Date): string {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Whole days from the epoch to the given UTC date (negative before the epoch). Throws on a malformed or impossible date. */
function daysSinceEpoch(date: string): number {
  const match = DATE_RE.exec(date);
  if (!match) throw new Error(`Invalid date "${date}": expected YYYY-MM-DD`);
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const t = new Date(0);
  t.setUTCFullYear(y, m - 1, d);
  t.setUTCHours(0, 0, 0, 0);
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) {
    throw new Error(`Invalid date "${date}": no such calendar day`);
  }
  return Math.round((t.getTime() - EPOCH_MS) / DAY_MS);
}

/** Index 0 to 6 into the daily boards for a UTC date. Positive modulo, so dates before the epoch work. */
export function dayIndex(date: string): number {
  const n = daysSinceEpoch(date);
  return ((n % ROTATION_SIZE) + ROTATION_SIZE) % ROTATION_SIZE;
}

/** Running puzzle number: days since the epoch plus one (2025-01-01 is 1). It keeps growing; it is not the position in the rotation. */
export function puzzleNumber(date: string): number {
  return daysSinceEpoch(date) + 1;
}

/** Honest rotation label, e.g. "House 3 of 7". This is the position in the cycle, not the puzzle number. */
export function houseLabel(date: string): string {
  return `House ${dayIndex(date) + 1} of ${ROTATION_SIZE}`;
}
