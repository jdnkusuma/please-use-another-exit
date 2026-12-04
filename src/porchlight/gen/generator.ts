// Calendar Generator (Requirement 17). Build-time and test only: must never be imported by the runtime app bundle.
// Pure and deterministic: own PRNG, no Math.random, no Date, no I/O.
import { parseBoard, printBoard, type Board, type Cell } from '../core/board';
import { countSolutions } from '../core/solver';
import { deduce } from './deduce';
import { EXCLUDED_BOARDS, canonicalForm, canonicalSilhouette, openingClass, type OpeningClass } from './variety';

/** Bump whenever the algorithm changes its output for any seed (Requirement 17.8). g3: sequential generateCalendar. */
export const GENERATOR_VERSION = 'g3';

export const BOARD_SIZE = 5;
export const MIN_WINDOWS = 5;
export const DEFAULT_ATTEMPT_LIMIT = 500;

export interface GeneratedBoard {
  /** Board text, '/'-separated rows. */
  readonly board: string;
  /** Candle positions of the unique solution, as "r,c". */
  readonly solution: readonly string[];
  readonly generatorVersion: string;
  readonly night: number;
  readonly seed: string;
  /** Number of layout attempts used (1-based). */
  readonly attempts: number;
}

export interface GenerateOptions {
  attemptLimit?: number;
  /** Extra acceptance test, e.g. the Deduction_Solver (Requirement 18.2). Return false to reject. */
  accept?: (board: Board, boardText: string) => boolean;
}

export class GeneratorError extends Error {
  constructor(readonly night: number, readonly seed: string, readonly attemptLimit: number) {
    super(`Generator exhausted ${attemptLimit} attempts for night ${night} (seed "${seed}", version ${GENERATOR_VERSION}).`);
    this.name = 'GeneratorError';
  }
}

/** FNV-1a 32-bit hash of a string. */
function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32 PRNG, returns floats in [0, 1). */
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

/** Seed string for a night. Same night and version always give the same seed. */
export function seedFor(night: number, boardId?: string): string {
  return `${GENERATOR_VERSION}:${night}:${boardId ?? ''}`;
}

/**
 * Generate one Board. Seed is derived from the night (and optional Board_ID) plus GENERATOR_VERSION.
 * Throws GeneratorError when the attempt limit is exhausted (Requirement 17.7).
 */
export function generateBoard(night: number, boardId?: string, opts: GenerateOptions = {}): GeneratedBoard {
  const limit = opts.attemptLimit ?? DEFAULT_ATTEMPT_LIMIT;
  const seed = seedFor(night, boardId);
  const rng = makeRng(hashSeed(seed));
  const N = BOARD_SIZE;

  for (let attempt = 1; attempt <= limit; attempt++) {
    // 17.1: seeded brick layout.
    const density = 0.25 + rng() * 0.2;
    const brick: boolean[][] = Array.from({ length: N }, () => Array.from({ length: N }, () => rng() < density));
    const isWin = (r: number, c: number): boolean => r >= 0 && c >= 0 && r < N && c < N && !brick[r]![c]!;
    const windows: Array<[number, number]> = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (isWin(r, c)) windows.push([r, c]);
    if (windows.length < MIN_WINDOWS || windows.length === N * N) continue;

    // 17.2: place candles so every window is lit and no two candles see each other.
    // A candle goes only on an unlit window, so it is never seen by an earlier candle.
    const lit = new Set<string>();
    const candles = new Set<string>();
    for (const [r, c] of shuffle([...windows], rng)) {
      const key = `${r},${c}`;
      if (lit.has(key)) continue;
      candles.add(key);
      lit.add(key);
      for (const [dr, dc] of DIRS) {
        let rr = r + dr;
        let cc = c + dc;
        while (isWin(rr, cc)) {
          lit.add(`${rr},${cc}`);
          rr += dr;
          cc += dc;
        }
      }
    }

    // 17.3: Plate targets from adjacent candle counts.
    const clues: Array<[number, number, number]> = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!brick[r]![c]) continue;
        let n = 0;
        for (const [dr, dc] of DIRS) if (candles.has(`${r + dr},${c + dc}`)) n++;
        clues.push([r, c, n]);
      }
    }
    if (clues.length === 0) continue;

    const cells: Cell[][] = Array.from({ length: N }, (_, r) =>
      Array.from({ length: N }, (_, c): Cell => (brick[r]![c] ? { kind: 'brick', clue: null } : { kind: 'window' })),
    );
    const board: Board = { rows: N, cols: N, cells };
    const setClue = (r: number, c: number, v: number | null): void => {
      cells[r]![c] = { kind: 'brick', clue: v };
    };
    for (const [r, c, n] of clues) setClue(r, c, n);

    // 17.5: the full-clue board must be unique before any removal.
    if (countSolutions(board, 2) !== 1) continue;

    // 17.4: remove numerals one at a time in seeded order, keeping only removals that stay unique.
    for (const [r, c, n] of shuffle([...clues], rng)) {
      setClue(r, c, null);
      if (countSolutions(board, 2) !== 1) setClue(r, c, n);
    }

    // At least one Plate must keep a numeral.
    if (!cells.some((row) => row.some((x) => x.kind === 'brick' && x.clue !== null))) continue;

    const text = printBoard(board).replace(/\r?\n/g, '/');
    // 18.2/18.5: accept only boards the Deduction_Solver solves, unless the caller overrides.
    const accept = opts.accept ?? ((b: Board) => deduce(b).solved);
    if (!accept(board, text)) continue;

    return {
      board: text,
      solution: [...candles].sort(),
      generatorVersion: GENERATOR_VERSION,
      night,
      seed,
      attempts: attempt,
    };
  }
  throw new GeneratorError(night, seed, limit);
}

