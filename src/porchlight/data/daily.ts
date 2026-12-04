// Daily lookup and Puzzle_Number (Requirement 20). Pure: no clock, no network. Not yet wired to the daily route.
import type { CalendarNight } from './calendar';

const DAY_MS = 86_400_000;

function utcDay(date: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error(`Invalid UTC date "${date}"`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY_MS;
}

/** Whole days from launchDate to date, plus one. Before the launch this is <= 0. */
function rawNumber(date: string, launchDate: string): number {
  return utcDay(date) - utcDay(launchDate) + 1;
}

/** Puzzle_Number: night 1 is the Launch_Date. Dates before launch show 1. After the Calendar ends it keeps counting. */
export function puzzleNumber(date: string, launchDate: string): number {
  return Math.max(1, rawNumber(date, launchDate));
}

/** Calendar_Night for a UTC date. Before launch: night 1. After the last night: same offset modulo the Calendar length. */
export function nightFor(date: string, calendar: readonly CalendarNight[], launchDate: string): CalendarNight | undefined {
  if (calendar.length === 0) return undefined;
  const offset = (puzzleNumber(date, launchDate) - 1) % calendar.length;
  return calendar[offset];
}
