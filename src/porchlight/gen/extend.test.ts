import { describe, it, expect } from 'vitest';
import { extendCalendar, nightsToCover } from './extend';
import { generateCalendar, GENERATOR_VERSION } from './generator';
import { canonicalForm } from './variety';
import type { CalendarNight } from '../data/calendar';

const seed = (n: number): CalendarNight[] =>
  generateCalendar(n).map((g) => ({
    night: g.night, date: `2030-01-${String(g.night).padStart(2, '0')}`,
    boardId: `n${g.night}`, board: g.board, generatorVersion: 'g-old',
  }));

describe('extendCalendar', () => {
  const base = seed(4);
  const frozen = JSON.stringify(base);
  const out = extendCalendar(base, 2);
  it('keeps the prefix unchanged and does not mutate input', () => {
    expect(JSON.stringify(base)).toBe(frozen);
    expect(out).toHaveLength(6);
    out.slice(0, 4).forEach((n, i) => expect(n).toBe(base[i]));
  });
  it('stamps appended nights with the current version and continues dates', () => {
    expect(out.slice(4).map((n) => n.generatorVersion)).toEqual([GENERATOR_VERSION, GENERATOR_VERSION]);
    expect(out.slice(4).map((n) => n.date)).toEqual(['2030-01-05', '2030-01-06']);
  });
  it('matches a from-scratch generation and never repeats a canonical form', () => {
    expect(out.map((n) => n.board)).toEqual(generateCalendar(6).map((g) => g.board));
    expect(new Set(out.map((n) => canonicalForm(n.board))).size).toBe(6);
  });
  it('count 0 changes nothing; nightsToCover handles covered dates', () => {
    expect(extendCalendar(base, 0)).toEqual(base);
    expect(nightsToCover(base, '2030-01-04')).toBe(0);
    expect(nightsToCover(base, '2030-01-07')).toBe(3);
  });
});
