// Unit tests for the rendered Plate, readout and inspection components (task 2.6).
// Requirements 2.9, 3.3, 4.15, 4.16, 4.17, 4.19, 22.2.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { parseBoard, type Board } from '../core/board';
import { posKey } from '../core/engine';
import { derivePlates, progress, type PlateState } from '../core/plates';
import { createPlateButton, plateLabel, updatePlate } from './plate-view';
import { createReadout } from './readout';
import { createInspector, inspectCaption, plateAccessibleName } from './inspect';

function board(text: string): Board {
  const r = parseBoard(text);
  if (!r.ok) throw new Error(r.error);
  return r.board;
}
const cs = (...ps: Array<[number, number]>) => new Set(ps.map(([r, c]) => posKey(r, c)));

const SECOND = 'An existing candle needs to move.';

// Illustration A: all windows lit, plate (0,2) shows 2 of 3.
const A_BOARD = board('..3../...../...../...../.....');
const A_CANDLES = cs([0, 1], [0, 3], [1, 0], [2, 4], [4, 2]);

describe('Illustration A through plate-view.ts and readout.ts (Req 2.9, 3.3, 22.2)', () => {
  const [plate] = derivePlates(A_BOARD, A_CANDLES) as [PlateState];
  const btn = createPlateButton(plate, { phase: 'litUnfinished' });

  it('renders one button with two filled discs and one hollow ring', () => {
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.dataset['state']).toBe('open');
    expect(btn.querySelectorAll('.socket')).toHaveLength(3);
    expect(btn.querySelectorAll('.socket-filled')).toHaveLength(2);
    const hollow = btn.querySelectorAll('.socket-hollow');
    expect(hollow).toHaveLength(1);
    expect(hollow[0]!.tagName.toLowerCase()).toBe('circle');
  });

  it('shows the latch as a raised bar with no bolt head', () => {
    const bar = btn.querySelector('.latch-bar')!;
    expect(bar.getAttribute('transform')).toBe('rotate(-35)');
    expect(btn.querySelector('.latch-bolt')).toBeNull();
  });

  it('a finished plate has a flat latch and a bolt head, so the silhouettes differ', () => {
    const [done] = derivePlates(A_BOARD, cs([0, 1], [0, 3], [1, 2])) as [PlateState];
    const b2 = createPlateButton(done);
    expect(b2.dataset['state']).toBe('latched');
    expect(b2.querySelector('.latch-bar')!.getAttribute('transform')).toBe('rotate(0)');
    expect(b2.querySelector('.latch-bolt')).not.toBeNull();
  });

  it('updatePlate rebuilds the same button when the state changes', () => {
    const b3 = createPlateButton(plate);
    const [done] = derivePlates(A_BOARD, cs([0, 1], [0, 3], [1, 2])) as [PlateState];
    updatePlate(b3, done);
    expect(b3.dataset['state']).toBe('latched');
    expect(b3.querySelectorAll('.socket-hollow')).toHaveLength(0);
    expect(b3.querySelectorAll('svg')).toHaveLength(1);
  });

  it('the readout reads "All windows lit \u00b7 1 seal open"', () => {
    const ro = createReadout(document);
    const p = ro.update(A_BOARD, A_CANDLES);
    expect(p.phase).toBe('litUnfinished');
    expect(ro.readout.tagName).toBe('P');
    expect(ro.readout.textContent).toBe('All windows lit \u00b7 1 seal open');
    expect(ro.readout.dataset['phase']).toBe('litUnfinished');
    expect(ro.live.textContent).toBe('All windows lit. 1 seal open.');
  });
});

describe('readout plural form for K > 1 open seals (Req 3.3)', () => {
  it('reads "2 seals open" and announces the plural', () => {
    // Two plates, both unfinished, with every window lit.
    const b = board('..3../...../...../...3./.....');
    const candles = A_CANDLES;
    const p = progress(b, candles);
    expect(p.phase).toBe('litUnfinished');
    expect(p.openSeals).toBe(2);
    const ro = createReadout(document);
    ro.update(b, candles);
    expect(ro.readout.textContent).toBe('All windows lit \u00b7 2 seals open');
    expect(ro.live.textContent).toBe('All windows lit. 2 seals open.');
  });
});

