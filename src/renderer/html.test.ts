import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { RunState, RoomDefinition } from '../engine/types';
import type { RunStateManager } from '../controller/run-state';
import { HTMLRenderer } from './html';
import { lobby } from '../rooms/lobby';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Builds a minimal RunStateManager stub — only the methods HTMLRenderer calls. */
function makeManager(overrides: Partial<RunStateManager> = {}): RunStateManager {
  return {
    getCurrentAtmosphericDetail: (_room: RoomDefinition) =>
      'The clock on the wall reads 9:14.',
    generateShareString: () => '🚪✅',
    getState: () => makeState({ phase: { kind: 'clue-inspect' } }),
    selectDoor: vi.fn(),
    confirmDoor: vi.fn(),
    cancelConfirmation: vi.fn(),
    completeTransition: vi.fn(),
    resetRun: vi.fn(),
    subscribe: vi.fn(),
    ...overrides,
  } as unknown as RunStateManager;
}

/** Builds a minimal RunState with the supplied phase (and sensible defaults). */
function makeState(partial: Partial<RunState> & { phase: RunState['phase'] }): RunState {
  return {
    roomIndex: 0,
    loopCounts: {},
    attemptHistory: [],
    ...partial,
  };
}

/** Non-lobby room used to test that the tutorial badge is NOT rendered. */
const NON_LOBBY_ROOM: RoomDefinition = {
  id: 'security-desk',
  title: 'The Security Desk',
  theme: 'security',
  clues: [
    { id: 'notice', label: 'Wall Notice', content: 'Exactly one intercom statement is true.' },
    { id: 'transcript-1', label: 'Intercom Statement 1', content: 'The way forward is through A.' },
  ],
  doors: {
    A: { label: 'A', description: 'A heavy fire door.' },
    B: { label: 'B', description: 'A corridor marked with a faded exit sign.' },
    C: { label: 'C', description: 'A door to a service area.' },
  },
  evaluatorType: 'truth-count',
  evaluatorParams: {
    statements: [
      { text: 'The way forward is through A.', evaluate: (c) => c === 'A' },
      { text: 'The way forward is through A or B.', evaluate: (c) => c === 'A' || c === 'B' },
    ],
    requiredTrueCount: 1,
  },
  solutionExplanation: 'Door B.',
  atmosphericDetails: ['The intercom light is green.'],
};

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let root: HTMLDivElement;
let renderer: HTMLRenderer;

beforeEach(() => {
  // Create a fresh #game-root in jsdom for every test.
  document.body.innerHTML = '<div id="game-root"></div>';
  root = document.getElementById('game-root') as HTMLDivElement;
  renderer = new HTMLRenderer();
});

// ---------------------------------------------------------------------------
// Phase: clue-inspect
// ---------------------------------------------------------------------------

describe('HTMLRenderer — clue-inspect phase', () => {
  it('renders the room heading', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );
    expect(root.querySelector('h1')?.textContent).toBe('The Lobby');
  });

  it('renders three door buttons and none are disabled', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );
    const buttons = root.querySelectorAll<HTMLButtonElement>('button.door-btn');
    expect(buttons).toHaveLength(3);
    buttons.forEach(btn => {
      expect(btn.disabled).toBe(false);
    });
  });

  it('does NOT render the confirmation modal', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });

  it('does NOT render the wrong-door banner', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );
    expect(root.querySelector('.wrong-door-banner')).toBeNull();
  });

  it('renders the ARIA live region #game-status with appropriate message', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );
    const liveRegion = root.querySelector('#game-status');
    expect(liveRegion).not.toBeNull();
    expect(liveRegion?.getAttribute('aria-live')).toBe('polite');
    expect(liveRegion?.textContent).toContain('The Lobby');
  });
});

// ---------------------------------------------------------------------------
// Phase: confirm
// ---------------------------------------------------------------------------

