// Task 7.6: which run boot opens from the Save_Store.
// Requirements 14.2, 14.3, 14.4, 14.5, 14.6, 14.8, 14.11, 14.12
import { describe, it, expect } from 'vitest';
import { dailyBoardFor, dailyNightFor, legacyBoardFor, resolveStart } from './boot';
import { writeRun, type RunSaveV2 } from './core/run-save';
import { serialize, SAVE_KEY, type SaveData } from './core/save';

class Mem implements Pick<Storage, 'getItem' | 'setItem'> {
  d = new Map<string, string>();
  getItem(k: string): string | null {
    return this.d.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.d.set(k, v);
  }
}

const NOW = new Date('2027-03-10T12:00:00Z');
const TODAY = '2027-03-10';
const OLD = '2027-03-08';
const idOf = (d: string): string => dailyNightFor(d).boardId;

function firstWindow(date: string, legacy = false): string {
  const b = legacy ? legacyBoardFor(date) : dailyBoardFor(date);
  for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) if (b.cells[r]?.[c]?.kind === 'window') return `${r},${c}`;
  throw new Error('no window');
}

const rec = (over: Partial<RunSaveV2> = {}): RunSaveV2 => ({
  v: 2,
  boardId: idOf(TODAY),
  generatorVersion: 0,
  date: TODAY,
  candles: [],
  marks: [],
  attempt: 1,
  outcome: 'playing',
  practice: false,
  premiseSeen: true,
  muted: false,
  ...over,
});

describe('resolveStart', () => {
  it('starts fresh with no storage or empty storage', () => {
    const p = resolveStart('daily', NOW, new Mem());
    expect(p.legacy).toBe(false);
    expect(p.initial).toBeUndefined();
    expect(p.setup.boardId).toBe(idOf(TODAY));
    expect(p.premiseSeen).toBe(false);
  });

  it('resumes candles, marks, attempt and practice state', () => {
    const st = new Mem();
    const w = firstWindow(TODAY);
    writeRun(rec({ candles: [w], attempt: 2 }), 'daily', st);
    const p = resolveStart('daily', NOW, st);
    expect(p.initial?.record).toEqual({ attempt: 2, outcome: 'playing' });
    expect([...(p.initial?.candles ?? [])]).toEqual([w]);
    expect(p.premiseSeen).toBe(true);
    expect(p.stale).toBe(false);
  });

  it('keeps an unfinished run on its original board after midnight and marks it stale', () => {
    const st = new Mem();
    writeRun(rec({ boardId: idOf(OLD), date: OLD, attempt: 2 }), 'daily', st);
    const p = resolveStart('daily', NOW, st);
    expect(p.setup.boardId).toBe(idOf(OLD));
    expect(p.stale).toBe(true);
    expect(p.today).toBe(TODAY);
  });

  it('keeps a lost night from an earlier date and marks it stale', () => {
    const st = new Mem();
    writeRun(rec({ boardId: idOf(OLD), date: OLD, attempt: 3, outcome: 'lost' }), 'daily', st);
    const p = resolveStart('daily', NOW, st);
    expect(p.initial?.record).toEqual({ attempt: 3, outcome: 'lost' });
    expect(p.stale).toBe(true);
  });

  it('names the calendar night, not a date, and resumes it by Board_ID (1.10, 20.1)', () => {
    const p = resolveStart('daily', NOW, new Mem());
    expect(p.setup.boardId).toBe(dailyNightFor(TODAY).boardId);
    expect(p.setup.puzzle).toBe(dailyNightFor(TODAY).night);
    expect(p.setup.imprint).toMatch(/^Porchlight #\d+ · /);
  });
  it('starts fresh for an unknown boardId (14.4)', () => {
    const st = new Mem();
    writeRun(rec({ boardId: 'mystery' }), 'daily', st);
    const p = resolveStart('daily', NOW, st);
    expect(p.initial).toBeUndefined();
    expect(p.setup.boardId).toBe(idOf(TODAY));
  });

  it('starts fresh when a candle is off the board (14.5)', () => {
    const st = new Mem();
    writeRun(rec({ candles: ['99,99'] }), 'daily', st);
    expect(resolveStart('daily', NOW, st).initial).toBeUndefined();
  });

  it('starts fresh on garbage storage (14.12)', () => {
    const st = new Mem();
    st.setItem('porchlight:v2', '{nope');
    expect(resolveStart('daily', NOW, st).initial).toBeUndefined();
  });

  it('keeps routes apart: a daily save is not read on the reference route', () => {
    const st = new Mem();
    writeRun(rec({ attempt: 2 }), 'daily', st);
    expect(resolveStart('reference', NOW, st).initial).toBeUndefined();
    writeRun(rec({ boardId: 'reference', attempt: 2 }), 'reference', st);
    expect(resolveStart('reference', NOW, st).initial?.record?.attempt).toBe(2);
  });

  it('opens an unfinished v1 record as a Legacy_Run on its own rotation board (14.8)', () => {
    const st = new Mem();
    const w = firstWindow(OLD, true);
    const v1: SaveData = { v: 1, date: OLD, candles: [w], completed: false, premiseSeen: true, muted: false };
    st.setItem(SAVE_KEY, serialize(v1));
    const p = resolveStart('daily', NOW, st);
    expect(p.legacy).toBe(true);
    expect(p.setup.boardId).toBe(`legacy:${OLD}`);
    expect([...(p.initial?.candles ?? [])]).toEqual([w]);
    expect(p.initial?.marks?.size).toBe(0);
  });

  it('opens today as a fresh scored night for a completed v1 record (14.11)', () => {
    const st = new Mem();
    st.setItem(SAVE_KEY, serialize({ v: 1, date: OLD, candles: [], completed: true, premiseSeen: true, muted: false }));
    const p = resolveStart('daily', NOW, st);
    expect(p.legacy).toBe(false);
    expect(p.initial).toBeUndefined();
    expect(p.premiseSeen).toBe(true);
  });

  it('prefers a valid v2 record over an unfinished v1 record', () => {
    const st = new Mem();
    st.setItem(SAVE_KEY, serialize({ v: 1, date: OLD, candles: [], completed: false, premiseSeen: true, muted: false }));
    writeRun(rec({ attempt: 2 }), 'daily', st);
    expect(resolveStart('daily', NOW, st).legacy).toBe(false);
  });
});
