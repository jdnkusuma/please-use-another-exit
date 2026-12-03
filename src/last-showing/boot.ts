// Startup for The Last Showing: validate config, build the scene, wire input and run the single
// Game_Loop. Requirements 2.1, 2.2, 2.6, 2.7, 16.1, 20.3.
import { TheatreSound } from '../services/sound';
import { dailyNight } from './config/daily';
import { NIGHT_ONE } from './config/night-one';
import { createGameLoop } from './core/game-loop';
import { validateNightConfig } from './core/night-config';
import { back, reduceEvent, resetRun, step, takeCues, ticketLight, ticketLocation, type ControllerState } from './core/room-controller';
import { alignmentError, focusError, isAligned, isFocused } from './core/projector-math';
import { createReducedMotion } from './scene/reduced-motion';
import type { RoomScene } from './scene/room-scene';
import { createStillRoom } from './ui/still-room';
import { createHud } from './ui/hud';

import { OBJECTIVE_TEXT, stepPrompt } from './core/step-prompt';

export const OPENING_TEXT = OBJECTIVE_TEXT;
export const OPENING_HIDE_S = 6;

function showFallback(message: string): void {
  const el = document.getElementById('showing-fallback');
  document.getElementById('showing-canvas')?.setAttribute('hidden', '');
  if (!el) return;
  el.replaceChildren();
  const p = document.createElement('p');
  p.textContent = message + ' ';
  const a = document.createElement('a');
  a.href = 'index.html';
  a.textContent = 'Back to the games';
  p.appendChild(a);
  el.appendChild(p);
  el.hidden = false;
}

