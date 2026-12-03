// In-world text labels: a billboard sprite with a canvas texture. `three` arrives as an argument.
// Drawing tolerates a missing 2D context (jsdom without canvas): the sprite is then blank.
import type * as ThreeNS from 'three';

type Three = typeof ThreeNS;

export interface LabelOptions {
  /** Sprite width in metres; height follows the canvas aspect. */
  width?: number;
  /** Text colour. */
  color?: string;
  /** Pill background colour. */
  background?: string;
}

export interface Label {
  sprite: ThreeNS.Sprite;
  dispose(): void;
}

const W = 320;
const H = 88;

/** A high-contrast pill label that always draws on top (depthTest off) and is never picked. */
export function makeLabel(T: Three, text: string, opts: LabelOptions = {}): Label {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    ctx = null;
  }
  if (ctx) {
    ctx.fillStyle = opts.background ?? 'rgba(10,8,8,0.88)';
    ctx.strokeStyle = opts.color ?? '#fff2c0';
    ctx.lineWidth = 6;
    const r = 26;
    ctx.beginPath();
    ctx.moveTo(r, 3);
    ctx.arcTo(W - 3, 3, W - 3, H - 3, r);
    ctx.arcTo(W - 3, H - 3, 3, H - 3, r);
    ctx.arcTo(3, H - 3, 3, 3, r);
    ctx.arcTo(3, 3, W - 3, 3, r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = opts.color ?? '#fff2c0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 54;
    ctx.font = `bold ${size}px sans-serif`;
    while (ctx.measureText(text).width > W - 36 && size > 20) {
      size -= 2;
      ctx.font = `bold ${size}px sans-serif`;
    }
    ctx.fillText(text, W / 2, H / 2 + 3);
  }
  const texture = new T.CanvasTexture(canvas);
  const material = new T.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new T.Sprite(material);
  const width = opts.width ?? 0.5;
  sprite.scale.set(width, (width * H) / W, 1);
  sprite.renderOrder = 10;
  sprite.raycast = () => {};
  return {
    sprite,
    dispose() {
      texture.dispose();
      material.dispose();
    },
  };
}
