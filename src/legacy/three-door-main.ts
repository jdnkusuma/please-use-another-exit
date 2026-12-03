import { TheatreSound } from '../services/sound';
import { RunStateManager } from '../controller/run-state';
import type { DoorId } from '../engine/types';
import { HTMLRenderer } from '../renderer/html';
import type { WebGLRenderer } from '../renderer/webgl';
import { nightShift } from '../rooms/night-shift';

const shiftStart = Date.now();
const rooms = nightShift(shiftStart);
const manager = new RunStateManager();
const summary = new HTMLRenderer();
const stage = document.querySelector<HTMLElement>('#scene-stage')!;
const layout = document.querySelector<HTMLElement>('#game-layout')!;
const ui = document.querySelector<HTMLElement>('#game-ui')!;
const camera = document.querySelector<HTMLButtonElement>('#camera-toggle')!;
const chapter = document.querySelector<HTMLElement>('#chapter')!;
const audio = new TheatreSound();
const curtain = document.querySelector<HTMLElement>('#curtain')!;
const soundButton = document.querySelector<HTMLButtonElement>('#sound')!;
const expand = document.querySelector<HTMLButtonElement>('#expand')!;
let started = false;
let soundAvailable = false;
layout.inert = true;
document.querySelector<HTMLButtonElement>('#begin')!.addEventListener('click', async () => {
  started = true;
  curtain.hidden = true;
  layout.inert = false;
  targets[0]?.focus({preventScroll:true});
  soundAvailable = await audio.enable();
  soundButton.textContent = soundAvailable ? 'Mute' : 'Enable sound';
});
soundButton.addEventListener('click', async () => {
  if (!soundAvailable) {
    soundAvailable = await audio.enable();
    soundButton.textContent = soundAvailable ? 'Mute' : 'Sound unavailable';
    return;
  }
  soundButton.textContent = audio.toggle() ? 'Sound on' : 'Mute';
});
document.addEventListener('visibilitychange', () => audio.visibilityChanged());
expand.hidden = !document.fullscreenEnabled;
expand.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { expand.hidden = true; }
});
document.addEventListener('fullscreenchange', () => {
  expand.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
});
const targets = Array.from(stage.querySelectorAll<HTMLButtonElement>('[data-exit]'));
let scene: WebGLRenderer | undefined;
let recording = false;

let lastRoom = '';
let transitionTimer: ReturnType<typeof setTimeout> | undefined;
const dateLabel = new Date(shiftStart).toISOString().slice(0, 10);
document.querySelector<HTMLElement>('#shift-date')!.textContent = 'Night shift · ' + dateLabel + ' UTC';

function enter(door: DoorId): void {
  const state = manager.getState();
  if (!started || state.phase.kind !== 'clue-inspect') return;
  audio.cue('latch');
  manager.selectDoor(door);
  manager.confirmDoor(rooms[state.roomIndex]!);
}

function render(): void {
  const state = manager.getState();
  // selectDoor and confirmDoor are one gesture in the room view.
  if (state.phase.kind === 'confirm') return;
  const finished = state.phase.kind === 'run-summary';
  layout.classList.toggle('is-summary', finished);
  if (finished) {
    lastRoom = '';
    audio.cue('escape');
    summary.render(state, rooms, manager);
    return;
  }

  const room = rooms[state.roomIndex]!;
  if (lastRoom !== room.id) {
    recording = false;
    audio.room(state.roomIndex);
    lastRoom = room.id;
  }
  const loops = state.loopCounts[room.id] ?? 0;
  const changing = state.phase.kind === 'transitioning';
  stage.dataset.theme = room.theme;
  scene?.setRoom(room, loops);
  const plates = recording && room.recording ? room.recording : room.plates;
  targets.forEach((button, i) => {
    const label = button.dataset.exit;
    button.disabled = changing;
    button.textContent = plates[i]!;
    button.setAttribute('aria-label', `Open door ${label}, marked ${plates[i]}`);
  });
  camera.hidden = !scene && !room.recording;
  camera.disabled = changing;
  camera.textContent = recording ? 'Return to room' : room.recording ? 'Play archived feed' : 'Switch camera';
  camera.setAttribute('aria-pressed', String(recording));
  stage.classList.toggle('is-security-camera', recording);
  ui.innerHTML = '<p class="subtitle"></p><p class="readout"></p><p class="feedback" role="status"></p>';
  chapter.textContent = `${state.roomIndex + 1} / ${rooms.length}　${room.title}`;
  ui.querySelector('.subtitle')!.textContent = room.clues[0]!.content;
  ui.querySelector('.readout')!.textContent = `${room.notice} · ${room.readout} · ${plates.join(' / ')}`;
  const feedback = ui.querySelector('.feedback')!;
  if (loops) feedback.textContent = 'You have been on this floor before.';
  if (state.phase.kind === 'transitioning' && transitionTimer === undefined) {
    const { door, outcome } = state.phase;
    audio.cue(outcome === 'wrong' ? 'loop' : 'advance');
    scene?.playDoorTransition(door, outcome);
    feedback.textContent = outcome === 'wrong' ? 'The corridor brings you back.' : 'The latch releases.';
    transitionTimer = setTimeout(() => {
      transitionTimer = undefined;
      manager.completeTransition(rooms);
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 950);
  } else if (!changing) {
    scene?.resetDoors();
  }
}

targets.forEach(button => button.addEventListener('click', () => enter(button.dataset.exit as DoorId)));
camera.addEventListener('click', () => {
  audio.cue('tape');
  recording = scene?.toggleCamera() ?? !recording;
  render();
});
ui.addEventListener('click', event => {
  if (event.target instanceof Element && event.target.closest('[data-action="play-again"]')) manager.resetRun();
});
document.addEventListener('keydown', event => {
  if (!started || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target instanceof HTMLTextAreaElement) return;
  if (/^[abc]$/i.test(event.key)) enter(event.key.toUpperCase() as DoorId);
});

manager.subscribe(render);
render();

const canvas = document.querySelector<HTMLCanvasElement>('#webgl-canvas')!;
void import('../renderer/webgl').then(({ WebGLRenderer }) => {
  const candidate = new WebGLRenderer();
  candidate.onProjectDoor = (i, corners) => {
    const button = targets[i]!;
    button.style.setProperty('--outline', 'polygon(' + corners.map(p => `${p.x}% ${p.y}%`).join(',') + ')');
  };
  if (!candidate.init(canvas)) return;
  scene = candidate;
  stage.classList.add('has-webgl');
  render();
  canvas.addEventListener('webglcontextlost', () => {
    scene?.dispose();
    scene = undefined;
    recording = false;
    stage.classList.remove('has-webgl');
    render();
  }, { once: true });
}).catch(() => { /* The spatial HTML doors are already playable. */ });
