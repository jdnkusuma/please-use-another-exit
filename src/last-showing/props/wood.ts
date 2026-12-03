import type * as Three from 'three';

export function walnut(T: typeof Three): Three.MeshStandardMaterial {
  return new T.MeshStandardMaterial({name:'wood',color:0xf8e6d0,roughness:.5});
}
