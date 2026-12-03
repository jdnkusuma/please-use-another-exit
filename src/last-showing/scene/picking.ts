// Three.js raycaster wiring for the Picker. `three` is passed in, never imported,
// so this module loads in jsdom. Pure logic lives in core/picker.ts and core/gesture.ts.
import type * as ThreeNS from 'three';
import { nearestHit, type Hit } from '../core/picker';
import { INITIAL_GESTURE, foldGestures } from '../core/gesture';
import type { GestureEvent, GestureState } from '../types';

type Three = typeof ThreeNS;

/** Pointer travel (CSS px) beyond which a press is a drag, not a tap. */
export const TAP_SLOP_PX = 10;

export interface PickingOptions {
  T: Three;
  canvas: HTMLCanvasElement;
  getCamera: () => ThreeNS.Camera;
  /** Roots searched for Hit_Area meshes (userData.hitArea / interactableId). */
  getRoots: () => readonly ThreeNS.Object3D[];
  /** Called once per resolved tap on an Interactable. Empty taps never call it. */
  onTap: (interactableId: string) => void;
  /** Called for each buffered gesture event, in arrival order, during flush(). */
  onGesture?: (event: GestureEvent, state: GestureState, target?: DragTarget) => void;
  /**
   * Maps a pointer position (client px) to the drag value for a part: track units for the
   * carriage, pointer angle in degrees for the collar. When absent, events carry canvas px.
   */
  dragValue?: (target: DragTarget, clientX: number, clientY: number) => number | null;
}
export type DragTarget = 'carriage' | 'collar';
/** Drag target for the Hit_Area id under the pointer on down. */
export function dragTargetOf(id: string | null): DragTarget | undefined {
  if (id === 'carriage') return 'carriage';
  if (id === 'collar' || id === 'collarLeft' || id === 'collarRight') return 'collar';
  return undefined;
}

export interface Picking {
  /** Raycast at client coordinates; returns the nearest Interactable id or null. */
  pickAt(clientX: number, clientY: number): string | null;
  /** Process events buffered since the last frame, in arrival order. Call once per frame. */
  flush(): void;
  readonly gesture: GestureState;
  /** `?debug=hit`: show Hit_Area wireframes. */
  setHitDebug(on: boolean): void;
  dispose(): void;
}

export function hitDebugRequested(search: string): boolean {
  return new URLSearchParams(search).get('debug') === 'hit';
}

function interactableIdOf(obj: ThreeNS.Object3D | null): string | null {
  for (let o: ThreeNS.Object3D | null = obj; o; o = o.parent) {
    const id = o.userData?.interactableId ?? o.userData?.interactable;
    if (typeof id === 'string') return id;
  }
  return null;
}

