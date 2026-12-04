// Canonical_Form, Silhouette, Opening_Class and Calendar variety checks (Requirement 19). Offline only.
import { parseBoard, type Board } from '../core/board';
import { DAILY_BOARDS, REFERENCE_BOARD } from '../data/boards';
import { deduce } from './deduce';

/** Boards whose Canonical_Form the Calendar must avoid (Requirement 19.3): Reference_Board and Legacy_Boards. */
export const EXCLUDED_BOARDS: readonly string[] = [REFERENCE_BOARD, ...DAILY_BOARDS];

export type OpeningClass = 'corner-clue' | 'zero-clue' | 'fill-clue' | 'sole-source';
export const OPENING_CLASSES: readonly OpeningClass[] = ['corner-clue', 'zero-clue', 'fill-clue', 'sole-source'];

type Grid = string[][];
const toGrid = (text: string): Grid => text.trim().split(/[/\r\n]+/).map((r) => [...r]);
const fromGrid = (g: Grid): string => g.map((r) => r.join('')).join('/');
const rotate = (g: Grid): Grid => g[0]!.map((_, c) => g.map((row) => row[c]!).reverse());
const reflect = (g: Grid): Grid => g.map((r) => [...r].reverse());

/** The eight rotations and reflections of a board text. */
export function symmetries(text: string): string[] {
  const out: string[] = [];
  let g = toGrid(text);
  for (let i = 0; i < 4; i++) {
    out.push(fromGrid(g), fromGrid(reflect(g)));
    g = rotate(g);
  }
  return out;
}

/** Lexicographically smallest board text among the eight rotations and reflections (Requirement 19.1). */
export function canonicalForm(text: string): string {
  return symmetries(text).reduce((a, b) => (b < a ? b : a));
}

/** Board with every Plate numeral replaced by a plain Brick marker. */
export function silhouette(text: string): string {
  return text.trim().replace(/[0-9]/g, '#');
}

export function canonicalSilhouette(text: string): string {
  return canonicalForm(silhouette(text));
}

/**
 * Opening_Class: earliest of Zero_Rule, Fill_Rule on a corner Plate, Fill_Rule elsewhere,
 * Sole_Source_Rule that applies on the empty Board. Returns null if none applies.
 */
export function openingClass(board: Board): OpeningClass | null {
  const R = board.rows;
  const C = board.cols;
  const isWin = (r: number, c: number): boolean =>
    r >= 0 && c >= 0 && r < R && c < C && board.cells[r]![c]!.kind === 'window';
  const D = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  let zero = false;
  let fillCorner = false;
  let fillElse = false;
  let sole = false;
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const cell = board.cells[r]![c]!;
      if (cell.kind === 'window') {
        if (!D.some(([dr, dc]) => isWin(r + dr!, c + dc!))) sole = true;
        continue;
      }
      if (cell.clue === null) continue;
      const n = D.filter(([dr, dc]) => isWin(r + dr!, c + dc!)).length;
      if (n === 0) continue;
      if (cell.clue === 0) zero = true;
      else if (cell.clue === n) {
        if ((r === 0 || r === R - 1) && (c === 0 || c === C - 1)) fillCorner = true;
        else fillElse = true;
      }
    }
  }
  if (zero) return 'zero-clue';
  if (fillCorner) return 'corner-clue';
  if (fillElse) return 'fill-clue';
  if (sole) return 'sole-source';
  return null;
}

/** True when the trace uses Sole_Source_Rule on a Window with no adjacent numbered Plate. */
export function usesDistantSoleSource(board: Board): boolean {
  const D = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const nearPlate = (key: string): boolean => {
    const [r, c] = key.split(',').map(Number) as [number, number];
    return D.some(([dr, dc]) => {
      const cell = board.cells[r + dr!]?.[c + dc!];
      return cell !== undefined && cell.kind === 'brick' && cell.clue !== null;
    });
  };
  return deduce(board).trace.some((s) => s.rule === 'Sole_Source_Rule' && s.windows.some((w) => !nearPlate(w)));
}

export interface NightInfo {
  board: string;
  opening: OpeningClass | null;
  distantSole: boolean;
}

export function describeNight(text: string): NightInfo {
  const p = parseBoard(text);
  if (!p.ok) throw new Error(`Bad board: ${p.error}`);
  return { board: text, opening: openingClass(p.board), distantSole: usesDistantSoleSource(p.board) };
}

export interface BoundResult {
  id: string;
  pass: boolean;
  detail: string;
}

export const MIN_CLASS_NIGHTS = 30;
export const MIN_DISTINCT_CLASSES = 4;
export const MAX_RUN = 2;
export const MIN_DISTANT_SOLE = 40;
export const MIN_CORNER = 40;

/** Check Requirement 19.1-19.7 over an ordered list of board texts. `excluded` holds the Reference/Legacy boards. */
export function checkVariety(nights: readonly string[], excluded: readonly string[] = EXCLUDED_BOARDS): BoundResult[] {
  const infos = nights.map(describeNight);
  const dup = (keys: string[]): number => keys.length - new Set(keys).size;
  const d1 = dup(nights.map(canonicalForm));
  const d2 = dup(nights.map(canonicalSilhouette));
  const ex = new Set(excluded.map(canonicalForm));
  const d3 = nights.filter((b) => ex.has(canonicalForm(b))).length;
  const counts: Record<string, number> = {};
  for (const i of infos) counts[i.opening ?? 'none'] = (counts[i.opening ?? 'none'] ?? 0) + 1;
  const okClasses = OPENING_CLASSES.filter((k) => (counts[k] ?? 0) >= MIN_CLASS_NIGHTS).length;
  let run = 0;
  let maxRun = 0;
  infos.forEach((i, idx) => {
    run = idx > 0 && infos[idx - 1]!.opening === i.opening ? run + 1 : 1;
    maxRun = Math.max(maxRun, run);
  });
  const distant = infos.filter((i) => i.distantSole).length;
  const corner = counts['corner-clue'] ?? 0;
  const dist = OPENING_CLASSES.map((k) => `${k}=${counts[k] ?? 0}`).join(' ');
  return [
    { id: '19.1', pass: d1 === 0, detail: `duplicate canonical forms: ${d1}` },
    { id: '19.2', pass: d2 === 0, detail: `duplicate canonical silhouettes: ${d2}` },
    { id: '19.3', pass: d3 === 0, detail: `reference/legacy matches: ${d3}` },
    { id: '19.4', pass: okClasses >= MIN_DISTINCT_CLASSES, detail: `classes with >=${MIN_CLASS_NIGHTS}: ${okClasses} (${dist})` },
    { id: '19.5', pass: maxRun <= MAX_RUN, detail: `longest same-class run: ${maxRun}` },
    { id: '19.6', pass: distant >= MIN_DISTANT_SOLE, detail: `distant sole-source nights: ${distant}` },
    { id: '19.7', pass: corner >= MIN_CORNER, detail: `corner-clue nights: ${corner}` },
  ];
}
