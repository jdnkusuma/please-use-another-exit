import { describe, expect, it } from 'vitest';
import { evidenceViewOffset, fitFov, freeBand } from './scene-state';
import { projectionBooth } from '../cases/projection-booth';

const pose = projectionBooth.camera;

describe('camera framing', () => {
  it('free band is y 60 to 240 at 320 x 568 and 60 to 339 at 375 x 667', () => {
    expect(freeBand(568)).toEqual({ top: 60, bottom: 240 });
    expect(freeBand(667)).toEqual({ top: 60, bottom: 339 });
  });

  it.each([[320, 568], [375, 667]])('evidence rect centre lands inside the free band at %i x %i', (w, h) => {
    const v = evidenceViewOffset(pose, w, h);
    const band = freeBand(h);
    const centreY = h / 2 - v.y; // where the camera target lands
    const rectTop = centreY - (pose.evidenceRect.h / 100) * (band.bottom - band.top) / 2;
    const rectBottom = centreY + (pose.evidenceRect.h / 100) * (band.bottom - band.top) / 2;
    expect(rectTop).toBeGreaterThanOrEqual(band.top);
    expect(rectBottom).toBeLessThanOrEqual(band.bottom);
    expect(v).toMatchObject({ fullWidth: w, fullHeight: h, width: w, height: h });
    expect(Math.abs(v.x)).toBeLessThanOrEqual(w * 0.05);
  });

  it('fov widens on narrow aspects so minHalfWidth stays visible', () => {
    const half = (a: number) => Math.tan((fitFov(pose, a) * Math.PI) / 360) * a;
    expect(half(320 / 568)).toBeGreaterThanOrEqual(pose.minHalfWidth - 1e-9);
    expect(half(375 / 667)).toBeGreaterThanOrEqual(pose.minHalfWidth - 1e-9);
    expect(fitFov(pose, 0.2)).toBeGreaterThan(fitFov(pose, 2));
  });
});
