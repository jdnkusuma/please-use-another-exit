import { describe, it, expect } from 'vitest';
import { parseBoard, type Board } from '../core/board';
import { computeState, posKey } from '../core/engine';
import { countSolutions } from '../core/solver';
import { DAILY_BOARDS, PRACTICE_HOUSE, REFERENCE_BOARD } from './boards';

// Validates: Requirements 4.2, 4.3, 4.5
function load(name: string, text: string): Board {
  const res = parseBoard(text);
  if (!res.ok) throw new Error(`${name} failed to parse: ${res.error}`);
  return res.board;
}

/** One-based (row, col) pairs to a candle set. */
function candlesOf(pairs: Array<[number, number]>): Set<string> {
  return new Set(pairs.map(([r, c]) => posKey(r - 1, c - 1)));
}

describe('Practice_House', () => {
  const board = load('Practice_House', PRACTICE_HOUSE);
  it('has exactly one solution', () => {
    expect(countSolutions(board, 2), 'Practice_House solution count').toBe(1);
  });
  it('is solved by a single candle at (2,2)', () => {
    const state = computeState(board, candlesOf([[2, 2]]));
    expect(state.solved, 'Practice_House is not solved by candle at (2,2)').toBe(true);
  });
});

describe('Reference_Board', () => {
  const board = load('Reference_Board', REFERENCE_BOARD);
  it('has exactly one solution', () => {
    expect(countSolutions(board, 2), 'Reference_Board solution count').toBe(1);
  });
  it('is solved by candles at (1,1), (1,5), (2,3), (5,2), (5,4)', () => {
    const state = computeState(
      board,
      candlesOf([
        [1, 1],
        [1, 5],
        [2, 3],
        [5, 2],
        [5, 4],
      ]),
    );
    expect(state.solved, 'Reference_Board is not solved by the expected candles').toBe(true);
  });
  it('is not solved with one expected candle removed', () => {
    const state = computeState(
      board,
      candlesOf([
        [1, 1],
        [1, 5],
        [2, 3],
        [5, 2],
      ]),
    );
    expect(state.solved, 'Reference_Board solved with a missing candle').toBe(false);
  });
});

// Validates: Requirements 4.4, 4.5, 4.6
describe('DAILY_BOARDS', () => {
  it('has seven distinct boards', () => {
    expect(DAILY_BOARDS).toHaveLength(7);
    expect(new Set(DAILY_BOARDS).size).toBe(7);
  });
  DAILY_BOARDS.forEach((text, i) => {
    it(`daily board ${i + 1} (${text}) is 5x5 with exactly one solution`, () => {
      const board = load(`DAILY_BOARDS[${i}] ${text}`, text);
      expect(board.rows, `DAILY_BOARDS[${i}] rows`).toBe(5);
      expect(board.cols, `DAILY_BOARDS[${i}] cols`).toBe(5);
      expect(countSolutions(board, 2), `DAILY_BOARDS[${i}] ${text} solution count`).toBe(1);
    });
  });
});
