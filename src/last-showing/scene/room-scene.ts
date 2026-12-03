// RoomScene adapter for The Last Showing, mirroring FrameScene. `three` is loaded by dynamic import,
// so importing this module never touches WebGL (jsdom-safe).
// Requirements 2.7, 18.10, 18.11, 18.12, 19.4.
import type * as ThreeNS from 'three';
import { createQualityMonitor, type QualityMonitor, type QualityTier } from '../../missing-reel/scene/quality-monitor';
import { REEL_ID, drawerReelAvailable, ticketLight, ticketLocation, ticketSlideProgress, TICKET_COUNTER_PLACE, TICKET_FLOOR_PLACE, type ControllerState } from '../core/room-controller';
import { alignmentError, blurAmount, focusError, isAligned, isFocused } from '../core/projector-math';
import { STATION_POSES } from '../core/stations';
import { NIGHT_ONE } from '../config/night-one';
import { buildProjector, METRES_PER_MM, TRACK_X0, type ProjectorProps } from '../props/projector';
import type { StationId } from '../types';
import { buildLightCounter, GLASS_Y, type LightCounterProps } from '../props/light-counter';
import { buildScenery, sceneryTexture, type Scenery } from '../props/scenery';
import { buildStreetDoor, DOOR_WIDTH, type StreetDoorProps } from '../props/street-door';
import { buildTicket, type TicketProps } from '../props/ticket';
import { buildArchive } from '../props/archive';
import { createCameraRig, type CameraRig } from './camera-rig';
import { createPicking, type DragTarget, type Picking, type PickingOptions } from './picking';

type Three = typeof ThreeNS;

export type RoomTier = QualityTier;

const DOOR_Z = -5.5;
const COUNTER_X = TICKET_COUNTER_PLACE.x;
const COUNTER_Z = TICKET_COUNTER_PLACE.z;
/**
 * Projector root: the Projector_Station camera (core/stations.ts) looks down -z from z = 0.5, so the
 * track sits about 3.9 m ahead, centred horizontally on the camera axis (track spans x -0.68..0.58 local).
 */
const PROJECTOR_ROOT_X = 1.35;
/** The projector is drawn 1.05x so every part stays legible at 320 px. */
export const PROJECTOR_SCALE = 1.05;
/**
 * Lifted 0.2 m so the sightline from the Projector_Station camera to the right half of the track
 * passes above the Light_Counter's Hit_Area (top about 1.07 m at z -2.4) instead of through it.
 */
const PROJECTOR_ROOT_Y = 0.2;
const PROJECTOR_ROOT_Z = STATION_POSES.projector.position[2] - 2.8;
/** Reel spin rate at full motor speed, rad/s. */
const REEL_SPIN_RAD_S = 6;

export interface RoomSceneOptions {
  /** Read on each camera glide. */
  reducedMotion?: () => boolean;
  /** Called when the session latches into the low tier. */
  onLow?: () => void;
}

export class RoomScene {
  private T?: Three;
  private renderer: ThreeNS.WebGLRenderer | null = null;
  private scene?: ThreeNS.Scene;
  private camera?: ThreeNS.PerspectiveCamera;
  private canvas?: HTMLCanvasElement;
  private observer?: ResizeObserver | undefined;
  private windowResize?: () => void;
  private scenery?: Scenery | undefined;
  private door?: StreetDoorProps | undefined;
  private ticket?: TicketProps | undefined;
  private counter?: LightCounterProps | undefined;
  private projector?: ProjectorProps | undefined;
  private reelPickup?: ThreeNS.Group | undefined;
  private archive?: ReturnType<typeof buildArchive>;
  private trackingMotion = false;
  private reelAngle = 0;
  private projectorApproach?: ThreeNS.Mesh;
  private usher?: ThreeNS.Group;
  private usherTime = 0;
  private pickingInstance?: Picking | undefined;
  private lastState?: ControllerState;
  private disposed = false;
  private contextLost = false;
  private paused = false;
  private dirty = true;
  private hitDebug = false;
  private contextHandlers: { lost?: () => void; restored?: () => void } = {};
  private _rig?: CameraRig | undefined;
  private _monitor?: QualityMonitor;
  private _tier: RoomTier = 'standard';
  private readonly options: RoomSceneOptions;

