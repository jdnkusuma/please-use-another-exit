// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { LAUNCH_SET } from '../cases/index';
import { createBenchController } from '../controller/bench-controller';
import { evaluateCut } from '../core/case-evaluator';
import { permutations } from '../core/permutations';
import { createInspectorView, REPLAY_PROMPT } from './inspector-view';

function setup(caseIndex: number) {
  const c = LAUNCH_SET[caseIndex]!;
  const controller = createBenchController(c, { phase: 'solved' });
  const host = document.createElement('div');
  document.body.appendChild(host);
  const shown: string[] = [];
  let closed = 0;
  const view = createInspectorView(host, controller, () => c, {
    showFrame: (f) => shown.push(f),
    onClose: () => { closed++; },
  });
  return { c, controller, host, view, shown, closes: () => closed };
}
const click = (el: Element | null | undefined): void => (el as HTMLElement).click();

describe('Discovery_Inspector', () => {
  for (const [i, c] of LAUNCH_SET.entries()) {
    describe(c.caseId, () => {
      it('shows the inspect frame and offers 4 to 6 equal-form list entries and matching hotspots', () => {
        const { host, view, shown } = setup(i);
        view.open();
        expect(shown).toEqual([c.discovery.inspectFrame]);
        const entries = [...host.querySelectorAll('.inspector-entry')];
        expect(entries.length).toBeGreaterThanOrEqual(4);
        expect(entries.length).toBeLessThanOrEqual(6);
        const spots = [...host.querySelectorAll<HTMLElement>('.inspector-hotspot')];
        expect(spots).toHaveLength(entries.length);
        for (const s of spots) {
          expect(s.tagName).toBe('BUTTON');
          expect(s.getAttribute('aria-label')).toBeTruthy();
          expect(s.style.left).toMatch(/%$/);
          expect(s.style.top).toMatch(/%$/);
        }
        expect(spots.map((s) => s.getAttribute('aria-label')).sort()).toEqual(entries.map((e) => e.textContent).sort());
      });

      it('hotspots are at least 44 x 44 px at 320 x 568 with 8 px gaps', () => {
        const W = 320, H = 568;
        const r = Object.values(c.discovery.hotspots).map((h) => ({ x: h.x * W / 100, y: h.y * H / 100, w: h.w * W / 100, h: h.h * H / 100 }));
        for (const a of r) { expect(a.w).toBeGreaterThanOrEqual(44); expect(a.h).toBeGreaterThanOrEqual(44); }
        for (let a = 0; a < r.length; a++) for (let b = a + 1; b < r.length; b++) {
          const A = r[a]!, B = r[b]!;
          const gapX = Math.max(B.x - (A.x + A.w), A.x - (B.x + B.w));
          const gapY = Math.max(B.y - (A.y + A.h), A.y - (B.y + B.h));
          expect(Math.max(gapX, gapY)).toBeGreaterThanOrEqual(8);
        }
      });

      it('selecting the discovery by hotspot or by list records it', () => {
        for (const sel of ['.inspector-hotspot', '.inspector-entry']) {
          const { c: cc, controller, host, view } = setup(i);
          view.open();
          const idx = cc.discovery.entries.findIndex((e) => e.id === cc.discovery.id);
          expect(controller.getState().discoveryFound).toBe(false);
          click(host.querySelectorAll(sel)[idx]);
          expect(controller.getState().discoveryFound).toBe(true);
        }
      });

      it('a decoy shows its observation and leaves discovery state unchanged', () => {
        const { c: cc, controller, host, view } = setup(i);
        view.open();
        const idx = cc.discovery.entries.findIndex((e) => e.id !== cc.discovery.id);
        click(host.querySelectorAll('.inspector-entry')[idx]);
        expect(host.querySelector('.inspector-observation')!.textContent).toContain(cc.discovery.entries[idx]!.observation);
        expect(controller.getState().discoveryFound).toBe(false);
      });

      it('exit with nothing found shows the replay prompt without naming the frame or detail', () => {
        const { c: cc, host, view, closes } = setup(i);
        view.open();
        click(host.querySelector('.inspector-done'));
        expect(host.textContent).toContain(REPLAY_PROMPT);
        const txt = host.textContent!.toLowerCase();
        expect(txt).not.toContain(cc.discovery.inspectFrame);
        for (const e of cc.discovery.entries) expect(txt).not.toContain(e.label.toLowerCase());
        expect(closes()).toBe(0);
        click(host.querySelector('.inspector-done'));
        expect(closes()).toBe(1);
        expect(view.isOpen()).toBe(false);
      });

      it('exit after finding closes without the prompt', () => {
        const { c: cc, host, view, closes } = setup(i);
        view.open();
        const idx = cc.discovery.entries.findIndex((e) => e.id === cc.discovery.id);
        click(host.querySelectorAll('.inspector-entry')[idx]);
        click(host.querySelector('.inspector-done'));
        expect(closes()).toBe(1);
        expect(host.textContent).not.toContain(REPLAY_PROMPT);
      });

      it('evaluation is identical with discovery on or off for all 24 cuts', () => {
        const off = permutations(c.frameOrder).map((cut) => JSON.stringify(evaluateCut(cut, c)));
        const { controller, host, view } = setup(i);
        view.open();
        const idx = c.discovery.entries.findIndex((e) => e.id === c.discovery.id);
        click(host.querySelectorAll('.inspector-entry')[idx]);
        expect(controller.getState().discoveryFound).toBe(true);
        const on = permutations(c.frameOrder).map((cut) => JSON.stringify(evaluateCut(cut, c)));
        expect(on).toEqual(off);
      });
    });
  }
});
