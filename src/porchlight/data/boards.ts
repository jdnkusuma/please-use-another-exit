// Board fixtures for Porchlight. '.' window, '#' brick, '0'-'4' numbered brick; rows split by '/'.

/** Tiny tutorial house. Solution: candle at (2,2), one-based. */
export const PRACTICE_HOUSE = '#1#/.../#.#';

/** Reference board. Solution: (1,1), (1,5), (2,3), (5,2), (5,4), one-based. */
export const REFERENCE_BOARD = '..1../...../.0.0./...../..2..';

/**
 * Seven hand-curated 5x5 Daily_Boards, each with exactly one solution (checked by boards.test.ts).
 * Ordered roughly easy to harder by clue density; the Reference_Board is the last one.
 */
export const DAILY_BOARDS: readonly string[] = [
  '1.#.2/...../.#.#./...../2.#.1',
  '1..#./..1../.#.1./..1../.#..1',
  '1...#/..#.1/.2.../#..../.1...',
  '..#.1/.1.../#.2../...1./1.#..',
  '#..1./.2.../...#./.1.../.0#.1',
  '...#./.1.../#..2./..1../.#..1',
  REFERENCE_BOARD,
];
