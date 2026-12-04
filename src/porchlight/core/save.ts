import type { Board } from './board';

export const SAVE_KEY = 'porchlight:v1';

export interface SaveData {
  v: 1;
  date: string;
  candles: string[];
  completed: boolean;
  premiseSeen: boolean;
  muted: boolean;
}

export function serialize(s: SaveData): string {
  return JSON.stringify(s);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KEY_RE = /^(0|[1-9]\d*),(0|[1-9]\d*)$/;

function validDate(d: string): boolean {
  if (!DATE_RE.test(d)) return false;
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
}

/**
 * Parse and validate a raw save. Returns null on any invalid input.
 * When a board is given, candles must also lie on its window cells (in range, not bricks).
 */
export function deserialize(raw: string | null, board?: Board): SaveData | null {
  if (typeof raw !== 'string') return null;
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof o !== 'object' || o === null || Array.isArray(o)) return null;
  const x = o as Record<string, unknown>;
  if (x.v !== 1) return null;
  if (typeof x.date !== 'string' || !validDate(x.date)) return null;
  if (typeof x.completed !== 'boolean') return null;
  if (typeof x.premiseSeen !== 'boolean') return null;
  if (typeof x.muted !== 'boolean') return null;
  if (!Array.isArray(x.candles)) return null;
  const seen = new Set<string>();
  for (const k of x.candles) {
    if (typeof k !== 'string') return null;
    const m = KEY_RE.exec(k);
    if (!m) return null;
    const r = Number(m[1]);
    const c = Number(m[2]);
    if (!Number.isSafeInteger(r) || !Number.isSafeInteger(c)) return null;
    if (board) {
      if (r >= board.rows || c >= board.cols) return null;
      if (board.cells[r]?.[c]?.kind !== 'window') return null;
    }
    if (seen.has(k)) return null;
    seen.add(k);
  }
  return {
    v: 1,
    date: x.date,
    candles: x.candles as string[],
    completed: x.completed,
    premiseSeen: x.premiseSeen,
    muted: x.muted,
  };
}

/** Read the save from storage. Null when storage is missing, throws, or holds invalid data. */
export function loadSave(board?: Board, storage?: Pick<Storage, 'getItem'>): SaveData | null {
  try {
    const st = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!st) return null;
    return deserialize(st.getItem(SAVE_KEY), board);
  } catch {
    return null;
  }
}

/** Write the save. Returns false on any failure; never throws. */
export function writeSave(s: SaveData, storage?: Pick<Storage, 'setItem'>): boolean {
  try {
    const st = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    if (!st) return false;
    st.setItem(SAVE_KEY, serialize(s));
    return true;
  } catch {
    return false;
  }
}