describe('HTMLRenderer — confirm phase', () => {
  it('renders the confirmation modal', () => {
    renderer.render(
      makeState({ phase: { kind: 'confirm', door: 'B' } }),
      [lobby],
      makeManager(),
    );
    const modal = root.querySelector('[role="dialog"]');
    expect(modal).not.toBeNull();
  });

  it('confirmation modal has aria-modal="true"', () => {
    renderer.render(
      makeState({ phase: { kind: 'confirm', door: 'B' } }),
      [lobby],
      makeManager(),
    );
    const modal = root.querySelector('[role="dialog"]');
    expect(modal?.getAttribute('aria-modal')).toBe('true');
  });

  it('confirmation modal shows the selected door', () => {
    renderer.render(
      makeState({ phase: { kind: 'confirm', door: 'B' } }),
      [lobby],
      makeManager(),
    );
    const modal = root.querySelector('.confirm-modal');
    expect(modal?.textContent).toContain('B');
  });

  it('confirmation modal has confirm and cancel buttons', () => {
    renderer.render(
      makeState({ phase: { kind: 'confirm', door: 'C' } }),
      [lobby],
      makeManager(),
    );
    expect(root.querySelector('button.confirm-btn')).not.toBeNull();
    expect(root.querySelector('button.cancel-btn')).not.toBeNull();
  });

  it('renders the ARIA live region with confirm message', () => {
    renderer.render(
      makeState({ phase: { kind: 'confirm', door: 'A' } }),
      [lobby],
      makeManager(),
    );
    const liveRegion = root.querySelector('#game-status');
    expect(liveRegion?.textContent).toContain('Door A');
  });
});

// ---------------------------------------------------------------------------
// Phase: transitioning — correct outcome
// ---------------------------------------------------------------------------

describe('HTMLRenderer — transitioning / correct phase', () => {
  it('door buttons are disabled during transitioning', () => {
    renderer.render(
      makeState({ phase: { kind: 'transitioning', door: 'C', outcome: 'correct' } }),
      [lobby],
      makeManager(),
    );
    const buttons = root.querySelectorAll<HTMLButtonElement>('button.door-btn');
    expect(buttons.length).toBeGreaterThan(0);
    buttons.forEach(btn => {
      expect(btn.disabled).toBe(true);
    });
  });

  it('does NOT render the wrong-door banner on correct transition', () => {
    renderer.render(
      makeState({ phase: { kind: 'transitioning', door: 'C', outcome: 'correct' } }),
      [lobby],
      makeManager(),
    );
    expect(root.querySelector('.wrong-door-banner')).toBeNull();
  });

  it('renders ARIA live region with correct-transition message', () => {
    renderer.render(
      makeState({ phase: { kind: 'transitioning', door: 'C', outcome: 'correct' } }),
      [lobby],
      makeManager(),
    );
    const liveRegion = root.querySelector('#game-status');
    expect(liveRegion?.textContent).toContain('Correct');
  });
});

// ---------------------------------------------------------------------------
// Phase: transitioning — wrong outcome
// ---------------------------------------------------------------------------

describe('HTMLRenderer — transitioning / wrong phase', () => {
  it('door buttons are disabled during wrong transition', () => {
    renderer.render(
      makeState({ phase: { kind: 'transitioning', door: 'A', outcome: 'wrong' } }),
      [lobby],
      makeManager(),
    );
    const buttons = root.querySelectorAll<HTMLButtonElement>('button.door-btn');
    buttons.forEach(btn => {
      expect(btn.disabled).toBe(true);
    });
  });

  it('renders the wrong-door banner', () => {
    renderer.render(
      makeState({ phase: { kind: 'transitioning', door: 'A', outcome: 'wrong' } }),
      [lobby],
      makeManager(),
    );
    const banner = root.querySelector('.wrong-door-banner');
    expect(banner).not.toBeNull();
    expect(banner?.getAttribute('role')).toBe('alert');
    expect(banner?.textContent).toContain('Wrong door');
  });

  it('renders ARIA live region with wrong-door message', () => {
    renderer.render(
      makeState({ phase: { kind: 'transitioning', door: 'A', outcome: 'wrong' } }),
      [lobby],
      makeManager(),
    );
    const liveRegion = root.querySelector('#game-status');
    expect(liveRegion?.textContent).toContain('Wrong door');
  });
});

// ---------------------------------------------------------------------------
// Phase: run-summary
// ---------------------------------------------------------------------------

