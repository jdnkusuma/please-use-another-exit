import type { BenchController, BenchControllerState } from '../controller/bench-controller';
import { initialState, reduce, type Effect, type MachineState, type PointerEvt } from '../controller/input/pointer-machine';
import { keyToIntent } from '../controller/input/keyboard-map';
import { dropIndex, hitTest, type Rect, type StripLayout } from '../controller/input/strip-hit-test';
import { slotAriaLabel } from '../core/describe';
import type { CaseDefinition, FrameId } from '../types';
import type { Announcer } from './announcer';
import { prefersReducedMotion } from '../scene/reconstruction-player';
import { drawThumbnail, THUMB_H, THUMB_W } from '../scene/thumbnails';

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

/** Four Frame_Body + Grip pairs, Move toggle, Step buttons and Undo. */
export function createStripView(
  host: HTMLElement,
  controller: BenchController,
  getCase: () => CaseDefinition,
  announcer: Announcer,
  photographs?: Map<FrameId, HTMLCanvasElement>,
): { render(s: BenchControllerState): void } {
  host.textContent = '';
  const strip = document.createElement('div');
  strip.className = 'strip';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Your cut, four slots');
  const bodies: HTMLButtonElement[] = [];
  const grips: HTMLElement[] = [];
  for (let i = 0; i < 4; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    const body = document.createElement('button');
    body.type = 'button';
    body.className = 'frame-body';
    const glyph = document.createElement('span');
    glyph.className = 'stamp-glyph';
    const thumb = document.createElement('canvas');
    thumb.className = 'frame-thumb';
    thumb.width = THUMB_W;
    thumb.height = THUMB_H;
    const name = document.createElement('span');
    name.className = 'stamp-name';
    for (const child of [glyph, thumb, name]) child.setAttribute('aria-hidden','true');
    body.append(glyph, thumb, name);
    const grip = document.createElement('div');
    grip.className = 'grip';
    grip.setAttribute('aria-hidden', 'true');
    grip.textContent = '⠿ Drag';
    slot.append(body, grip);
    strip.appendChild(slot);
    bodies.push(body);
    grips.push(grip);
  }

  const controls = document.createElement('div');
  controls.className = 'controls';
  const mkButton = (cls: string, text: string, label: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `ctl ${cls}`;
    b.textContent = text;
    b.setAttribute('aria-label', label);
    controls.appendChild(b);
    return b;
  };
  const moveBtn = mkButton('move-toggle', 'Move', 'Move selected frame, tap a slot to place it');
  moveBtn.setAttribute('aria-pressed', 'false');
  const stepPrev = mkButton('step', '← Left', 'Step selected frame one slot left');
  const stepNext = mkButton('step', 'Right →', 'Step selected frame one slot right');
  const undoBtn = mkButton('undo', 'Undo', 'Undo the move');
  undoBtn.setAttribute('aria-disabled', 'true');
  host.append(strip, controls);

  const nameOf = (f: FrameId): string => getCase().stamps[f]?.spokenName ?? f;
  const slotText = (f: FrameId, i: number): string => `${nameOf(f)} in slot ${i + 1} of 4`;
  let focusSlot = 0;

  const layout = (): StripLayout => ({
    strip: rectOf(strip),
    slots: bodies.map((body, i) => {
      const slot = rectOf(body.parentElement!);
      return { body: { ...slot, h:body.offsetHeight || rectOf(body).h }, grip: rectOf(grips[i]!) };
    }),
  });

  // ---- pointer ----
  let machine: MachineState = initialState;
  const apply = (effects: Effect[]): void => {
    for (const e of effects) {
      switch (e.type) {
        case 'preview': {
          const s = controller.getState();
          controller.slotTap(e.index);
          const after = controller.getState();
          if (s.moveArmed && after.cut !== s.cut) announcer.move(`${nameOf(s.selected)} moved to slot ${e.index + 1} of 4.`);
          else announcer.preview(`Showing ${nameOf(after.selected)}.`);
          break;
        }
        case 'beginDrag': controller.beginDrag(e.index); break;
        case 'dragHover': controller.dragHover(e.index); break;
        case 'commitDrag': {
          const f = controller.getState().cut[e.from] as FrameId;
          controller.commitDrag(e.from, e.to);
          if (e.from !== e.to) announcer.move(`${nameOf(f)} moved to slot ${e.to + 1} of 4.`);
          break;
        }
        case 'cancelDrag': controller.cancelDrag(); break;
      }
    }
  };
  const gestures = new Map<number,{ layout: StripLayout; x: number; y: number }>();
  let dropOrigin: { frame: FrameId; x: number; y: number } | undefined;
  const feed = (e: PointerEvent, type: PointerEvt['type']): void => {
    if (type === 'down') gestures.set(e.pointerId,{layout: layout(),x:e.clientX,y:e.clientY});
    const press = gestures.get(e.pointerId);
    if (!press) return;
    const l = press.layout;
    const previous = machine.pointers[e.pointerId];
    const r = reduce(machine, {
      type, pointerId: e.pointerId, t: e.timeStamp, x: e.clientX, y: e.clientY,
      target: hitTest(l, e.clientX, e.clientY),
      dropIndex: dropIndex(l, e.clientX, e.clientY),
    });
    machine = r.state;
    const current = machine.pointers[e.pointerId];
    const moved = current?.kind === 'dragging' ? current : previous?.kind === 'dragging' ? previous : null;
    if (moved) {
      const body = bodies[moved.index]!;
      if (type === 'move') {
        body.style.transform = `translate(${e.clientX-press.x}px,${e.clientY-press.y}px)`;
      } else {
        const box = body.getBoundingClientRect();
        dropOrigin = { frame: controller.getState().cut[moved.index]!, x:box.left,y:box.top };
        body.style.removeProperty('transform');
      }
    }
    apply(r.effects);
    if (type === 'up' || type === 'cancel') {
      gestures.delete(e.pointerId);
      dropOrigin = undefined;
    }
  };
  strip.addEventListener('pointerdown', (e) => {
    if (controller.getState().phase !== 'playing') return;
    if (e.button !== undefined && e.button > 0) return;
    strip.setPointerCapture?.(e.pointerId);
    feed(e, 'down');
  });
  strip.addEventListener('pointermove', (e) => feed(e, 'move'));
  strip.addEventListener('pointerup', (e) => feed(e, 'up'));
  strip.addEventListener('pointercancel', (e) => feed(e, 'cancel'));
  // Pointer activation is handled above; keep native click from double-firing.
  strip.addEventListener('click', (e) => {
    e.preventDefault();
    if (e.detail !== 0) return;
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('.frame-body');
    if (button) controller.slotTap(bodies.indexOf(button));
  });

  // ---- keyboard ----
  bodies.forEach((body, i) => {
    body.addEventListener('keydown', (e) => {
      const s = controller.getState();
      if (s.phase !== 'playing') return;
      const intent = keyToIntent(
        { pickedUp: s.pickup !== null, slot: i, slotCount: 4 },
        { key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, altKey: e.altKey },
      );
      if (!intent || intent.type === 'undo') return; // undo is handled on the document
      e.preventDefault();
      switch (intent.type) {
        case 'focus': focusSlot = intent.index; bodies[intent.index]?.focus(); updateTabs(); break;
        case 'pickUp': {
          controller.pickUp(i);
          announcer.move(`Picked up ${slotText(s.cut[i] as FrameId, i).replace(' in ', ' from ')}.`);
          break;
        }
        case 'preview':
          controller.preview(i);
          announcer.preview(`Showing ${nameOf(s.cut[i] as FrameId)}.`);
          break;
        case 'move': {
          const f = s.cut[i] as FrameId;
          controller.moveTo(intent.to);
          focusSlot = intent.to;
          announcer.move(`${nameOf(f)} moved to slot ${intent.to + 1} of 4.`);
          queueMicrotask(() => { updateTabs(); bodies[intent.to]?.focus(); });
          break;
        }
        case 'drop': {
          const f = s.cut[i] as FrameId;
          controller.drop();
          announcer.move(`Dropped ${slotText(f, i)}.`);
          break;
        }
        case 'cancel': {
          const p = s.pickup;
          const f = s.cut[i] as FrameId;
          controller.cancelPickup();
          if (p) {
            focusSlot = p.cutAtPickup.indexOf(f);
            announcer.move(`Cancelled. ${nameOf(f)} returned to slot ${focusSlot + 1} of 4.`);
            queueMicrotask(() => { updateTabs(); bodies[focusSlot]?.focus(); });
          }
          break;
        }
      }
    });
    body.addEventListener('focus', () => { focusSlot = i; updateTabs(); });
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    const inText = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    const intent = keyToIntent({ pickedUp: false, slot: 0, slotCount: 4, inTextField: inText }, e);
    if (intent?.type === 'undo' && controller.getState().phase === 'playing') {
      e.preventDefault();
      doUndo();
    }
  });
  function updateTabs(): void {
    bodies.forEach((b, i) => b.setAttribute('tabindex', i === focusSlot ? '0' : '-1'));
  }

  // ---- buttons ----
  const doUndo = (): void => {
    if (controller.getState().history.length === 0) return;
    controller.undo();
    announcer.move('Undid the move.');
  };
  moveBtn.addEventListener('click', () => controller.armMove());
  const doStep = (d: -1 | 1): void => {
    const s = controller.getState();
    const from = s.cut.indexOf(s.selected);
    controller.step(d);
    const to = controller.getState().cut.indexOf(s.selected);
    if (to !== from) announcer.move(`${nameOf(s.selected)} moved to slot ${to + 1} of 4.`);
  };
  stepPrev.addEventListener('click', () => doStep(-1));
  stepNext.addEventListener('click', () => doStep(1));
  undoBtn.addEventListener('click', doUndo);

  let previousOrder: readonly FrameId[] = [];
  const drawn: {frame: FrameId; photo: HTMLCanvasElement | undefined}[] = [];
  return {
    render(s) {
      const caseDef = getCase();
      const live = s.phase === 'playing';
      host.setAttribute('aria-disabled', String(!live));
      s.cut.forEach((f, i) => {
        const b = bodies[i] as HTMLButtonElement;
        const stamp = caseDef.stamps[f];
        const photograph = photographs?.get(f);
        const old = drawn[i];
        if (old?.frame !== f || old.photo !== photograph) {
          const glyph = b.children[0]!;
          const thumb = b.children[1] as HTMLCanvasElement;
          glyph.textContent = stamp?.glyph ?? '';
          if (photograph) thumb.getContext('2d')?.drawImage(photograph,0,0,thumb.width,thumb.height);
          else if (caseDef.scenes[f]) drawThumbnail(thumb, caseDef.scenes[f]!);
          b.children[2]!.textContent = stamp?.spokenName ?? f;
          b.setAttribute('aria-label',slotAriaLabel(caseDef,s.cut,i));
          drawn[i] = {frame:f,photo:photograph};
        }
        const from = previousOrder.indexOf(f);
        if (live && from >= 0 && from !== i && b.animate && !prefersReducedMotion()) {
          const start = bodies[from]!.parentElement!.getBoundingClientRect();
          const dest = b.parentElement!.getBoundingClientRect();
          const origin = dropOrigin?.frame === f ? dropOrigin : start;
          b.getAnimations().forEach(animation => animation.cancel());
          b.animate([{transform:`translate(${origin.x-dest.x}px,${origin.y-dest.y}px)`},{transform:'none'}],
            {duration:200,easing:'cubic-bezier(.2,.75,.25,1)'});
        }
        b.setAttribute('aria-pressed', String(f === s.selected));
        b.classList.toggle('is-selected', f === s.selected);
        b.classList.toggle('is-cited', s.highlightedSlots.includes(i));
        b.classList.toggle('is-held', s.pickup !== null && f === s.selected);
        b.classList.toggle('is-drag-source', s.dragFrom === i);
        b.classList.toggle('is-drag-target', s.dragHover === i && s.dragFrom !== null && s.dragFrom !== i);
        b.disabled = !live;
        grips[i]?.classList.toggle('is-disabled', !live);
      });
      previousOrder = s.cut;
      updateTabs();
      moveBtn.setAttribute('aria-pressed', String(s.moveArmed));
      moveBtn.disabled = !live;
      stepPrev.disabled = !live;
      stepNext.disabled = !live;
      undoBtn.setAttribute('aria-disabled', String(s.history.length === 0 || !live));
    },
  };
}
