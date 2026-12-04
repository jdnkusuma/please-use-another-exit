// Calendar model: types, board text parse/serialize, and lookups over static data. Pure; no network, clock or generator.
import { parseBoard, printBoard, type Board } from '../core/board';
import { CALENDAR, LAUNCH_DATE } from './calendar-data';

export interface CalendarNight {
  /** 1-based night number (the Puzzle_Number). */
  readonly night: number;
  /** UTC date, YYYY-MM-DD. */
  readonly date: string;
  /** Stable unique ID, unchanged by later extensions. */
  readonly boardId: string;
  /** Board text in the '/'-separated format of core/board. */
  readonly board: string;
  readonly generatorVersion: string;
}

export const CALENDAR_LENGTH = 365;
/** Size budget for the Calendar data, before compression (Requirement 16.7). */
export const CALENDAR_MAX_BYTES = 100 * 1024;

/** Parse stored board text. Throws on malformed text. */
export function parseBoardText(text: string): Board {
  const r = parseBoard(text);
  if (!r.ok) throw new Error(`Invalid board text "${text}": ${r.error}`);
  return r.board;
}

/** Canonical board text for a Board. parse(serialize(b)) is equivalent to b. */
export function serializeBoardText(board: Board): string {
  return printBoard(board);
}

/** Read nights from a given list (defaults to the bundled Calendar). */
export function getCalendar(): readonly CalendarNight[] {
  return CALENDAR;
}

export function getLaunchDate(): string {
  return LAUNCH_DATE;
}

/** The night whose UTC date equals `date`, or undefined if outside the Calendar. */
export function nightForDate(date: string, nights: readonly CalendarNight[] = CALENDAR): CalendarNight | undefined {
  return nights.find((n) => n.date === date);
}

/** The night with this Board_ID, or undefined. */
export function nightForBoardId(id: string, nights: readonly CalendarNight[] = CALENDAR): CalendarNight | undefined {
  return nights.find((n) => n.boardId === id);
}
