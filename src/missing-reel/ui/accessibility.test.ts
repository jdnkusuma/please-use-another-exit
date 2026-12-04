import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBenchController } from '../controller/bench-controller';
import { LAUNCH_SET } from '../cases/index';
import { createAnnouncer } from './announcer';
import { createEntryView } from './entry-view';
import { createHudView, HELP_KEYS } from './hud-view';
import { createResultView } from './result-view';
import { createStripView } from './strip-view';
import html from '../../../missing-reel.html?raw';


// vitest returns an empty string for ?raw on .css, so read the file directly (no @types/node in this project).
const nodeFs = (await import(/* @vite-ignore */ 'node:fs' as string)) as { readFileSync(p: string, enc: string): string };
const css = nodeFs.readFileSync('src/missing-reel/ui/reel.css', 'utf8');

const luminance = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number);
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
const token = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\b`).exec(css);
  if (!m) throw new Error(`token ${name} missing`);
  return m[1] as string;
};

function makeHud(extra: Partial<Parameters<typeof createHudView>[1]> = {}) {
  const host = document.createElement('div');
  document.body.append(host);
  const view = createHudView(host, { title: 'T', onToggleMute: () => false, ...extra });
  host.hidden = false;
  return { host, view };
}

describe('HUD help control (Requirement 5.12)', () => {
  beforeEach(() => { document.body.textContent = ''; });

  it('has a named "?" button that toggles a panel listing every key', () => {
    const { host } = makeHud();
    const help = host.querySelector<HTMLButtonElement>('.hud-help')!;
    expect(help.textContent).toBe('?');
    expect(help.getAttribute('aria-label')).toMatch(/help/i);
    expect(help.getAttribute('aria-expanded')).toBe('false');
    const panel = host.querySelector<HTMLElement>(`#${help.getAttribute('aria-controls')}`)!;
    expect(panel.hidden).toBe(true);
    help.click();
    expect(panel.hidden).toBe(false);
    expect(help.getAttribute('aria-expanded')).toBe('true');
    const text = panel.textContent ?? '';
    for (const k of ['Space', 'Enter or P', 'Escape', 'Ctrl+Z or Cmd+Z', 'Arrow keys']) expect(text).toContain(k);
    expect(HELP_KEYS.length).toBeGreaterThanOrEqual(5);
    help.click();
    expect(panel.hidden).toBe(true);
  });

  it('closes on Escape and returns focus to the help button', () => {
    const { host } = makeHud();
    const help = host.querySelector<HTMLButtonElement>('.hud-help')!;
    help.click();
    const panel = host.querySelector<HTMLElement>('.help-panel')!;
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(help);
  });
});

