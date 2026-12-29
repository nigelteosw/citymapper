/**
 * What can be stood or driven on: the ground, and above it every bridge, viaduct, ramp, stair and footbridge. No drawing here.
 *
 * It is read from the same triangles that are drawn, so it cannot disagree with the picture. The worker that unpacks a tile also picks out
 * and indexes its raised surfaces (`raised`), so nothing is left to do on the main thread but look things up.
 */
import type { Vec3 } from '../engine/math.ts';

/** Materials of roof triangles, as numbered in pipeline/roads/decks.py and pipeline/walkways.py: road, track, footbridge and stair tops, and tunnel floors; and concrete, parapets and tunnel walls. */
const TOPS = new Set([16, 32, 33, 34, 35, 36, 43, 48]), SIDES = new Set([37, 45, 47, 50]), CEILING = 46;
/** Height of the ground's road surface over the bare terrain; see layer() in src/engine/shaders.ts and SURFACE in pipeline/roads/network.py. */
export const ROAD = .24;
/** Tiles are indexed in squares this wide, from `EDGE` metres outside them, as a triangle may reach a little beyond its own tile. */
const CELL = 16, EDGE = 40, SPAN = 1000 + 2 * EDGE, ROW = Math.ceil(SPAN / CELL);

/** Raised surfaces of one tile file, in metres from the tile's corner. Lists `ids[at[c]..at[c + 1]]` name what touches square c. */
export interface Raised {
  /** Nine numbers a triangle: three corners. `lid` marks those that are the roof of a tunnel. */
  tops: Float32Array; lid: Uint8Array; topAt: Uint32Array; topIds: Uint32Array;
  /** Six numbers for each upright face: x0, y0, x1, y1, bottom, top. */
  sides: Float32Array; sideAt: Uint32Array; sideIds: Uint32Array;
}

/** Pick the raised surfaces out of a tile file's roof triangles; null if it has none. Runs in the worker. */
export function raised(tris: Uint32Array): Raised | null {
  const tops: number[] = [], lid: number[] = [], sides: number[] = [], p = new Float64Array(9);
  for (let i = 0; i < tris.length; i += 6) {
    const m = tris[i + 4]! >>> 16, top = TOPS.has(m) || m === CEILING; if (!top && !SIDES.has(m)) continue;
    for (let k = 0; k < 3; k++) { const v = tris[i + k]!; p[k * 3] = (v & 0xffff) / 32 - 512; p[k * 3 + 1] = (v >>> 16) / 32 - 512; }
    p[2] = (tris[i + 3]! & 0xffff) / 100 - 60; p[5] = (tris[i + 3]! >>> 16) / 100 - 60; p[8] = (tris[i + 4]! & 0xffff) / 100 - 60;
    const ax = p[3]! - p[0]!, ay = p[4]! - p[1]!, az = p[5]! - p[2]!, bx = p[6]! - p[0]!, by = p[7]! - p[1]!, bz = p[8]! - p[2]!;
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, n = Math.hypot(nx, ny, nz); if (n < 1e-6) continue;
    if (top) { if (Math.abs(nz) > n * .5) { tops.push(...p); lid.push(+(m === CEILING)); } continue; }
    if (Math.abs(nz) > n * .2) continue;
    let a = 0, b = 3, far = -1; for (const [u, v] of [[0, 3], [3, 6], [6, 0]] as const) { const d = Math.hypot(p[u]! - p[v]!, p[u + 1]! - p[v + 1]!); if (d > far) { far = d; a = u; b = v; } }
    const lo = Math.min(p[2]!, p[5]!, p[8]!), hi = Math.max(p[2]!, p[5]!, p[8]!); if (far > .05 && hi - lo > .5) sides.push(p[a]!, p[a + 1]!, p[b]!, p[b + 1]!, lo, hi);
  }
  if (!tops.length && !sides.length) return null;
  const [topAt, topIds] = grid(tops, 9, 3, 3), [sideAt, sideIds] = grid(sides, 6, 2, 2);
  return { tops: Float32Array.from(tops), lid: Uint8Array.from(lid), topAt, topIds, sides: Float32Array.from(sides), sideAt, sideIds };
}
const cell = (v: number) => Math.min(ROW - 1, Math.max(0, Math.floor((v + EDGE) / CELL)));
/** Which records touch which square. Each record of `size` numbers starts with `points` corners, `step` apart. */
function grid(v: number[], size: number, points: number, step: number): [Uint32Array, Uint32Array] {
  const at = new Uint32Array(ROW * ROW + 1), n = v.length / size, box = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < points; k++) { const x = v[i * size + k * step]!, y = v[i * size + k * step + 1]!; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    box.set([cell(x0 - .1), cell(x1 + .1), cell(y0 - .1), cell(y1 + .1)], i * 4);
    for (let b = box[i * 4 + 2]!; b <= box[i * 4 + 3]!; b++) for (let a = box[i * 4]!; a <= box[i * 4 + 1]!; a++) at[b * ROW + a + 1]!++;
  }
  for (let c = 0; c < ROW * ROW; c++) at[c + 1]! += at[c]!;
  const ids = new Uint32Array(at[ROW * ROW]!), next = at.slice();
  for (let i = 0; i < n; i++) for (let b = box[i * 4 + 2]!; b <= box[i * 4 + 3]!; b++) for (let a = box[i * 4]!; a <= box[i * 4 + 1]!; a++) ids[next[b * ROW + a]!++] = i;
  return [at, ids];
}

