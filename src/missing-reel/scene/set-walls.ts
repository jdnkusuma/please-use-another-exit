import type * as Three from 'three';

type Library = typeof Three;
export function sceneryTexture(T: Library, name: string, redraw: () => void): Three.Texture {
  const texture = new T.TextureLoader().load(import.meta.env.BASE_URL + 'scenery/' + name, redraw);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A painted scenic flat behind live geometry, as on a theatrical soundstage. */
export function addSetWall(T: Library, root: Three.Group, booth: boolean, redraw: () => void) {
  const width = booth ? 8 : 11;
  const height = booth ? 4.5 : 3.1;
  const texture = sceneryTexture(T, booth ? 'projection-wall.jpg' : 'orpheum-foyer.jpg', redraw);
  const wall = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map: texture }));
  wall.position.set(0, height / 2, booth ? -1.9 : -3.7);
  root.add(wall);
  if (booth) return texture;

  const reflected = new T.Mesh(wall.geometry, new T.MeshBasicMaterial({
    map: texture, color: 0x92765e, side: T.DoubleSide,
  }));
  reflected.scale.y = -1;
  reflected.position.set(0, -height / 2, wall.position.z);
  root.add(reflected);

  const brass = new T.MeshStandardMaterial({color:0xa27646, metalness:0.56, roughness:0.32});
  const dark = new T.MeshStandardMaterial({color:0x243631, metalness:0.28, roughness:0.48});
  const stand = new T.Group();
  stand.position.set(-1.38,0,1.03);
  // Open brass umbrella basket. Its ribs leave the floor clue visible.
  for (const y of [0.06, 0.23, 0.68]) {
    const hoop = new T.Mesh(new T.TorusGeometry(0.19, 0.016, 8, 36), brass);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = y;
    stand.add(hoop);
  }
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    const rib = new T.Mesh(new T.CylinderGeometry(.009,.013,.66,6), brass);
    rib.position.set(Math.sin(a)*.19,.35,Math.cos(a)*.19);
    stand.add(rib);
  }
  const base = new T.Mesh(new T.CylinderGeometry(.20,.22,.08,32),dark);
  base.position.y = .045;
  stand.add(base);
  root.add(stand);
  for (const side of [-1, 1]) {
    const post = new T.Group();
    post.position.set(side * 2.35, 0, -1.15);
    for (const [r1,r2,h,y] of [[.15,.24,.09,.05],[.044,.069,.9,.5],[.084,.067,.085,.96]] as const) {
      const piece = new T.Mesh(new T.CylinderGeometry(r1,r2,h,20),brass);
      piece.position.y = y; post.add(piece);
    }
    const finial = new T.Mesh(new T.SphereGeometry(.085,16,12),brass);
    finial.position.y=1.04; post.add(finial); root.add(post);
    const path = new T.CatmullRomCurve3([new T.Vector3(side*2.35,.95,-1.15),new T.Vector3(side*2.65,.67,-2.03),new T.Vector3(side*2.96,.95,-3.04)]);
    root.add(new T.Mesh(new T.TubeGeometry(path,16,.038,8,false),new T.MeshStandardMaterial({color:0x57202b,roughness:.93})));
  }
  return texture;
}
