import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Board, Cell } from './board';
import { deserialize, serialize, loadSave, writeSave, SAVE_KEY, type SaveData } from './save';

// Feature: porchlight, Property 10: Save round trip and invalid input safety
// **Validates: Requirements 5.3, 5.4, 5.5**

const dateArb = fc
  .date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2099-12-31T00:00:00Z'), noInvalidDate: true })
  .map((d) => d.toISOString().slice(0, 10));

const keyArb = fc.tuple(fc.nat({ max: 20 }), fc.nat({ max: 20 })).map(([r, c]) => `${r},${c}`);

const saveArb: fc.Arbitrary<SaveData> = fc.record({
  v: fc.constant<1>(1),
  date: dateArb,
  candles: fc.uniqueArray(keyArb),
  completed: fc.boolean(),
  premiseSeen: fc.boolean(),
  muted: fc.boolean(),
});

const validObj: SaveData = {
  v: 1,
  date: '2025-03-04',
  candles: ['0,1'],
  completed: false,
  premiseSeen: true,
  muted: false,
};

const board = (rows: number, cols: number): Board => ({
  rows,
  cols,
  cells: Array.from({ length: rows }, () =>
    Array.from({ length: cols }, (): Cell => ({ kind: 'window' })),
  ),
});

describe('Property 10: save round trip and invalid input safety', () => {
  it('deserialize(serialize(s)) equals s', () => {
    fc.assert(
      fc.property(saveArb, (s) => {
        expect(deserialize(serialize(s))).toEqual(s);
      }),
      { numRuns: 200 },
    );
  });

  it('never throws and returns null or a valid SaveData for arbitrary strings', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json(), fc.constant(null)), (raw) => {
        const r = deserialize(raw);
        if (r !== null) expect(deserialize(serialize(r))).toEqual(r);
      }),
      { numRuns: 300 },
    );
  });

  it('returns null for non-JSON-object inputs', () => {
    for (const raw of [null, '', 'not json', '[]', '42', 'null', '"x"', '{']) {
      expect(deserialize(raw)).toBeNull();
    }
  });

  it('returns null when any field has the wrong type or value', () => {
    const bad: Record<string, unknown[]> = {
      v: [0, 2, '1', null],
      date: ['2025-02-30', '2025-3-4', '', 20250304, null],
      candles: ['0,1', null, {}, [1], ['a,b'], ['-1,0'], ['0,0', '0,0'], ['01,1']],
      completed: ['true', 1, null],
      premiseSeen: ['no', 0, null],
      muted: ['yes', 1, null],
    };
    for (const [field, values] of Object.entries(bad)) {
      for (const val of values) {
        expect(deserialize(JSON.stringify({ ...validObj, [field]: val }))).toBeNull();
      }
      const missing: Record<string, unknown> = { ...validObj };
      delete missing[field];
      expect(deserialize(JSON.stringify(missing))).toBeNull();
    }
  });

  it('returns null for out-of-range or brick candles on a given board', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 7 }),
        fc.integer({ min: 1, max: 7 }),
        fc.nat({ max: 20 }),
        fc.nat({ max: 20 }),
        (rows, cols, r, c) => {
          const b = board(rows, cols);
          const inRange = r < rows && c < cols;
          const raw = serialize({ ...validObj, candles: [`${r},${c}`] });
          expect(deserialize(raw, b) !== null).toBe(inRange);
        },
      ),
      { numRuns: 200 },
    );
    const b = board(3, 3);
    b.cells[1]![1] = { kind: 'brick', clue: null };
    expect(deserialize(serialize({ ...validObj, candles: ['1,1'] }), b)).toBeNull();
  });

  it('loadSave and writeSave swallow storage failures', () => {
    const throwing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(loadSave(undefined, throwing)).toBeNull();
    expect(writeSave(validObj, throwing)).toBe(false);

    const store = new Map<string, string>();
    const ok = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    expect(loadSave(undefined, ok)).toBeNull();
    expect(writeSave(validObj, ok)).toBe(true);
    expect(store.has(SAVE_KEY)).toBe(true);
    expect(loadSave(undefined, ok)).toEqual(validObj);
  });
});