export function createPicking(opts: PickingOptions): Picking {
  const { T, canvas } = opts;
  const raycaster = new T.Raycaster();
  const ndc = new T.Vector2();
  let gesture = INITIAL_GESTURE;
  let buffer: { ev: GestureEvent; target?: DragTarget }[] = [];
  const dragOf = new Map<number, DragTarget>();
  const downAt = new Map<number, { x: number; y: number; moved: boolean }>();
  const pendingTaps: { x: number; y: number }[] = [];
  const debugMeshes = new Set<ThreeNS.Mesh>();
  let debugOn = false;

  const collectHitAreas = (): ThreeNS.Object3D[] => {
    const out: ThreeNS.Object3D[] = [];
    for (const root of opts.getRoots()) {
      root.traverse((o) => {
        if (o.userData?.hitArea === true) out.push(o);
      });
    }
    return out;
  };

  const pickAt = (clientX: number, clientY: number): string | null => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const camera = opts.getCamera();
    // Use this frame's camera matrices, including mid-glide.
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, camera);
    const intersections = raycaster.intersectObjects(collectHitAreas(), false);
    const hits: Hit[] = [];
    for (const i of intersections) {
      const id = interactableIdOf(i.object);
      if (id !== null) hits.push({ id, distance: i.distance });
    }
    return nearestHit(hits)?.id ?? null;
  };

  const local = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const endTarget = (pointerId: number): { target?: DragTarget } => {
    const target = dragOf.get(pointerId);
    dragOf.delete(pointerId);
    return target ? { target } : {};
  };
  const onDown = (e: PointerEvent) => {
    const p = local(e);
    downAt.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: false });
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* not capturable */ }
    const target = opts.dragValue ? dragTargetOf(pickAt(e.clientX, e.clientY)) : undefined;
    let x = p.x;
    let y = p.y;
    if (target) {
      dragOf.set(e.pointerId, target);
      x = opts.dragValue!(target, e.clientX, e.clientY) ?? p.x;
    }
    buffer.push({ ev: { type: 'down', pointerId: e.pointerId, x, y, t: e.timeStamp }, ...(target ? { target } : {}) });
  };
  const onMove = (e: PointerEvent) => {
    const d = downAt.get(e.pointerId);
    if (!d) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_SLOP_PX) d.moved = true;
    const p = local(e);
    const target = dragOf.get(e.pointerId);
    const x = target ? (opts.dragValue!(target, e.clientX, e.clientY) ?? p.x) : p.x;
    buffer.push({ ev: { type: 'move', pointerId: e.pointerId, x, y: p.y, t: e.timeStamp }, ...(target ? { target } : {}) });
  };
  const onUp = (e: PointerEvent) => {
    const d = downAt.get(e.pointerId);
    downAt.delete(e.pointerId);
    if (d && !d.moved) pendingTaps.push({ x: e.clientX, y: e.clientY });
    buffer.push({ ev: { type: 'up', pointerId: e.pointerId, t: e.timeStamp }, ...endTarget(e.pointerId) });
  };
  const onCancel = (e: PointerEvent) => {
    downAt.delete(e.pointerId);
    buffer.push({ ev: { type: 'cancel', pointerId: e.pointerId, t: e.timeStamp }, ...endTarget(e.pointerId) });
  };
  const onLeave = (e: PointerEvent) => {
    // Captured pointers keep reporting; only an uncaptured leave ends the gesture.
    if (!downAt.has(e.pointerId)) return;
    if (canvas.hasPointerCapture?.(e.pointerId)) return;
    downAt.delete(e.pointerId);
    buffer.push({ ev: { type: 'leave', pointerId: e.pointerId, t: e.timeStamp }, ...endTarget(e.pointerId) });
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('pointerleave', onLeave);

  const applyDebug = () => {
    for (const root of opts.getRoots()) {
      root.traverse((o) => {
        const m = o as ThreeNS.Mesh;
        if (o.userData?.hitArea !== true || !m.isMesh) return;
        if (debugOn && !debugMeshes.has(m)) {
          debugMeshes.add(m);
          const mat = new T.MeshBasicMaterial({ color: 0x00ff88, wireframe: true, depthTest: false });
          (m.userData as Record<string, unknown>).__origMat = m.material;
          m.material = mat;
        }
        m.visible = debugOn;
      });
    }
  };

  return {
    pickAt,
    flush() {
      const events = buffer;
      const taps = pendingTaps.splice(0);
      if (events.length === 0) return;
      buffer = [];
      // Fold in arrival order, reporting the state after each event.
      for (const { ev, target } of events) {
        gesture = foldGestures(gesture, [ev]);
        opts.onGesture?.(ev, gesture, target);
      }
      for (const t of taps) {
        const id = pickAt(t.x, t.y);
        if (id !== null) opts.onTap(id);
      }
    },
    get gesture() { return gesture; },
    setHitDebug(on) {
      debugOn = on;
      applyDebug();
    },
    dispose() {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('pointerleave', onLeave);
      for (const m of debugMeshes) {
        (m.material as ThreeNS.Material).dispose();
        m.material = (m.userData as Record<string, unknown>).__origMat as ThreeNS.Material;
      }
      debugMeshes.clear();
      buffer = [];
      pendingTaps.length = 0;
      downAt.clear();
      dragOf.clear();
    },
  };
}
