// FrameScene adapter; the booth meshes live in booth-props.ts. `three` is loaded by dynamic import, so importing
// this module never touches WebGL (jsdom-safe).
import type * as ThreeNS from 'three';
import type { CameraPose, FrameId, SceneState } from '../types';
import { buildBoothProps, type BoothProps } from './booth-props';
import { createGlassReflection, type GlassReflection, type GlassTier } from './glass-reflection';
import { addSetWall } from './set-walls';
import { buildLobbyProps, type LobbyProps } from './lobby-props';
import { evidenceViewOffset, fitFov, resolveBoothParams, type FrameSceneApi } from './scene-state';

const KEY_LIGHT_BASE = 1.4;

type Three = typeof ThreeNS;

export class FrameScene implements FrameSceneApi {
  private T?: Three;
  private renderer: ThreeNS.WebGLRenderer | null = null;
  private scene?: ThreeNS.Scene;
  private camera?: ThreeNS.PerspectiveCamera;
  private props: BoothProps | undefined;
  private glass: GlassReflection | undefined;
  /** Reflection path; the quality monitor (task 3.11) switches this to 'low' before first booth use. */
  glassTier: GlassTier = 'standard';
  private lobby: LobbyProps | undefined;
  private keyLight: ThreeNS.DirectionalLight | undefined;
  private observer: ResizeObserver | undefined;
  private pose?: CameraPose;
  private disposed = false;
  /** Last frame shown; applying the same frame again re-assigns identical state. */
  onSceneryLoaded?: () => void;
  private sceneryLoaded = () => {
    this.draw();
    this.onSceneryLoaded?.();
  };

  /** Snapshot the visible evidence band into the editing strip. Read immediately after render. */
  photograph(target: HTMLCanvasElement): void {
    const canvas = this.canvas;
    const ctx = target.getContext('2d');
    if (!canvas || !ctx) return;
    const height = Math.min(canvas.height * .69, canvas.width * target.height / target.width);
    const width = height * target.width / target.height;
    ctx.drawImage(canvas, (canvas.width-width)/2, canvas.height*.05, width, height, 0, 0, target.width, target.height);
  }
  currentFrame: FrameId | null = null;
  private lastState: SceneState | undefined;
  get currentState(): SceneState | undefined { return this.lastState; }
  private canvas: HTMLCanvasElement | undefined;
  private contextLost = false;
  private paused = false;
  private viewport = { w: 0, h: 0 };
  private contextHandlers: { lost?: () => void; restored?: () => void } = {};
  private onLost = (e: Event): void => {
    e.preventDefault(); // allows the browser to restore the context
    this.contextLost = true;
    this.contextHandlers.lost?.();
  };
  private onRestored = (): void => {
    this.contextLost = false;
    // Re-upload: redraw masks and the glass texture from the last state, then notify.
    if (this.currentFrame && this.lastState) this.applyFrameState(this.currentFrame, this.lastState);
    this.contextHandlers.restored?.();
  };
  /** Registers callbacks for WebGL context loss and restoration (Requirement 19.6, 19.7). */
  setContextHandlers(handlers: { lost?: () => void; restored?: () => void }): void {
    this.contextHandlers = handlers;
  }

  async init(canvas: HTMLCanvasElement): Promise<boolean> {
    try {
      const T = await import('three');
      if (this.disposed) return false;
      const context = canvas.getContext('webgl2', { antialias: true });
      if (!context) return false;
      this.T = T;
      this.canvas = canvas;
      canvas.addEventListener('webglcontextlost', this.onLost);
      canvas.addEventListener('webglcontextrestored', this.onRestored);
      this.renderer = new T.WebGLRenderer({ canvas, context: context as WebGL2RenderingContext });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setClearColor(0x171112);
      this.scene = new T.Scene();
      this.scene.fog = new T.FogExp2(0x211c1d, 0.039);
      this.camera = new T.PerspectiveCamera(43, 1, 0.1, 35);
      this.build(T);

      const sizeTarget = canvas.parentElement ?? canvas;
      const resize = () => {
        const { clientWidth, clientHeight } = sizeTarget;
        if (!clientWidth || !clientHeight || !this.renderer || !this.camera) return;
        this.viewport = { w: clientWidth, h: clientHeight };
        this.renderer.setSize(clientWidth, clientHeight, false);
        this.camera.aspect = clientWidth / clientHeight;
        this.updateCamera();
        this.draw();
      };
      if (typeof ResizeObserver !== 'undefined') {
        this.observer = new ResizeObserver(resize);
        this.observer.observe(sizeTarget);
      }
      resize();
      return true;
    } catch {
      this.dispose();
      return false;
    }
  }

  setPose(pose: CameraPose): void {
    this.pose = pose;
    this.updateCamera();
    this.draw();
  }

