import { describe, expect, it } from 'vitest';
import {
  STATION_IDS,
  backControlVisible,
  dispatchTap,
  fitStationPose,
  glideDone,
  glideDuration,
  glidePose,
  goBack,
  stationLandmark,
  landmarkVisible,
  navigateTo,
  popStation,
  pushStation,
  retargetGlide,
  startGlide,
  stepGlide,
} from './stations';

const ASPECTS = [320 / 568, 1920 / 1080];

describe('stations', () => {
  it('dispatches glide for another station and operate for the current one', () => {
    expect(dispatchTap('door', 'counter')).toBe('glide');
    expect(dispatchTap('counter', 'counter')).toBe('operate');
  });

  it('keeps glide duration in range', () => {
    expect(glideDuration(true)).toBeLessThanOrEqual(0.25);
    for (const w of [0, 0.3, 1, 5, -2, NaN]) {
      const d = glideDuration(false, w);
      expect(d).toBeGreaterThanOrEqual(0.8);
      expect(d).toBeLessThanOrEqual(1.4);
    }
  });

  it('frames all four workstations from the foyer at both aspect ratios', () => {
    for (const aspect of ASPECTS) for (const station of STATION_IDS) {
      expect(landmarkVisible(stationLandmark[station], fitStationPose('door',aspect),aspect)).toBe(true);
    }
  });

  it('retargets without a jump', () => {
    const aspect = 1.78;
    let g = startGlide(fitStationPose('door', aspect), 'door', 'counter', aspect, false);
    g = stepGlide(g, 0.4);
    const before = glidePose(g);
    const r = retargetGlide(g, 'counter', 'cabinet', aspect, false);
    expect(glidePose(r)).toEqual(before);
  });

  it('snaps the camera under reduced motion', () => {
    const aspect = 1.78;
    const g = startGlide(fitStationPose('door', aspect), 'door', 'cabinet', aspect, true);
    expect(glidePose(g)).toEqual(fitStationPose('cabinet', aspect));
  });

  it('round-trips the back stack', () => {
    const start = { station: 'door' as const, history: [] };
    const there = navigateTo(start, 'counter');
    expect(backControlVisible(there.station)).toBe(true);
    expect(goBack(there)).toEqual(start);
    expect(backControlVisible('door')).toBe(false);
    expect(popStation(pushStation([], 'door'))).toEqual({ station: 'door', history: [] });
    expect(popStation([])).toBeNull();
  });
});
