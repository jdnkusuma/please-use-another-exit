import type * as Three from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sceneryTexture } from '../../missing-reel/scene/set-walls';

// Static scenery for The Last Showing. Only meshes tagged static are batched;
// Interactables and moving parts never enter a batch (Requirements 18.2, 18.3).

type Library = typeof Three;

export { sceneryTexture };

export interface SceneryOptions {
  /** Called when a loaded texture arrives, so a render-on-demand loop can redraw. */
  redraw?: () => void;
  /** Room half-width on x, in metres. */
  halfWidth?: number;
  /** Floor-to-ceiling height. */
  height?: number;
  /** z of the front (camera side) and back (brick wall) of the room. */
  frontZ?: number;
  backZ?: number;
}

export interface Scenery {
  /** Parent group holding batched static meshes and painted flats. */
  group: Three.Group;
  /** Merged meshes, one per material. */
  batched: Three.Mesh[];
  /** Number of source meshes that were merged. */
  mergedCount: number;
  dispose(): void;
}

/** Mark a mesh as batchable static scenery. */
export function tagStatic<M extends Three.Mesh>(mesh: M): M {
  mesh.userData.static = true;
  return mesh;
}

/** Mark any object as an Interactable or moving part, which must never be batched. */
export function tagInteractable<O extends Three.Object3D>(obj: O): O {
  obj.userData.interactable = true;
  return obj;
}

function isBatchable(obj: Three.Object3D): obj is Three.Mesh {
  const mesh = obj as Three.Mesh;
  if (!mesh.isMesh || mesh.userData.static !== true) return false;
  // Reject anything that is, or sits under, an Interactable.
  for (let o: Three.Object3D | null = obj; o; o = o.parent) {
    if (o.userData.interactable === true) return false;
  }
  return Array.isArray(mesh.material) ? false : true;
}

/**
 * Merge tagged-static meshes by material. Meshes that are not tagged static, or
 * that are Interactables, are returned untouched in `rejected` and keep their place.
 * Each source mesh's local matrix (relative to the group that will hold the result)
 * is baked into the merged geometry. Source geometries are not disposed here.
 */
export function batchStatic(
  T: Library,
  meshes: readonly Three.Object3D[],
): { merged: Three.Mesh[]; rejected: Three.Object3D[]; accepted: Three.Mesh[] } {
  const byMaterial = new Map<Three.Material, Three.BufferGeometry[]>();
  const accepted: Three.Mesh[] = [];
  const rejected: Three.Object3D[] = [];
  for (const obj of meshes) {
    if (!isBatchable(obj)) { rejected.push(obj); continue; }
    obj.updateMatrix();
    const geometry = obj.geometry.clone();
    geometry.applyMatrix4(obj.matrix);
    const material = obj.material as Three.Material;
    const list = byMaterial.get(material);
    if (list) list.push(geometry); else byMaterial.set(material, [geometry]);
    accepted.push(obj);
  }
  const merged: Three.Mesh[] = [];
  for (const [material, geometries] of byMaterial) {
    const geometry = geometries.length === 1 ? geometries[0] : mergeGeometries(geometries, false);
    if (geometries.length > 1) for (const g of geometries) g.dispose();
    if (!geometry) continue;
    const mesh = new T.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    merged.push(mesh);
  }
  return { merged, rejected, accepted };
}

/** Canvas-drawn brick, so no new image asset is needed (Requirement 18.8). */
export function drawBrickCanvas(width = 512, height = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.fillStyle = '#2b1f1b'; // mortar
  g.fillRect(0, 0, width, height);
  const bw = 64, bh = 24, gap = 4;
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0, y = 0; y < height; row++, y += bh + gap) {
    const offset = row % 2 ? -bw / 2 : 0;
    for (let x = offset; x < width; x += bw + gap) {
      const shade = 0.75 + rand() * 0.35;
      g.fillStyle = `rgb(${Math.round(112 * shade)},${Math.round(52 * shade)},${Math.round(40 * shade)})`;
      g.fillRect(x, y, bw, bh);
      g.fillStyle = 'rgba(255,220,190,0.07)';
      g.fillRect(x, y, bw, 2);
    }
  }
  return canvas;
}

