// @vitest-environment jsdom
// Audit_Test: scans authored case data and the rendered interface for ordering leaks.
// Property 8: No ordering leak in authored cases.
// Every check enumerates a finite domain (the launch cases, their frames and all 24 orders).
import indexHtml from '../../../index.html?raw';
import styleCss from '../../style.css?raw';
import reelCss from '../ui/reel.css?raw';
import { describe, expect, it } from 'vitest';
import { LAUNCH_SET } from '../cases/index';
import { evaluateCut } from '../core/case-evaluator';
import { buildFeedback } from '../core/feedback';
import { GLASS_LABEL, glassLine, observationLines, slotAriaLabel } from '../core/describe';
import { permutations } from '../core/permutations';
import { deriveGlassFacts } from '../scene/derive-facts';
import { THUMB_H, THUMB_W, drawThumbnail } from '../scene/thumbnails';
import { createBenchController } from '../controller/bench-controller';
import { createAnnouncer } from '../ui/announcer';
import { createEntryView, ONBOARDING } from '../ui/entry-view';
import { createFallbackPresenter } from '../ui/fallback-presenter';
import { createFeedbackView } from '../ui/feedback-view';
import { createHudView } from '../ui/hud-view';
import { createIntroView } from '../ui/intro-view';
import { createInspectorView, REPLAY_PROMPT } from '../ui/inspector-view';
import { createLeverView } from '../ui/lever-view';
import { createResultView } from '../ui/result-view';
import { createStripView } from '../ui/strip-view';
import type { CaseDefinition, FrameId } from '../types';

// Requirement 3.3 list, plus plain chronology synonyms.
const BANNED = [
  'previous view', 'again', 'earlier', 'later', 'before', 'after', 'then', 'next', 'first', 'last', 'still',
  'previously', 'already', 'afterward', 'afterwards', 'meanwhile', 'subsequently', 'eventually', 'finally',
  'formerly', 'originally', 'beforehand', 'prior', 'following', 'preceding',
];
const BANNED_RE = new RegExp(`\\b(${BANNED.join('|')})\\b`, 'i');
const ORDINAL_RE = /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(st|nd|rd|th))\b/i;
const NUMBER_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const NUMBER_RE = new RegExp(`\\b(\\d+|${NUMBER_WORDS.join('|')})\\b`, 'gi');
const SLOT_TEXT_RE = /\bslot \d( of \d)?\b/gi;

const sorted = <T>(xs: T[], key: (x: T) => string | number): T[] =>
  [...xs].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

/** Every solving text of a case: observations, clauses, rules, accessible descriptions. */
function solvingTexts(c: CaseDefinition): { frame: FrameId | null; text: string }[] {
  const out: { frame: FrameId | null; text: string }[] = [];
  for (const [frame, e] of Object.entries(c.evidence)) {
    for (const f of [...e.directFacts, ...e.glassFacts]) {
      out.push({ frame, text: f.observation }, { frame, text: f.clause });
    }
    for (const line of observationLines(c, frame)) out.push({ frame, text: line });
  }
  for (const [frame, text] of Object.entries(c.accessibleDescription)) out.push({ frame, text });
  for (const k of c.constraints) out.push({ frame: null, text: k.rule });
  return out;
}

/** Every feedback string of a case, one per wrong order. */
function allFeedback(c: CaseDefinition): { cut: FrameId[]; text: string; before: FrameId; after: FrameId }[] {
  const out: { cut: FrameId[]; text: string; before: FrameId; after: FrameId }[] = [];
  for (const cut of permutations(c.frameOrder)) {
    const r = evaluateCut(cut, c);
    if (r.correct) continue;
    out.push({ cut, text: buildFeedback(r.constraint, cut, c), before: r.constraint.before, after: r.constraint.after });
  }
  return out;
}

/** Strips the parts that describe the submitted Cut ("slot 2 (Wheel)") from a feedback string. */
const outsideSubmittedCut = (text: string, c: CaseDefinition): string => {
  let t = text.replace(/In your cut,/g, '').replace(/slot \d \(\w+\)/g, '');
  for (const s of Object.values(c.stamps)) t = t.replace(new RegExp(`\\b${s.spokenName}\\b`, 'g'), '');
  return t;
};

interface Collected { where: string; text: string }

/** Renders every interface view for a case and returns all visible text and attribute values. */
function controllerForInspector(c: CaseDefinition) {
  return createBenchController(c, { phase: 'solved' });
}

