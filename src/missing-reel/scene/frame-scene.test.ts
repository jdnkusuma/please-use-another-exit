import { describe, expect, it } from 'vitest';
import { FrameScene } from './frame-scene';
import { fitFov, resolveBoothParams } from './scene-state';
import type { BoothSceneState, CameraPose } from '../types';

const state: BoothSceneState = {
  kind: 'projection-booth',
  doorDeg: 45,
  seal: 'torn',
  beam: true,
  packRadius: 0.55,
  socketBulb: false,
  hexKeyOnBench: true,
  glass: { shelfCase: { lidDeg: 70, bulbInside: false }, hands: { pose: 'none', t: 0 } },
};

describe('scene-state', () => {
  it('resolves every booth parameter and is deterministic', () => {
    const a = resolveBoothParams(state);
    expect(a).toEqual(resolveBoothParams({ ...state }));
    expect(a.doorRad).toBeCloseTo(Math.PI / 4);
    expect(a.glassLidDeg).toBe(70);
    expect(a.sealColor).not.toBe(resolveBoothParams({ ...state, seal: 'whole' }).sealColor);
    expect(a.glassCaseColor).not.toBe(
      resolveBoothParams({ ...state, glass: { ...state.glass, shelfCase: { lidDeg: 0, bulbInside: true } } }).glassCaseColor,
    );
  });

  it('widens the FOV on narrow aspects', () => {
    const pose: CameraPose = { position: [0, 0, 1], target: [0, 0, 0], fov: 43, minHalfWidth: 0.52, evidenceRect: { x: 0, y: 0, w: 1, h: 1 } };
    expect(fitFov(pose, 0.5625)).toBeGreaterThan(fitFov(pose, 1.8));
    expect(fitFov(pose, 1.8)).toBeCloseTo(43);
  });
});

describe('FrameScene', () => {
  it('imports without WebGL and tolerates calls before init', () => {
    const scene = new FrameScene();
    expect(() => scene.applyFrameState('wheel', state)).not.toThrow();
    expect(scene.currentFrame).toBe('wheel');
    expect(() => scene.dispose()).not.toThrow();
  });

  it('init resolves false when no webgl2 context exists', async () => {
    const scene = new FrameScene();
    expect(await scene.init(document.createElement('canvas'))).toBe(false);
  });
});