/** Wet night street seen through the door gap: dark gradient plus a few lamp glows. */
export function drawStreetCanvas(width = 256, height = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0a1020');
  sky.addColorStop(0.6, '#1a2438');
  sky.addColorStop(1, '#0d1118');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  for (const [x, y, r] of [[60, 110, 40], [190, 90, 30]] as const) {
    const glow = g.createRadialGradient(x, y, 1, x, y, r);
    glow.addColorStop(0, 'rgba(255,214,150,0.9)');
    glow.addColorStop(1, 'rgba(255,214,150,0)');
    g.fillStyle = glow;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return canvas;
}

/**
 * Build the room shell: painted far walls, brick wall, marble floor, ceiling,
 * pelmets, trim and the street. Static pieces are batched by material.
 */
export function buildScenery(T: Library, options: SceneryOptions = {}): Scenery {
  const redraw = options.redraw ?? (() => {});
  const hw = options.halfWidth ?? 3;
  const height = options.height ?? 3.2;
  const frontZ = options.frontZ ?? 3;
  const backZ = options.backZ ?? -3;
  const depth = frontZ - backZ;
  const midZ = (frontZ + backZ) / 2;

  const owned: { dispose(): void }[] = [];
  const own = <O extends { dispose(): void }>(o: O): O => { owned.push(o); return o; };

  const floorMap = own(sceneryTexture(T, 'baked/foyer-floor.jpg', redraw));
  const foyer = own(sceneryTexture(T, 'orpheum-foyer.jpg', redraw));
  const wallPaper = own(sceneryTexture(T, 'baked/sconce-wall.jpg', redraw));
  wallPaper.wrapS = T.RepeatWrapping;
  wallPaper.repeat.x = depth / 1.55;
  wallPaper.offset.x = 0.5 - 0.76 / 1.55;
  const leftPaper = own(wallPaper.clone());
  leftPaper.offset.x = 0.5 - (depth - 0.76) / 1.55;
  const street = own(new T.CanvasTexture(drawStreetCanvas()));
  street.colorSpace = T.SRGBColorSpace;

  const mat = {
    floor: own(new T.MeshBasicMaterial({ map: floorMap })),

    foyer: own(new T.MeshBasicMaterial({ map: foyer, color: 0xb8a590 })),
    plaster: own(new T.MeshBasicMaterial({ map: wallPaper })),
    leftPlaster: own(new T.MeshBasicMaterial({ map:leftPaper })),
    ceiling: own(new T.MeshStandardMaterial({ color: 0x1c1416, roughness: 1 })),
    pelmet: own(new T.MeshStandardMaterial({ color: 0x57202b, roughness: 0.9 })),
    trim: own(new T.MeshStandardMaterial({ color: 0xa27646, metalness: 0.56, roughness: 0.32 })),
    shade: own(new T.MeshStandardMaterial({color:0xe5cca4,emissive:0xf4ba75,emissiveIntensity:.68,roughness:.36})),
    dado: own(new T.MeshStandardMaterial({color:0x403537,roughness:.8})),
    street: own(new T.MeshBasicMaterial({ map: street })),
  };

  const sources: Three.Mesh[] = [];
  const add = (geo: Three.BufferGeometry, material: Three.Material, x: number, y: number, z: number, rx = 0, ry = 0) => {
    own(geo);
    const mesh = tagStatic(new T.Mesh(geo, material));
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    sources.push(mesh);
    return mesh;
  };

  // Floor (interior tile) and ceiling.
  add(new T.PlaneGeometry(hw * 2, depth), mat.floor, 0, 0, midZ, -Math.PI / 2);
  add(new T.PlaneGeometry(hw * 2, depth), mat.ceiling, 0, height, midZ, Math.PI / 2);
  // A stepped milk-glass pendant sits beneath the warm ceiling bounce.
  const fixtureZ = -.9;
  for (const [top,bottom,h,y] of [
    [.12,.085,.055,height-.028], [.020,.020,.15,height-.13],
    [.16,.29,.055,height-.225], [.28,.24,.09,height-.297],
    [.22,.16,.051,height-.368], [.085,.035,.035,height-.405],
  ] as const) {
    const glass = y < height-.25 && y > height-.39;
    add(new T.CylinderGeometry(top,bottom,h,32),glass ? mat.shade : mat.trim,0,y,fixtureZ);
  }
  // Foyer mural and side walls.
  add(new T.PlaneGeometry(hw * 2, height), mat.foyer, 0, height / 2, backZ);
  add(new T.PlaneGeometry(depth, height), mat.leftPlaster, -hw, height / 2, midZ, 0, Math.PI / 2);
  add(new T.PlaneGeometry(depth, height), mat.plaster, hw, height / 2, midZ, 0, -Math.PI / 2);
  add(new T.PlaneGeometry(.91, 2.12), mat.street, 0, 1.06, backZ + .05);
  // Painted far wall behind the foyer side, as a scenic flat beyond the front wall.
  add(new T.PlaneGeometry(hw * 2, height), mat.foyer, 0, height / 2, frontZ + 0.02, 0, Math.PI);
  // Pelmets across the top of the side and back walls.
  add(new T.BoxGeometry(hw * 2, 0.28, 0.12), mat.pelmet, 0, height - 0.14, backZ + 0.06);
  add(new T.BoxGeometry(0.12, 0.28, depth), mat.pelmet, -hw + 0.06, height - 0.14, midZ);
  add(new T.BoxGeometry(0.12, 0.28, depth), mat.pelmet, hw - 0.06, height - 0.14, midZ);
  // Repeating theatre bays give the camera parallax on the walk to the archive.
  for (const side of [-1,1]) {
    const x = side*(hw-.047);
    add(new T.BoxGeometry(.09,.88,depth),mat.dado,x,.44,midZ);
    add(new T.BoxGeometry(.11,.023,depth),mat.trim,x,.89,midZ);
    for(let z=backZ+.76; z<frontZ; z+=1.55) {
      for(const offset of [-.59,.59]) {
        add(new T.BoxGeometry(.034,.58,.022),mat.trim,x-side*.063,.45,z+offset);
      }
      for(const y of [.16,.74]) add(new T.BoxGeometry(.034,.016,1.20),mat.trim,x-side*.063,y,z);
      add(new T.BoxGeometry(.125,.52,.18),mat.trim,x-side*.068,2.02,z);
      add(new T.BoxGeometry(.12,.36,.14),mat.shade,x-side*.135,2.04,z);
      for (const offset of [-.065,0,.065]) {
        add(new T.BoxGeometry(.018,.39,.009),mat.trim,x-side*.202,2.04,z+offset);
      }
    }
  }
  // Brass trim: picture rails and a skirting strip.
  add(new T.BoxGeometry(hw * 2, 0.03, 0.03), mat.trim, 0, height - 0.32, backZ + 0.03);
  add(new T.BoxGeometry(hw * 2, 0.12, 0.03), mat.trim, 0, 0.06, backZ + 0.03);
  add(new T.BoxGeometry(0.03, 0.12, depth), mat.trim, -hw + 0.03, 0.06, midZ);
  add(new T.BoxGeometry(0.03, 0.12, depth), mat.trim, hw - 0.03, 0.06, midZ);
  // The street outside the door (painted, far behind the front wall).
  add(new T.PlaneGeometry(hw * 2.4, height), mat.street, 0, height / 2, frontZ + 1.5, 0, Math.PI);

  const group = new T.Group();
  group.name = 'scenery';
  const { merged, accepted } = batchStatic(T, sources);
  for (const mesh of merged) group.add(mesh);
  // Source geometries are cloned into the batch, so release them now.
  for (const mesh of accepted) mesh.geometry.dispose();

  let disposed = false;
  return {
    group,
    batched: merged,
    mergedCount: accepted.length,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const mesh of merged) mesh.geometry.dispose();
      for (const o of owned) o.dispose();
    },
  };
}
