/**
 * Integration tests for Milestone 1 — RunStateManager + HTMLRenderer wired together.
 *
 * These tests deliberately avoid importing main.ts to prevent side effects.
 * Instead, each test instantiates RunStateManager and HTMLRenderer, subscribes
 * the renderer to state changes, and drives the game loop via manager methods.
 *
 * Requirements: 2.1, 2.3, 2.4, 4.1, 4.3
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { RunStateManager } from '../controller/run-state';
import { HTMLRenderer } from '../renderer/html';
import { ROOM_CATALOGUE } from '../rooms/catalogue';
import type { DoorId } from '../engine/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Wires up a RunStateManager and HTMLRenderer the same way main.ts would,
 * but without importing main.ts. Returns both so tests can drive the manager
 * and inspect the DOM.
 */
function setup() {
  document.body.innerHTML = '<div id="game-root"></div>';
  const root = document.getElementById('game-root') as HTMLDivElement;

  const manager = new RunStateManager();
  const renderer = new HTMLRenderer();

  manager.subscribe(state => {
    renderer.render(state, ROOM_CATALOGUE, manager);
  });

  // Trigger initial render
  renderer.render(manager.getState(), ROOM_CATALOGUE, manager);

  return { manager, renderer, root };
}

// ---------------------------------------------------------------------------
// 1. Full correct run through lobby → run-summary
// ---------------------------------------------------------------------------

describe('Integration — correct run: lobby → run-summary', () => {
  it('reaches run-summary phase after selecting the correct door (C) and completing transition', () => {
    const { manager, root } = setup();

    // Phase starts at clue-inspect
    expect(manager.getState().phase.kind).toBe('clue-inspect');

    // --- Room 1: Lobby — correct door is C ---
    manager.selectDoor('C');
    expect(manager.getState().phase.kind).toBe('confirm');

    manager.confirmDoor(ROOM_CATALOGUE[0]!);
    const afterLobby = manager.getState();
    expect(afterLobby.phase.kind).toBe('transitioning');
    expect((afterLobby.phase as { kind: 'transitioning'; outcome: string }).outcome).toBe('correct');

    manager.completeTransition(ROOM_CATALOGUE);
    expect(manager.getState().phase.kind).toBe('clue-inspect');

    // --- Room 2: Security Desk — correct door is B ---
    manager.selectDoor('B');
    expect(manager.getState().phase.kind).toBe('confirm');

    manager.confirmDoor(ROOM_CATALOGUE[1]!);
    const afterSecurityDesk = manager.getState();
    expect(afterSecurityDesk.phase.kind).toBe('transitioning');
    expect((afterSecurityDesk.phase as { kind: 'transitioning'; outcome: string }).outcome).toBe('correct');

    manager.completeTransition(ROOM_CATALOGUE);
    expect(manager.getState().phase.kind).toBe('clue-inspect');

    // --- Room 3: Stairwell — correct door is C ---
    manager.selectDoor('C');
    expect(manager.getState().phase.kind).toBe('confirm');

    manager.confirmDoor(ROOM_CATALOGUE[2]!);
    const afterStairwell = manager.getState();
    expect(afterStairwell.phase.kind).toBe('transitioning');
    expect((afterStairwell.phase as { kind: 'transitioning'; outcome: string }).outcome).toBe('correct');

    // Complete final transition — all three rooms done, should reach run-summary
    manager.completeTransition(ROOM_CATALOGUE);
    const finalState = manager.getState();
    expect(finalState.phase.kind).toBe('run-summary');
    expect(finalState.roomIndex).toBe(ROOM_CATALOGUE.length);

    // DOM should show the escape-complete screen
    expect(root.querySelector('h1')?.textContent).toBe('Escape Complete!');
    expect(root.querySelector('.rooms-cleared')).not.toBeNull();
    expect(root.querySelector('.play-again-btn')).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// 2. Wrong guess → atmospheric detail changes, clues preserved
// ---------------------------------------------------------------------------

describe('Integration — wrong guess: loop increments, clues preserved', () => {
  it('increments loop count and changes atmospheric detail after a wrong door (A), clues remain', () => {
    const { manager, root } = setup();

    // Record the initial atmospheric detail text
    const initialDetail = root.querySelector('.atmospheric-detail')?.textContent ?? '';
    const initialClueCount = root.querySelectorAll('.clue').length;
    expect(initialClueCount).toBeGreaterThan(0);

    // Wrong door: A is not the answer for the lobby
    manager.selectDoor('A');
    manager.confirmDoor(ROOM_CATALOGUE[0]!);

    const transitioning = manager.getState();
    expect(transitioning.phase.kind).toBe('transitioning');
    expect((transitioning.phase as { kind: 'transitioning'; outcome: string }).outcome).toBe('wrong');

    manager.completeTransition(ROOM_CATALOGUE);
    const afterWrong = manager.getState();

    // Loop count for the lobby should now be 1
    expect(afterWrong.loopCounts['lobby']).toBe(1);

    // Phase should return to clue-inspect
    expect(afterWrong.phase.kind).toBe('clue-inspect');

    // The DOM should still show clues
    const cluesAfterWrong = root.querySelectorAll('.clue');
    expect(cluesAfterWrong.length).toBe(initialClueCount);

    // Atmospheric detail should have changed (loopCount advanced from 0 → 1)
    const updatedDetail = root.querySelector('.atmospheric-detail')?.textContent ?? '';
    expect(updatedDetail).not.toBe(initialDetail);

    // Loop counter element should reflect the increment
    expect(root.querySelector('.loop-counter')?.textContent).toContain('1');
  });
});

// ---------------------------------------------------------------------------
// 3. Confirmation cancel → loop count unchanged
// ---------------------------------------------------------------------------

describe('Integration — cancel confirmation: loop count unchanged', () => {
  it('leaves loop count at 0 when confirmation is cancelled before confirming', () => {
    const { manager, root } = setup();

    expect(manager.getState().loopCounts['lobby'] ?? 0).toBe(0);

    // Select a door to enter confirm phase
    manager.selectDoor('B');
    expect(manager.getState().phase.kind).toBe('confirm');

    // Cancel — should return to clue-inspect without incrementing loop count
    manager.cancelConfirmation();
    const afterCancel = manager.getState();

    expect(afterCancel.phase.kind).toBe('clue-inspect');
    expect(afterCancel.loopCounts['lobby'] ?? 0).toBe(0);

    // DOM should not show the confirmation modal
    expect(root.querySelector('[role="dialog"]')).toBeNull();

    // Loop counter on screen should still read 0
    expect(root.querySelector('.loop-counter')?.textContent).toContain('0');
  });
});

// ---------------------------------------------------------------------------
// 4. A/B/C keyboard-style input → confirm phase with correct door
// ---------------------------------------------------------------------------

describe('Integration — selectDoor A/B/C each enters confirm phase with the right door', () => {
  const cases: DoorId[] = ['A', 'B', 'C'];

  for (const door of cases) {
    it(`selectDoor('${door}') transitions to confirm phase with door = '${door}'`, () => {
      const { manager } = setup();

      manager.selectDoor(door);

      const state = manager.getState();
      expect(state.phase.kind).toBe('confirm');
      // Narrow the type so TypeScript is happy
      if (state.phase.kind === 'confirm') {
        expect(state.phase.door).toBe(door);
      }
    });

    it(`DOM shows confirmation modal for door '${door}'`, () => {
      const { manager, root } = setup();

      manager.selectDoor(door);

      const modal = root.querySelector('[role="dialog"]');
      expect(modal).not.toBeNull();
      expect(modal?.textContent).toContain(door);
    });
  }
});