  /** Assigns every booth parameter, then renders synchronously. */
  applyFrameState(frameId: FrameId, state: SceneState): void {
    this.currentFrame = frameId;
    this.lastState = state;
    if (!this.T || !this.scene) return;
    // Props for each case kind are built on first use; only the active kind is visible.
    if (state.kind === 'projection-booth') {
      if (!this.props) {
        this.glass = createGlassReflection(this.T, this.glassTier, this.renderer);
        this.props = this.addRoot(buildBoothProps(this.T, this.glass, this.sceneryLoaded));
        const activeGlass = this.glass;
        const wall = addSetWall(this.T, this.props.root, true, () => {
          if (this.disposed || this.glass !== activeGlass || !(wall.image instanceof HTMLImageElement)) return;
          this.glass.setBackdrop(wall.image);
          if (this.currentFrame && this.lastState) this.applyFrameState(this.currentFrame,this.lastState);
          this.sceneryLoaded();
        });
      }
      this.props.apply(resolveBoothParams(state));
    } else {
      if (!this.lobby) {
        this.lobby = this.addRoot(buildLobbyProps(this.T, this.sceneryLoaded));
        addSetWall(this.T, this.lobby.root, false, this.sceneryLoaded);
      }
      this.lobby.apply(state);
    }
    // Key light scales with the lobby reveal; booth and resting lobby frames use full intensity.
    if (this.keyLight) this.keyLight.intensity = KEY_LIGHT_BASE * (state.keyLight ?? 1);
    if (this.props) this.props.root.visible = state.kind === 'projection-booth';
    if (this.lobby) this.lobby.root.visible = state.kind === 'lobby-leak';
    this.draw();
  }

  /** Unmasked GPU string when the browser exposes it, else the plain renderer string. */
  rendererString(): string | null {
    const gl = this.renderer?.getContext();
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const value = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    return typeof value === 'string' ? value : null;
  }

  /** Switches quality tier: pixel ratio, shadows, and glass path. Same masks in both tiers. */
  setTier(tier: GlassTier): void {
    const changed = this.glassTier !== tier;
    this.glassTier = tier;
    if (this.renderer) {
      this.renderer.setPixelRatio(tier === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      if (tier === 'low') this.renderer.shadowMap.enabled = false;
    }
    if (!changed || !this.props || !this.scene) return;
    // Booth props hold the old glass texture; rebuild them with the new path and redraw the current frame.
    this.scene.remove(this.props.root);
    this.props.root.traverse((o) => {
      const m = o as ThreeNS.Mesh;
      m.geometry?.dispose();
      const mat = m.material as ThreeNS.Material | ThreeNS.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.glass?.dispose();
    this.glass = undefined;
    this.props = undefined;
    if (this.currentFrame && this.lastState) this.applyFrameState(this.currentFrame, this.lastState);
    else this.draw();
  }

  /** Re-renders the current frame (on visible, after rotation). The scene renders on demand, so there is no loop to restart. */
  redraw(): void {
    this.updateCamera();
    this.draw();
  }

  /** Stops rendering while the document is hidden; `setVisible(true)` re-renders the current frame. */
  setVisible(visible: boolean): void {
    this.paused = !visible;
    if (visible) this.redraw();
  }

  dispose(): void {
    this.disposed = true;
    this.canvas?.removeEventListener('webglcontextlost', this.onLost);
    this.canvas?.removeEventListener('webglcontextrestored', this.onRestored);
    this.observer?.disconnect();
    this.observer = undefined;
    this.scene?.traverse((o) => {
      const m = o as ThreeNS.Mesh;
      m.geometry?.dispose();
      const mat = m.material as ThreeNS.Material | ThreeNS.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.glass?.dispose();
    this.glass = undefined;
    this.renderer?.dispose();
    this.renderer = null;
    this.props = undefined;
    this.lobby = undefined;
  }

  private draw(): void {
    if (!this.contextLost && !this.paused && this.renderer && this.scene && this.camera) this.renderer.render(this.scene, this.camera);
  }

  private updateCamera(): void {
    const cam = this.camera;
    if (!cam) return;
    const pose = this.pose;
    if (pose) {
      cam.position.set(...pose.position);
      cam.fov = fitFov(pose, cam.aspect);
      cam.lookAt(...pose.target);
      const { w, h } = this.viewport;
      if (w > 0 && h > 0) {
        const v = evidenceViewOffset(pose, w, h);
        cam.setViewOffset(v.fullWidth, v.fullHeight, v.x, v.y, v.width, v.height);
      } else cam.clearViewOffset();
    } else {
      cam.position.set(0, 1.6, 4);
      cam.lookAt(0, 1, 0);
    }
    cam.updateProjectionMatrix();
  }

  private build(T: Three): void {
    const scene = this.scene!;
    scene.add(new T.HemisphereLight(0xd1d8d3, 0x382024, 0.85));
    const key = new T.DirectionalLight(0xffe0b0, KEY_LIGHT_BASE);
    key.position.set(2, 4, 3);
    scene.add(key);
    const amber = new T.PointLight(0xffb461, 24, 11);
    amber.position.set(-2.1, 2.7, -2.6);
    const blue = new T.PointLight(0x9bc5da, 10, 9);
    blue.position.set(2, 2.2, 1);
    scene.add(amber, blue);
    this.keyLight = key;
  }

  private addRoot<P extends { root: ThreeNS.Group }>(p: P): P {
    this.scene?.add(p.root);
    return p;
  }
}
