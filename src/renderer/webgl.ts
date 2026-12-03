import * as THREE from 'three';
import { dressTheatre, carpetTexture } from './picture-house';
import type { ShiftRoom } from '../rooms/night-shift';
import type { DoorId } from '../engine/types';

const DOOR_IDS = ['A', 'B', 'C'] as const;
const PALETTES = {
  lobby: { wall: 0x9e9367, floor: 0x5e5340, door: 0x536344, light: 0xffefba, sign: 'STREET LEVEL  →' },
  security: { wall: 0x6d8174, floor: 0x444f48, door: 0x435b59, light: 0xd2ffeb, sign: 'SECURITY  /  AFTER HOURS' },
  stairwell: { wall: 0x9b9987, floor: 0x595b54, door: 0x686457, light: 0xe5edff, sign: 'STAIR ACCESS  →' },
};

function makeSign(text: string, background = '#263125', color = '#e4ecc1'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = text.length <= 8 ? 256 : 512;
  canvas.height = 96;
  const context = canvas.getContext('2d')!;
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, 96);
  context.strokeStyle = color;
  context.globalAlpha = .55;
  context.strokeRect(6, 6, canvas.width - 12, 84);
  context.globalAlpha = 1;
  context.fillStyle = color;
  context.font = `bold ${text.length <= 8 ? 70 : 42}px monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, 49, canvas.width - 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function makeGrain(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const data = context.createImageData(128, 128);
  let seed = 47;
  for (let i = 0; i < data.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const value = 211 + seed % 45;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = value;
    data.data[i + 3] = 255;
  }
  context.putImageData(data, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 4);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class WebGLRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(43, 1, .1, 35);
  private readonly doors = new Map<DoorId, THREE.Group>();
  private readonly wall = new THREE.MeshStandardMaterial({ roughness: .95 });
  private readonly floor = new THREE.MeshStandardMaterial({ roughness: .96 });
  private readonly doorMaterial = new THREE.MeshStandardMaterial({ roughness: .72 });
  private readonly directoryMaterial = new THREE.MeshBasicMaterial();
  private readonly clockMaterial = new THREE.MeshBasicMaterial();
  private readonly fixture = new THREE.MeshBasicMaterial();
  private readonly light = new THREE.PointLight(0xffffff, 32, 19, 2);
  private observer?: ResizeObserver;
  private signKey = '';
  private securityView = false;
  private room?: ShiftRoom;
  private plateMaterials: THREE.MeshBasicMaterial[] = [];
  onProjectDoor?: (index: number, points: { x: number; y: number }[]) => void;
  private animationId: number | undefined;
  private animateSet?: (seconds:number, theme:string) => void;
  private ambienceFrame = 0;
  private desk?: THREE.Group;
  private presence?: THREE.Group;

  init(container: HTMLElement): boolean {
    // The game passes the persistent canvas. A container also works for standalone use.
    const canvas = container instanceof HTMLCanvasElement ? container : document.createElement('canvas');
    try {
      const context = canvas.getContext('webgl2', { antialias: true });
      if (!context) return false;
      this.renderer = new THREE.WebGLRenderer({ canvas, context });
      if (canvas !== container) container.appendChild(canvas);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setClearColor(0x171b13);
      this.buildRoom();
      this.animateSet = dressTheatre(this.scene);
      let lastFrame = 0;
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const animateSet = (now:number) => {
        this.ambienceFrame = requestAnimationFrame(animateSet);
        if (document.hidden || motion.matches || now - lastFrame < 48) return;
        lastFrame = now;
        this.animateSet?.(now / 1000, this.room?.theme ?? 'lobby');
        this.draw();
      };
      this.ambienceFrame = requestAnimationFrame(animateSet);

      const sizeTarget = canvas.parentElement ?? container;
      const resize = () => {
        const { clientWidth, clientHeight } = sizeTarget;
        if (!clientWidth || !clientHeight || !this.renderer) return;
        this.renderer.setSize(clientWidth, clientHeight, false);
        this.camera.aspect = clientWidth / clientHeight;
        this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(Math.tan(43*Math.PI/360), .52/this.camera.aspect)));
        this.updateCamera();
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

  private buildRoom(): void {
    const trim = new THREE.MeshStandardMaterial({ color: 0x37392d, roughness: .85 });
    const ceiling = new THREE.MeshStandardMaterial({ color: 0x8a8971 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xa99f76, metalness: .45, roughness: .4 });
    const dark = new THREE.MeshBasicMaterial({ color: 0x161b13 });
    this.wall.map = makeGrain();
    this.floor.map = carpetTexture();
    this.scene.fog = new THREE.Fog(0x1b2017, 9, 24);

    this.box(this.scene, this.wall, 11, 4.2, .2, 0, 2.1, -2.86);
    this.box(this.scene, this.floor, 11, .18, 13, 0, -.12, 2.6);
    this.box(this.scene, ceiling, 11, .22, 13, 0, 4.03, 2.6);
    for (const side of [-1, 1]) {
      this.box(this.scene, this.wall, .2, 4.2, 13, side * 5.45, 2.1, 2.6);
      this.box(this.scene, trim, .05, .2, 13, side * 5.32, .1, 2.6);
    }
    this.box(this.scene, trim, 11, .2, .09, 0, .1, -2.73);

    for (let x = -5; x <= 5; x++) {
      this.box(this.scene, trim, .017, .003, 13, x, -.027, 2.6);
      this.box(this.scene, trim, .015, .013, 13, x, 3.91, 2.6);
    }
    for (let z = -2; z < 8; z++) {
      this.box(this.scene, trim, 11, .003, .016, 0, -.026, z);
      this.box(this.scene, trim, 11, .012, .015, 0, 3.91, z);
    }

    for (const z of [-.9, 2.2, 5.4]) {
      this.box(this.scene, trim, 2.35, .12, .56, 0, 3.87, z);
      this.box(this.scene, this.fixture, 2.2, .03, .43, 0, 3.795, z);
    }

    for (const [index, id] of DOOR_IDS.entries()) {
      const x = (index - 1) * 2.38;
      this.box(this.scene, dark, 1.48, 2.52, .07, x, 1.26, -2.71);
      this.box(this.scene, trim, 1.67, .16, .23, x, 2.6, -2.63);
      for (const side of [-1, 1]) {
        this.box(this.scene, trim, .13, 2.62, .23, x + side * .77, 1.31, -2.63);
      }
      const hinge = new THREE.Group();
      hinge.position.set(x - .69, 0, -2.6);
      this.scene.add(hinge);
      this.doors.set(id, hinge);
      this.box(hinge, this.doorMaterial, 1.38, 2.52, .10, .69, 1.26, 0);
      this.box(hinge, trim, 1.38, .19, .035, .69, .15, .064);
      this.box(hinge, metal, .18, .062, .16, 1.13, 1.01, .085);
      this.box(hinge, trim, .10, .24, .027, 1.13, .975, .058);
      // Wired viewing light, inset moulding and tarnished kick plate.
      const wiredGlass = new THREE.MeshStandardMaterial({ color: 0x333c3a, metalness: .45, roughness: .24 });
      this.box(hinge, metal, .75,.3,.035,.69,2.17,.063);
      this.box(hinge, wiredGlass, .70,.255,.035,.69,2.17,.084);
      for (let n=-2;n<=2;n++) this.box(hinge,trim,.013,.25,.014,.69+n*.13,2.17,.107);
      this.box(hinge, metal,1.23,.21,.028,.69,.24,.079);
      for (const x of [.21,1.17]) this.box(hinge, trim,.023,.73,.023,x,.91,.063);
      for (const y of [.55,1.27]) this.box(hinge, trim,.98,.022,.023,.69,y,.063);
      const plate = new THREE.MeshBasicMaterial({ map: makeSign(id) });
      this.plateMaterials.push(plate);
      this.box(hinge, plate, 1.04, .34, .025, .69, 1.78, .06);
    }

    this.box(this.scene, this.directoryMaterial, 3.32, .55, .055, 0, 3.11, -2.72);
    this.box(this.scene, this.clockMaterial, 1.24, .43, .045, 2.72, 3.11, -2.72);
    this.desk = new THREE.Group();
    this.box(this.desk, trim, 1.35, .94, .62, -4.03, .47, -1.1);
    this.box(this.desk, trim, .52, .4, .21, -4.03, 1.17, -1.15);
    this.box(this.desk, this.fixture, .40, .28, .02, -4.03, 1.18, -1.033);
    this.scene.add(this.desk);

    this.presence = new THREE.Group();
    this.box(this.presence, dark, .31, 1.3, .23, 0, .82, 0);
    this.box(this.presence, dark, .22, .29, .24, 0, 1.61, 0);
    this.presence.position.set(4.38, 0, -.9);
    this.scene.add(this.presence);

    this.light.position.set(-.9, 3.47, -.3);
    const fill = new THREE.PointLight(0xe8f0d6, 12, 13, 2);
    fill.position.set(3.5, 3.55, 2.5);
    this.scene.add(this.light, fill, new THREE.HemisphereLight(0xfff3cd, 0x69704c, .77));
  }

  private box(
    parent: THREE.Object3D, material: THREE.Material,
    width: number, height: number, depth: number, x: number, y: number, z: number,
  ): void {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
  }

  setRoom(room: ShiftRoom, loops: number): void {
    const theme = room.theme;
    if (this.room !== room) this.securityView = false;
    this.room = room;
    const key = `${theme}:${loops}`;
    if (this.signKey === key) return;
    this.signKey = key;
    this.animateSet?.(performance.now()/1000,theme);
    if (this.renderer) this.renderer.shadowMap.needsUpdate = true;
    const palette = theme === 'security' || theme === 'stairwell' ? PALETTES[theme] : PALETTES.lobby;
    this.wall.color.setHex(theme === "lobby" ? 0x91705a : palette.wall);
    this.floor.color.setHex(theme === "security" ? 0xa0adaa : 0xe0ccc0);
    this.doorMaterial.color.setHex(theme === "lobby" ? 0x533032 : palette.door);
    this.light.color.setHex(palette.light);
    this.fixture.color.setHex(palette.light);
    this.directoryMaterial.map?.dispose();
    this.clockMaterial.map?.dispose();
    this.directoryMaterial.map = makeSign(loops > 0 ? 'YOU ARE STILL HERE' : room.notice);
    this.clockMaterial.map = makeSign(room.readout, '#201f1a', '#f4b67e');
    this.directoryMaterial.needsUpdate = this.clockMaterial.needsUpdate = true;
    if (this.desk) this.desk.visible = theme === 'security';
    this.updateCamera();
  }

  toggleCamera(): boolean {
    this.securityView = !this.securityView;
    this.updateCamera();
    return this.securityView;
  }

  private updateCamera(): void {
    const plates = this.securityView && this.room?.recording ? this.room.recording : this.room?.plates;
    plates?.forEach((text, index) => {
      const material = this.plateMaterials[index]!;
      if (material.name === text) return;
      material.map?.dispose();
      material.name = text;
      material.map = makeSign(text);
      material.needsUpdate = true;
    });
    const portraitOffset = Math.max(0, 1.4 - this.camera.aspect) * 3.5;
    this.camera.position.set(this.securityView ? -3.5 : -.46, this.securityView ? 3.55 : 1.60, 6.12 + portraitOffset);
    this.camera.up.set(this.securityView ? .12 : 0, 1, 0);
    this.camera.lookAt(this.securityView ? .5 : 0, 1.76, -2.5);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    for (let i = 0; i < 3; i++) {
      const center = (i - 1) * 2.38;
      const corners = [[-.7, 2.52], [.7, 2.52], [.7, 0], [-.7, 0]] as const;
      this.onProjectDoor?.(i, corners.map(([dx, y]) => {
        const point = new THREE.Vector3(center + dx, y, -2.53).project(this.camera);
        return { x: (point.x + 1) * 50, y: (1 - point.y) * 50 };
      }));
    }
    if (this.presence) this.presence.visible = this.securityView && !this.signKey.endsWith(':0');
    this.draw();
  }

  playDoorTransition(door: DoorId, outcome: 'correct' | 'wrong'): void {
    const hinge = this.doors.get(door);
    if (!hinge || !this.renderer) return;
    if (this.animationId !== undefined) cancelAnimationFrame(this.animationId);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const start = performance.now();
    const origin = this.camera.position.clone();
    const destination = new THREE.Vector3(hinge.position.x + .69, 1.6, -1.9);
    const animate = (now: number) => {
      const progress = Math.min((now - start) / 780, 1);
      hinge.rotation.y = outcome === 'wrong'
        ? Math.sin(progress * Math.PI) * 1.38
        : (1 - (1 - progress) ** 3) * 1.56;
      this.camera.position.lerpVectors(origin, destination, .78 * progress ** 2);
      this.draw();
      this.animationId = progress < 1 ? requestAnimationFrame(animate) : undefined;
    };
    this.animationId = requestAnimationFrame(animate);
  }

  resetDoors(): void {
    if (this.animationId !== undefined) cancelAnimationFrame(this.animationId);
    this.animationId = undefined;
    for (const hinge of this.doors.values()) hinge.rotation.y = 0;
    this.draw();
  }

  private draw(): void {
    this.renderer?.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.animationId !== undefined) cancelAnimationFrame(this.animationId);
    cancelAnimationFrame(this.ambienceFrame);
    this.observer?.disconnect();
    this.scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      const material = object.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
      material.map?.dispose();
      material.dispose();
    });
    this.renderer?.dispose();
    this.renderer = null;
  }
}
