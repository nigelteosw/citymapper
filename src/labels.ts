import type { Camera } from './camera.ts';

/** name, detail, x, y, type, rank, z */
export type Entry = [string, string, number, number, string, number, number];
/** Furthest distance (m) each label type shows at. */
const REACH: Record<string, number> = { area: 60000, subzone: 7000, station: 6500, landmark: 4500, school: 2600 };

const FACE = "'Hanken Grotesk', system-ui, sans-serif", PILL = `700 11px ${FACE}`;
const FONT: Record<string, string> = { area: `700 14px ${FACE}`, subzone: `650 13px ${FACE}`, station: `650 13px ${FACE}`, landmark: `600 12px ${FACE}`, school: `600 12px ${FACE}` };
/** Colours of the rail lines, as on the network map; darkened where white text would not read. */
const LINES: Record<string, string> = { NS: '#d42e12', EW: '#00793a', CG: '#00793a', NE: '#8f1fa6', CC: '#8a5200', CE: '#8a5200', DT: '#005ec4', TE: '#8a4d1c' };

/** Draws place names on a 2D overlay, highest rank first, skipping overlaps. */
export class Labels {
  private g: CanvasRenderingContext2D; private c: HTMLCanvasElement; private items: Entry[] = []; private width = new Map<string, number>();
  private shown: { box: [number, number, number, number]; e: Entry }[] = [];
  /** The label under a CSS pixel, if any. */
  hit(x: number, y: number): Entry | undefined { return this.shown.find(({ box: b }) => x > b[0] && x < b[2] && y > b[1] && y < b[3])?.e; }
  constructor(c: HTMLCanvasElement) { this.c = c; this.g = c.getContext('2d')!; }
  /** Widths measured before the web font arrived are wrong, so measure again. */
  remeasure() { this.width.clear(); }
  set(all: Entry[]) { this.items = all.filter((e) => e[4] in REACH && (e[4] !== 'landmark' || e[5] >= 5.1)); }

  /** The neighbourhood, planning area or island around a point. */
  nearest(x: number, y: number, wide: boolean): string | undefined {
    let best: Entry | undefined, bd = Infinity;
    for (const e of this.items) if (e[4] === 'subzone') { const d = (e[2] - x) ** 2 + (e[3] - y) ** 2; if (d < bd) { bd = d; best = e; } }
    if (!best || bd > 2.5e7) return undefined;
    return wide && best[1] !== 'Island' ? best[1].replace('Subzone, ', '') : best[0];
  }

  /** Screen areas under panels, where a label would be cut off. Used on phones only. */
  covered: [number, number, number, number][] = [];

  /** Signs follow the ones on the street: green plates for towns, brown for attractions, line-coloured codes for stations. Schools are plain blue text. */
  draw(cam: Camera, night: boolean) {
    const dpr = Math.min(devicePixelRatio, 2), W = Math.round(cam.w * dpr), H = Math.round(cam.h * dpr), g = this.g;
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, cam.w, cam.h);
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const small = cam.w <= 700 || cam.h <= 500, most = small ? 16 : 60, boxes: [number, number, number, number][] = small ? [...this.covered] : [], high = cam.cur.dist, budget = small ? 4 : Math.max(5, Math.min(11, cam.w * cam.h / 110000));
    const measure = (font: string, s: string) => { g.font = font; const key = font + s; let w = this.width.get(key); if (w === undefined) this.width.set(key, w = g.measureText(s).width); return w; };
    const plate = (x: number, y: number, w: number, h: number, r: number, c: string) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill(); };
    let n = 0, sights = 0; this.shown = [];
    for (const e of this.items) {
      const [name, detail, x, y, type, , z] = e;
      if (n >= most) break;
      if (type === 'area' ? high < 3500 : type === 'subzone' ? high > 7000 || high < 1200 : false) continue;
      if (type === 'landmark' && sights >= budget) continue;
      const p = cam.project(x, y, z); if (!p) continue;
      const [sx, sy, d] = p, max = type === 'area' ? Math.max(REACH[type]!, high * 1.6) : Math.min(REACH[type]!, high * 5 + 500);
      if (d > max || sx < 0 || sy < 0 || sx > cam.w || sy > cam.h) continue;
      const font = FONT[type]!, w = measure(font, name), codes = type === 'station' ? detail.match(/\b[A-Z]{2}\d+\b/g) ?? [] : [];
      const pills = codes.map((c) => measure(PILL, c) + 10), side = pills.reduce((a, b) => a + b, 0), lead = type !== 'station' ? 0 : side ? side + 7 : 14;
      const pad = type === 'area' ? 12 : type === 'landmark' ? 7 : 0, half = type === 'area' ? 14 : 11, left = sx - (w + lead) / 2, b: [number, number, number, number] = [left - pad, sy - half, left + lead + w + pad, sy + half];
      if (small && (b[0] < 4 || b[2] > cam.w - 4)) continue;   // no half names at the edges of a phone
      if (boxes.some((o) => b[0] - 5 < o[2] && b[2] + 5 > o[0] && b[1] - 4 < o[3] && b[3] + 4 > o[1])) continue;
      boxes.push(b); n++; if (type === 'landmark') sights++; this.shown.push({ box: b, e });
      g.globalAlpha = Math.min(1, (1 - d / max) * 5);
      if (type === 'area') { plate(b[0], b[1], b[2] - b[0], 28, 5, '#00684a'); g.beginPath(); g.roundRect(b[0] + 2.5, b[1] + 2.5, b[2] - b[0] - 5, 23, 3); g.lineWidth = 1.25; g.strokeStyle = '#fff'; g.stroke(); }
      if (type === 'landmark') plate(b[0], sy - 10, b[2] - b[0], 20, 4, '#74401c');
      const plain = type !== 'area' && type !== 'landmark';
      if (plain) {
        if (side) {
          plate(left - 1.5, sy - 10.5, side + 3, 21, 10.5, '#fff'); let at = left; g.font = PILL;
          codes.forEach((c, i) => { const r = [i ? 0 : 9, i === codes.length - 1 ? 9 : 0] as const; g.beginPath(); g.roundRect(at, sy - 9, pills[i]!, 18, [r[0], r[1], r[1], r[0]]); g.fillStyle = LINES[c.slice(0, 2)] ?? '#5c6b64'; g.fill(); g.fillStyle = '#fff'; g.fillText(c, at + 5, sy + .5); at += pills[i]!; });
        } else if (type === 'station') { g.beginPath(); g.arc(left + 5, sy, 4.5, 0, 7); g.fillStyle = '#5c6b64'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); }
      }
      g.font = font; if (plain) { g.strokeStyle = night ? '#06110dd9' : '#ffffffe6'; g.lineWidth = 3.5; g.strokeText(name, left + lead, sy + .5); }
      g.fillStyle = type === 'school' ? night ? '#a9d3f5' : '#1b4f80' : plain ? night ? '#eef4f0' : '#14231d' : '#fff'; g.fillText(name, left + lead, sy + .5);
    }
    g.globalAlpha = 1;
  }
}