describe('HTMLRenderer — run-summary phase', () => {
  it('renders the escape complete heading', () => {
    renderer.render(
      makeState({ phase: { kind: 'run-summary' }, roomIndex: 3, loopCounts: { lobby: 1 } }),
      [lobby],
      makeManager({ generateShareString: () => '🚪🚪✅' }),
    );
    expect(root.querySelector('h1')?.textContent).toBe('Escape Complete!');
  });

  it('renders rooms-cleared count', () => {
    renderer.render(
      makeState({ phase: { kind: 'run-summary' }, roomIndex: 3, loopCounts: {} }),
      [lobby],
      makeManager(),
    );
    expect(root.querySelector('.rooms-cleared')?.textContent).toContain('3');
  });

  it('renders total loops count', () => {
    renderer.render(
      makeState({ phase: { kind: 'run-summary' }, roomIndex: 3, loopCounts: { lobby: 2, 'security-desk': 1 } }),
      [lobby],
      makeManager(),
    );
    // 2 + 1 = 3 total loops
    expect(root.querySelector('.total-loops')?.textContent).toContain('3');
  });

  it('renders share string', () => {
    renderer.render(
      makeState({ phase: { kind: 'run-summary' }, roomIndex: 3, loopCounts: {} }),
      [lobby],
      makeManager({ generateShareString: () => '🚪✅' }),
    );
    expect(root.querySelector('.share-string')?.textContent).toBe('🚪✅');
  });

  it('renders share string with aria-label', () => {
    renderer.render(
      makeState({ phase: { kind: 'run-summary' }, roomIndex: 3, loopCounts: {} }),
      [lobby],
      makeManager(),
    );
    const shareDisplay = root.querySelector('.share-string');
    expect(shareDisplay?.getAttribute('aria-label')).toBe('Share string');
  });

  it('renders play-again button', () => {
    renderer.render(
      makeState({ phase: { kind: 'run-summary' } }),
      [lobby],
      makeManager(),
    );
    expect(root.querySelector('button.play-again-btn')).not.toBeNull();
  });

  it('renders ARIA live region with escape-complete message', () => {
    renderer.render(
      makeState({ phase: { kind: 'run-summary' } }),
      [lobby],
      makeManager(),
    );
    const liveRegion = root.querySelector('#game-status');
    expect(liveRegion).not.toBeNull();
    expect(liveRegion?.getAttribute('aria-live')).toBe('polite');
    expect(liveRegion?.textContent).toBe('Escape Complete!');
  });
});

// ---------------------------------------------------------------------------
// ARIA — door button labels
// ---------------------------------------------------------------------------

describe('HTMLRenderer — ARIA door button labels', () => {
  it('each door button has aria-label "Door X: {description}"', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );

    const expected: Record<string, string> = {
      A: 'Door A: A plain door with a printed sign.',
      B: 'Door B: A door with a smudged sign.',
      C: 'Door C: A door with a hand-written sign.',
    };

    const buttons = root.querySelectorAll<HTMLButtonElement>('button.door-btn');
    buttons.forEach(btn => {
      const doorId = btn.dataset.door as string;
      expect(btn.getAttribute('aria-label')).toBe(expected[doorId]);
    });
  });
});

// ---------------------------------------------------------------------------
// Tutorial badge
// ---------------------------------------------------------------------------

