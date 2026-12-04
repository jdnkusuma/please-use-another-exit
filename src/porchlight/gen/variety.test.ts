import { describe, expect, it } from 'vitest';
import { parseBoard } from '../core/board';
import { REFERENCE_BOARD } from '../data/boards';
import { generateCalendar } from './generator';
import {
  canonicalForm,
  canonicalSilhouette,
  checkVariety,
  openingClass,
  silhouette,
  symmetries,
  usesDistantSoleSource,
} from './variety';

const board = (t: string) => {
  const p = parseBoard(t);
  if (!p.ok) throw new Error(p.error);
  return p.board;
};

describe('Canonical_Form and Silhouette', () => {
  it('gives eight symmetries and the smallest one as canonical form', () => {
    const t = '1.#/.../#..';
    const all = symmetries(t);
    expect(all).toHaveLength(8);
    expect(all).toContain('#.1/.../..#'); // mirror
    expect(all).toContain('#.1/.../..#');
    expect(canonicalForm(t)).toBe([...all].sort()[0]);
    for (const s of all) expect(canonicalForm(s)).toBe(canonicalForm(t));
  });
  it('handles non-square boards', () => {
    expect(symmetries('1../#..')).toContain('#1/../..');
  });
  it('replaces numerals with plain bricks in the silhouette', () => {
    expect(silhouette(REFERENCE_BOARD)).toBe('..#../...../.#.#./...../..#..');
    expect(canonicalSilhouette('0..../...../...../...../.....')).toBe(canonicalSilhouette('...../...../...../...../....3'));
  });
});

describe('openingClass', () => {
  it('prefers Zero_Rule over a corner fill', () => {
    expect(openingClass(board('1..../...../..0../...../.....'))).toBe('zero-clue');
  });
  it('classifies a full corner plate as corner-clue', () => {
    expect(openingClass(board('2..../...../...../...../.....'))).toBe('corner-clue');
  });
  it('classifies a full non-corner plate as fill-clue', () => {
    expect(openingClass(board('.2#../...../...../...../.....'))).toBe('fill-clue');
  });
  it('classifies an isolated window as sole-source', () => {
    expect(openingClass(board('.#1../#..../...../...../.....'))).toBe('sole-source');
  });
  it('returns null when no rule applies on the empty board', () => {
    expect(openingClass(board('..1../...../.1.1./...../..2..'))).toBeNull();
  });
  it('detects a distant Sole_Source_Rule step', () => {
    expect(usesDistantSoleSource(board('.#1../#..../...../...../.....'))).toBe(true);
  });
});

describe('checkVariety', () => {
  it('flags duplicates under rotation, excluded boards and long class runs', () => {
    const a = '2..../...../...../...../.....';
    const rotated = '...../...../...../...../....2';
    const r = Object.fromEntries(checkVariety([a, rotated, REFERENCE_BOARD]).map((x) => [x.id, x.pass]));
    expect(r['19.1']).toBe(false);
    expect(r['19.2']).toBe(false);
    expect(r['19.3']).toBe(false);
    expect(r['19.5']).toBe(true);
    expect(checkVariety([a, a, a]).find((x) => x.id === '19.5')!.pass).toBe(false);
  });
  it('the generated 365-night calendar meets every bound of Requirement 19', () => {
    const cal = generateCalendar(365);
    expect(cal).toHaveLength(365);
    expect(cal.map((n) => n.night)).toEqual(Array.from({ length: 365 }, (_, i) => i + 1));
    const results = checkVariety(cal.map((n) => n.board));
    expect(results.filter((x) => !x.pass)).toEqual([]);
  }, 60_000);
  it('generateCalendar is deterministic', () => {
    expect(generateCalendar(20)).toEqual(generateCalendar(20));
  });
});
