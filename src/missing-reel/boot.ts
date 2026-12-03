import { createBenchController, type BenchControllerState } from './controller/bench-controller';
import { LAUNCH_SET } from './cases/index';
import { createCaseRegistry } from './registry/case-registry';
import { createHistoryStore } from './registry/history-store';
import { FrameScene } from './scene/frame-scene';
import { TheatreSound } from '../services/sound';
import { createAnnouncer } from './ui/announcer';
import { createEntryView } from './ui/entry-view';
import { createFeedbackView } from './ui/feedback-view';
import { createHudView } from './ui/hud-view';
import { createIntroView } from './ui/intro-view';
import { createLeverView } from './ui/lever-view';
import { createStripView } from './ui/strip-view';
import { buildShareText } from './core/share-builder';
import { createResultView } from './ui/result-view';
import { createQualityMonitor, type QualityMonitor } from './scene/quality-monitor';
import { createReconstructionPlayer, prefersReducedMotion } from './scene/reconstruction-player';
import { createFallbackPresenter } from './ui/fallback-presenter';
import type { CameraPose, CaseDefinition, SceneState } from './types';

function region(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el;
}

/** Wires the controller, views and FrameScene for projection-booth. */
export function boot(): void {
  // Clock read once at session start; the case continues across midnight UTC.
  const sessionStartMs = Date.now();
  const registry = createCaseRegistry(LAUNCH_SET);
  const history = createHistoryStore();
  const session = registry.selectSession(window.location.search, sessionStartMs);
  const caseDef: CaseDefinition = session.caseDef;
  const playedBefore = history.hasSolved(caseDef.caseId);
  const sound = new TheatreSound();
  // Phase starts at 'entry': the controller ignores every move and pull until the session starts.
  const controller = createBenchController(caseDef, { phase: 'entry' });

  const announcer = createAnnouncer(region('reel-announcer'));
  const dock = region('reel-dock');
  dock.hidden = true;
  const photographs = new Map<string, HTMLCanvasElement>();
  const strip = createStripView(dock, controller, () => caseDef, announcer, photographs);
  const leverHost = document.createElement('div');
  leverHost.className = 'lever-slot';
  dock.appendChild(leverHost);
  const instruction = document.createElement('p');
  instruction.className = 'bench-instruction';
  const timeline = document.createElement('strong');
  timeline.textContent = 'Oldest → Newest';
  const direction = document.createElement('span');
  instruction.append(timeline,direction);
  dock.appendChild(instruction);
  const lever = createLeverView(leverHost, controller);
  const feedback = createFeedbackView(region('reel-feedback'), controller, () => caseDef);
  const hud = createHudView(region('reel-hud'), {
    title: caseDef.title,
    onToggleMute: () => sound.toggle(),
    onRetrySound: () => sound.enable(),
    cases: registry.launchSet.map((c) => ({ caseId: c.caseId, title: c.title })),
    onReview: (id) => { window.location.search = `?case=${encodeURIComponent(id)}`; },
    onPractice: () => { window.location.search = '?mode=practice'; },
  });
  const intro = createIntroView(region('reel-intro'));

  // Scene: three.js loads lazily; if WebGL is unavailable the game still plays on the strip alone.
  const scene = new FrameScene();
  let sceneReady = false;
  const stage = document.getElementById('scene-stage') ?? document.body;
  const previews = document.createElement('div');
  previews.className = 'scene-previews';
  previews.setAttribute('aria-hidden','true');
  previews.hidden = true;
  stage.append(previews);
  const stills = new Map<string, HTMLCanvasElement>();
  const fallbackHost = document.createElement('div');
  stage.appendChild(fallbackHost);
  const fallback = createFallbackPresenter(fallbackHost, caseDef);
  const showSelected = (s: BenchControllerState): void => {
    const state = caseDef.scenes[s.selected];
    if (!state) return;
    fallback.render(s.selected, state); // always kept current so a switch is instant
    if (!sceneReady) return;
    if (s.phase === 'playing' && !fallback.active && stills.has(s.selected)) {
      for (const [frame,photo] of stills) photo.classList.toggle('showing',frame === s.selected);
      previews.hidden = false;
    } else {
      previews.hidden = true;
      scene.applyFrameState(s.selected,state);
    }
  };

  // Quality monitor: sampled only while the reveal runs; a latch switches the scene to the low tier.
  let monitor: QualityMonitor | undefined;
  let sampling = false;
  let pumpQueued = false;
  const queuePump = (): void => {
    if (pumpQueued) return;
    pumpQueued = true;
    requestAnimationFrame(pump);
  };
  const pump = (ts: number): void => {
    pumpQueued = false;
    if (!sampling || document.hidden) return; // resumed by the visibilitychange handler
    monitor?.frame(ts);
    queuePump();
  };
  const setSampling = (on: boolean): void => {
    if (on === sampling || !monitor) return;
    sampling = on;
    if (on) {
      monitor.beginPeriod();
      queuePump();
    } else monitor.endPeriod();
  };

  const result = createResultView(region('reel-result'));
  const showResult = (): void =>
    result.show({
      title: caseDef.title,
      submittedCuts: controller.getState().submittedCuts,
      onContinue: () => {
        const other = registry.launchSet.find(c => c.caseId !== caseDef.caseId);
        if (other) window.location.search = '?case=' + encodeURIComponent(other.caseId);
      },
      shareText: () =>
        buildShareText({
          caseId: caseDef.caseId,
          cuts: controller.getState().submittedCuts,
          discoveryFound: controller.getState().discoveryFound,
        }),
    });
  // Reveal steps also feed the fallback so it stays current if the context is lost mid-reveal.
  const mirrored = {
    init: (c: HTMLCanvasElement) => scene.init(c),
    setPose: (p: CameraPose) => scene.setPose(p),
    dispose: () => scene.dispose(),
    applyFrameState: (f: string, st: SceneState) => {
      if (fallback.active) fallback.render(f, st);
      scene.applyFrameState(f, st);
    },
  };
  const player = createReconstructionPlayer({ scene: mirrored, reducedMotion: prefersReducedMotion() });
  let lastPhase = controller.getState().phase;
  const onPhase = (s: BenchControllerState): void => {
    if (s.phase === lastPhase) return;
    lastPhase = s.phase;
    setSampling(s.phase === 'revealing');
    if (s.phase === 'revealing') {
      const finish = (): void => {
        if (session.writesHistory) history.recordSolve(caseDef.caseId); // daily only
        controller.completeReveal();
        showResult();
      };
      previews.hidden = true;
      player.play(caseDef, finish);
    } else if (s.phase === 'playing') {
      result.hide();
    }
  };
  const seen = new Set<string>();
  let lastSelected: string | null = null;
  let lastMoves = controller.getState().history.length;
  const render = (s: BenchControllerState): void => {
    if (s.phase === 'playing') {
      if (lastSelected !== null && s.selected !== lastSelected) sound.cue('film-touch');
      if (s.history.length > lastMoves) sound.cue('splice');
    }
    lastMoves = s.history.length;
    if (s.phase === 'revealing' && lastPhase !== 'revealing') {
      sound.cue('projection-start');
      window.setTimeout(() => sound.cue('reveal'), 800);
    }
    onPhase(s);
    strip.render(s);
    lever.render(s);
    feedback.render(s);
    dock.hidden = s.phase !== 'playing';
    if (s.phase === 'playing') seen.add(s.selected);
    let hint: string;
    if (s.moveArmed) hint = 'Tap the slot where this photo belongs.';
    else if (s.history.length || s.submittedCuts) hint = 'When the story runs in order, tap Check order.';
    else if (seen.size > 1) hint = `Move ${caseDef.stamps[s.selected]!.spokenName} left or right to set its place in the story.`;
    else hint = caseDef.caseId === 'lobby-leak'
      ? 'Tap Comet. What changes on the lobby floor?'
      : 'Tap Lantern. What changes inside the glass case?';
    if (direction.textContent !== hint) direction.textContent = hint;
    instruction.hidden = !!s.feedback;
    hud.setHidden(s.phase === 'entry' || s.phase === 'intro');
    if (s.selected !== lastSelected && s.phase !== 'revealing') { lastSelected = s.selected; showSelected(s); }
  };
  controller.subscribe(render);
  render(controller.getState());

  // Capture one still per paint. A preview tap can now composite an existing image.
  const canvas = document.getElementById('webgl-canvas');
  let photoRequest = 0;
  const refreshPhotos = () => {
    cancelAnimationFrame(photoRequest);
    if (!(canvas instanceof HTMLCanvasElement)) return;
    const pending = caseDef.frameOrder.slice();
    const capture = () => {
      const current = controller.getState();
      if (!sceneReady || fallback.active || current.phase === 'revealing' || current.phase === 'solved') return;
      const frame = pending.shift();
      if (!frame) return;
      scene.applyFrameState(frame,caseDef.scenes[frame]!);
      const full = stills.get(frame) ?? document.createElement('canvas');
      const scale = Math.min(1, 1400 / Math.max(canvas.width,canvas.height));
      full.width = Math.max(1,Math.round(canvas.width*scale));
      full.height = Math.max(1,Math.round(canvas.height*scale));
      full.getContext('2d')?.drawImage(canvas,0,0,full.width,full.height);
      if (!stills.has(frame)) previews.append(full);
      stills.set(frame,full);
      const thumb = document.createElement('canvas');
      thumb.width = 240;
      thumb.height = 130;
      scene.photograph(thumb);
      photographs.set(frame,thumb);
      // Do not expose the capture camera or a stale frame during startup or rotation.
      scene.applyFrameState(current.selected,caseDef.scenes[current.selected]!);
      showSelected(current);
      strip.render(current);
      if (pending.length) photoRequest = requestAnimationFrame(capture);
    };
    photoRequest = requestAnimationFrame(capture);
  };
  scene.onSceneryLoaded = refreshPhotos;
  if (canvas instanceof HTMLCanvasElement) {
    scene.setContextHandlers({
      lost: () => {
        previews.hidden = true;
        fallback.activate();
        const current = controller.getState();
        if (current.phase === 'playing') showSelected(current);
        else if (scene.currentFrame && scene.currentState) fallback.render(scene.currentFrame,scene.currentState);
      },
      restored: () => {
        fallback.deactivate();
        refreshPhotos();
        monitor?.discontinuity();
      },
    });
    void scene.init(canvas).then((ok) => {
      if (!ok) {
        fallback.activate(); // WebGL unavailable at start
        showSelected(controller.getState());
        return;
      }
      sceneReady = true;
      monitor = createQualityMonitor({ onLow: () => scene.setTier('low'), rendererString: scene.rendererString() });
      scene.setPose(caseDef.camera);
      refreshPhotos();
      showSelected(controller.getState());
    });
  }

  document.addEventListener('visibilitychange', () => {
    sound.visibilityChanged();
    monitor?.discontinuity();
    // Hidden: freeze the reveal and the frame-time sampler. Visible: continue and re-render the current frame.
    if (document.hidden) {
      player.pause();
      scene.setVisible(false);
    } else {
      scene.setVisible(true);
      player.resume();
      if (sampling) queuePump();
    }
  });
  // Rotation: only the camera and viewport change. The controller owns Cut, selection, history and feedback,
  // so the views are not rebuilt; the scene just re-renders the current frame.
  window.addEventListener('orientationchange', () => scene.redraw());
  window.addEventListener('resize', () => { scene.redraw(); refreshPhotos(); });

  const entry = createEntryView(region('reel-entry'), {
    title: caseDef.title,
    async onEnter() {
      // Resumes the AudioContext inside the user gesture. On failure the HUD offers a retry; play continues.
      if (!(await sound.enable())) hud.setSoundFailed(true);
      entry.hide();
      controller.setPhase('intro');
      intro.show({
        title: caseDef.title,
        caseCount: registry.launchSet.length,
        played: playedBefore,
        showExample: (() => {
          try { return !localStorage.getItem('reel-ticket-example-seen'); }
          catch { return true; }
        })(),
        onStart() {
          try { localStorage.setItem('reel-ticket-example-seen','yes'); } catch { /* Storage is optional. */ }
          intro.hide();
          controller.newSession(caseDef, { phase: 'playing' });
          document.querySelector<HTMLButtonElement>('.frame-body')?.focus();
        },
      });
    },
  });
}
