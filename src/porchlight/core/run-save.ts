// v2 run save for Porchlight: record shape, serializer and a validating deserializer.
// Pure: no storage access (loadRun/writeRun live elsewhere). Never throws on malformed input.
import type { Board } from './board';
import { computeState } from './engine';
import type { RunState } from './run';
import type { SaveData } from './save';

export const RUN_SAVE_KEY = 'porchlight:v2';

export interface RunSaveV2 {
  v: 2;
  boardId: string;
  generatorVersion: number;
  /** YYYY-MM-DD, UTC. */
  date: string;
  /** "r,c" keys, sorted, de-duplicated. */
  candles: string[];
  /** "r,c" keys, sorted, de-duplicated, disjoint from candles. */
  marks: string[];
  attempt: 1 | 2 | 3;
  outcome: 'playing' | 'escaped' | 'lost';
  practice: boolean;
  premiseSeen: boolean;
  muted: boolean;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KEY_RE = /^(0|[1-9]\d*),(0|[1-9]\d*)$/;

function validDate(d: string): boolean {
  if (!DATE_RE.test(d)) return false;
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
}

function parseKey(k: string): { r: number; c: number } | null {
  const m = KEY_RE.exec(k);
  if (!m) return null;
  const r = Number(m[1]);
  const c = Number(m[2]);
  if (!Number.isSafeInteger(r) || !Number.isSafeInteger(c)) return null;
  return { r, c };
}

const compareKeys = (a: string, b: string): number => {
  const pa = parseKey(a);
  const pb = parseKey(b);
  if (!pa || !pb) return a < b ? -1 : a > b ? 1 : 0;
  return pa.r - pb.r || pa.c - pb.c;
};

/** Stable JSON for a run save. Candle and mark keys are written sorted. */
export function serializeRun(s: RunSaveV2): string {
  return JSON.stringify({
    v: 2,
    boardId: s.boardId,
    generatorVersion: s.generatorVersion,
    date: s.date,
    candles: [...s.candles].sort(compareKeys),
    marks: [...s.marks].sort(compareKeys),
    attempt: s.attempt,
    outcome: s.outcome,
    practice: s.practice,
    premiseSeen: s.premiseSeen,
    muted: s.muted,
  });
}

/** Validate a key list: strings, well-formed, de-duplicated, in range / on a window when a board is given. */
function readKeys(v: unknown, board?: Board): string[] | null {
  if (!Array.isArray(v)) return null;
  const seen = new Set<string>();
  for (const k of v) {
    if (typeof k !== 'string') return null;
    const p = parseKey(k);
    if (!p) return null;
    if (board) {
      if (p.r >= board.rows || p.c >= board.cols) return null;
      if (board.cells[p.r]?.[p.c]?.kind !== 'window') return null;
    }
    if (seen.has(k)) return null;
    seen.add(k);
  }
  return [...seen].sort(compareKeys);
}

/** Parse and validate a raw v2 save. Returns null on any invalid input; never throws. */
export function deserializeRun(raw: string | null, board?: Board): RunSaveV2 | null {
  try {
    if (typeof raw !== 'string') return null;
    let o: unknown;
    try {
      o = JSON.parse(raw);
    } catch {
      return null;
    }
    if (typeof o !== 'object' || o === null || Array.isArray(o)) return null;
    const x = o as Record<string, unknown>;

    if (x.v !== 2) return null;
    if (typeof x.boardId !== 'string' || x.boardId.length === 0) return null;
    if (typeof x.generatorVersion !== 'number' || !Number.isSafeInteger(x.generatorVersion) || x.generatorVersion < 0) {
      return null;
    }
    if (typeof x.date !== 'string' || !validDate(x.date)) return null;
    if (x.attempt !== 1 && x.attempt !== 2 && x.attempt !== 3) return null;
    if (x.outcome !== 'playing' && x.outcome !== 'escaped' && x.outcome !== 'lost') return null;
    if (typeof x.practice !== 'boolean') return null;
    if (typeof x.premiseSeen !== 'boolean') return null;
    if (typeof x.muted !== 'boolean') return null;

    const attempt = x.attempt;
    const outcome = x.outcome;
    const practice = x.practice;

    // Outcome / attempt / practice consistency.
    if (outcome === 'lost' && attempt !== 3) return null;
    if (practice && outcome !== 'lost') return null;

    const candles = readKeys(x.candles, board);
    const marks = readKeys(x.marks, board);
    if (!candles || !marks) return null;
    const candleSet = new Set(candles);
    for (const k of marks) if (candleSet.has(k)) return null;

    if (board && !practice) {
      const st = computeState(board, candleSet);
      if (st.conflicts.length > 0) return null;
      for (const c of st.clues.values()) if (c.exceeded) return null;
      if (outcome === 'escaped' && !st.solved) return null;
    }

    return {
      v: 2,
      boardId: x.boardId,
      generatorVersion: x.generatorVersion,
      date: x.date,
      candles,
      marks,
      attempt,
      outcome,
      practice,
      premiseSeen: x.premiseSeen,
      muted: x.muted,
    };
  } catch {
    return null;
  }
}

// ---- Storage access (guarded) and the v1 bridge ----

/** Which run a record belongs to. Each has its own key so they never overwrite one another. */
export type RunKind = 'daily' | 'reference' | 'recovery';

export const RUN_SAVE_KEYS: Readonly<Record<RunKind, string>> = {
  daily: RUN_SAVE_KEY,
  reference: 'porchlight:v2:reference',
  recovery: 'porchlight:v2:recovery',
};

function pickStorage<K extends 'getItem' | 'setItem'>(storage?: Pick<Storage, K>): Pick<Storage, K> | undefined {
  if (storage) return storage;
  return typeof localStorage !== 'undefined' ? (localStorage as Pick<Storage, K>) : undefined;
}

/** Read a run save. Null when storage is missing, throws, or holds invalid data. Never throws. */
export function loadRun(
  board?: Board,
  kind: RunKind = 'daily',
  storage?: Pick<Storage, 'getItem'>,
): RunSaveV2 | null {
  try {
    const st = pickStorage(storage);
    if (!st) return null;
    return deserializeRun(st.getItem(RUN_SAVE_KEYS[kind]), board);
  } catch {
    return null;
  }
}

/** Write a run save under the key for its kind. Returns false on any failure; never throws. */
export function writeRun(s: RunSaveV2, kind: RunKind = 'daily', storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    const st = pickStorage(storage);
    if (!st) return false;
    st.setItem(RUN_SAVE_KEYS[kind], serializeRun(s));
    return true;
  } catch {
    return false;
  }
}

/**
 * Reopen a v1 record as an unscored Legacy_Run: no Door_Marks, attempt 1, never practice.
 * Never calls the reducer or the Judge. A v1 record carries no Visitor_Pose and none is derived here.
 */
export function legacyFromV1(v1: SaveData): RunState {
  return {
    boardId: `legacy:${v1.date}`,
    candles: new Set(v1.candles),
    marks: new Set<string>(),
    record: { attempt: 1, outcome: v1.completed ? 'escaped' : 'playing' },
    practice: false,
  };
}
