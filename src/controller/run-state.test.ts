import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { RunStateManager } from './run-state';
import { lobby } from '../rooms/lobby';
import { ROOM_CATALOGUE } from '../rooms/catalogue';

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------

/** Door A is wrong in the lobby (correct answer is C). */
const WRONG_DOOR = 'A' as const;
/** Door C is correct in the lobby. */
const CORRECT_DOOR = 'C' as const;

/**
 * Drives a fresh RunStateManager through one complete wrong-door cycle:
 * selectDoor → confirmDoor → completeTransition.
 * Returns the manager after the transition is complete (back to clue-inspect).
 */
function doWrongSelection(mgr: RunStateManager): void {
  mgr.selectDoor(WRONG_DOOR);
  mgr.confirmDoor(lobby);
  mgr.completeTransition(ROOM_CATALOGUE);
}

/**
 * Drives a fresh RunStateManager through one correct-door cycle.
 */
function doCorrectSelection(mgr: RunStateManager): void {
  mgr.selectDoor(CORRECT_DOOR);
  mgr.confirmDoor(lobby);
  mgr.completeTransition(ROOM_CATALOGUE);
}

// ------------------------------------------------------------
// Property 3: Run reset returns canonical initial state
// Feature: please-use-another-exit, Property 3
// ------------------------------------------------------------

describe('Property 3: resetRun returns canonical initial state', () => {
  it('resets to roomIndex 0, empty loopCounts, empty attemptHistory, and clue-inspect phase for any reachable RunState', () => {
    // Arbitrary play sequence: a mix of wrong and correct selections.
    // We encode them as booleans: true = wrong selection, false = correct selection.
    // Once a correct selection is made the lobby is "cleared", and
    // the ROOM_CATALOGUE only has one room, so the phase moves to run-summary —
    // subsequent moves are ignored. We generate sequences that stop after a
    // correct selection to keep the states meaningful, but we also allow
    // selecting doors after run-summary (the manager ignores them).
    const moveArb = fc.array(fc.boolean(), { minLength: 0, maxLength: 20 });

    fc.assert(
      fc.property(moveArb, (moves) => {
        const mgr = new RunStateManager();

        for (const isWrong of moves) {
          const state = mgr.getState();

          if (state.phase.kind === 'clue-inspect') {
            if (isWrong) {
              doWrongSelection(mgr);
            } else {
              doCorrectSelection(mgr);
            }
          }
          // If phase is not clue-inspect (run-summary, etc.) we stop driving moves.
        }

        // Now reset and assert canonical initial state.
        mgr.resetRun();
        const after = mgr.getState();

        expect(after.roomIndex).toBe(0);
        expect(after.phase.kind).toBe('clue-inspect');
        expect(after.attemptHistory).toHaveLength(0);
        // All loop counts should be 0 — the loopCounts map should be empty.
        expect(Object.keys(after.loopCounts)).toHaveLength(0);
      }),
      { numRuns: 100 },
    );
  });
});

// ------------------------------------------------------------
// Property 4: Loop count increments exactly once per wrong selection
// Feature: please-use-another-exit, Property 4
// ------------------------------------------------------------

describe('Property 4: loop count increments exactly once per wrong selection', () => {
  it('loopCounts[lobby] equals k after k consecutive wrong selections', () => {
    const kArb = fc.integer({ min: 1, max: 10 });

    fc.assert(
      fc.property(kArb, (k) => {
        const mgr = new RunStateManager();

        for (let i = 0; i < k; i++) {
          doWrongSelection(mgr);
        }

        const state = mgr.getState();
        expect(state.loopCounts['lobby']).toBe(k);
      }),
      { numRuns: 100 },
    );
  });
});

// ------------------------------------------------------------
// Unit tests: generateShareString (Requirement 5.3)
// ------------------------------------------------------------

import { securityDesk } from '../rooms/security-desk';
import { stairwell } from '../rooms/stairwell';

describe('generateShareString', () => {
  it('returns empty string for an empty attemptHistory', () => {
    const mgr = new RunStateManager();
    expect(mgr.generateShareString()).toBe('');
  });

  it('encodes a run with no wrong guesses in any room as "✅ ✅ ✅"', () => {
    // lobby correct = C, security-desk correct = B, stairwell correct = C
    const rooms = [lobby, securityDesk, stairwell];
    const mgr = new RunStateManager();

    // Lobby: correct on first try (C)
    mgr.selectDoor('C'); mgr.confirmDoor(lobby); mgr.completeTransition(rooms);
    // Security-desk: correct on first try (B)
    mgr.selectDoor('B'); mgr.confirmDoor(securityDesk); mgr.completeTransition(rooms);
    // Stairwell: correct on first try (C)
    mgr.selectDoor('C'); mgr.confirmDoor(stairwell); mgr.completeTransition(rooms);

    expect(mgr.generateShareString()).toBe('✅ ✅ ✅');
  });

  it('encodes 2 wrong in lobby, 1 wrong in security-desk, 0 wrong in stairwell as "🚪🚪✅ 🚪✅ ✅"', () => {
    // lobby correct = C (wrong = A, B), security-desk correct = B (wrong = A), stairwell correct = C
    const rooms = [lobby, securityDesk, stairwell];
    const mgr = new RunStateManager();

    // Lobby: 2 wrong then correct
    mgr.selectDoor('A'); mgr.confirmDoor(lobby); mgr.completeTransition(rooms);
    mgr.selectDoor('B'); mgr.confirmDoor(lobby); mgr.completeTransition(rooms);
    mgr.selectDoor('C'); mgr.confirmDoor(lobby); mgr.completeTransition(rooms);

    // Security-desk: 1 wrong then correct
    mgr.selectDoor('A'); mgr.confirmDoor(securityDesk); mgr.completeTransition(rooms);
    mgr.selectDoor('B'); mgr.confirmDoor(securityDesk); mgr.completeTransition(rooms);

    // Stairwell: 0 wrong, correct immediately
    mgr.selectDoor('C'); mgr.confirmDoor(stairwell); mgr.completeTransition(rooms);

    expect(mgr.generateShareString()).toBe('🚪🚪✅ 🚪✅ ✅');
  });
});
