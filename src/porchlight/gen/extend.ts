// Calendar extension (Requirement 21). Build-time and test only. Pure: returns a new array, never mutates `existing`.
import type { CalendarNight } from '../data/calendar';
import { generateCalendar, type CalendarOptions } from './generator';

const DAY = 86400000;
export function addDays(date: string, n: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
}
export function boardIdFor(night: number, variant: number): string {
  return `n${String(night).padStart(3, '0')}${variant ? `v${variant}` : ''}`;
}
/** Number of nights to append so the Calendar ends on `endDate` (0 when it already covers it). */
export function nightsToCover(existing: readonly CalendarNight[], endDate: string): number {
  const last = existing[existing.length - 1];
  if (!last) throw new Error('Cannot extend an empty Calendar.');
  return Math.max(0, daysBetween(last.date, endDate));
}
/**
 * Append `count` nights (Requirement 21.2, 21.5, 21.7). Variety constraints (19.x) continue against all existing
 * nights. Existing entries are returned as the same objects, in order; appended nights carry the current
 * Generator_Version. Throws if the existing nights are not contiguous.
 */
export function extendCalendar(
  existing: readonly CalendarNight[],
  count: number,
  opts: Pick<CalendarOptions, 'excluded' | 'variantLimit'> = {},
): CalendarNight[] {
  if (!Number.isInteger(count) || count < 0) throw new Error(`Invalid extension count ${count}.`);
  const last = existing[existing.length - 1];
  if (!last) throw new Error('Cannot extend an empty Calendar.');
  existing.forEach((n, i) => {
    if (n.night !== i + 1) throw new Error(`Existing Calendar is not contiguous at index ${i}.`);
  });
  if (count === 0) return [...existing];
  const first = existing[0]!;
  const added = generateCalendar(existing.length + count, { ...opts, prior: existing.map((n) => n.board) });
  const rows: CalendarNight[] = added.map((g) => ({
    night: g.night,
    date: addDays(first.date, g.night - 1),
    boardId: boardIdFor(g.night, g.variant),
    board: g.board,
    generatorVersion: g.generatorVersion,
  }));
  return [...existing, ...rows];
}