  constructor(options: RoomSceneOptions = {}) {
    this.options = options;
  }

  get tier(): RoomTier {
    return this._tier;
  }
  /** Camera rig; undefined until `init` succeeds. */
  get rig(): CameraRig | undefined {
    return this._rig;
  }
  /** Frame-time monitor; wrap glides, drags and the ending in begin/endPeriod. */
  get monitor(): QualityMonitor | undefined {
    return this._monitor;
  }
  get currentState(): ControllerState | undefined {
    return this.lastState;
  }

  private onLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.contextHandlers.lost?.();
  };
  private onRestored = (): void => {
    this.contextLost = false;
    this._monitor?.discontinuity();
    this.dirty = true;
    if (this.lastState) this.applyState(this.lastState);
    this.render();
    this.contextHandlers.restored?.();
  };
  /** Registers callbacks for WebGL context loss and restoration. */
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
      this.renderer.setClearColor(0x171112);
      this.renderer.shadowMap.enabled = false;
      this.applyPixelRatio();
      this.scene = new T.Scene();
      const probe = sceneryTexture(T, 'baked/reflection.jpg', () => { this.dirty = true; });
      probe.mapping = T.EquirectangularReflectionMapping;
      this.scene.environment = probe;
      this.scene.environmentIntensity = .8;
      this.scene.fog = new T.FogExp2(0x211c1d, 0.03);
      this.camera = new T.PerspectiveCamera(50, 1, 0.1, 40);
      this.build(T);
      const finishes = new Map<string, ThreeNS.Texture>();
      this.scene.traverse(object => {
        const material = (object as ThreeNS.Mesh).material;
        if (!(material instanceof T.MeshStandardMaterial) || !['wood','enamel','brass'].includes(material.name)) return;
        let texture = finishes.get(material.name);
        if (!texture) {
          texture = sceneryTexture(T, 'baked/' + material.name + '.jpg', () => { this.dirty = true; });
          finishes.set(material.name, texture);
        }
        material.map = texture;
        material.bumpMap = texture;
        material.bumpScale = material.name === 'wood' ? .002 : .0009;
      });

      const sizeTarget = canvas.parentElement ?? canvas;
      const resize = (): void => {
        const { clientWidth, clientHeight } = sizeTarget;
        if (!clientWidth || !clientHeight || !this.renderer || !this._rig) return;
        this.applyPixelRatio();
        this.renderer.setSize(clientWidth, clientHeight, false);
        this._rig.resize(clientWidth / clientHeight);
        this._rig.update(0);
        this.dirty = true;
        this.render();
      };
      if (typeof ResizeObserver !== 'undefined') {
        this.observer = new ResizeObserver(resize);
        this.observer.observe(sizeTarget);
      } else {
        this.windowResize = resize;
        window.addEventListener("resize", resize);
      }
      resize();

      this._monitor = createQualityMonitor({
        rendererString: this.rendererString(),
        onLow: () => {
          this.setTier('low');
          this.options.onLow?.();
        },
      });
      if (this._monitor.tier === 'low') this.setTier('low');
      return true;
    } catch {
      this.dispose();
      return false;
    }
  }

  /** Creates the picking wiring over this scene's Hit_Areas and camera. */
  createPicking(handlers: Pick<PickingOptions, 'onTap' | 'onGesture'>): Picking | undefined {
    if (!this.T || !this.canvas || !this.camera) return undefined;
    this.pickingInstance?.dispose();
    this.pickingInstance = createPicking({
      T: this.T,
      canvas: this.canvas,
      getCamera: () => this.camera!,
      getRoots: () => this.hitRoots(),
      dragValue: (target, x, y) => this.dragValue(target, x, y),
      ...handlers,
    });
    this.pickingInstance.setHitDebug(this.hitDebug);
    return this.pickingInstance;
  }

  /** Roots searched for Hit_Area meshes (userData.hitArea). */
  hitRoots(): ThreeNS.Object3D[] {
    const roots: ThreeNS.Object3D[] = [];
    if (this.door) roots.push(this.door.root);
    if (this.ticket?.hitArea.userData.hitArea) roots.push(this.ticket.group);
    if (this.counter) roots.push(this.counter.root);
    if (this.projector) roots.push(this.projector.root);
    if (this.archive) roots.push(this.archive.root);
    return roots;
  }

  /** Test hook support: client-space centre of an Interactable's Hit_Area, or null when off screen. */
  projectInteractable(id: string): { x: number; y: number } | null {
    if (!this.T || !this.canvas || !this.camera) return null;
    const T = this.T;
    this.camera.updateMatrixWorld();
    const box = new T.Box3();
    let found = false;
    for (const root of this.hitRoots()) {
      root.updateWorldMatrix(true, true);
      root.traverse((o) => {
        if (o.userData?.hitArea === true && (o.userData.interactableId ?? o.userData.interactable) === id) {
          box.expandByObject(o);
          found = true;
        }
      });
    }
    if (!found) return null;
    const v = box.getCenter(new T.Vector3()).project(this.camera);
    const r = this.canvas.getBoundingClientRect();
    if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) return null;
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  /**
   * Drag value for a part under the pointer: carriage → pointer projected onto the track axis in track
   * millimetres; collar → pointer angle around the collar in degrees, clockwise from up.
   */
  private dragValue(target: DragTarget, clientX: number, clientY: number): number | null {
    const T = this.T;
    const projector = this.projector;
    if (!T || !this.canvas || !this.camera || !projector) return null;
    const r = this.canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.camera.updateMatrixWorld();
    projector.root.updateWorldMatrix(true, true);
    if (target === 'carriage') {
      const ndc = new T.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      const ray = new T.Raycaster();
      ray.setFromCamera(ndc, this.camera);
      const plane = new T.Plane(new T.Vector3(0, 0, 1), -projector.root.position.z);
      const hit = ray.ray.intersectPlane(plane, new T.Vector3());
      if (!hit) return null;
      const localX = (hit.x - projector.root.position.x) / PROJECTOR_SCALE;
      return NIGHT_ONE.track.min + (localX - TRACK_X0) / METRES_PER_MM;
    }
    const c = projector.collarPivot.getWorldPosition(new T.Vector3()).project(this.camera);
    const cx = r.left + ((c.x + 1) / 2) * r.width;
    const cy = r.top + ((1 - c.y) / 2) * r.height;
    return (Math.atan2(clientX - cx, cy - clientY) * 180) / Math.PI;
  }
  /** `?debug=hit`: show Hit_Area wireframes. */
  setHitDebug(on: boolean): void {
    this.hitDebug = on;
    this.door?.setHitDebug(on);
    this.projector?.setHitDebug(on);
    this.pickingInstance?.setHitDebug(on);
    this.dirty = true;
  }

  goTo(station: StationId): void {
    this._rig?.goTo(station);
    this.dirty = true;
  }

  /** Advances the camera rig; returns true when a render is needed. */
  update(delta: number): boolean {
    const speed = this.lastState?.motor.speed ?? 0;
    if (speed > 0 && delta > 0) {
      this.reelAngle = (this.reelAngle + speed * REEL_SPIN_RAD_S * delta) % (Math.PI * 2);
      this.dirty = true;
    }
    if (this.usher && this.lastState?.latchReleased && this.usherTime < 2.2) {
      this.usherTime = Math.min(2.2,this.usherTime+delta);
      const t = this.usherTime / 2.2;
      this.usher.visible = t < 1;
      this.usher.position.x = -.21 + .48*t;
      this.usher.position.y = -.17 + .014*Math.sin(t*Math.PI*6);
      this.dirty = true;
    }
    if (this.archive) {
      const target = this.lastState?.ticketLightSeen ? -.26 : .363;
      const lock = this.archive.lock;
      if (Math.abs(target-lock.position.z) > .001) {
        lock.position.z += (target-lock.position.z)*(1-Math.exp(-8*delta));
        this.dirty = true;
      }
    }
    for (const [id, drawer] of this.archive?.drawers ?? []) {
      const target = id === this.lastState?.openDrawer ? 0.60 : 0.23;
      if (Math.abs(target - drawer.position.z) < 0.001) continue;
      drawer.position.z += (target - drawer.position.z) * (1 - Math.exp(-12 * delta));
      this.dirty = true;
    }
    const moving = Boolean(this._rig?.gliding || speed > 0);
    if (moving && !this.trackingMotion) this.monitor?.beginPeriod();
    if (!moving && this.trackingMotion) this.monitor?.endPeriod();
    this.trackingMotion = moving;
    if (moving) this.monitor?.frame(performance.now());
    const changed = this._rig ? this._rig.update(delta) : false;
    return changed || this.dirty;
  }

  /** Assigns every prop parameter from the controller state. Marks the frame dirty; call `render` to draw. */
  applyState(state: ControllerState): void {
    this.lastState = state;
    this.dirty = true;
    if (!this.T || !this.scene) return;
    this.ensureCounter();

    this.door?.apply({
      doorAngle: state.door.angle,
      pushBarTravel: state.pushBar.position,
      latchOpen: state.latchReleased,
    });

    const light = ticketLight(state);
    this.counter?.setTicketLight(light ? { row: light.row, column: light.column } : null);

    const t = this.ticket;
    if (t) {
      const loc = ticketLocation(state);
      t.group.visible = loc === 'floor' || loc === 'counter';
      t.hitArea.userData.hitArea = t.group.visible;
      t.group.scale.setScalar(loc === 'floor' ? 3.5 : 1.25);
      t.group.rotation.order = 'YXZ';
      if (loc === 'floor') {
        // Slides from the Door_Gap (free edge of the leaf) to its place on the floor.
        const p = ticketSlideProgress(state);
        const gapX = DOOR_WIDTH / 2;
        t.group.position.set(
          gapX + (TICKET_FLOOR_PLACE.x - gapX) * p,
          TICKET_FLOOR_PLACE.y,
          DOOR_Z + 0.1 + (TICKET_FLOOR_PLACE.z - (DOOR_Z + 0.1)) * p,
        );
        t.group.rotation.set(-Math.PI / 2, 0, 0);
      } else if (loc === 'counter') {
        t.group.position.set(COUNTER_X, GLASS_Y + 0.004, COUNTER_Z + .16);
        // Clipped corner starts at corner 1 (back-right); each step turns the ticket clockwise from above.
        t.group.rotation.set(-Math.PI / 2, -(state.ticketCorner - 1) * (Math.PI / 2), 0);
      } else if (loc === 'hand') {
        // Held low and in front of the current view.
        const pose = this._rig?.pose;
        const px = pose ? pose.position[0] : 0;
        const pz = pose ? pose.position[2] : 0;
        t.group.position.set(px + 0.12, 1.15, pz - 0.6);
        t.group.rotation.set(-0.5, 0, 0);
      }
    }
    // Only the Spindle (the landmark that glides to this station) is tappable from afar; the other
    // projector parts sit in front of the street door and must not steal its taps.
    if (this.projector) {
      // The wall target and its backing panel would hide the street door from the other stations.
      if (this.projectorApproach) this.projectorApproach.userData.hitArea = state.station !== 'projector';
      this.projector.realDoorframe.visible = state.station === 'projector';
      for (const [id, mesh] of Object.entries(this.projector.hitAreas)) {
        mesh.userData.hitArea = state.station === 'projector' || id === 'spindle';
      }
    }
    const fErr = focusError(state.collarAngleDeg, state.nightConfig.focus.sharpAngleDeg);
    this.projector?.apply({
      motorSpeed: state.motor.speed,
      reelAngle: this.reelAngle,
      switchOn: state.switchOn,
      carriagePos: state.carriagePos,
      collarAngleDeg: state.collarAngleDeg,
      reelSeated: state.reelSeated,
      aligned: isAligned(
        alignmentError(state.carriagePos, state.nightConfig.track.alignedAt),
        state.nightConfig.track.toleranceMm,
      ),
      focused: isFocused(fErr, state.nightConfig.focus.toleranceDeg),
      blurAmount: blurAmount(fErr),
    });
    if (this.reelPickup) {
      this.reelPickup.visible = drawerReelAvailable(state);
      this.reelPickup.getObjectByName('reel-hit')!.userData.hitArea = this.reelPickup.visible;
    }
    // Counter lamp stays lit; brightness reserved for hint pulses.
    this.counter?.setLampLevel(1);
  }

  /** Unmasked GPU string when the browser exposes it, else the plain renderer string. */
  rendererString(): string | null {
    const gl = this.renderer?.getContext();
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const value = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    return typeof value === 'string' ? value : null;
  }

  /** `low` removes shadow maps and caps the pixel ratio at 1.0; `standard` caps it at 1.5. */
  setTier(tier: RoomTier): void {
    this._tier = tier;
    if (this.renderer) {
      this.applyPixelRatio();
      if (tier === 'low') {
        this.renderer.shadowMap.enabled = false;
        this.scene?.traverse((o) => {
          const light = o as ThreeNS.Light;
          if (light.isLight && light.castShadow) light.castShadow = false;
          const mat = (o as ThreeNS.Mesh).material as ThreeNS.Material | ThreeNS.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((m) => (m.needsUpdate = true));
          else if (mat) mat.needsUpdate = true;
        });
      }
    }
    this.dirty = true;
    this.render();
  }

  /** Renders when the context is live and the page visible. Clears the dirty flag. */
  render(): void {
    if (this.contextLost || this.paused || !this.renderer || !this.scene || !this.camera) return;
    this._rig?.update(0);
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
  }

  /** Stops rendering while the document is hidden; `setVisible(true)` re-renders. */
  setVisible(visible: boolean): void {
    this.paused = !visible;
    this._monitor?.discontinuity();
    if (visible) {
      this.dirty = true;
      this.render();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.canvas?.removeEventListener('webglcontextlost', this.onLost);
    this.canvas?.removeEventListener('webglcontextrestored', this.onRestored);
    if (this.windowResize) window.removeEventListener("resize",this.windowResize);
    this.observer?.disconnect();
    this.observer = undefined;
    this.pickingInstance?.dispose();
    this.pickingInstance = undefined;
    this.scenery?.dispose();
    this.door?.dispose();
    this.ticket?.dispose();
    this.counter?.dispose();
    this.projector?.dispose();
    this.scenery = undefined;
    this.projector = undefined;
    this.reelPickup = undefined;

    this.door = undefined;
    this.ticket = undefined;
    this.counter = undefined;
    this.scene?.traverse((o) => {
      const m = o as ThreeNS.Mesh;
      m.geometry?.dispose();
      const mat = m.material as ThreeNS.Material | ThreeNS.Material[] | undefined;
      const mats = Array.isArray(mat) ? mat : mat ? [mat] : [];
      for (const x of mats) {
        const map = (x as ThreeNS.MeshStandardMaterial).map;
        map?.dispose();
        x.dispose();
      }
    });
    this.scene?.environment?.dispose();
    this.renderer?.dispose();
    this.renderer = null;
    this._rig = undefined;
  }

  private applyPixelRatio(): void {
    const cap = this._tier === 'low' ? 1 : 1.5;
    if (!this.renderer || !this.canvas) return;
    const area = Math.max(1,this.canvas.clientWidth * this.canvas.clientHeight);
    const budget = this._tier === 'low' ? 850_000 : 2_000_000;
    const ratio = Math.min(window.devicePixelRatio || 1,cap,Math.sqrt(budget/area));
    if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio);
  }

  private build(T: Three): void {
    const scene = this.scene!;
    const camera = this.camera!;
    const redraw = (): void => {
      this.dirty = true;
      this.render();
    };

    scene.add(new T.HemisphereLight(0xc3d7e2, 0x38252c, 0.85));
    const key = new T.DirectionalLight(0xffdfae, 1.65);
    key.position.set(-3, 4, 1);
    scene.add(key);
    const warm = new T.PointLight(0xffb461, 14, 12);
    warm.position.set(0, 2.85, -.9);
    scene.add(warm);
    const streetBounce = new T.DirectionalLight(0x9ad4e4, 1.45);
    streetBounce.position.set(2, 2, -5);
    scene.add(streetBounce);

    // Room shell sized to enclose the door at z = -5.5 and the camera at z = 3.5.
    this.scenery = buildScenery(T, { redraw, backZ: -5.7, frontZ: 4.2 });
    scene.add(this.scenery.group);

    // Hinge at the left edge of the leaf, so the leaf is centred on x = 0.
    this.door = buildStreetDoor(T);
    this.door.root.position.set(-DOOR_WIDTH / 2, 0, DOOR_Z);
    scene.add(this.door.root);

    const config = this.lastState?.nightConfig;
    if (config) {
      this.counter = buildLightCounter(T, config);
      this.counter.root.position.set(COUNTER_X, 0, COUNTER_Z);
      scene.add(this.counter.root);
      this.archive = buildArchive(config);
      scene.add(this.archive.root);
      this.buildReelPickup(T, this.archive.drawers.get(config.reelDrawer)!);
    }

    this.projector = buildProjector(T, config?.track);
    this.projector.root.position.set(PROJECTOR_ROOT_X, PROJECTOR_ROOT_Y, PROJECTOR_ROOT_Z);
    this.projector.root.scale.setScalar(PROJECTOR_SCALE);
    // The whole machine is a destination. Up close, each mechanism has its own target.
    const approach = new T.Mesh(new T.BoxGeometry(1.62,.71,.28),new T.MeshBasicMaterial({visible:false}));
    approach.position.set(-.13,1.12,-.16);
    approach.userData.interactableId = 'projectorBody';
    this.projector.root.add(approach);
    this.projectorApproach = approach;
    const usher = new T.Group();
    const shadow = new T.MeshBasicMaterial({color:0x201d21});
    const coat = new T.Mesh(new T.CylinderGeometry(.062,.092,.27,12),shadow);
    const head = new T.Mesh(new T.SphereGeometry(.046,12,10),shadow);
    head.position.y = .185;
    const cap = new T.Mesh(new T.CylinderGeometry(.054,.057,.025,14),shadow);
    cap.position.set(0,.213,.008);
    usher.add(coat,head,cap);
    usher.position.z = .081;
    usher.visible = false;
    this.projector.realDoorframe.add(usher);
    this.usher = usher;
    this.projector.setHitDebug(this.hitDebug);
    scene.add(this.projector.root);

    this.ticket = buildTicket(T, redraw);
    this.ticket.group.visible = false;
    scene.add(this.ticket.group);

    this._rig = createCameraRig({
      camera,
      aspect: 1,
      ...(this.options.reducedMotion ? { reducedMotion: this.options.reducedMotion } : {}),
    });
    this._rig.update(0);
  }

  private buildReelPickup(T: Three, drawer: ThreeNS.Group): void {
    const reel = new T.Group();
    reel.position.set(0, 0.18, 0.08);
    reel.rotation.x = 0.84;
    const metal = new T.MeshStandardMaterial({ color: 0xc8b798, roughness: 0.33, metalness: 0.45 });
    const film = new T.MeshStandardMaterial({ color: 0x282126, roughness: 0.58 });
    const disc = new T.Mesh(new T.CylinderGeometry(.135,.135,.034,32),metal);
    reel.add(disc);
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5;
      const hole = new T.Mesh(new T.CylinderGeometry(.029,.029,.008,16),film);
      hole.position.set(.082*Math.sin(angle),.017,.082*Math.cos(angle));
      reel.add(hole);
    }
    const hit = new T.Mesh(new T.BoxGeometry(.28,.10,.25), new T.MeshBasicMaterial({visible:false}));
    hit.name = 'reel-hit';
    hit.userData.interactableId = REEL_ID;
    reel.add(hit);
    drawer.add(reel);
    this.reelPickup = reel;
  }
  /** Builds the counter once the Night_Config is known, if it was not available at init. */
  private ensureCounter(): void {
    if (this.counter || !this.T || !this.scene || !this.lastState) return;
    const config = this.lastState.nightConfig;
    this.counter = buildLightCounter(this.T, config);
    this.counter.root.position.set(COUNTER_X, 0, COUNTER_Z);
    this.scene.add(this.counter.root);

  }

  /** Supplies the Night_Config before `init`, so the counter legends can be drawn at build time. */
  prime(state: ControllerState): void {
    this.lastState = state;
  }
}
