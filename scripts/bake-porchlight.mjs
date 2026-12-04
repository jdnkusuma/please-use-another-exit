// Bakes the Porchlight street and facade art. Run with: npm run bake:porchlight
// Needs the project's Playwright Chromium. No GPU and no network. Outputs go to public/porchlight/.
// The SVG is drawn by src/porchlight/ui/backdrop-art.ts (loaded through Vite so its imports resolve).
//   street-desktop.jpg   3200x1800  (house box registered at x 56%, see SCENES.desktop)
//   street-phone.jpg     1350x2400  (house box registered on the bottom edge, see SCENES.phone)
//   facade.webp          1032x1812   (house box only, transparent outside the silhouette)
// The facade needs an alpha channel (the moon halo, roof, chimney and railing sit on the street),
// which JPEG cannot hold, so it is WebP. Grain, hatching and dry-brush are painted in, not live filters.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdir, writeFile, stat } from 'node:fs/promises';

const out = new URL('../public/porchlight/', import.meta.url);
await mkdir(out, { recursive: true });
const Q = { street: Number(process.env.BAKE_JPEG_Q ?? 74), facade: Number(process.env.BAKE_WEBP_Q ?? 0.8) };
const SIZE = { desktop: [3200, 1800], phone: [1350, 2400], facade: [1032, 1812] };

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const art = await vite.ssrLoadModule('/src/porchlight/ui/backdrop-art.ts');
const browser = await chromium.launch();
try {
  const shot = async (svg, [w, h], opts) => {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
    const buf = await page.screenshot({ ...opts, clip: { x: 0, y: 0, width: w, height: h } });
    await page.close();
    return buf;
  };
  for (const scene of ['desktop', 'phone']) {
    const [w, h] = SIZE[scene];
    const buf = await shot(art.streetSvg(scene, w), [w, h], { type: 'jpeg', quality: Q.street });
    await writeFile(new URL(`street-${scene}.jpg`, out), buf);
  }
  const [fw, fh] = SIZE.facade;
  const png = await shot(art.facadeSvg(fw), [fw, fh], { type: 'png', omitBackground: true });
  const page = await browser.newPage();
  const b64 = await page.evaluate(async ({ data, q }) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', q).split(',')[1];
  }, { data: png.toString('base64'), q: Q.facade });
  await page.close();
  await writeFile(new URL('facade.webp', out), Buffer.from(b64, 'base64'));
} finally {
  await browser.close();
  await vite.close();
}
let total = 0;
for (const n of ['street-desktop.jpg', 'street-phone.jpg', 'facade.webp']) {
  const { size } = await stat(new URL(n, out));
  total += size;
  console.log(n.padEnd(20), (size / 1024).toFixed(0) + ' KB');
}
console.log('total'.padEnd(20), (total / 1024).toFixed(0) + ' KB', total <= 1.5 * 1024 * 1024 ? '(within 1.5 MB)' : '(OVER 1.5 MB)');