describe('HUD sound retry (Requirement 1.6)', () => {
  beforeEach(() => { document.body.textContent = ''; });

  it('is hidden until audio fails, then shown', () => {
    const { host, view } = makeHud();
    const retry = host.querySelector<HTMLButtonElement>('.hud-sound-retry')!;
    expect(retry.hidden).toBe(true);
    view.setSoundFailed(true);
    expect(retry.hidden).toBe(false);
    expect(retry.getAttribute('aria-label')).toMatch(/retry sound/i);
  });

  it('calls onRetrySound, hides on success and stays on failure', async () => {
    const onRetrySound = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { host, view } = makeHud({ onRetrySound });
    const retry = host.querySelector<HTMLButtonElement>('.hud-sound-retry')!;
    view.setSoundFailed(true);
    retry.click();
    await vi.waitFor(() => expect(onRetrySound).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(retry.hidden).toBe(false);
    retry.click();
    await vi.waitFor(() => expect(retry.hidden).toBe(true));
    expect(onRetrySound).toHaveBeenCalledTimes(2);
  });

  it('keeps the mute control present', () => {
    const { host } = makeHud();
    expect(host.querySelector('[aria-pressed]')?.getAttribute('aria-label')).toBe('Sound on');
  });
});

describe('focus management', () => {
  beforeEach(() => { document.body.textContent = ''; });

  it('focuses the Enter button when the entry screen shows', () => {
    const host = document.createElement('section');
    document.body.append(host);
    createEntryView(host, { title: 'T', onEnter: () => {} });
    expect(document.activeElement).toBe(host.querySelector('button.primary'));
  });

  it('moves focus to the result heading when the result shows', () => {
    const host = document.createElement('section');
    document.body.append(host);
    createResultView(host).show({ title: 'Booth', submittedCuts: 2 });
    expect(document.activeElement).toBe(host.querySelector('h2'));
  });
});

describe('strip: roving tabindex, labels, announcements, Undo (Requirements 5.13, 6.6, 18.1, 18.2)', () => {
  const caseDef = LAUNCH_SET[0]!;
  function setup() {
    document.body.textContent = '';
    const dock = document.createElement('div');
    const live = document.createElement('div');
    document.body.append(dock, live);
    const controller = createBenchController(caseDef, { phase: 'playing' });
    const announcer = createAnnouncer(live);
    const strip = createStripView(dock, controller, () => caseDef, announcer);
    controller.subscribe((s) => strip.render(s));
    strip.render(controller.getState());
    const bodies = [...dock.querySelectorAll<HTMLButtonElement>('.frame-body')];
    const undo = dock.querySelector<HTMLButtonElement>('.undo')!;
    const assertive = live.querySelector('[aria-live="assertive"]')!;
    const key = (i: number, k: string) =>
      bodies[i]!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    return { dock, controller, bodies, undo, assertive, key };
  }

  it('exactly one slot is in the tab order', () => {
    const { bodies } = setup();
    expect(bodies.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    expect(bodies.filter((b) => b.tabIndex === -1)).toHaveLength(3);
  });

  it('puts the strip before Move, Step, Undo in DOM and so in focus order', () => {
    const { dock } = setup();
    const order = [...dock.querySelectorAll('button')].map((b) => b.className.split(' ')[0] === 'frame-body' ? 'slot' : b.className.split(' ').pop());
    const firstCtl = order.findIndex((o) => o !== 'slot');
    expect(order.slice(0, 4)).toEqual(['slot', 'slot', 'slot', 'slot']);
    expect(order.slice(firstCtl)).toEqual(['move-toggle', 'step', 'step', 'undo']);
  });

  it('Undo is aria-disabled while history is empty and enabled after a move', () => {
    const { undo, key, bodies, controller } = setup();
    expect(undo.getAttribute('aria-disabled')).toBe('true');
    key(0, ' ');
    key(0, 'ArrowRight');
    key(1, ' ');
    expect(controller.getState().history.length).toBe(1);
    expect(undo.getAttribute('aria-disabled')).toBe('false');
    expect(bodies).toHaveLength(4);
  });

  it('announces pick-up, move, drop and cancel assertively with Stamp and slot number', () => {
    const { key, assertive, controller, bodies } = setup();
    const name = (i: number) => caseDef.stamps[controller.getState().cut[i]!]!.spokenName;
    const first = name(0);
    key(0, ' ');
    expect(assertive.textContent).toMatch(/picked up/i);
    expect(assertive.textContent).toContain(first);
    expect(assertive.textContent).toContain('slot 1 of 4');
    key(0, 'ArrowRight');
    expect(assertive.textContent).toContain(first);
    expect(assertive.textContent).toContain('slot 2 of 4');
    key(1, ' ');
    expect(assertive.textContent).toMatch(/dropped/i);
    expect(assertive.textContent).toContain('slot 2 of 4');
    key(1, ' ');
    key(1, 'Escape');
    expect(assertive.textContent).toMatch(/cancelled/i);
    expect(assertive.textContent).toMatch(/slot \d of 4/);
    expect(bodies[0]).toBeDefined();
  });

  it('updates every slot aria-label in the same event as a Cut change', () => {
    const { key, bodies, controller } = setup();
    const before = bodies.map((b) => b.getAttribute('aria-label'));
    key(0, ' ');
    key(0, 'ArrowRight');
    const after = bodies.map((b) => b.getAttribute('aria-label'));
    expect(after[0]).not.toBe(before[0]);
    expect(after[1]).not.toBe(before[1]);
    const cut = controller.getState().cut;
    after.forEach((label, i) => {
      expect(label).toMatch(new RegExp(`^Slot ${i + 1} of 4: ${caseDef.stamps[cut[i]!]!.spokenName}`));
    });
  });
});

describe('missing-reel.html landmarks', () => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  it('has a main landmark and a language', () => {
    expect(doc.documentElement.lang).toBe('en');
    expect(doc.querySelectorAll('main')).toHaveLength(1);
  });
  it('labels every region and orders HUD before dock', () => {
    for (const id of ['reel-hud', 'reel-feedback', 'reel-dock', 'reel-inspector', 'reel-entry', 'reel-intro', 'reel-result']) {
      const el = doc.getElementById(id)!;
      expect(el.getAttribute('aria-label'), id).toBeTruthy();
    }
    const hud = doc.getElementById('reel-hud')!;
    const dock = doc.getElementById('reel-dock')!;
    expect(hud.compareDocumentPosition(dock) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('hides the decorative canvas from assistive tech', () => {
    expect(doc.getElementById('webgl-canvas')!.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('stylesheet (Requirements 7.2, 7.3, 7.5, 7.6, 18.6, 18.8, 18.9)', () => {
  it('draws a 2px focus outline on focusable controls', () => {
    expect(css).toMatch(/button:focus-visible[^{]*\{[^}]*outline:\s*2px solid/);
    expect(css).toMatch(/\[tabindex\]:focus-visible/);
  });
  it('suppresses animation and transitions under prefers-reduced-motion', () => {
    const block = /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\*, \*::before, \*::after \{([^}]*)\}/.exec(css);
    expect(block?.[1]).toMatch(/animation:\s*none/);
    expect(block?.[1]).toMatch(/transition:\s*none/);
  });
  it('uses 44px targets, 8px gaps, safe-area insets, a 640px dock and a landscape layout', () => {
    expect(css).toMatch(/--hit:\s*44px/);
    expect(css).toMatch(/--gap:\s*8px/);
    expect(css).toContain('env(safe-area-inset-left)');
    expect(css).toContain('env(safe-area-inset-bottom)');
    expect(css).toMatch(/#reel-dock \{[^}]*min\(100%, 640px\)/);
    expect(css).toMatch(/orientation: landscape/);
  });
  it('keeps observation and feedback text at 4.5:1 or better on the ground', () => {
    const ground = token('ground');
    expect(contrast(token('ink'), ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('alert'), ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('brass-hi'), ground)).toBeGreaterThanOrEqual(4.5);
  });
});
