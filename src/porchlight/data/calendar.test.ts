import { describe, it, expect } from 'vitest';
import { CALENDAR, LAUNCH_DATE } from './calendar-data';
import { CALENDAR_MAX_BYTES, getCalendar, nightForBoardId, nightForDate, parseBoardText, serializeBoardText, type CalendarNight } from './calendar';
import { DAILY_BOARDS } from './boards';

const sample: CalendarNight[] = [
  { night: 1, date: '2026-12-04', boardId: 'n001', board: DAILY_BOARDS[0]!, generatorVersion: 'test-1' },
  { night: 2, date: '2026-12-05', boardId: 'n002', board: DAILY_BOARDS[1]!, generatorVersion: 'test-1' },
];

describe('calendar data module', () => {
  it('serves static data synchronously, without fetch', () => {
    expect(getCalendar()).toBe(CALENDAR);
    expect(LAUNCH_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('stays within the size budget and keeps ids unique and nights consecutive', () => {
    expect(JSON.stringify(CALENDAR).length).toBeLessThanOrEqual(CALENDAR_MAX_BYTES);
    expect(new Set(CALENDAR.map((n) => n.boardId)).size).toBe(CALENDAR.length);
    CALENDAR.forEach((n, i) => expect(n.night).toBe(i + 1));
  });
  it('round-trips board text', () => {
    for (const t of DAILY_BOARDS) expect(serializeBoardText(parseBoardText(t))).toBe(t);
  });
  it('rejects malformed board text', () => {
    expect(() => parseBoardText('x')).toThrow();
  });
  it('looks nights up by date and id', () => {
    expect(nightForDate('2026-12-05', sample)).toBe(sample[1]);
    expect(nightForBoardId('n001', sample)).toBe(sample[0]);
    expect(nightForDate('2030-01-01', sample)).toBeUndefined();
  });
});
