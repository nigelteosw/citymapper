import type { Camera } from './camera.ts';

/** name, detail, x, y, type, rank, z */
export type Entry = [string, string, number, number, string, number, number];
/** Furthest distance (m) each label type shows at. */
const REACH: Record<string, number> = { area: 60000, subzone: 7000, station: 6500, landmark: 4500 };

/** Draws place names on a 2D overlay, highest rank first, skipping overlaps. */
export class Labels {
  private g: CanvasRenderingContext2D; private c: HTMLCanvasElement; private items: Entry[] = []; private width = new Map<string, number>();
  private shown: { box: [number, number, number, number]; e: Entry }[] = [];
  /** The label under a CSS pixel, if any. */
  hit(x: number, y: number): Entry | undefined { return this.shown.find(({ box: b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3])?.e; }
  constructor(c: HTMLCanvasElement) { this.c = c; this.g = c.getContext('2d')!; }
  set(all: Entry[]) { this.items = all.filter((e) => e[4] in REACH && (e[4] !== 'landmark' || e[5] >= 5.1)); }

  draw(cam: Camera, night: boolean) {
    const dpr = Math.min(devicePixelRatio, 2), W = Math.round(cam.w * dpr), H = Math.round(cam.h * dpr), g = this.g;
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cam.w, cam.h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const boxes: [number, number, number, number][] = [], high = cam.cur.dist;
    let n = 0; this.shown = [];
    for (const e of this.items) {
      const [name, , x, y, type, , z] = e;
      if (n >= 60) break;
      if (type === 'area' ? high < 3500 : type === 'subzone' ? high > 7000 || high < 1200 : false) continue;
      const p = cam.project(x, y, z); if (!p) continue;
      const [sx, sy, d] = p, max = type === 'area' ? Math.max(REACH[type]!, high * 1.6) : Math.min(REACH[type]!, high * 5 + 500);
      if (d > max || sx < 0 || sy < 0 || sx > cam.w || sy > cam.h) continue;
      const big = type === 'area', font = big ? '600 14px system-ui' : type === 'station' ? '600 12px system-ui' : '500 12px system-ui';
      g.font = font; const key = font + name; let w = this.width.get(key); if (w === undefined) this.width.set(key, w = g.measureText(name).width);
      const pad = type === 'station' ? 14 : 0, b: [number, number, number, number] = [sx - w / 2 - pad - 6, sy - 11, sx + w / 2 + 6, sy + 11];
      if (boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
      boxes.push(b); n++; this.shown.push({ box: b, e });
      g.globalAlpha = Math.min(1, (1 - d / max) * 5);
      g.strokeStyle = night ? '#0d1520cc' : '#ffffffd9'; g.lineWidth = 3.5; g.strokeText(name, sx, sy);
      g.fillStyle = night ? '#f3efe6' : big ? '#26343b' : type === 'landmark' ? '#7a3413' : '#26343b'; g.fillText(name, sx, sy);
      if (type === 'station') { g.fillStyle = '#c8501e'; g.beginPath(); g.arc(sx - w / 2 - 9, sy, 4, 0, 7); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); }
    }
    g.globalAlpha = 1;
  }
}