function renderInterface(c: CaseDefinition): { texts: Collected[]; attrs: { where: string; name: string; value: string }[] } {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const host = (id: string): HTMLElement => {
    const el = document.createElement('div');
    el.id = id;
    root.appendChild(el);
    return el;
  };
  const controller = createBenchController(c, { phase: 'playing' });
  const announcer = createAnnouncer(host('reel-announcer'));
  const strip = createStripView(host('reel-dock'), controller, () => c, announcer);
  const lever = createLeverView(host('lever'), controller);
  const feedback = createFeedbackView(host('reel-feedback'), controller, () => c);
  createHudView(host('reel-hud'), { title: c.title, onToggleMute: () => false });
  createIntroView(host('reel-intro')).show({ title: c.title, onStart() {} });
  createEntryView(host('reel-entry'), { title: c.title, onEnter() {} });
  createResultView(host('reel-result')).show({ title: c.title, submittedCuts: 3, onContinue() {} });
  // Discovery_Inspector: collect the list view, then the exit prompt view, both for DOM scanning.
  const inspHost = host('reel-inspector');
  const insp = createInspectorView(inspHost, controllerForInspector(c), () => c, { showFrame() {}, onClose() {} });
  insp.open();
  const inspSnapshot = inspHost.cloneNode(true) as HTMLElement;
  inspHost.querySelectorAll<HTMLElement>('.inspector-observation')[0]!.textContent = c.discovery.entries[1]!.observation;
  (inspHost.querySelector('.inspector-done') as HTMLElement).click(); // exit with nothing found: prompt view
  const promptSnapshot = inspHost.cloneNode(true) as HTMLElement;
  const fbHost = host('fallback');
  const fallback = createFallbackPresenter(fbHost, c);
  fallback.activate();

  const texts: Collected[] = [];
  const attrs: { where: string; name: string; value: string }[] = [];
  const render = (): void => {
    const s = controller.getState();
    strip.render(s); lever.render(s); feedback.render(s);
  };
  render();
  controller.pull(); // initial shuffle is wrong in every launch case: produces feedback
  render();
  for (const frame of c.frameOrder) {
    fallback.render(frame, c.scenes[frame]!);
    collectInto(fbHost, `fallback:${frame}`);
  }
  function collectInto(el: Element, where: string): void {
    for (const n of [el, ...Array.from(el.querySelectorAll('*'))]) {
      for (const a of Array.from(n.attributes)) attrs.push({ where: `${where}:${n.tagName.toLowerCase()}`, name: a.name, value: a.value });
      if (n.children.length === 0 && n.textContent) texts.push({ where: `${where}:${n.tagName.toLowerCase()}`, text: n.textContent });
    }
  }
  collectInto(root, 'interface');
  collectInto(inspSnapshot, 'inspector');
  collectInto(promptSnapshot, 'inspector-prompt');
  root.remove();
  return { texts, attrs };
}

