/** What covers the ground for someone on foot, every half metre of the island, from the finished tiles. For streetlife.ts and its check. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { decodeTile, KINDS, type Manifest, type TileData } from '../src/engine/format.ts';
import type { Terrain } from '../src/land/terrain.ts';

/** Open ground; a car park's or a block's own lane; a street; a crossing painted on one; and what nobody walks on: buildings, water, runways, rails. Where several lie over each other the last counts. */
export const OPEN = 0, LANE = 1, ROAD = 2, CROSSING = 3, SHUT = 4;
const NEVER = new Set([11, 12, 13, 14, 20, 23, 24]), ROADS = new Set([17, 18, 19, 25]), SERVICE = 16, PAINTED = 26;
/** A crossing as painted: its two ends, in the middle of each, and whether it has lights. */
export interface Strip { a: [number, number]; b: [number, number]; lit: boolean }
const TILE = 1000, N = 2000, STEP = TILE / N;

const gz = (f: string) => new Uint8Array(zlib.gunzipSync(fs.readFileSync(f)));
export class Footing {
  readonly strips: Strip[] = [];
  private at = new Map<string, Uint8Array>(); private m: Manifest;
  constructor(m: Manifest) { this.m = m; }
  key(x: number, y: number) { return `${Math.floor((x - this.m.x0) / TILE)}_${Math.floor((y - this.m.y0) / TILE)}`; }
  /** Lay a triangle down; the parts beyond the tile it is filed under go to the neighbours. */
  tri(v: number, p: number[]) {
    const i0 = Math.floor((Math.min(p[0]!, p[2]!, p[4]!) - this.m.x0) / TILE), i1 = Math.floor((Math.max(p[0]!, p[2]!, p[4]!) - this.m.x0) / TILE), j0 = Math.floor((Math.min(p[1]!, p[3]!, p[5]!) - this.m.y0) / TILE), j1 = Math.floor((Math.max(p[1]!, p[3]!, p[5]!) - this.m.y0) / TILE);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) this.fill(i, j, v, p);
  }
  private fill(ti: number, tj: number, v: number, t: number[]) {
    const id = `${ti}_${tj}`, ox = this.m.x0 + ti * TILE, oy = this.m.y0 + tj * TILE; let g = this.at.get(id); if (!g) this.at.set(id, g = new Uint8Array(N * N / 2));
    const x = [0, 2, 4].map((k) => (t[k]! - ox) / STEP), y = [1, 3, 5].map((k) => (t[k]! - oy) / STEP), y0 = Math.max(0, Math.ceil(Math.min(...y) - .5)), y1 = Math.min(N - 1, Math.floor(Math.max(...y) - .5));
    for (let j = y0; j <= y1; j++) {
      const cy = j + .5; let a = 1e9, b = -1e9; for (let k = 0; k < 3; k++) { const q = (k + 1) % 3, p0 = y[k]!, p1 = y[q]!; if (p0 === p1 || cy < Math.min(p0, p1) || cy > Math.max(p0, p1)) continue; const u = x[k]! + (x[q]! - x[k]!) * (cy - p0) / (p1 - p0); a = Math.min(a, u); b = Math.max(b, u); }
      for (let i = Math.max(0, Math.ceil(a - .5)), e = Math.min(N - 1, Math.floor(b - .5)); i <= e; i++) { const k = j * N + i, s = (k & 1) * 4, o = k >> 1; if ((g[o]! >> s & 15) < v) g[o] = g[o]! & ~(15 << s) | v << s; }
    }
  }
  cover(x: number, y: number): number {
    const u = x - this.m.x0, v = y - this.m.y0, i = Math.floor(u / TILE), j = Math.floor(v / TILE), g = this.at.get(`${i}_${j}`); if (!g) return SHUT;
    const k = Math.floor((v - j * TILE) / STEP) * N + Math.floor((u - i * TILE) / STEP); return g[k >> 1]! >> (k & 1) * 4 & 15;
  }
}

