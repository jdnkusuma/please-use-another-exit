// Full-calendar verification over the committed CALENDAR (not regenerated). Requirements 19.1-19.7, 22.14, 22.15, 22.26.
import { describe, it, expect } from 'vitest';
import { CALENDAR, LAUNCH_DATE } from './calendar-data';
import { parseBoardText, serializeBoardText } from './calendar';
import { countSolutions } from '../core/solver';
import { deduce } from '../gen/deduce';
import { canonicalForm, canonicalSilhouette, checkVariety } from '../gen/variety';

const boards = CALENDAR.map((n) => n.board);
const report = (name: string, v: unknown): void => console.log(`[verify] ${name}: ${v}`);

describe('committed Calendar full verification', () => {
  it('has exactly 365 nights with consecutive dates from LAUNCH_DATE', () => {
    expect(CALENDAR.length).toBe(365);
    const start = Date.parse(`${LAUNCH_DATE}T00:00:00Z`);
    const bad = CALENDAR.filter((n, i) => n.night !== i + 1 || n.date !== new Date(start + i * 86400000).toISOString().slice(0, 10));
    report('nights/dates', `${CALENDAR.length} nights, ${CALENDAR[0]!.date}..${CALENDAR[364]!.date}, mismatches=${bad.length}`);
    expect(bad).toEqual([]);
  });

  it('has unique boardIds and a stamped generatorVersion', () => {
    const ids = new Set(CALENDAR.map((n) => n.boardId));
    const unstamped = CALENDAR.filter((n) => !n.generatorVersion).length;
    report('boardIds', `unique=${ids.size}, unstamped=${unstamped}, versions=${[...new Set(CALENDAR.map((n) => n.generatorVersion))]}`);
    expect(ids.size).toBe(365);
    expect(unstamped).toBe(0);
  });

  it('round-trips every board', () => {
    const bad = boards.filter((b) => serializeBoardText(parseBoardText(b)) !== b);
    report('round-trip failures', bad.length);
    expect(bad).toEqual([]);
  });

  it('every night has exactly one solution', () => {
    const bad = CALENDAR.filter((n) => countSolutions(parseBoardText(n.board), 2) !== 1).map((n) => n.night);
    report('countSolutions!==1 nights', bad.length ? bad.join(',') : 'none');
    expect(bad).toEqual([]);
  });

  it('every night is solved by the Deduction_Solver', () => {
    const bad = CALENDAR.filter((n) => !deduce(parseBoardText(n.board)).solved).map((n) => n.night);
    report('deduction-unsolved nights', bad.length ? bad.join(',') : 'none');
    expect(bad).toEqual([]);
  });

  it('has unique Canonical_Forms and Silhouette Canonical_Forms', () => {
    const c = new Set(boards.map(canonicalForm)).size;
    const s = new Set(boards.map(canonicalSilhouette)).size;
    report('unique canonical / silhouette', `${c} / ${s}`);
    expect(c).toBe(365);
    expect(s).toBe(365);
  });

  it('meets all Requirement 19 variety bounds', () => {
    const results = checkVariety(boards);
    for (const r of results) report(`${r.id} ${r.pass ? 'PASS' : 'FAIL'}`, r.detail);
    expect(results.filter((r) => !r.pass)).toEqual([]);
  });
});