describe('caption and accessible name (Req 4.15, 4.16, 4.17, 4.19)', () => {
  const [open] = derivePlates(A_BOARD, A_CANDLES) as [PlateState];

  it('K=1 open seal in litUnfinished: real counts plus the fixed second sentence', () => {
    const text = `2 of 3 candles beside this seal. ${SECOND}`;
    expect(inspectCaption(open, 'litUnfinished')).toBe(text);
    expect(plateLabel(open, 'litUnfinished')).toBe(`Seal 3, row 1 column 3: ${text}`);
    expect(plateAccessibleName(open, 'litUnfinished')).toBe(plateLabel(open, 'litUnfinished'));
    expect(createPlateButton(open, { phase: 'litUnfinished' }).getAttribute('aria-label')).toBe(plateLabel(open, 'litUnfinished'));
  });

  it('K>1 open seals: each open plate gets its own counts and the same second sentence', () => {
    const b = board('..3../...../...../...3./.....');
    const candles = A_CANDLES;
    const plates = derivePlates(b, candles);
    expect(plates).toHaveLength(2);
    for (const p of plates) {
      expect(inspectCaption(p, 'litUnfinished')).toBe(
        `${p.candleCount} of 3 candles beside this seal. ${SECOND}`,
      );
      expect(plateLabel(p, 'litUnfinished').endsWith(SECOND)).toBe(true);
    }
  });

  it('T=1 uses the singular "candle"', () => {
    const b = board('..1../...../...../...../.....');
    const [p] = derivePlates(b, new Set()) as [PlateState];
    expect(inspectCaption(p, 'litUnfinished')).toBe(`0 of 1 candle beside this seal. ${SECOND}`);
    expect(plateLabel(p, 'litUnfinished')).toBe(`Seal 1, row 1 column 3: 0 of 1 candle beside this seal. ${SECOND}`);
    expect(plateLabel(p, 'litUnfinished')).not.toContain('candles');
  });

  it('a finished plate in litUnfinished shows only the first sentence', () => {
    const b = board('..3../...../...../...../.....');
    const [done] = derivePlates(b, cs([0, 1], [0, 3], [1, 2])) as [PlateState];
    expect(inspectCaption(done, 'litUnfinished')).toBe('3 of 3 candles beside this seal.');
    expect(plateLabel(done, 'litUnfinished')).toBe('Seal 3, row 1 column 3: 3 of 3 candles beside this seal.');
    expect(plateLabel(done, 'litUnfinished')).not.toContain(SECOND);
  });

  it('an open plate while still building has no second sentence', () => {
    expect(inspectCaption(open, 'building')).toBe('2 of 3 candles beside this seal.');
    expect(plateLabel(open)).not.toContain(SECOND);
  });

  it('the caption names no Window and no Candle position', () => {
    const text = inspectCaption(open, 'litUnfinished');
    expect(text).not.toMatch(/row|column|window|\d+,\d+/i);
  });

  it('the inspector writes the same two sentences to the caption slot and live region', () => {
    const ro = createReadout(document);
    const plates = new Map(derivePlates(A_BOARD, A_CANDLES).map((p) => [p.key, p]));
    const inspector = createInspector({
      windowEl: () => null,
      caption: ro.captionSlot,
      live: ro.live,
      getPlate: (k) => plates.get(k),
      getPhase: () => 'litUnfinished',
    });
    inspector.activate('0,2');
    const text = `2 of 3 candles beside this seal. ${SECOND}`;
    expect(ro.captionSlot.textContent).toBe(text);
    expect(ro.live.textContent).toBe(text);
    inspector.clear();
    expect(ro.captionSlot.textContent).toBe('');
  });
});

describe('outline style is identical in lit-unfinished and building (Req 4.16, 4.17)', () => {
  function inspectIn(phase: 'building' | 'litUnfinished') {
    const cells = new Map<string, HTMLElement>();
    for (const k of ['0,1', '0,3', '1,2']) {
      const e = document.createElement('div');
      e.className = 'win-btn';
      cells.set(k, e);
    }
    const [plate] = derivePlates(A_BOARD, A_CANDLES) as [PlateState];
    const ro = createReadout(document);
    const inspector = createInspector({
      windowEl: (p) => cells.get(`${p.r},${p.c}`) ?? null,
      caption: ro.captionSlot,
      live: ro.live,
      getPlate: () => plate,
      getPhase: () => phase,
    });
    inspector.activate('0,2');
    return [...cells.values()].map((e) => ({ attrs: e.getAttributeNames().sort(), cls: e.className, style: e.getAttribute('style') }));
  }

  it('outlines the same windows with the same attributes, classes and inline style', () => {
    const building = inspectIn('building');
    const lit = inspectIn('litUnfinished');
    expect(lit).toEqual(building);
    for (const w of lit) {
      expect(w.attrs).toEqual(['class', 'data-inspected']);
      expect(w.style).toBeNull();
    }
  });

  it('the stylesheet has one static [data-inspected] rule with no phase variant, animation or glow', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/porchlight/porchlight.css'), 'utf8');
    const rules = css.split('\n').filter((l) => l.includes('data-inspected'));
    expect(rules).toHaveLength(1);
    expect(rules[0]).toContain('outline: 2px dashed currentColor');
    expect(rules[0]).toContain('animation: none');
    expect(rules[0]).not.toMatch(/glow|shadow|phase|lit-unfinished|litUnfinished/i);
    expect(css).not.toMatch(/\[data-phase[^\]]*\][^{]*\[data-inspected\]|\[data-inspected\][^{]*\[data-phase/);
  });
});