/** Preferred Opening_Class per night, cycled. No three equal in a row, including across the wrap. */
export const OPENING_SCHEDULE: readonly OpeningClass[] = [
  'zero-clue', 'fill-clue', 'corner-clue', 'zero-clue', 'sole-source', 'fill-clue', 'corner-clue', 'sole-source',
];
export const DEFAULT_VARIANT_LIMIT = 600;

export interface CalendarOptions {
  /** Boards outside the Calendar whose Canonical_Form must not repeat (Reference_Board, Legacy_Boards). */
  excluded?: readonly string[];
  variantLimit?: number;
  /** Board texts of nights 1..k already published. Generation continues at night k+1 and returns only new nights. */
  prior?: readonly string[];
}

export interface CalendarBoard extends GeneratedBoard {
  readonly openingClass: OpeningClass;
  /** Variant index used for this night (0 means no Board_ID suffix). */
  readonly variant: number;
}

/**
 * Generate nights 1..count in order (Requirement 19). Each night tries seeded variants
 * generateBoard(night, 'vK') and rejects any candidate whose Canonical_Form or canonical Silhouette
 * repeats an earlier night or an excluded board (19.1-19.3, 19.8), or whose Opening_Class would make a
 * third same-class night in a row (19.5). It prefers the class from OPENING_SCHEDULE (19.4, 19.7) and
 * falls back to the first admissible variant. Deterministic: depends only on count, options and version.
 */
export function generateCalendar(count: number, opts: CalendarOptions = {}): CalendarBoard[] {
  const limit = opts.variantLimit ?? DEFAULT_VARIANT_LIMIT;
  const seenForm = new Set((opts.excluded ?? EXCLUDED_BOARDS).map(canonicalForm));
  const seenSil = new Set<string>();
  const prior = opts.prior ?? [];
  const classes: Array<OpeningClass | null> = [];
  for (const t of prior) {
    seenForm.add(canonicalForm(t));
    seenSil.add(canonicalSilhouette(t));
    const p = parseBoard(t);
    classes.push(p.ok ? openingClass(p.board) : null);
  }
  const out: CalendarBoard[] = [];
  for (let night = prior.length + 1; night <= count; night++) {
    const want = OPENING_SCHEDULE[(night - 1) % OPENING_SCHEDULE.length]!;
    const c1 = classes[classes.length - 1];
    const prev = classes.length >= 2 && c1 && c1 === classes[classes.length - 2] ? c1 : null;
    let fallback: CalendarBoard | null = null;
    let chosen: CalendarBoard | null = null;
    for (let v = 0; v < limit && !chosen; v++) {
      let g: GeneratedBoard;
      try {
        g = generateBoard(night, v === 0 ? undefined : `v${v}`);
      } catch (e) {
        if (e instanceof GeneratorError) continue;
        throw e;
      }
      const form = canonicalForm(g.board);
      const sil = canonicalSilhouette(g.board);
      if (seenForm.has(form) || seenSil.has(sil)) continue;
      const p = parseBoard(g.board);
      const cls = p.ok ? openingClass(p.board) : null;
      if (cls === null || cls === prev) continue;
      const cand: CalendarBoard = { ...g, openingClass: cls, variant: v };
      if (cls === want) chosen = cand;
      else fallback ??= cand;
    }
    const pick = chosen ?? fallback;
    if (!pick) throw new GeneratorError(night, seedFor(night), limit);
    seenForm.add(canonicalForm(pick.board));
    seenSil.add(canonicalSilhouette(pick.board));
    out.push(pick);
    classes.push(pick.openingClass);
  }
  return out;
}
