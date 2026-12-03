// Unit tests for the Last Showing prop builders. Real `three` is passed as T; no
// WebGLRenderer is ever created, so everything runs in jsdom.
// Validates: Requirements 3.3, 3.8, 6.2, 6.3, 16.7, 18.2, 18.3, 18.9
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { batchStatic, buildScenery, tagInteractable, tagStatic } from './scenery';
import { buildStreetDoor } from './street-door';
import { TICKET_SPEC, buildTicket, ticketOutline } from './ticket';
import { buildLightCounter } from './light-counter';

beforeEach(() => {
  // jsdom has no 2D context; builders must tolerate null, so silence its notice.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

const isInvisible = (m: T.Mesh) =>
  m.visible === false || (m.material as T.Material).visible === false;

describe('builders run in jsdom with real three and no renderer', () => {
  it('builds every prop and disposes without throwing', () => {
    const scenery = buildScenery(T);
    const door = buildStreetDoor(T);
    const ticket = buildTicket(T);
    const counter = buildLightCounter(T, {
      rowLegend: ['moon', 'bell', 'star'],
      columnLegend: ['star', 'moon', 'bell'],
    });
    expect(scenery.group).toBeInstanceOf(T.Group);
    expect(door.root).toBeInstanceOf(T.Group);
    expect(ticket.group).toBeInstanceOf(T.Group);
    expect(counter.root).toBeInstanceOf(T.Group);
    counter.setTicketLight({ row: 'bell', column: 'moon' });
    expect(counter.ticketLight.visible).toBe(true);
    counter.setTicketLight(null);
    expect(counter.ticketLight.visible).toBe(false);
    scenery.dispose();
    door.dispose();
    ticket.dispose();
    counter.dispose();
  });
});

describe('Ticket structure', () => {
  it('has exactly two holes in the extruded and face shapes', () => {
    expect(TICKET_SPEC.holes).toHaveLength(2);
    const t = buildTicket(T);
    const face = t.group.getObjectByName('Ticket_Face') as T.Mesh;
    const body = t.group.getObjectByName('Ticket_Body') as T.Mesh;
    expect(face).toBeDefined();
    expect(body).toBeDefined();
    // The outline has 5 vertices: a rectangle with one corner cut off.
    expect(ticketOutline()).toHaveLength(5);
    // Holes remove area: face triangle area < outline polygon area.
    const area = (g: T.BufferGeometry) => {
      const p = g.getAttribute('position');
      const idx = g.getIndex();
      const v = (i: number) => new T.Vector3().fromBufferAttribute(p, i);
      let sum = 0;
      const n = idx ? idx.count : p.count;
      for (let k = 0; k < n; k += 3) {
        const a = v(idx ? idx.getX(k) : k);
        const b = v(idx ? idx.getX(k + 1) : k + 1);
        const c = v(idx ? idx.getX(k + 2) : k + 2);
        sum += Math.abs(b.clone().sub(a).cross(c.clone().sub(a)).z) / 2;
      }
      return sum;
    };
    const { width: w, height: h, clip, holes } = TICKET_SPEC;
    const full = w * h - (clip * clip) / 2;
    const holeArea = holes.reduce((s, o) => s + Math.PI * o.r * o.r, 0);
    expect(area(face.geometry)).toBeLessThan(full);
    expect(area(face.geometry)).toBeGreaterThan(full - holeArea * 1.1);
    expect(area(face.geometry)).toBeLessThan(full - holeArea * 0.9);
    t.dispose();
  });

  it('has exactly one clipped corner', () => {
    const { width: w, height: h } = TICKET_SPEC;
    const outline = ticketOutline();
    const corners = [
      [-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2],
    ];
    const present = corners.filter(([cx, cy]) =>
      outline.some(([x, y]) => Math.abs(x - cx!) < 1e-9 && Math.abs(y - cy!) < 1e-9));
    expect(present).toHaveLength(3);
  });

  it('is asymmetric under rotation by 180 degrees and under both reflections', () => {
    const outline = ticketOutline();
    const key = (p: [number, number]) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
    const holesKey = (hs: ReadonlyArray<{ x: number; y: number }>) =>
      hs.map((o) => key([o.x, o.y])).sort().join('|');
    const outlineKey = (o: Array<[number, number]>) => o.map(key).sort().join('|');
    const transforms: Array<[number, number]> = [[-1, -1], [-1, 1], [1, -1]];
    for (const [sx, sy] of transforms) {
      const o2 = outline.map(([x, y]) => [x * sx, y * sy] as [number, number]);
      const h2 = TICKET_SPEC.holes.map((o) => ({ x: o.x * sx, y: o.y * sy }));
      const sameOutline = outlineKey(o2) === outlineKey(outline);
      const sameHoles = holesKey(h2) === holesKey(TICKET_SPEC.holes);
      expect(sameOutline && sameHoles).toBe(false);
    }
  });

  it('keeps its Hit_Area as an invisible child of its own group', () => {
    const t = buildTicket(T);
    expect(t.hitArea.parent).toBe(t.group);
    expect(isInvisible(t.hitArea)).toBe(true);
    t.dispose();
  });
});

describe('static batching', () => {
  const mk = (mat: T.Material) => new T.Mesh(new T.BoxGeometry(1, 1, 1), mat);

  it('merges only tagged static meshes and leaves Interactables out', () => {
    const mat = new T.MeshBasicMaterial();
    const s1 = tagStatic(mk(mat));
    const s2 = tagStatic(mk(mat));
    s2.position.set(2, 0, 0);
    const untagged = mk(mat);
    const interactable = tagInteractable(tagStatic(mk(mat)));
    const child = tagStatic(mk(mat));
    const holder = tagInteractable(new T.Group());
    holder.add(child);
    const { merged, rejected, accepted } = batchStatic(T, [s1, s2, untagged, interactable, child]);
    expect(accepted).toEqual([s1, s2]);
    expect(rejected).toEqual([untagged, interactable, child]);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.geometry.getAttribute('position').count).toBe(48);
  });

  it('scenery batches static meshes and contains no Interactables', () => {
    const scenery = buildScenery(T);
    expect(scenery.mergedCount).toBeGreaterThan(0);
    expect(scenery.batched.length).toBeLessThan(scenery.mergedCount);
    scenery.group.traverse((o) => {
      expect(o.userData.interactable).not.toBe(true);
      expect(o.userData.hitArea).not.toBe(true);
    });
    scenery.dispose();
  });

  it('keeps Street_Door and Light_Counter moving parts out of the scenery batch', () => {
    const door = buildStreetDoor(T);
    const sources: T.Object3D[] = [];
    door.root.traverse((o) => sources.push(o));
    const { accepted } = batchStatic(T, sources);
    for (const m of accepted) {
      let p: T.Object3D | null = m;
      while (p) {
        expect(p).not.toBe(door.doorPivot);
        expect(p).not.toBe(door.pushBarPivot);
        expect(p).not.toBe(door.latchPivot);
        p = p.parent;
      }
    }
    door.dispose();
  });
});

describe('Hit_Areas', () => {
  it('Street_Door Hit_Areas are invisible children of their own pivots', () => {
    const door = buildStreetDoor(T);
    expect(door.hitAreas.pushBar.parent).toBe(door.pushBarPivot);
    expect(door.hitAreas.streetDoor.parent).toBe(door.doorPivot);
    expect(door.hitAreas.latch.parent).toBe(door.latchPivot);
    for (const m of Object.values(door.hitAreas)) {
      expect(isInvisible(m)).toBe(true);
      expect(m.userData.hitArea).toBe(true);
    }
    door.setHitDebug(true);
    expect(door.hitAreas.latch.visible).toBe(true);
    door.setHitDebug(false);
    expect(door.hitAreas.latch.visible).toBe(false);
    door.dispose();
  });

  it('Light_Counter Hit_Area is an invisible child of the counter root', () => {
    const counter = buildLightCounter(T, {
      rowLegend: ['moon', 'bell', 'star'],
      columnLegend: ['star', 'moon', 'bell'],
    });
    expect(counter.hitArea.parent).toBe(counter.root);
    expect(isInvisible(counter.hitArea)).toBe(true);
    counter.dispose();
  });
});