/** Reads every tile once, handing each on for whatever else it is wanted for. */
export function footing(dir: string, m: Manifest, land: Terrain, also?: (info: Manifest['tiles'][number], parts: TileData[], ox: number, oy: number) => void): Footing {
  const f = new Footing(m);
  for (const info of m.tiles) {
    if (!info.sg) continue; const [ti, tj] = info.id.split('_').map(Number) as [number, number], ox = m.x0 + ti * TILE - 512, oy = m.y0 + tj * TILE - 512, px = (v: number) => (v & 0xffff) / 32 + ox, py = (v: number) => (v >>> 16) / 32 + oy, z = (v: number) => v / 100 - 60;
    const parts = info.gz.flatMap((g, k) => g ? [decodeTile(gz(path.join(dir, `${info.id}.${k}.bin`)))] : []), recs = parts[0]!.buildings, paint: [number[], boolean][] = [];
    for (const t of parts) {
      const q = t.prims[2]; for (let i = 0; i < q.length; i += 6) { const mat = q[i + 4]! >>> 16, v = NEVER.has(mat) ? SHUT : mat === PAINTED ? CROSSING : ROADS.has(mat) ? ROAD : mat === SERVICE ? LANE : 0; if (!v) continue; const p = [px(q[i]!), py(q[i]!), px(q[i + 1]!), py(q[i + 1]!), px(q[i + 2]!), py(q[i + 2]!)]; f.tri(v, p); if (v === CROSSING) paint.push([p, (q[i + 5]! >>> 20 & 15) === 6]); }
      const r = t.prims[1]; for (let i = 0; i < r.length; i += 6) {
        if (r[i + 4]! >>> 16) continue; const p = [px(r[i]!), py(r[i]!), px(r[i + 1]!), py(r[i + 1]!), px(r[i + 2]!), py(r[i + 2]!)], g = land.at(p[0]!, p[1]!), rec = r[i + 5]! * 4, low = Math.min(z(r[i + 3]! & 0xffff), z(r[i + 3]! >>> 16), z(r[i + 4]! & 0xffff)), base = (recs[rec + 3]! >>> 16) / 10 - 60;
        if (KINDS[recs[rec]! >>> 24 & 15] === 'Structure' && low > g + 2.4 || base > g + 2.5 || low < g + .5) continue; f.tri(SHUT, p);
      }
    }
    f.strips.push(...strips(paint)); also?.(info, parts, ox, oy);
  }
  return f;
}

/** Puts the triangles of each painted crossing together again, and finds its ends. */
function strips(tris: [number[], boolean][]): Strip[] {
  const up = tris.map((_, i) => i), top = (i: number): number => up[i] === i ? i : up[i] = top(up[i]!), at = new Map<string, number>();
  tris.forEach(([p], i) => { for (const k of [0, 2, 4]) { const c = `${Math.round(p[k]! * 16)},${Math.round(p[k + 1]! * 16)}`, j = at.get(c); if (j === undefined) at.set(c, i); else up[top(i)] = top(j); } });
  const sets = new Map<number, number[]>(); tris.forEach((_, i) => { const r = top(i), l = sets.get(r); if (l) l.push(i); else sets.set(r, [i]); });
  return [...sets.values()].flatMap((l) => {
    const pts = l.flatMap((i) => [0, 2, 4].map((k) => [tris[i]![0][k]!, tris[i]![0][k + 1]!] as const)), mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length; let xx = 0, xy = 0, yy = 0;
    for (const [x, y] of pts) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; } const t = Math.atan2(2 * xy, xx - yy) / 2, dx = Math.cos(t), dy = Math.sin(t); let a = 1e9, b = -1e9, lo = 1e9, hi = -1e9;
    for (const [x, y] of pts) { const u = (x - mx) * dx + (y - my) * dy, v = (y - my) * dx - (x - mx) * dy; a = Math.min(a, u); b = Math.max(b, u); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    // one shorter than it is wide runs the other way
    const end = (u: number): [number, number] => [mx + dx * u - dy * (lo + hi) / 2, my + dy * u + dx * (lo + hi) / 2]; if (b - a < 3) return []; return [{ a: end(a), b: end(b), lit: tris[l[0]!]![1] }];
  });
}
