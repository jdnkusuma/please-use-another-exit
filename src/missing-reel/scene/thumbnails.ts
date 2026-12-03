import type { BoothSceneState, LobbySceneState, SceneState } from '../types';

/** One size and one frame treatment for every thumbnail, whatever the case or frame. */
export const THUMB_W = 128;
export const THUMB_H = 80;

const BG = '#1d1614';
const FG = '#d9c9a8';
const WATER = '#4a6fa5';

type Ctx = CanvasRenderingContext2D;

function drawLobby(c: Ctx, s: LobbySceneState): void {
  const pts = s.water.outline;
  const sx = THUMB_W / 6;
  const sy = THUMB_H / 4;
  const ox = THUMB_W / 2;
  const oy = THUMB_H / 2;
  if (pts.length > 2) {
    c.fillStyle = WATER;
    c.beginPath();
    pts.forEach(([x, z], i) => (i === 0 ? c.moveTo(ox + x * sx, oy + z * sy) : c.lineTo(ox + x * sx, oy + z * sy)));
    c.closePath();
    c.fill();
  }
  if (s.dry) {
    c.fillStyle = BG;
    c.beginPath();
    c.ellipse(ox + s.dry.cx * sx, oy + s.dry.cz * sy, Math.abs(s.dry.rx * sx), Math.abs(s.dry.rz * sy), 0, 0, Math.PI * 2);
    c.fill();
  }
  if (s.umbrella.present) {
    c.strokeStyle = FG;
    c.beginPath();
    c.arc(ox, oy, 12, Math.PI, 0);
    c.stroke();
  }
  c.fillStyle = FG;
  c.fillRect(8, 8, 14, 10 - s.ticket.curl * 6); // ticket
  if (s.drop) {
    c.fillStyle = WATER;
    c.beginPath();
    c.arc(THUMB_W - 12, 10, 3, 0, Math.PI * 2);
    c.fill();
  }
  if (s.shoeprint && s.shoeprint.progress > 0) c.fillRect(THUMB_W - 30, THUMB_H - 14, 18 * s.shoeprint.progress, 6);
  if (s.secondPrint) c.fillRect(THUMB_W - 30, THUMB_H - 24, 10, 5);
}

function drawBooth(c: Ctx, s: BoothSceneState): void {
  c.strokeStyle = FG;
  c.fillStyle = FG;
  // door leaf swung by doorDeg around a hinge
  const rad = (s.doorDeg * Math.PI) / 180;
  c.beginPath();
  c.moveTo(14, THUMB_H - 10);
  c.lineTo(14 + Math.cos(rad) * 30, THUMB_H - 10 - Math.sin(rad) * 30);
  c.stroke();
  c.fillStyle = s.seal === 'whole' ? '#3f8f4f' : '#b33a2e';
  c.fillRect(48, 10, 12, 6);
  if (s.beam) {
    c.fillStyle = '#e8d890';
    c.beginPath();
    c.moveTo(70, 20); c.lineTo(THUMB_W - 6, 8); c.lineTo(THUMB_W - 6, 40); c.closePath();
    c.fill();
  }
  c.strokeStyle = FG;
  c.beginPath();
  c.arc(40, 50, 6 + s.packRadius * 18, 0, Math.PI * 2);
  c.stroke();
  if (s.socketBulb) c.fillRect(80, 52, 6, 6);
  if (s.hexKeyOnBench) c.fillRect(92, 62, 14, 2);
  c.fillStyle = s.glass.shelfCase.lidDeg > 0 ? '#d9a441' : '#4a6fa5';
  c.fillRect(100, 12, 18, 10);
}

/**
 * Paint a thumbnail from the frame's SceneState onto the canvas (no image files).
 * Returns false when no 2D context exists (jsdom, locked-down canvas); callers then show the glyph alone.
 */
export function drawThumbnail(canvas: HTMLCanvasElement, state: SceneState): boolean {
  let c: Ctx | null = null;
  try { c = canvas.getContext('2d'); } catch { c = null; }
  if (!c) return false;
  canvas.width = THUMB_W;
  canvas.height = THUMB_H;
  c.fillStyle = BG;
  c.fillRect(0, 0, THUMB_W, THUMB_H);
  if (state.kind === 'lobby-leak') drawLobby(c, state);
  else drawBooth(c, state);
  c.strokeStyle = FG;
  c.lineWidth = 1;
  c.strokeRect(0.5, 0.5, THUMB_W - 1, THUMB_H - 1);
  return true;
}