describe('HTMLRenderer — tutorial badge', () => {
  it('shows the tutorial badge for the lobby room', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );
    const badge = root.querySelector('.tutorial-badge');
    expect(badge).not.toBeNull();
    expect(badge?.textContent).toBe('Tutorial Room');
  });

  it('does NOT show the tutorial badge for a non-lobby room', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [NON_LOBBY_ROOM],
      makeManager({ getCurrentAtmosphericDetail: () => 'The intercom light is green.' }),
    );
    expect(root.querySelector('.tutorial-badge')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Clue content
// ---------------------------------------------------------------------------

describe('HTMLRenderer — clue content', () => {
  it('renders a .clue element for every clue in the room', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );
    const clueEls = root.querySelectorAll('.clue');
    expect(clueEls).toHaveLength(lobby.clues.length);
  });

  it('renders each clue label as text in .clue-label', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );
    const labels = Array.from(root.querySelectorAll<HTMLElement>('.clue-label')).map(
      el => el.textContent,
    );
    expect(labels).toContain('Wall Notice');
    expect(labels).toContain('Door A');
    expect(labels).toContain('Door B');
    expect(labels).toContain('Door C');
  });

  it('renders each clue content as text in .clue-content', () => {
    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [lobby],
      makeManager(),
    );
    const contents = Array.from(root.querySelectorAll<HTMLElement>('.clue-content')).map(
      el => el.textContent,
    );
    expect(contents).toContain('Exactly one of the three door signs is telling the truth.');
    expect(contents).toContain('The exit is behind Door B.');
    expect(contents).toContain('The exit is not behind Door C.');
    expect(contents).toContain('The exit is not behind Door B.');
  });

  it('renders altText in .sr-only when present', () => {
    // Use a room that has altText on a clue (the stairwell floor-map).
    const STAIRWELL: RoomDefinition = {
      id: 'stairwell',
      title: 'The Stairwell',
      theme: 'stairwell',
      clues: [
        {
          id: 'floor-map',
          label: 'Floor Map',
          content: '[Floor map diagram]',
          altText: 'A simple floor map showing three exits.',
        },
      ],
      doors: {
        A: { label: 'A', description: 'Leads to the north stair.' },
        B: { label: 'B', description: 'Leads down to the basement.' },
        C: { label: 'C', description: 'Leads through the service passage.' },
      },
      evaluatorType: 'route',
      evaluatorParams: {
        routes: {
          A: { description: 'North stair', destination: 'north-stair', closed: true },
          B: { description: 'Basement', destination: 'basement', closed: false },
          C: { description: 'Service passage', destination: 'street', closed: false },
        },
        exitDestination: 'street',
      },
      solutionExplanation: 'Door C.',
      atmosphericDetails: ['A distant door echoes shut.'],
    };

    renderer.render(
      makeState({ phase: { kind: 'clue-inspect' } }),
      [STAIRWELL],
      makeManager({ getCurrentAtmosphericDetail: () => 'A distant door echoes shut.' }),
    );

    const srOnly = root.querySelector('.sr-only');
    expect(srOnly).not.toBeNull();
    expect(srOnly?.textContent).toBe('A simple floor map showing three exits.');
  });
});

// ---------------------------------------------------------------------------
// Clipboard copy — share button (Requirement 5.5)
// ---------------------------------------------------------------------------

describe('HTMLRenderer — share button clipboard copy', () => {
  const summaryState = makeState({
    phase: { kind: 'run-summary' },
    roomIndex: 3,
    loopCounts: {},
  });

  it('calls navigator.clipboard.writeText with the share string on click', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      writable: true,
      configurable: true,
    });

    renderer.render(summaryState, [lobby], makeManager({ generateShareString: () => '🚪✅' }));

    const shareBtn = root.querySelector<HTMLButtonElement>('button.share-btn');
    expect(shareBtn).not.toBeNull();
    shareBtn!.click();

    await Promise.resolve(); // flush microtasks
    expect(writeText).toHaveBeenCalledWith('🚪✅');
  });

  it('appends a readonly textarea fallback when clipboard write fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      writable: true,
      configurable: true,
    });

    renderer.render(summaryState, [lobby], makeManager({ generateShareString: () => '🚪✅' }));

    const shareBtn = root.querySelector<HTMLButtonElement>('button.share-btn');
    shareBtn!.click();

    // Wait for the rejected promise to settle
    await new Promise(resolve => setTimeout(resolve, 0));

    const fallback = root.querySelector<HTMLTextAreaElement>('textarea.share-fallback-textarea');
    expect(fallback).not.toBeNull();
    expect(fallback!.value).toBe('🚪✅');
    expect(fallback!.hasAttribute('readonly')).toBe(true);
  });

  it('does not append a second fallback textarea if the button is clicked again', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      writable: true,
      configurable: true,
    });

    renderer.render(summaryState, [lobby], makeManager({ generateShareString: () => '🚪✅' }));

    const shareBtn = root.querySelector<HTMLButtonElement>('button.share-btn');
    shareBtn!.click();
    await new Promise(resolve => setTimeout(resolve, 0));
    shareBtn!.click();
    await new Promise(resolve => setTimeout(resolve, 0));

    const fallbacks = root.querySelectorAll('textarea.share-fallback-textarea');
    expect(fallbacks).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Static renderError
// ---------------------------------------------------------------------------

describe('HTMLRenderer.renderError', () => {
  it('renders an error screen with role="alert"', () => {
    HTMLRenderer.renderError('Something went wrong.');
    const errorDiv = root.querySelector('.error-screen');
    expect(errorDiv).not.toBeNull();
    expect(errorDiv?.getAttribute('role')).toBe('alert');
  });

  it('displays the provided message', () => {
    HTMLRenderer.renderError('Room validation failed.');
    expect(root.querySelector('.error-screen p')?.textContent).toBe('Room validation failed.');
  });
});