describe('Audit_Test: ordering leaks in authored cases', () => {
  for (const c of LAUNCH_SET) {
    describe(c.caseId, () => {
      const frames = [...c.frameOrder];
      const solution = c.solution;

      it('the solution differs from every non-chronological ordering (Req 2.4, 2.6)', () => {
        const orderings: Record<string, string[]> = {
          'alphabetical': sorted(frames, (f) => f),
          'reverse alphabetical': sorted(frames, (f) => f).reverse(),
          'spoken name': sorted(frames, (f) => c.stamps[f]!.spokenName),
          'reverse spoken name': sorted(frames, (f) => c.stamps[f]!.spokenName).reverse(),
          'glyph code point': sorted(frames, (f) => c.stamps[f]!.glyph.codePointAt(0)!),
          'reverse glyph code point': sorted(frames, (f) => c.stamps[f]!.glyph.codePointAt(0)!).reverse(),
          'authored array': [...c.frameOrder],
          'initial shuffle': [...c.initialShuffle],
          // Assets are named by frame id, so filename order is id order.
          'filename': sorted(frames, (f) => `${f}.png`),
          'reverse filename': sorted(frames, (f) => `${f}.png`).reverse(),
          // The strip shows the initial shuffle at first display.
          'first-display thumbnail': [...c.initialShuffle],
        };
        for (const [name, order] of Object.entries(orderings)) {
          expect(same(order, solution), `${c.caseId}: solution equals ${name} order`).toBe(false);
        }
      });

      it('frame ids, spoken names and glyphs are distinct, and the spoken name is the capitalised id', () => {
        const stamps = frames.map((f) => c.stamps[f]!);
        expect(new Set(frames).size).toBe(4);
        expect(new Set(stamps.map((s) => s.spokenName)).size).toBe(4);
        expect(new Set(stamps.map((s) => s.glyph)).size).toBe(4);
        for (const f of frames) expect(c.stamps[f]!.spokenName.toLowerCase()).toBe(f);
      });

      it('solving text has no banned chronology word and no ordinal (Req 3.3)', () => {
        for (const { frame, text } of solvingTexts(c)) {
          expect(BANNED_RE.exec(text)?.[0], `${c.caseId}/${frame}: "${text}"`).toBeUndefined();
          expect(ORDINAL_RE.exec(text)?.[0], `${c.caseId}/${frame}: "${text}"`).toBeUndefined();
        }
      });

      it('no digit, number word or ordinal in solving text sorts into the solution (Req 3.2)', () => {
        // Quantities such as "one tile row" are physical evidence. They must not give every frame
        // a number that rises along the solution.
        const minNumber = (frame: FrameId): number | null => {
          const nums: number[] = [];
          for (const { frame: f, text } of solvingTexts(c)) {
            if (f !== frame) continue;
            for (const m of text.replace(SLOT_TEXT_RE, '').matchAll(NUMBER_RE)) {
              const w = m[0].toLowerCase();
              nums.push(/\d/.test(w) ? Number(w) : NUMBER_WORDS.indexOf(w) + 1);
            }
          }
          return nums.length ? Math.min(...nums) : null;
        };
        const numbered = frames.map((f) => ({ f, n: minNumber(f) })).filter((x) => x.n !== null);
        if (numbered.length === frames.length) {
          const byNumber = sorted(numbered, (x) => x.n as number).map((x) => x.f);
          expect(same(byNumber, solution), 'numbers sort the frames into the solution').toBe(false);
        }
        expect(numbered.length, 'a number on every frame is a position code').toBeLessThan(frames.length);
        for (const { text } of solvingTexts(c)) expect(/\d/.test(text), text).toBe(false);
      });

      it('every feedback string contains both Stamp spoken names and no banned word outside the submitted cut (Req 9.11)', () => {
        const all = allFeedback(c);
        expect(all).toHaveLength(23);
        for (const fb of all) {
          expect(fb.text).toContain(c.stamps[fb.before]!.spokenName);
          expect(fb.text).toContain(c.stamps[fb.after]!.spokenName);
          const rest = outsideSubmittedCut(fb.text, c);
          expect(BANNED_RE.exec(rest)?.[0], fb.text).toBeUndefined();
          expect(ORDINAL_RE.exec(rest)?.[0], fb.text).toBeUndefined();
          // Feedback never states a destination or the correct order.
          expect(/\b(should|belongs?|must (go|be)|correct)\b/i.test(fb.text), fb.text).toBe(false);
        }
      });

      it('thumbnails, labels and fallback descriptions have the same form for all four frames (Req 3.6)', () => {
        // Labels: one pattern with the spoken name first.
        for (const [i, f] of c.initialShuffle.entries()) {
          const label = slotAriaLabel(c, c.initialShuffle, i);
          expect(label.startsWith(`Slot ${i + 1} of 4: ${c.stamps[f]!.spokenName}. `), label).toBe(true);
        }
        // Fallback and accessible descriptions: sentence-terminated, one sentence per fact.
        for (const f of frames) {
          const e = c.evidence[f]!;
          const d = c.accessibleDescription[f]!;
          expect(d.endsWith('.'), d).toBe(true);
          expect(d.split(/(?<=\.)\s+/).length, `${f}: sentences vs facts`).toBe(e.directFacts.length + e.glassFacts.length);
          expect(/^(The|A|An|No) /.test(d), d).toBe(true);
          expect((d.match(new RegExp(GLASS_LABEL, 'g')) ?? []).length).toBe(e.glassFacts.length);
        }
        // Glass: either every frame has a glass fact or none does.
        expect(new Set(frames.map((f) => c.evidence[f]!.glassFacts.length)).size).toBe(1);
        // Thumbnails: same canvas size, background and border call sequence for every frame.
        const sizes = new Set<string>();
        const framing = new Set<string>();
        for (const f of frames) {
          const calls: string[] = [];
          const ctx = new Proxy({}, {
            get: (_t, p) => (typeof p === 'string' && /^(fillRect|strokeRect)$/.test(p)
              ? (...a: number[]) => calls.push(`${p}:${a.join(',')}`)
              : () => undefined),
            set: () => true,
          });
          const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
          expect(drawThumbnail(canvas, c.scenes[f]!)).toBe(true);
          sizes.add(`${canvas.width}x${canvas.height}`);
          framing.add([calls[0], calls[calls.length - 1]].join('|'));
        }
        expect([...sizes]).toEqual([`${THUMB_W}x${THUMB_H}`]);
        expect(framing.size).toBe(1);
      });

      it('rendered strip entries have the same structure for every frame', () => {
        const { attrs } = renderInterface(c);
        expect(attrs.length).toBeGreaterThan(0);
        const root = document.createElement('div');
        document.body.appendChild(root);
        const controller = createBenchController(c, { phase: 'playing' });
        const strip = createStripView(root, controller, () => c, createAnnouncer(document.createElement('div')));
        const forms = new Set<string>();
        for (const f of frames) {
          const cut = [f, ...frames.filter((x) => x !== f)];
          strip.render({ ...controller.getState(), cut, selected: f, highlightedSlots: [] });
          const body = root.querySelector('.frame-body')!;
          forms.add(Array.from(body.querySelectorAll('*')).map((n) => `${n.tagName}.${n.className}`).join('>')
            + '|' + Array.from(body.attributes).map((a) => a.name).sort().join(','));
        }
        root.remove();
        expect(forms.size).toBe(1);
      });

      it('no id, class, data-*, alt or aria-label in the interface encodes a position or a solution rank (Req 3.7)', () => {
        const { attrs, texts } = renderInterface(c);
        const names = frames.map((f) => c.stamps[f]!.spokenName.toLowerCase());
        for (const a of attrs) {
          if (['id', 'class', 'alt', 'src', 'href'].includes(a.name) || a.name.startsWith('data-')) {
            // data-* scene parameters (door angle, pack radius, curl) are evidence; names stay free of digits.
            if (a.name.startsWith('data-')) expect(/\d|first|second|third|fourth/i.test(a.name), `${a.where} ${a.name}`).toBe(false);
            else expect(/\d/.test(a.value) || ORDINAL_RE.test(a.value), `${a.where} ${a.name}="${a.value}"`).toBe(false);
            expect(BANNED_RE.test(a.value), `${a.where} ${a.name}="${a.value}"`).toBe(false);
          }
          if (a.name === 'aria-label') {
            const stripped = a.value.replace(SLOT_TEXT_RE, '');
            expect(BANNED_RE.exec(stripped)?.[0], `${a.where} aria-label="${a.value}"`).toBeUndefined();
            // Post-solve inspector labels name physical details ("Second print"); they carry no frame order.
            if (!a.where.startsWith('inspector')) expect(ORDINAL_RE.exec(stripped)?.[0], `${a.where} aria-label="${a.value}"`).toBeUndefined();
          }
          // No attribute carries a frame name together with a position word.
          if (a.name !== 'aria-label') expect(names.some((n) => a.value.toLowerCase().includes(n)), `${a.where} ${a.name}="${a.value}"`).toBe(false);
        }
        for (const t of texts) {
          const stripped = t.text.replace(SLOT_TEXT_RE, '').replace(/Solved in \d+ submitted cuts?\./, '').replace(REPLAY_PROMPT, '');
          expect(BANNED_RE.exec(stripped)?.[0], `${t.where}: "${t.text}"`).toBeUndefined();
        }
        expect(BANNED_RE.exec(ONBOARDING)?.[0]).toBeUndefined();
        expect(ORDINAL_RE.exec(ONBOARDING)?.[0]).toBeUndefined();
      });

      it('the inspector DOM is scanned: equal form, no frame name, no position code (Req 11.4, 11.9)', () => {
        const { attrs, texts } = renderInterface(c);
        const insp = (a: { where: string }) => a.where.startsWith('inspector');
        expect(attrs.filter(insp).length).toBeGreaterThan(0);
        expect(texts.filter(insp).length).toBeGreaterThan(0);
        const entryTexts = texts.filter((t) => t.where === 'inspector:button' || t.where.endsWith(':button')).filter((t) => insp(t));
        expect(entryTexts.length).toBeGreaterThan(0);
        // Hotspots carry the same attribute names for every entry.
        const forms = new Set<string>();
        const probe = document.createElement('div');
        document.body.appendChild(probe);
        createInspectorView(probe, createBenchController(c, { phase: 'solved' }), () => c, { showFrame() {}, onClose() {} }).open();
        for (const b of probe.querySelectorAll('.inspector-hotspot, .inspector-entry'))
          forms.add(b.className + '|' + Array.from(b.attributes).map((a) => a.name).filter((n) => n !== 'style').sort().join(','));
        probe.remove();
        expect(forms.size).toBeLessThanOrEqual(2); // one hotspot form, one list-entry form
        for (const t of texts.filter(insp)) {
          if (t.text === REPLAY_PROMPT) {
            for (const f of frames) expect(t.text.toLowerCase().includes(f)).toBe(false);
            expect(t.text.toLowerCase().includes(c.discovery.id.replace(/-/g, ' '))).toBe(false);
          }
        }
        for (const a of attrs.filter(insp)) {
          if (['id', 'class', 'alt'].includes(a.name) || a.name.startsWith('data-')) {
            expect(/\d/.test(a.value) || ORDINAL_RE.test(a.value), `${a.where} ${a.name}="${a.value}"`).toBe(false);
          }
        }
      });

      it('the discovery id appears in no constraint, feedback or solving observation (Req 11.8)', () => {
        const id = c.discovery.id;
        const words = id.replace(/-/g, ' ');
        const hay: string[] = [];
        for (const k of c.constraints) hay.push(k.id, k.rule, ...k.derivedFrom);
        hay.push(...solvingTexts(c).map((t) => t.text));
        hay.push(...allFeedback(c).map((f) => f.text));
        for (const [, e] of Object.entries(c.evidence)) for (const f of [...e.directFacts, ...e.glassFacts]) hay.push(f.id);
        for (const h of hay) {
          expect(h.toLowerCase().includes(id), h).toBe(false);
          expect(h.toLowerCase().includes(words), h).toBe(false);
        }
        // Not even a solving observation that is the discovery entry's own text.
        const entry = c.discovery.entries.find((e) => e.id === id)!;
        expect(hay).not.toContain(entry.observation);
      });

      it('the discovery list has 4 to 6 entries of equal form (Req 11.4)', () => {
        const entries = c.discovery.entries;
        expect(entries.length).toBeGreaterThanOrEqual(4);
        expect(entries.length).toBeLessThanOrEqual(6);
        expect(entries.map((e) => e.id)).toContain(c.discovery.id);
        expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
        for (const e of entries) {
          expect(/^An? [a-z]/.test(e.observation), e.observation).toBe(true);
          expect(e.observation.endsWith('.') && e.observation.indexOf('.') === e.observation.length - 1, e.observation).toBe(true);
          expect(/^[A-Z][a-z]+( [a-z]+)?$/.test(e.label), e.label).toBe(true);
          expect(BANNED_RE.test(e.observation) || BANNED_RE.test(e.label)).toBe(false);
        }
        const lens = entries.map((e) => e.observation.length);
        expect(Math.max(...lens) / Math.min(...lens)).toBeLessThanOrEqual(1.5);
        // The discovery must not be the single longest or shortest entry or label.
        const target = entries.find((e) => e.id === c.discovery.id)!;
        for (const len of [(e: { observation: string }) => e.observation.length, (e: { label: string }) => e.label.length]) {
          const mine = len(target as never);
          const others = entries.filter((e) => e !== target).map((e) => len(e as never));
          expect(mine > Math.max(...others) || mine < Math.min(...others), 'discovery entry is a unique length extreme').toBe(false);
        }
        // Hotspots: same size for every entry.
        const sizes = new Set(Object.values(c.discovery.hotspots).map((h) => `${h.w}x${h.h}`));
        expect(sizes.size).toBe(1);
        expect(Object.keys(c.discovery.hotspots).sort()).toEqual(entries.map((e) => e.id).sort());
      });
    });
  }

  it('the interface exposes no asset filename or path (Req 3.2)', () => {
    const files: Record<string, string> = { 'index.html': indexHtml, 'style.css': styleCss, 'reel.css': reelCss };
    for (const [file, text] of Object.entries(files)) {
      const refs = [...text.matchAll(/url\(([^)]*)\)/g)].map((m) => m[1]!)
        .concat([...text.matchAll(/\b(?:src|href)="([^"]*)"/g)].map((m) => m[1]!));
      for (const ref of refs) {
        const base = ref.split('/').pop() ?? ref;
        // Only the module entry may be referenced. It carries no numeral, ordinal or frame name.
        expect(/\d|first|second|third|fourth/i.test(base), `${file}: ${ref}`).toBe(false);
        for (const c of LAUNCH_SET) for (const f of c.frameOrder) expect(ref.toLowerCase().includes(f), `${file}: ${ref}`).toBe(false);
      }
    }
  });

  it('water outlines of anchor, ladder and key differ in shape and extent, never by opacity only (Req 15.7)', () => {
    const lobby = LAUNCH_SET.find((c) => c.caseId === 'lobby-leak')!;
    const outline = (f: string) => {
      const s = lobby.scenes[f]!;
      if (s.kind !== 'lobby-leak') throw new Error('not lobby');
      return s.water.outline;
    };
    const bbox = (pts: [number, number][]) => ({
      minX: Math.min(...pts.map((p) => p[0])), maxX: Math.max(...pts.map((p) => p[0])),
      minZ: Math.min(...pts.map((p) => p[1])), maxZ: Math.max(...pts.map((p) => p[1])),
    });
    const names = ['anchor', 'ladder', 'key'];
    for (const n of names) expect(outline(n).length, n).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        const a = outline(names[i]!);
        const b = outline(names[j]!);
        const ea = bbox(a);
        const eb = bbox(b);
        expect(JSON.stringify(a), `${names[i]} vs ${names[j]} outline`).not.toBe(JSON.stringify(b));
        expect(ea.minZ, `${names[i]} vs ${names[j]} extent`).not.toBe(eb.minZ);
        // Shape: the outline normalised to its own bounding box must differ too.
        const norm = (pts: [number, number][], e: ReturnType<typeof bbox>) =>
          JSON.stringify(pts.map(([x, z]) => [
            Math.round(((x - e.minX) / (e.maxX - e.minX || 1)) * 100),
            Math.round(((z - e.minZ) / (e.maxZ - e.minZ || 1)) * 100),
          ]));
        expect(norm(a, ea), `${names[i]} vs ${names[j]} shape`).not.toBe(norm(b, eb));
      }
    }
    // No scene parameter is an opacity, and no two lobby frames match once water is ignored and opacity-like params removed.
    for (const f of lobby.frameOrder) expect(JSON.stringify(lobby.scenes[f]!)).not.toMatch(/opacity|alpha/i);
    const lobbyFrames = lobby.frameOrder;
    for (let i = 0; i < lobbyFrames.length; i++) {
      for (let j = i + 1; j < lobbyFrames.length; j++) {
        expect(JSON.stringify(lobby.scenes[lobbyFrames[i]!]), `${lobbyFrames[i]} vs ${lobbyFrames[j]}`)
          .not.toBe(JSON.stringify(lobby.scenes[lobbyFrames[j]!]));
      }
    }
  });

  it('glass facts are the same set on the standard path, low path, Fallback_Presenter and accessible list (Req 16.9)', () => {
    const booth = LAUNCH_SET.find((c) => c.caseId === 'projection-booth')!;
    const fallbackHost = document.createElement('div');
    const presenter = createFallbackPresenter(fallbackHost, booth);
    presenter.activate();
    for (const f of booth.frameOrder) {
      const declared = booth.evidence[f]!.glassFacts;
      const declaredIds = declared.map((g) => g.id).sort();
      expect(declaredIds.length).toBeGreaterThan(0);
      const scene = booth.scenes[f]!;
      if (scene.kind !== 'projection-booth') throw new Error('not booth');
      const standard = deriveGlassFacts(f, scene.glass).sort();
      const low = deriveGlassFacts(f, booth.lowGlass![f]!).sort();
      expect(standard).toEqual(declaredIds);
      expect(low).toEqual(declaredIds);

      presenter.render(f, scene);
      const lines = [...fallbackHost.querySelectorAll('li')].map((li) => li.textContent ?? '');
      const fbGlass = lines.filter((l) => l.startsWith(GLASS_LABEL));
      expect(fbGlass.sort()).toEqual(declared.map((g) => glassLine(g.observation)).sort());

      const label = slotAriaLabel(booth, [f, ...booth.frameOrder.filter((x) => x !== f)], 0);
      const accessible = [booth.accessibleDescription[f]!, label];
      for (const text of accessible) {
        const found = declared.filter((g) => text.includes(glassLine(g.observation)));
        expect(found.map((g) => g.id).sort(), `${f}: ${text}`).toEqual(declaredIds);
        expect((text.match(new RegExp(GLASS_LABEL, 'g')) ?? []).length).toBe(declared.length);
      }
    }
  });
});
