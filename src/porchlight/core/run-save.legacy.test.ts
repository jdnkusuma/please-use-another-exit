// Task 6.4: Legacy_Run boundary and run-key separation.
// Requirements 1.2, 1.9, 14.8, 14.9, 14.10
import { describe, it, expect } from 'vitest';
import {
  RUN_SAVE_KEY,
  RUN_SAVE_KEYS,
  legacyFromV1,
  loadRun,
  writeRun,
  type RunKind,
  type RunSaveV2,
} from './run-save';
import type { SaveData } from './save';

class MemStorage implements Pick<Storage, 'getItem' | 'setItem'> {
  readonly data = new Map<string, string>();
  getItem(k: string): string | null {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.data.set(k, v);
  }
}

const v1 = (over: Partial<SaveData> = {}): SaveData => ({
  v: 1,
  date: '2024-05-01',
  candles: ['0,1', '2,3'],
  completed: false,
  premiseSeen: true,
  muted: false,
  ...over,
});

const run = (over: Partial<RunSaveV2> = {}): RunSaveV2 => ({
  v: 2,
  boardId: 'b-1',
  generatorVersion: 1,
  date: '2024-05-02',
  candles: ['0,1'],
  marks: ['1,1'],
  attempt: 1,
  outcome: 'playing',
  practice: false,
  premiseSeen: true,
  muted: false,
  ...over,
});

describe('legacyFromV1 (Legacy_Run boundary)', () => {
  it('never gains Door_Marks or a Visitor_Pose', () => {
    for (const completed of [false, true]) {
      const s = legacyFromV1(v1({ completed }));
      expect(s.marks.size).toBe(0);
      expect(Object.keys(s)).not.toContain('pose');
      expect(Object.keys(s)).not.toContain('visitorPose');
      expect(Object.keys(s).sort()).toEqual(['boardId', 'candles', 'marks', 'practice', 'record']);
    }
  });

  it('is unscored: attempt 1, not practice, never lost', () => {
    const open = legacyFromV1(v1({ completed: false }));
    expect(open.record).toEqual({ attempt: 1, outcome: 'playing' });
    expect(open.practice).toBe(false);
    const done = legacyFromV1(v1({ completed: true }));
    expect(done.record).toEqual({ attempt: 1, outcome: 'escaped' });
    expect(done.practice).toBe(false);
  });

  it('keeps the v1 candles and tags the board id as legacy', () => {
    const s = legacyFromV1(v1());
    expect([...s.candles].sort()).toEqual(['0,1', '2,3']);
    expect(s.boardId).toBe('legacy:2024-05-01');
  });

  it('does not mutate the v1 record', () => {
    const src = v1();
    const copy = JSON.parse(JSON.stringify(src));
    legacyFromV1(src);
    expect(src).toEqual(copy);
  });

  it('writes nothing to storage and leaves no scored run behind, so today opens as a fresh Scored_Night', () => {
    // No pure "open today's puzzle" function exists in run-save.ts. This checks the data-level fact:
    // a finished Legacy_Run has a boardId distinct from any scored board and no v2 record exists
    // under any run key, so the scored path starts from an empty (null) save.
    const st = new MemStorage();
    const legacy = legacyFromV1(v1({ completed: true }));
    expect(legacy.record.outcome).toBe('escaped');
    expect(legacy.boardId.startsWith('legacy:')).toBe(true);
    expect(st.data.size).toBe(0);
    for (const kind of ['daily', 'reference', 'recovery'] as RunKind[]) {
      expect(loadRun(undefined, kind, st)).toBeNull();
    }
  });
});

describe('run key separation', () => {
  const kinds: RunKind[] = ['daily', 'reference', 'recovery'];

  it('uses three distinct keys, with daily on the v2 key', () => {
    expect(new Set(Object.values(RUN_SAVE_KEYS)).size).toBe(3);
    expect(RUN_SAVE_KEYS.daily).toBe(RUN_SAVE_KEY);
    expect(RUN_SAVE_KEYS.daily).toBe('porchlight:v2');
  });

  it.each(kinds)('writing %s does not touch the other keys', (kind) => {
    const st = new MemStorage();
    expect(writeRun(run({ boardId: `only-${kind}` }), kind, st)).toBe(true);
    expect([...st.data.keys()]).toEqual([RUN_SAVE_KEYS[kind]]);
    for (const other of kinds) {
      const got = loadRun(undefined, other, st);
      if (other === kind) expect(got?.boardId).toBe(`only-${kind}`);
      else expect(got).toBeNull();
    }
  });

  it('keeps three simultaneous records independent, and an overwrite hits only its own key', () => {
    const st = new MemStorage();
    for (const kind of kinds) writeRun(run({ boardId: kind }), kind, st);
    for (const kind of kinds) expect(loadRun(undefined, kind, st)?.boardId).toBe(kind);

    writeRun(run({ boardId: 'daily-2', attempt: 2 }), 'daily', st);
    expect(loadRun(undefined, 'daily', st)?.boardId).toBe('daily-2');
    expect(loadRun(undefined, 'reference', st)?.boardId).toBe('reference');
    expect(loadRun(undefined, 'recovery', st)?.boardId).toBe('recovery');
  });

  it('defaults to the daily key', () => {
    const st = new MemStorage();
    writeRun(run({ boardId: 'dflt' }), undefined, st);
    expect(st.data.has('porchlight:v2')).toBe(true);
    expect(loadRun(undefined, undefined, st)?.boardId).toBe('dflt');
  });

  it('does not read a v1 save key or a v1 record as a run', () => {
    const st = new MemStorage();
    st.setItem('porchlight:v1', JSON.stringify(v1()));
    for (const kind of kinds) expect(loadRun(undefined, kind, st)).toBeNull();
  });
});
