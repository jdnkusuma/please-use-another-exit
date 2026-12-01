/**
 * Integration test for WebGL fallback.
 *
 * Requirements: 11.3, 11.6
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WebGLRenderer } from './webgl';
import { HTMLRenderer } from './html';
import { RunStateManager } from '../controller/run-state';
import { ROOM_CATALOGUE } from '../rooms/catalogue';

describe('WebGL fallback — no WebGL support', () => {
  let getContextSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // Simulate a browser that returns null for all canvas context types.
    getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(null);

    // Provide a fresh #game-root for each test.
    document.body.innerHTML = '<div id="game-root"></div>';
  });

  afterEach(() => {
    getContextSpy.mockRestore();
  });

  // -------------------------------------------------------------------------
  // Requirement 11.3 — WebGLRenderer.init() returns false when WebGL is absent
  // -------------------------------------------------------------------------

  it('WebGLRenderer.init() returns false when getContext returns null', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const webGLRenderer = new WebGLRenderer();
    const result = webGLRenderer.init(container);

    expect(result).toBe(false);
  });

  // -------------------------------------------------------------------------
  // Requirement 11.6 — HTML fallback is fully functional without WebGL
  // -------------------------------------------------------------------------

  it('keeps the mounted canvas across game UI renders', () => {
    document.getElementById('game-root')!.innerHTML =
      '<canvas id="webgl-canvas"></canvas><div id="game-ui"></div>';
    const canvas = document.getElementById('webgl-canvas');
    const manager = new RunStateManager();
    const renderer = new HTMLRenderer();

    renderer.render(manager.getState(), ROOM_CATALOGUE, manager);
    manager.selectDoor('A');
    renderer.render(manager.getState(), ROOM_CATALOGUE, manager);

    expect(document.getElementById('webgl-canvas')).toBe(canvas);
    expect(document.querySelector('#game-ui .confirm-btn')).not.toBeNull();
  });

  it('HTMLRenderer renders all three door buttons when WebGL is unavailable', () => {
    const manager = new RunStateManager();
    const htmlRenderer = new HTMLRenderer();

    // Attempt WebGL init (must fail)
    const container = document.getElementById('game-root')!;
    const webGLRenderer = new WebGLRenderer();
    const webGLAvailable = webGLRenderer.init(container);
    expect(webGLAvailable).toBe(false);

    // Render via HTML layer regardless
    const state = manager.getState();
    htmlRenderer.render(state, ROOM_CATALOGUE, manager);

    const root = document.getElementById('game-root')!;
    const doorButtons = root.querySelectorAll<HTMLButtonElement>('button.door-btn');

    // All three door buttons must be present
    expect(doorButtons).toHaveLength(3);
  });

  it('all three door buttons are accessible (have aria-label) when WebGL is unavailable', () => {
    const manager = new RunStateManager();
    const htmlRenderer = new HTMLRenderer();

    const state = manager.getState();
    htmlRenderer.render(state, ROOM_CATALOGUE, manager);

    const root = document.getElementById('game-root')!;
    const doorButtons = root.querySelectorAll<HTMLButtonElement>('button.door-btn');

    expect(doorButtons).toHaveLength(3);
    doorButtons.forEach(btn => {
      const label = btn.getAttribute('aria-label');
      expect(label).toBeTruthy();
      expect(label).toMatch(/^Door [ABC]:/);
    });
  });

  it('door buttons are labelled for doors A, B, and C', () => {
    const manager = new RunStateManager();
    const htmlRenderer = new HTMLRenderer();

    const state = manager.getState();
    htmlRenderer.render(state, ROOM_CATALOGUE, manager);

    const root = document.getElementById('game-root')!;
    const doorIds = Array.from(
      root.querySelectorAll<HTMLButtonElement>('button.door-btn'),
    ).map(btn => btn.dataset.door);

    expect(doorIds).toContain('A');
    expect(doorIds).toContain('B');
    expect(doorIds).toContain('C');
  });
});
