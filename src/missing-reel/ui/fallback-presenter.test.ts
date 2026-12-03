// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { LAUNCH_SET } from '../cases/index';
import { createFallbackPresenter } from './fallback-presenter';
import { FrameScene } from '../scene/frame-scene';

describe('fallback presenter', () => {
  for (const caseDef of LAUNCH_SET) {
    it(`renders every frame of ${caseDef.caseId} with the evidence observations`, () => {
      const host = document.createElement('div');
      const p = createFallbackPresenter(host, caseDef);
      expect(host.hidden).toBe(true);
      p.activate();
      expect(host.hidden).toBe(false);
      for (const frame of caseDef.frameOrder) {
        p.render(frame, caseDef.scenes[frame]!);
        expect(host.querySelector('svg')).not.toBeNull();
        const lines = [...host.querySelectorAll('li')].map((li) => li.textContent);
        const ev = caseDef.evidence[frame]!;
        expect(lines).toHaveLength(ev.directFacts.length + ev.glassFacts.length);
        for (const f of ev.directFacts) expect(lines).toContain(f.observation);
        const glassLines = lines.filter((l) => l?.startsWith('Seen in the housing glass'));
        expect(glassLines).toHaveLength(ev.glassFacts.length);
      }
    });
  }

  it('draws the booth parts from scene state and keeps state across deactivate/activate', () => {
    const booth = LAUNCH_SET.find((c) => c.caseId === 'projection-booth')!;
    const host = document.createElement('div');
    const p = createFallbackPresenter(host, booth);
    p.render('thimble', booth.scenes['thimble']!);
    for (const part of ['door', 'seal', 'pack-ring', 'bench', 'glass', 'glass-lid']) {
      expect(host.querySelector(`[data-part="${part}"]`), part).not.toBeNull();
    }
    p.activate();
    p.deactivate();
    expect(host.hidden).toBe(true);
    p.activate();
    expect(host.querySelector('[data-part="glass"]')).not.toBeNull();
  });

  it('draws the lobby water polygon and dry ellipse', () => {
    const lobby = LAUNCH_SET.find((c) => c.caseId === 'lobby-leak')!;
    const host = document.createElement('div');
    const p = createFallbackPresenter(host, lobby);
    p.render('key', lobby.scenes['key']!);
    expect(host.querySelector('[data-part="water"]')).not.toBeNull();
    expect(host.querySelector('[data-part="dry"]')).not.toBeNull();
    expect(host.querySelector('[data-part="ticket"]')).not.toBeNull();
  });
});

describe('FrameScene context handlers', () => {
  it('calls preventDefault on loss and reports lost/restored', async () => {
    const scene = new FrameScene();
    const calls: string[] = [];
    scene.setContextHandlers({ lost: () => calls.push('lost'), restored: () => calls.push('restored') });
    const canvas = document.createElement('canvas');
    // Without WebGL, init fails before listeners attach; exercise the handlers directly.
    (scene as unknown as { canvas: HTMLCanvasElement }).canvas = canvas;
    const ev = new Event('webglcontextlost', { cancelable: true });
    (scene as unknown as { onLost: (e: Event) => void }).onLost(ev);
    (scene as unknown as { onRestored: () => void }).onRestored();
    expect(ev.defaultPrevented).toBe(true);
    expect(calls).toEqual(['lost', 'restored']);
  });
});
