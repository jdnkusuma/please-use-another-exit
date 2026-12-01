import type { RunState, RoomDefinition, DoorId } from '../engine/types';
import type { RunStateManager } from '../controller/run-state';

const DOOR_IDS: DoorId[] = ['A', 'B', 'C'];

export class HTMLRenderer {
  /**
   * Reads the current RunState and updates the DOM inside #game-root.
   * Does NOT attach event listeners — that is the responsibility of main.ts.
   */
  render(state: RunState, rooms: RoomDefinition[], manager: RunStateManager): void {
    const root = document.getElementById('game-ui') ?? document.getElementById('game-root');
    if (!root) return;

    const { phase } = state;

    if (phase.kind === 'run-summary') {
      this.renderRunSummary(root, state, manager);
      return;
    }

    const room = rooms[state.roomIndex];
    if (!room) return;

    const loopCount = state.loopCounts[room.id] ?? 0;
    const atmosphericDetail = manager.getCurrentAtmosphericDetail(room);
    const isTransitioning = phase.kind === 'transitioning';
    const isWrong = isTransitioning && phase.outcome === 'wrong';
    const controlsLocked = isTransitioning || phase.kind === 'confirm';

    root.innerHTML = '';

    // ARIA live region — always rendered first so it is in the DOM early
    const liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.id = 'game-status';
    liveRegion.textContent = this.buildStatusMessage(state, room);
    root.appendChild(liveRegion);

    // Wrong-door banner (phase: transitioning + outcome: wrong)
    if (isWrong) {
      const banner = document.createElement('div');
      banner.className = 'wrong-door-banner';
      banner.setAttribute('role', 'alert');
      banner.textContent = 'Wrong door. Try again.';
      root.appendChild(banner);
    }

    // Room heading
    const h1 = document.createElement('h1');
    h1.textContent = room.title;
    root.appendChild(h1);

    const progress = document.createElement('p');
    progress.className = 'room-progress';
    progress.textContent = `Room ${state.roomIndex + 1} of ${rooms.length}`;
    h1.before(progress);

    // Tutorial badge
    if (room.id === 'lobby') {
      const badge = document.createElement('span');
      badge.className = 'tutorial-badge';
      badge.textContent = 'Tutorial Room';
      root.appendChild(badge);
    }

    // Loop counter
    const counter = document.createElement('p');
    counter.className = 'loop-counter';
    counter.textContent = `Attempts: ${loopCount}`;
    root.appendChild(counter);

    // Atmospheric detail
    const detail = document.createElement('p');
    detail.className = 'atmospheric-detail';
    detail.textContent = atmosphericDetail;
    root.appendChild(detail);

    // Clues section
    const cluesSection = document.createElement('section');
    cluesSection.setAttribute('aria-label', 'Clues');
    for (const clue of room.clues) {
      const clueEl = document.createElement('div');
      clueEl.className = 'clue';

      const labelEl = document.createElement('strong');
      labelEl.className = 'clue-label';
      labelEl.textContent = clue.label;

      const contentEl = document.createElement('span');
      contentEl.className = 'clue-content';
      contentEl.textContent = clue.content;

      clueEl.appendChild(labelEl);
      clueEl.appendChild(contentEl);

      if (clue.altText) {
        const altEl = document.createElement('span');
        altEl.className = 'sr-only';
        altEl.textContent = clue.altText;
        clueEl.appendChild(altEl);
      }

      cluesSection.appendChild(clueEl);
    }
    root.appendChild(cluesSection);

    // Doors section
    const doorsSection = document.createElement('section');
    doorsSection.setAttribute('aria-label', 'Doors');
    for (const doorId of DOOR_IDS) {
      const doorOption = room.doors[doorId];
      const btn = document.createElement('button');
      btn.className = 'door-btn';
      btn.dataset.door = doorId;
      btn.textContent = `Door ${doorOption.label}`;
      btn.setAttribute('aria-label', `Door ${doorId}: ${doorOption.description}`);
      btn.disabled = controlsLocked;
      doorsSection.appendChild(btn);
    }
    root.appendChild(doorsSection);

    // Confirmation modal (phase: confirm)
    if (phase.kind === 'confirm') {
      const modal = this.buildConfirmModal(phase.door);
      root.appendChild(modal);

      // Move focus to the modal on open
      requestAnimationFrame(() => {
        const firstFocusable = modal.querySelector<HTMLElement>('button');
        firstFocusable?.focus();
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private buildConfirmModal(door: DoorId): HTMLElement {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', `Confirm Door ${door}`);
    dialog.className = 'confirm-modal';

    const message = document.createElement('p');
    message.textContent = `Confirm: Door ${door}?`;
    dialog.appendChild(message);

    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'confirm-btn';
    confirmBtn.dataset.action = 'confirm';
    confirmBtn.textContent = `Open Door ${door}`;
    dialog.appendChild(confirmBtn);

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'cancel-btn';
    cancelBtn.dataset.action = 'cancel';
    cancelBtn.textContent = 'Cancel';
    dialog.appendChild(cancelBtn);

    return dialog;
  }

  private renderRunSummary(
    root: HTMLElement,
    state: RunState,
    manager: RunStateManager,
  ): void {
    const totalLoops = Object.values(state.loopCounts).reduce((sum, n) => sum + n, 0);
    const shareString = manager.generateShareString();
    const roomsCleared = state.roomIndex; // roomIndex equals the number of rooms cleared

    root.innerHTML = '';

    // ARIA live region
    const liveRegion = document.createElement('div');
    liveRegion.setAttribute('aria-live', 'polite');
    liveRegion.id = 'game-status';
    liveRegion.textContent = 'Escape Complete!';
    root.appendChild(liveRegion);

    const heading = document.createElement('h1');
    heading.textContent = 'Escape Complete!';
    root.appendChild(heading);

    const cleared = document.createElement('p');
    cleared.className = 'rooms-cleared';
    cleared.textContent = `Rooms cleared: ${roomsCleared}`;
    root.appendChild(cleared);

    const loops = document.createElement('p');
    loops.className = 'total-loops';
    loops.textContent = `Total loops: ${totalLoops}`;
    root.appendChild(loops);

    const shareDisplay = document.createElement('p');
    shareDisplay.className = 'share-string';
    shareDisplay.setAttribute('aria-label', 'Share string');
    shareDisplay.textContent = shareString;
    root.appendChild(shareDisplay);

    const shareBtn = document.createElement('button');
    shareBtn.className = 'share-btn';
    shareBtn.textContent = 'Share Result';
    shareBtn.addEventListener('click', () => {
      const copyResult = navigator.clipboard?.writeText(shareString) ?? Promise.reject();
      copyResult.then(() => {
        shareBtn.textContent = 'Copied';
      }).catch(() => {
        // Clipboard API unavailable or denied — show a selectable textarea so
        // the player can manually copy the share string.
        const existing = root.querySelector('.share-fallback-textarea');
        if (existing) return; // don't append a second one if clicked again
        const fallback = document.createElement('textarea');
        fallback.className = 'share-fallback-textarea';
        fallback.setAttribute('aria-label', 'Share string — copy manually');
        fallback.setAttribute('readonly', '');
        fallback.rows = 2;
        fallback.value = shareString;
        root.appendChild(fallback);
        fallback.select();
      });
    });
    root.appendChild(shareBtn);

    const playAgainBtn = document.createElement('button');
    playAgainBtn.className = 'play-again-btn';
    playAgainBtn.dataset.action = 'play-again';
    playAgainBtn.textContent = 'Play Again';
    root.appendChild(playAgainBtn);
  }

  private buildStatusMessage(state: RunState, room: RoomDefinition): string {
    const { phase } = state;
    switch (phase.kind) {
      case 'clue-inspect':
        return `Inspecting ${room.title}. Choose a door.`;
      case 'confirm':
        return `Confirm Door ${phase.door}?`;
      case 'transitioning':
        return phase.outcome === 'correct'
          ? `Correct! Moving to the next room.`
          : `Wrong door. Try again.`;
      default:
        return '';
    }
  }

  // ---------------------------------------------------------------------------
  // Static methods
  // ---------------------------------------------------------------------------

  /**
   * Renders an error message in #game-root. Can be called before the game
   * initialises (e.g. when room validation fails at startup).
   */
  static renderError(message: string): void {
    const root = document.getElementById('game-ui') ?? document.getElementById('game-root');
    if (!root) return;

    root.innerHTML = '';

    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-screen';
    errorDiv.setAttribute('role', 'alert');

    const heading = document.createElement('h1');
    heading.textContent = 'Error';
    errorDiv.appendChild(heading);

    const msg = document.createElement('p');
    msg.textContent = message;
    errorDiv.appendChild(msg);

    root.appendChild(errorDiv);
  }
}
