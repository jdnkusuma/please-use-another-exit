import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createReconstructionPlayer } from './reconstruction-player';
import { createResultView } from '../ui/result-view';
import { projectionBooth } from '../cases/projection-booth';
import { lobbyLeak } from '../cases/lobby-leak';
import type { BoothSceneState, FrameId, LobbySceneState, SceneState } from '../types';

function setup(reducedMotion: boolean) {
  const calls: { t: number; frame: FrameId; state: SceneState }[] = [];
  const t0 = Date.now();
  const scene = { applyFrameState: (frame: FrameId, state: SceneState) => calls.push({ t: Date.now() - t0, frame, state }) };
  const done: number[] = [];
  const player = createReconstructionPlayer({ scene, reducedMotion });
  player.play(projectionBooth, () => done.push(Date.now() - t0));
  return { calls, done };
}

describe('reconstruction player', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('holds each solved-order frame 400 ms, then plays the E7 booth beats within 5 s', () => {
    const { calls, done } = setup(false);
    vi.advanceTimersByTime(5000);
    const frames = calls.slice(0, 4);
    expect(frames.map((c) => c.frame)).toEqual(projectionBooth.solution);
    expect(frames.map((c) => c.t)).toEqual([0, 400, 800, 1200]);
    const beats = calls.slice(4, -1).map((c) => ({ t: c.t - 1600, s: c.state as BoothSceneState }));
    const within = (a: number, b: number) => beats.filter((x) => x.t >= a && x.t < b).map((x) => x.s);
    expect(beats.every((x) => x.t >= 0 && x.t < 3400)).toBe(true);
    // 0-500: key light dims to 35 percent, glass brightens on the closed case with its bulb
    const b0 = within(0, 500);
    expect(b0[b0.length - 1]).toMatchObject({ keyLight: 0.35, glassBright: 1, doorDeg: 90 });
    expect(b0.every((s) => s.glass.shelfCase.bulbInside && s.glass.shelfCase.lidDeg === 0)).toBe(true);
    // 500-1500: hands lift the lid, then take the bulb; nothing in the direct view moves
    const b1 = within(500, 1500);
    expect(b1.map((s) => s.glass.hands.pose)).toEqual(expect.arrayContaining(['lift', 'carry']));
    expect(b1[0]?.glass.hands.pose).toBe('lift');
    const lids = b1.map((s) => s.glass.shelfCase.lidDeg);
    expect(lids.slice().sort((x, y) => x - y)).toEqual(lids);
    expect(lids[lids.length - 1]).toBe(70);
    expect(b1[b1.length - 1]?.glass.shelfCase.bulbInside).toBe(false);
    expect(b1.every((s) => s.doorDeg === 90 && !s.beam && (s.socketGlow ?? 0) === 0)).toBe(true);
    // 1500-2500: real socket glows, hands seat the bulb in the reflected socket
    const b2 = within(1500, 2500);
    expect(b2.every((s) => s.glass.hands.pose === 'seat' && s.socketBulb)).toBe(true);
    expect(b2[b2.length - 1]).toMatchObject({ socketGlow: 1 });
    expect(b2[b2.length - 1]?.glass.hands.t).toBe(1);
    // 2500-3400: door swings shut, then the beam ignites; hands withdraw; lid stays up, case empty
    const b3 = within(2500, 3400);
    expect(b3.every((s) => s.glass.hands.pose === 'withdraw' && s.glass.shelfCase.lidDeg === 70 && !s.glass.shelfCase.bulbInside)).toBe(true);
    const doors = b3.map((s) => s.doorDeg);
    expect(doors.slice().sort((x, y) => y - x)).toEqual(doors);
    expect(doors[doors.length - 1]).toBe(0);
    const ignite = b3.findIndex((s) => s.beam);
    expect(ignite).toBeGreaterThan(-1);
    expect(b3[ignite - 1]?.doorDeg).toBe(0);
    expect(b3[b3.length - 1]).toMatchObject({ doorDeg: 0, beam: true });
    expect(done).toEqual([5000]);
    expect(calls[calls.length - 1]?.state).toEqual(projectionBooth.reveal.reducedMotionFinal);
  });

  it('booth beat data matches E7 and totals 5 s with the 1600 ms of holds', () => {
    const { beats, holdMs } = projectionBooth.reveal;
    expect(beats.map((b) => [b.atMs, b.durationMs])).toEqual([[0, 500], [500, 1000], [1500, 1000], [2500, 900]]);
    expect(4 * holdMs + 3400).toBeLessThanOrEqual(5000);
  });

  it('reduced motion plays frames then shows only the final still', () => {
    const { calls, done } = setup(true);
    vi.advanceTimersByTime(5000);
    expect(calls).toHaveLength(5);
    expect(calls[4]?.state).toEqual(projectionBooth.reveal.reducedMotionFinal);
    expect(done).toEqual([1600]);
  });

  it('cancel stops all later steps', () => {
    const scene = { applyFrameState: vi.fn() };
    const onDone = vi.fn();
    const cancel = createReconstructionPlayer({ scene }).play(projectionBooth, onDone);
    vi.advanceTimersByTime(500);
    cancel();
    vi.advanceTimersByTime(6000);
    expect(scene.applyFrameState).toHaveBeenCalledTimes(2);
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('lobby silent reveal', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function run(reducedMotion: boolean) {
    const calls: { t: number; frame: FrameId; state: LobbySceneState }[] = [];
    const t0 = Date.now();
    const scene = { applyFrameState: (frame: FrameId, state: SceneState) => calls.push({ t: Date.now() - t0, frame, state: state as LobbySceneState }) };
    const done: number[] = [];
    createReconstructionPlayer({ scene, reducedMotion }).play(lobbyLeak, () => done.push(Date.now() - t0));
    vi.advanceTimersByTime(6000);
    return { calls, done };
  }

  it('holds the four solved-order frames, then runs dim, shoeprint, drop and ripple within 5 s', () => {
    const { calls, done } = run(false);
    expect(calls.slice(0, 4).map((c) => c.frame)).toEqual(lobbyLeak.solution);
    expect(calls.slice(0, 4).map((c) => c.t)).toEqual([0, 400, 800, 1200]);
    const beats = calls.slice(4).filter((c) => c.t >= 1600);
    const first = beats[0]!;
    expect(first.t).toBe(1600);
    expect(first.state.keyLight).toBeCloseTo(0.4);
    expect(first.state.footprintRim).toBe(1);
    expect(first.state.shoeprint).toBeNull();
    // shoeprint grows monotonically inside the dry footprint with an empty room
    const progress = beats.map((c) => c.state.shoeprint?.progress ?? 0);
    expect(progress.some((p) => p > 0 && p < 1)).toBe(true);
    expect(progress.slice().sort((a, b) => a - b)).toEqual(progress);
    expect(beats.every((c) => !c.state.umbrella.present && c.state.dry !== null)).toBe(true);
    // a drop falls, then a ripple spreads
    const fallIdx = beats.findIndex((c) => (c.state.dropFall ?? 0) === 1);
    const rippleIdx = beats.findIndex((c) => (c.state.ripple ?? 0) > 0);
    expect(fallIdx).toBeGreaterThan(-1);
    expect(rippleIdx).toBeGreaterThan(fallIdx);
    const spread = beats.map(c => c.state.ripple ?? 0).slice(rippleIdx);
    expect(spread.length).toBeGreaterThan(8);
    expect(spread).toEqual(spread.slice().sort((a,b) => a-b));
    expect(spread[spread.length-1]).toBe(1);
    expect(done).toEqual([4800]);
    expect(Math.max(...calls.map((c) => c.t))).toBeLessThanOrEqual(5000);
    expect(calls[calls.length - 1]?.state).toEqual(lobbyLeak.reveal.reducedMotionFinal);
  });

  it('reduced motion plays the frames then only the final still', () => {
    const { calls, done } = run(true);
    expect(calls).toHaveLength(5);
    expect(calls[4]?.state).toEqual(lobbyLeak.reveal.reducedMotionFinal);
    expect(done).toEqual([1600]);
  });

  it('final still carries every event without sound: dim, rim, print, drop, ripple', () => {
    const f = lobbyLeak.reveal.reducedMotionFinal as LobbySceneState;
    expect(f).toMatchObject({ keyLight: 0.4, footprintRim: 1, drop: true, ripple: 1, shoeprint: { progress: 1 } });
    expect(f.umbrella.present).toBe(false);
  });
});

describe('result view', () => {
  it('shows the submitted-cut count', () => {
    const host = document.createElement('section');
    createResultView(host).show({ title: 'T', submittedCuts: 3 });
    expect(host.textContent).toContain('3 submitted cuts');
  });
});

describe('reconstruction player pause', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it('pause freezes the reveal and resume continues with the remaining time', () => {
    const calls: number[] = [];
    const done: number[] = [];
    const t0 = Date.now();
    const player = createReconstructionPlayer({ scene: { applyFrameState: () => calls.push(Date.now() - t0) }, reducedMotion: false });
    player.play(projectionBooth, () => done.push(Date.now() - t0));
    vi.advanceTimersByTime(500); // frames at 0 and 400 fired
    player.pause();
    const n = calls.length;
    vi.advanceTimersByTime(10000);
    expect(calls.length).toBe(n);
    expect(done).toEqual([]);
    player.resume();
    vi.advanceTimersByTime(5000);
    expect(calls.length).toBeGreaterThan(n);
    expect(done).toHaveLength(1);
  });
});
