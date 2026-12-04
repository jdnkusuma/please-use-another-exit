// Feature: porchlight-three-knocks, Property 13: Save round trip and malformed-input safety
// **Validates: Requirements 14.16, 14.17**
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { deserializeRun, serializeRun, type RunSaveV2 } from './run-save';

const keyArb = fc.tuple(fc.nat(30), fc.nat(30)).map(([r, c]) => `${r},${c}`);

const validArb: fc.Arbitrary<RunSaveV2> = fc
  .record({
    boardId: fc.string({ minLength: 1, maxLength: 20 }),
    generatorVersion: fc.nat(1000),
    date: fc
      .date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2099-12-31T00:00:00Z'), noInvalidDate: true })
      .map((d) => d.toISOString().slice(0, 10)),
    keys: fc.uniqueArray(keyArb, { maxLength: 16 }),
    split: fc.nat(16),
    kind: fc.constantFrom('playing', 'escaped', 'lost', 'practice'),
    attempt: fc.constantFrom<1 | 2 | 3>(1, 2, 3),
    premiseSeen: fc.boolean(),
    muted: fc.boolean(),
  })
  .map((g) => {
    const cut = Math.min(g.split, g.keys.length);
    const practice = g.kind === 'practice';
    const outcome = practice ? 'lost' : (g.kind as RunSaveV2['outcome']);
    return {
      v: 2 as const,
      boardId: g.boardId,
      generatorVersion: g.generatorVersion,
      date: g.date,
      candles: g.keys.slice(0, cut),
      marks: g.keys.slice(cut),
      attempt: outcome === 'lost' ? (3 as const) : g.attempt,
      outcome,
      practice,
      premiseSeen: g.premiseSeen,
      muted: g.muted,
    };
  });

const sorted = (a: string[]) =>
  [...a].sort((x, y) => {
    const [xr, xc] = x.split(',').map(Number);
    const [yr, yc] = y.split(',').map(Number);
    return xr! - yr! || xc! - yc!;
  });

const base = (): Record<string, unknown> => ({
  v: 2,
  boardId: 'b',
  generatorVersion: 1,
  date: '2025-01-02',
  candles: ['0,0'],
  marks: ['1,1'],
  attempt: 1,
  outcome: 'playing',
  practice: false,
  premiseSeen: true,
  muted: false,
});

describe('Property 13: run save round trip and malformed-input safety', () => {
  it('serialize then deserialize yields an equivalent record', () => {
    fc.assert(
      fc.property(validArb, (rec) => {
        const out = deserializeRun(serializeRun(rec));
        expect(out).toEqual({ ...rec, candles: sorted(rec.candles), marks: sorted(rec.marks) });
        // stable: re-serializing gives identical text
        expect(serializeRun(out as RunSaveV2)).toBe(serializeRun(rec));
      }),
      { numRuns: 200 },
    );
  });

  it('arbitrary strings and non-strings never throw', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json(), fc.constant(null)), (raw) => {
        expect(() => deserializeRun(raw)).not.toThrow();
      }),
      { numRuns: 200 },
    );
  });

  it('truncated JSON returns null', () => {
    fc.assert(
      fc.property(validArb, fc.nat(), (rec, n) => {
        const s = serializeRun(rec);
        const cut = n % (s.length - 1); // strictly shorter than the full text, closing brace dropped
        expect(deserializeRun(s.slice(0, cut))).toBeNull();
      }),
      { numRuns: 200 },
    );
  });

  it('wrong field types return null', () => {
    const fields = Object.keys(base());
    fc.assert(
      fc.property(
        fc.constantFrom(...fields),
        fc.oneof(fc.string({ maxLength: 3 }), fc.integer(), fc.constant(null), fc.constant([]), fc.constant({})),
        (field, junk) => {
          const o = base();
          // keep only values whose type differs from the original
          if (typeof junk === typeof o[field] && !Array.isArray(junk) && !Array.isArray(o[field])) return;
          if (Array.isArray(junk) && Array.isArray(o[field])) return;
          o[field] = junk;
          expect(deserializeRun(JSON.stringify(o))).toBeNull();
        },
      ),
      { numRuns: 200 },
    );
  });

  it('out-of-range attempt returns null', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.integer().filter((n) => n < 1 || n > 3), fc.double({ noNaN: true }).filter((n) => !Number.isInteger(n))),
        (attempt) => {
          expect(deserializeRun(JSON.stringify({ ...base(), attempt }))).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  it('inconsistent outcome/attempt/practice returns null', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<1 | 2>(1, 2),
        fc.constantFrom<'playing' | 'escaped'>('playing', 'escaped'),
        (attempt, outcome) => {
          // lost before attempt 3
          expect(deserializeRun(JSON.stringify({ ...base(), attempt, outcome: 'lost' }))).toBeNull();
          // practice that is not lost
          expect(deserializeRun(JSON.stringify({ ...base(), attempt: 3, outcome, practice: true }))).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });

  it('overlapping candle and mark keys return null', () => {
    fc.assert(
      fc.property(fc.uniqueArray(keyArb, { minLength: 1, maxLength: 8 }), (keys) => {
        const o = { ...base(), candles: keys, marks: [keys[0]] };
        expect(deserializeRun(JSON.stringify(o))).toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  it('malformed or duplicate key strings return null', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constantFrom('', '1', '1,', ',1', '-1,0', '1,-2', '01,0', '1.5,2', 'a,b', '1,2,3', ' 1,2'),
          fc.string().filter((s) => !/^(0|[1-9]\d*),(0|[1-9]\d*)$/.test(s)),
        ),
        fc.boolean(),
        (bad, inCandles) => {
          const o = base();
          o[inCandles ? 'candles' : 'marks'] = ['5,5', bad];
          expect(deserializeRun(JSON.stringify(o))).toBeNull();
          const dup = base();
          dup.candles = ['2,2', '2,2'];
          expect(deserializeRun(JSON.stringify(dup))).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });
});