/** `deck` is false on the ground. */
export interface Floor { z: number; deck: boolean }
/** An upright face in the way: its ends, bottom and top. */
export type Side = [number, number, number, number, number, number];

export class Surfaces {
  private tiles = new Map<number, { x: number; y: number; r: Raised }[]>(); private ground: (x: number, y: number) => number;
  /** `ground` gives the bare terrain. */
  constructor(ground: (x: number, y: number) => number) { this.ground = ground; }
  /** Take in one tile file; x, y is the tile's south-west corner. */
  add(x: number, y: number, r: Raised) { const k = this.key(x, y), l = this.tiles.get(k); if (l) l.push({ x, y, r }); else this.tiles.set(k, [{ x, y, r }]); }
  private key(x: number, y: number) { return Math.floor(x / 1000) * 1000 + Math.floor(y / 1000); }
  /** Call f with each tile file whose raised parts may reach a point. */
  private near(x: number, y: number, f: (x: number, y: number, r: Raised) => void) {
    const u = x - Math.floor(x / 1000) * 1000, v = y - Math.floor(y / 1000) * 1000;
    for (let a = u < EDGE ? -1 : 0; a <= (u > 1000 - EDGE ? 1 : 0); a++) for (let b = v < EDGE ? -1 : 0; b <= (v > 1000 - EDGE ? 1 : 0); b++) for (const t of this.tiles.get(this.key(x + a * 1000, y + b * 1000)) ?? []) f(t.x, t.y, t.r);
  }
  /** Height of every raised surface over a point, in no order. */
  private each(x: number, y: number, f: (z: number, lid: boolean) => void) {
    this.near(x, y, (ox, oy, r) => {
      const px = x - ox, py = y - oy, c = cell(py) * ROW + cell(px), t = r.tops;
      for (let q = r.topAt[c]!; q < r.topAt[c + 1]!; q++) {
        const i = r.topIds[q]! * 9, x0 = t[i]!, y0 = t[i + 1]!, ax = t[i + 3]! - x0, ay = t[i + 4]! - y0, bx = t[i + 6]! - x0, by = t[i + 7]! - y0, d = ax * by - ay * bx, u = ((px - x0) * by - (py - y0) * bx) / d, v = (ax * (py - y0) - ay * (px - x0)) / d;
        // corners are rounded to 1/32 m, so neighbours may leave a hairline between them: reach 6 cm past every edge
        const e = .06 / Math.abs(d); if (u < -e * Math.hypot(bx, by) || v < -e * Math.hypot(ax, ay) || u + v > 1 + e * Math.hypot(bx - ax, by - ay)) continue;
        f(t[i + 2]! + u * (t[i + 5]! - t[i + 2]!) + v * (t[i + 8]! - t[i + 2]!), r.lid[r.topIds[q]!] === 1);
      }
    });
  }
  /**
   * What someone or something at height z has under them: the highest surface no more than `up` metres above z. Pass your own height, so that on
   * a flyover you get the flyover, and below it the road below. The ground counts, as at road level, except over an open cutting.
   */
  at(x: number, y: number, z: number, up = .6): Floor {
    const g = this.ground(x, y) + ROAD; let best = -Infinity, low = -Infinity, shut = false;
    this.each(x, y, (h, lid) => { if (lid) shut = true; else if (h <= z + up && h > best) best = h; if (!lid && h < g - .04 && h > low) low = h; });
    if (g <= z + up && g >= best && (low === -Infinity || shut)) return { z: g, deck: false };
    return best > -Infinity ? { z: best, deck: true } : low > -Infinity ? { z: low, deck: true } : { z: g, deck: false };
  }
  /** Height of the lowest raised surface more than `up` above z, or Infinity: what is overhead. It is the top of that surface; bridges are .3 to 1.9 m thick. */
  over(x: number, y: number, z: number, up = .6): number { let low = Infinity; this.each(x, y, (h) => { if (h > z + up && h < low) low = h; }); return low; }
  /** Parapets, abutments and piers within r metres that stand in the way of a body with its feet at z: taller than it can step over, and not over its head. */
  sides(x: number, y: number, z: number, r: number, step = .7, tall = 1.9): Side[] {
    const out: Side[] = [], seen = new Set<string>();
    for (let gx = x - r; ; gx = Math.min(gx + CELL, x + r)) {
      for (let gy = y - r; ; gy = Math.min(gy + CELL, y + r)) {
        this.near(gx, gy, (ox, oy, t) => {
          const c = cell(gy - oy) * ROW + cell(gx - ox), k = `${ox},${oy},${t.sides.length},${t.tops.length},${c}`; if (seen.has(k)) return; seen.add(k);
          for (let q = t.sideAt[c]!; q < t.sideAt[c + 1]!; q++) {
            const i = t.sideIds[q]! * 6, s = t.sides; if (s[i + 5]! < z + step || s[i + 4]! > z + tall) continue;
            const x0 = s[i]! + ox, y0 = s[i + 1]! + oy, x1 = s[i + 2]! + ox, y1 = s[i + 3]! + oy, dx = x1 - x0, dy = y1 - y0, u = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
            if (Math.hypot(x - x0 - dx * u, y - y0 - dy * u) <= r) out.push([x0, y0, x1, y1, s[i + 4]!, s[i + 5]!]);
          }
        });
        if (gy >= y + r) break;
      }
      if (gx >= x + r) break;
    }
    return out;
  }
  /** The first surface that a ray meets, raised or ground; null if none within `far` metres. */
  hit(from: Vec3, dir: Vec3, far = 6000): Vec3 | null {
    const flat = Math.hypot(dir[0], dir[1]), step = 8 / Math.max(flat, .05); let best = far, was = 0, met = false;
    for (let t = 0; t < best + step && t <= far; t += step) {
      const x = from[0] + dir[0] * t, y = from[1] + dir[1] * t;
      if (from[2] + dir[2] * (t - step) < 250) this.near(x, y, (ox, oy, r) => {          // nothing is higher
        const c = cell(y - oy) * ROW + cell(x - ox), v = r.tops;
        for (let q = r.topAt[c]!; q < r.topAt[c + 1]!; q++) {
          const i = r.topIds[q]! * 9, a = [v[i]! + ox - from[0], v[i + 1]! + oy - from[1], v[i + 2]! - from[2]] as const, e = [v[i + 3]! - v[i]!, v[i + 4]! - v[i + 1]!, v[i + 5]! - v[i + 2]!] as const, f = [v[i + 6]! - v[i]!, v[i + 7]! - v[i + 1]!, v[i + 8]! - v[i + 2]!] as const;
          const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]] as const, nd = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2]; if (Math.abs(nd) < 1e-9) continue;
          const s = (n[0] * a[0] + n[1] * a[1] + n[2] * a[2]) / nd; if (s < .1 || s >= best) continue;
          const px = dir[0] * s - a[0], py = dir[1] * s - a[1], d = e[0] * f[1] - e[1] * f[0], u = (px * f[1] - py * f[0]) / d, w = (e[0] * py - e[1] * px) / d; if (u < 0 || w < 0 || u + w > 1) continue;
          best = s; met = true;
        }
      });
      const under = (s: number) => { const x = from[0] + dir[0] * s, y = from[1] + dir[1] * s, z = this.ground(x, y) + ROAD; return from[2] + dir[2] * s < z && !this.at(x, y, z).deck; };
      if (t > 0 && under(t)) { let lo = was, hi = t; for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (under(mid)) hi = mid; else lo = mid; } if (hi < best) { best = hi; met = true; } break; }
      was = t;
    }
    return met ? [from[0] + dir[0] * best, from[1] + dir[1] * best, from[2] + dir[2] * best] : null;
  }
}