export async function boot(): Promise<void> {
  const canvas = document.getElementById('showing-canvas') as HTMLCanvasElement | null;
  const hudRoot = document.getElementById('showing-hud');
  const root = document.getElementById('showing-root') ?? document.body;
  if (!canvas || !hudRoot) {
    showFallback('This game could not start.');
    return;
  }

  const runDate = new Date();
  const night = new URLSearchParams(location.search).get('night') === 'one' ? NIGHT_ONE : dailyNight(runDate.getTime());
  const validation = validateNightConfig(night);
  if (!validation.ok) {
    showFallback('This game could not start.');
    return;
  }

  const sound = new TheatreSound();
  let muted = false;
  const motion = createReducedMotion();
  let state: ControllerState = resetRun(night, { reducedMotion: motion.isActive() });
  const hud = createHud(hudRoot);
  let scene: RoomScene | undefined;
  let still: ReturnType<typeof createStillRoom> | undefined;
  function enterStillView() {
    scene?.dispose();
    scene = undefined;
    canvas!.hidden = true;
    still = createStillRoom(root);
    still.render(state);
    root.dataset.view = 'still';
  }
  try {
    if (new URLSearchParams(location.search).get('view') !== 'still' && canvas.getContext('webgl2',{antialias:true})) {
      const module = await import('./scene/room-scene');
      scene = new module.RoomScene({reducedMotion: () => motion.isActive()});
      scene.prime(state);
      if (!await scene.init(canvas)) enterStillView();
    }
  } catch { enterStillView(); }
  if (scene) {
    root.dataset.view = '3d';
    scene.setContextHandlers({lost: () => enterStillView()});
  } else if (!still) enterStillView();
  root.addEventListener('pointerdown', () => { void sound.enable(); }, {once:true});

  // Opening text: hidden after 6 s of Game_Loop time or on the first tap.
  const opening = document.createElement('div');
  opening.id = 'showing-opening';
  opening.textContent = OPENING_TEXT;
  opening.setAttribute('aria-live','polite');
  root.appendChild(opening);
  const menuButton = document.getElementById('showing-menu-button')!;
  const menu = document.getElementById('showing-menu')!;
  menuButton.onclick = () => {
    menu.hidden = !menu.hidden;
    menuButton.setAttribute('aria-expanded',String(!menu.hidden));
    menu.textContent = '';
    if (menu.hidden) return;
    const hint = document.createElement('button');
    hint.textContent = 'Ask for a clue';
    hint.onclick = () => {
      menu.textContent = !state.ticketSpawned ? 'Try the brass bar under EXIT.'
        : !state.ticketLightSeen ? 'The punched ticket fits the lit glass.'
        : state.carry.carried?.kind === 'reel' ? 'The empty projector spindle takes a film reel.'
        : !state.reelSeated && night.lastShow !== undefined ? 'The cabinet lists the last showtime. Look for that time and the ticket mark on an available file.'
        : !state.reelSeated ? 'Two drawers carry those marks. Check which film is on loan.'
        : state.latchReleased ? 'Try the exit.' : stepPrompt(state) ?? 'Look through the projector and bring the two frames together.';
    };
    const audio = document.createElement('button');
    const labelSound = () => { audio.textContent = muted ? 'Sound off' : 'Sound on'; };
    audio.onclick = () => { muted = sound.toggle(); labelSound(); };
    labelSound();
    menu.append(hint,audio);
  };
  let drawerAttempts = 0;
  let ended = false;
  const syncPrompt = () => {
    if (ended || !state.latchReleased || state.door.angle < 1.45) return;
    ended = true;
    sound.cue('escape');
    opening.hidden = false;
    opening.textContent = 'Outside. At last.';
    const receipt = document.createElement('small');
    const date = runDate.toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
    receipt.textContent = `${date} · ${drawerAttempts} ${drawerAttempts === 1 ? 'drawer' : 'drawers'} opened`;
    opening.append(receipt);
    root.dataset.escaped = 'true';
  };
  let openingElapsed = 0;
  let openingVisible = true;
  const hideOpening = (): void => {
    if (!openingVisible) return;
    openingVisible = false;
    opening.hidden = true;
  };

  const sync = (): void => {
    scene?.applyState(state);
    still?.render(state);
    hud.update({ station: state.station, carried: state.carry.carried });
    syncPrompt();
  };
  const goToStation = (prev: ControllerState): void => {
    if (state.station !== prev.station) scene?.goTo(state.station);
  };

  const tap = (id: string) => {
      hideOpening();
      const prev = state;
      state = reduceEvent(state, { type: 'tap', interactableId: id });
      if (prev.openDrawer !== state.openDrawer) {
        if (state.openDrawer) drawerAttempts++;
        sound.cue('splice');
      }
      if (prev.reelSeated !== state.reelSeated) sound.cue('latch');
      if (prev.switchOn !== state.switchOn) sound.cue(state.switchOn ? 'projection-start' : 'latch');
      goToStation(prev);
  };
  const picking = scene?.createPicking({
    onTap: tap,
    onGesture: (event, _gesture, target) => {
      hideOpening();
      state = reduceEvent(state, { type: 'gesture', event, ...(target ? { target } : {}) });
    },
  });
  hud.back.onPress(() => {
    const prev = state;
    state = back(state);
    goToStation(prev);
  });

  const unsubscribe = motion.subscribe((active) => {
    state = { ...state, reducedMotion: active };
  });

  // Minimal test hook: readable state on #showing-root and a hit-area projector.
  const publish = (): void => {
    root.dataset.station = state.station;
    root.dataset.drawer = state.openDrawer ?? '';
    root.dataset.released = String(state.latchReleased);
    root.dataset.held = state.carry.carried?.kind ?? 'none';
    root.dataset.ticketLocation = ticketLocation(state);
    const light = ticketLight(state);
    root.dataset.ticketLight = light ? `${light.row},${light.column}` : '';
    root.dataset.reelSeated = String(state.reelSeated);
    root.dataset.switch = state.switchOn ? 'on' : 'off';
    root.dataset.motor = state.motor.phase;
    root.dataset.carriage = state.carriagePos.toFixed(1);
    root.dataset.collar = state.collarAngleDeg.toFixed(1);
    root.dataset.aligned = String(isAligned(alignmentError(state.carriagePos,night.track.alignedAt)));
    root.dataset.focused = String(isFocused(focusError(state.collarAngleDeg,night.focus.sharpAngleDeg)));
  };
  (window as unknown as { __lastShowing: unknown }).__lastShowing = {
    project: (id: string) => scene?.projectInteractable(id) ?? null,
    gliding: () => scene?.rig?.gliding ?? false,
    pick: (x: number, y: number) => picking?.pickAt(x, y) ?? null,
  };
  // Opening shot at the Door_Station.
  publish();
  sync();
  scene?.render();

  const loop = createGameLoop({
    onFrame(delta) {
      const previous = state;
      if (still) still.flush(tap);
      else picking?.flush();
      const afterInput = state;
      if (openingVisible) {
        openingElapsed += delta;
        if (openingElapsed >= OPENING_HIDE_S) hideOpening();
      }
      const r = step(state, delta);
      state = r.state;
      const drained = takeCues(state);
      state = drained.state;
      for (const event of drained.cues) {
        sound.cue(event.cue === 'door-knock' ? 'loop' : event.cue === 'glass-tap' ? 'latch' : 'film-touch');
      }
      if (!previous.latchReleased && state.latchReleased) sound.cue('latch');
      const inputChanged = previous !== afterInput;
      if (inputChanged || r.dirty || root.dataset.station !== state.station || state.motor.speed > 0) {
        scene?.applyState(state);
        still?.render(state);
        if (inputChanged || r.dirty || root.dataset.station !== state.station) {
          publish();
          hud.update({ station: state.station, carried: state.carry.carried });
        }
      }
      syncPrompt();
      const sceneDirty = scene?.update(delta) ?? false;
      return r.dirty || sceneDirty;
    },
    render: () => scene?.render(),
  });

  const onVisibility = (): void => {
    sound.visibilityChanged();
    if (document.hidden) {
      loop.pause();
      scene?.setVisible(false);
    } else {
      scene?.setVisible(true);
      loop.start();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', () => {
    document.removeEventListener('visibilitychange', onVisibility);
    unsubscribe();
    loop.pause();
  });

  if (!document.hidden) loop.start();
}
