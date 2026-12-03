import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { dressTheatre } from './picture-house';

// jsdom has no 2D canvas; supply a no-op context so poster textures can be drawn.
beforeAll(() => {
  const noop = new Proxy({}, { get: () => () => undefined, set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => noop as never);
});

function count(scene: T.Scene, ctor: new (...a: never[]) => T.Object3D): number {
  let n = 0;
  scene.traverse(o => { if (o instanceof ctor) n++; });
  return n;
}

describe('dressTheatre options', () => {
  it('default adds spot light, sconce lights and projector', () => {
    const scene = new T.Scene();
    const animate = dressTheatre(scene);
    expect(count(scene, T.SpotLight)).toBe(1);
    expect(count(scene, T.PointLight)).toBe(3);
    expect(() => animate(1, 'lobby')).not.toThrow();
  });

  it("tier 'low' skips the shadow spot light and sconce point lights", () => {
    const scene = new T.Scene();
    dressTheatre(scene, { tier: 'low' });
    expect(count(scene, T.SpotLight)).toBe(0);
    expect(count(scene, T.PointLight)).toBe(1); // wash light remains
  });

  it('projector:false skips projector group and film cone, animate still works', () => {
    const full = new T.Scene();
    dressTheatre(full);
    const bare = new T.Scene();
    const animate = dressTheatre(bare, { projector: false });
    expect(full.children.some(c => c.type === 'Group' && c.children.length > 0 && c.position.x === 3.72)).toBe(true);
    expect(bare.children.some(c => c.type === 'Group' && c.position.x === 3.72)).toBe(false);
    const cones = (s: T.Scene) => s.children.filter(c => (c as T.Mesh).geometry instanceof T.ConeGeometry).length;
    expect(cones(full)).toBe(1);
    expect(cones(bare)).toBe(0);
    expect(() => animate(2, 'security')).not.toThrow();
  });
});
