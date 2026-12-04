// Recovery_Board fixture for Porchlight. A review and test board, outside the Calendar.
// Selected only by `index.html?board=recovery`. Rows split by '/'.

/** Board_ID used for the Save_Store key and the route parameter. */
export const RECOVERY_BOARD_ID = 'recovery';

/** Unique solution: (0,4), (1,3), (2,1), (2,4), (3,0), zero-based [row, col]. */
export const RECOVERY_BOARD_TEXT = '...../....3/..1../...../..0..';

export type RecoveryCell = readonly [row: number, col: number];

export interface RecoveryScript {
  /** Placements, in order, that reach the fully-lit position with one open Seal and no Knock. */
  readonly reachFullyLit: readonly RecoveryCell[];
  /** The Plate whose Seal is still open in the fully-lit position. */
  readonly openPlate: RecoveryCell;
  /** The Candle to Snuff (confirmed). */
  readonly snuff: RecoveryCell;
  /** The final placement that reaches Victory. */
  readonly finish: RecoveryCell;
  readonly expectedGrade: string;
}

/** Verified move script (0-indexed [row, col]): one Snuff, no rejected placement, Grade 2/3. */
export const RECOVERY_SCRIPT: RecoveryScript = {
  reachFullyLit: [
    [0, 2],
    [1, 3],
    [2, 1],
    [2, 4],
    [3, 0],
  ],
  openPlate: [1, 4],
  snuff: [0, 2],
  finish: [0, 4],
  expectedGrade: '2/3',
};
