/**
 * Takes out what makes buildings clip into each other. Works on the finished tiles in public/city, so it needs none of the downloads:
 *
 *   node pipeline/unclip.ts [folder] [--dry]
 *
 * Four things are put right, in this order:
 *  1. Blocks drawn twice. HDB's outline and OpenStreetMap's of the same block do not always match well enough for footprints.py to pair them.
 *     The one that is less good goes. So does a building that stands wholly inside a taller one, where nobody can see it.
 *  2. Roofs of terraces and shophouses. bake.py lays a pitched roof over the smallest rectangle round a house, which pokes into the neighbours'.
 *     Here each is laid again on the house's own corners, with its ridge along the row, and houses in a row that differ by less than a metre share one height.
 *  3. Walls of different buildings in one plane, which flicker. Those covered whole by another go; the rest step back by a few centimetres.
 *  4. Flat roofs at one height that overlap, which flicker too: one goes down by a few centimetres.
 *
 * A second run leaves tiles alone that are as the last run left them. It belongs after split.py and index.py; `npm run data:build` and `npm run deploy` run it.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { BUILDING_WORDS, CLUSTER_WORDS, decodeTile, KINDS, MAGIC, type Manifest, PRIM_WORDS, type TileData } from '../src/engine/format.ts';

const Q = 32, ZQ = 100, Z0 = 60;
type Meta = [string, string, string, string, number, number] | 0;
/** Where a primitive is: its level of the tile, and its first word there. */
interface Wall { l: number; at: number }
interface Level { k: number; t: TileData; gone: [Set<number>, Set<number>]; dirty: boolean }
export interface Building {
  id: number; tile: Tile; kind: string; rec: Uint32Array; meta: Meta; walls: Wall[]; tris: Wall[]; gone: boolean;
  x0: number; y0: number; x1: number; y1: number; z0: number; z1: number; area: number;
}
interface Tile { id: string; ox: number; oy: number; levels: Level[]; buildings: Building[] }

// --- reading and writing
const lo16 = (v: number) => v & 0xffff, hi16 = (v: number) => v >>> 16;
/** A wall as numbers in metres: x0, y0, x1, y1, bottom, top. */
export function wallOf(t: Tile, w: Wall): [number, number, number, number, number, number] {
  const p = t.levels[w.l]!.t.prims[0], a = p[w.at]!, b = p[w.at + 1]!, z = p[w.at + 2]!;
  return [lo16(a) / Q + t.ox, hi16(a) / Q + t.oy, lo16(b) / Q + t.ox, hi16(b) / Q + t.oy, lo16(z) / ZQ - Z0, hi16(z) / ZQ - Z0];
}
/** A triangle as nine numbers in metres. */
export function triOf(t: Tile, w: Wall): number[] {
  const p = t.levels[w.l]!.t.prims[1], i = w.at;
  return [lo16(p[i]!) / Q + t.ox, hi16(p[i]!) / Q + t.oy, lo16(p[i + 3]!) / ZQ - Z0, lo16(p[i + 1]!) / Q + t.ox, hi16(p[i + 1]!) / Q + t.oy, hi16(p[i + 3]!) / ZQ - Z0,
    lo16(p[i + 2]!) / Q + t.ox, hi16(p[i + 2]!) / Q + t.oy, lo16(p[i + 4]!) / ZQ - Z0];
}
const qx = (v: number, o: number) => Math.max(0, Math.min(65535, Math.round((v - o) * Q))), qz = (v: number) => Math.max(0, Math.min(65535, Math.round((v + Z0) * ZQ)));
const xy = (t: Tile, x: number, y: number) => (qx(x, t.ox) | qx(y, t.oy) << 16) >>> 0;
function setWall(t: Tile, w: Wall, v: [number, number, number, number, number, number]) {
  const l = t.levels[w.l]!, p = l.t.prims[0]; p[w.at] = xy(t, v[0], v[1]); p[w.at + 1] = xy(t, v[2], v[3]); p[w.at + 2] = (qz(v[4]) | qz(v[5]) << 16) >>> 0; l.dirty = true;
}
function setTri(t: Tile, w: Wall, v: number[]) {
  const l = t.levels[w.l]!, p = l.t.prims[1], i = w.at; for (let k = 0; k < 3; k++) p[i + k] = xy(t, v[k * 3]!, v[k * 3 + 1]!);
  p[i + 3] = (qz(v[2]!) | qz(v[5]!) << 16) >>> 0; p[i + 4] = (qz(v[8]!) | (p[i + 4]! & 0xffff0000)) >>> 0; l.dirty = true;
}

export function readCity(dir: string): { m: Manifest; tiles: Tile[] } {
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as Manifest, tiles: Tile[] = []; let base = 0;
  for (const info of m.tiles) {
    const [a, b] = info.id.split('_').map(Number) as [number, number], from = base; base += info.n[0]; if (!info.sg) continue;
    const t: Tile = { id: info.id, ox: m.x0 + a * m.tile - 512, oy: m.y0 + b * m.tile - 512, levels: [], buildings: [] };
    const metas: Meta[] = info.meta ? JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, `${info.id}.meta`))).toString()) : [];
    info.gz.forEach((size, k) => { if (size) t.levels.push({ k, t: decodeTile(new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(dir, `${info.id}.${k}.bin`))))), gone: [new Set(), new Set()], dirty: false }); });
    const recs = t.levels.find((l) => l.k === 0)?.t.buildings ?? new Uint32Array(0);
    for (let i = 0; i < recs.length / BUILDING_WORDS; i++) {
      const rec = recs.subarray(i * 4, i * 4 + 4); t.buildings.push({ id: from + i, tile: t, kind: KINDS[rec[0]! >>> 24 & 15]!, rec, meta: metas[i] ?? 0, walls: [], tris: [], gone: false, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, z0: 1e9, z1: -1e9, area: 0 });
    }
    t.levels.forEach((l, li) => {
      const w = l.t.prims[0]; for (let i = 0; i < w.length; i += 4) t.buildings[w[i + 3]!]?.walls.push({ l: li, at: i });
      const r = l.t.prims[1]; for (let i = 0; i < r.length; i += 6) if (r[i + 4]! >>> 16 === 0) t.buildings[r[i + 5]!]?.tris.push({ l: li, at: i });      // other materials keep paint in the last word, not a building
    });
    for (const q of t.buildings) if (q.id !== from) measure(q);
    tiles.push(t);
  }
  return { m, tiles };
}
function measure(b: Building) {
  b.x0 = b.y0 = b.z0 = 1e9; b.x1 = b.y1 = b.z1 = -1e9; b.area = 0; const grow = (x: number, y: number, z: number) => { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z); };
  for (const w of b.walls) { const v = wallOf(b.tile, w); grow(v[0], v[1], v[4]); grow(v[2], v[3], v[5]); }
  for (const w of b.tris) { const v = triOf(b.tile, w); for (let k = 0; k < 9; k += 3) grow(v[k]!, v[k + 1]!, v[k + 2]!); const d = ((v[3]! - v[0]!) * (v[7]! - v[1]!) - (v[6]! - v[0]!) * (v[4]! - v[1]!)) / 2; if (d > 0) b.area += d; }
}

/** The inverse of unpack() in src/engine/format.ts, as pack() in split.py does it. */
function pack(a: Uint32Array, words: number): Uint8Array {
  const u = new Uint16Array(a.buffer, a.byteOffset, a.length * 2), cols = words * 2, n = u.length, out = new Uint8Array(n * 2), rows = n / cols;
  for (let c = 0, i = 0; c < cols; c++) { let was = 0; for (let r = 0; r < rows; r++, i++) { const v = u[r * cols + c]!, d = v - was & 0xffff; was = v; out[i] = d & 255; out[i + n] = d >> 8; } }
  return out;
}
/** A level as a tile file again, without the primitives that have gone. */
function encode(t: Tile, l: Level): { file: Buffer; crc: string; n: number[] } {
  const c = l.t.clusters, f = new Float32Array(c.buffer, c.byteOffset, c.length), count = [0, 0, 0, 0];
  const prims = l.t.prims.map((p) => new Uint32Array(p.length)) as unknown as TileData['prims'], cl = new Uint32Array(c.length), clf = new Float32Array(cl.buffer); let nc = 0;
  for (let i = 0; i < c.length; i += CLUSTER_WORDS) {
    const kind = c[i + 1]! >>> 16, words = PRIM_WORDS[kind]!, first = c[i]!, many = c[i + 1]! & 0xffff, at = count[kind]!, gone = kind < 2 ? l.gone[kind as 0 | 1] : undefined; let kept = 0;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let q = first; q < first + many; q++) {
      if (gone?.has(q * words)) continue; prims[kind]!.set(l.t.prims[kind]!.subarray(q * words, (q + 1) * words), (at + kept) * words); kept++;
      if (kind < 2) { const v = kind ? triOf(t, { l: t.levels.indexOf(l), at: q * words }) : wallOf(t, { l: t.levels.indexOf(l), at: q * words }); const pts = kind ? [v.slice(0, 3), v.slice(3, 6), v.slice(6, 9)] : [[v[0]!, v[1]!, v[4]!], [v[2]!, v[3]!, v[5]!]]; for (const p of pts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, p[k]!); hi[k] = Math.max(hi[k]!, p[k]!); } }
    }
    if (!kept) continue; const o = nc++ * CLUSTER_WORDS; cl.set(c.subarray(i, i + CLUSTER_WORDS), o); cl[o] = at; cl[o + 1] = kept | kind << 16; count[kind] = at + kept;
    if (kind < 2) for (let k = 0; k < 3; k++) { clf[o + 4 + k] = Math.min(f[i + 4 + k]! + (kept < many ? 1e9 : 0), lo[k]!); clf[o + 8 + k] = Math.max(f[i + 8 + k]! - (kept < many ? 1e9 : 0), hi[k]!); }
  }
  const cut = prims.map((p, k) => p.slice(0, count[k]! * PRIM_WORDS[k]!)), body = Buffer.concat([pack(l.t.buildings, BUILDING_WORDS), ...cut.map((p, k) => pack(p, PRIM_WORDS[k]!)), pack(cl.slice(0, nc * CLUSTER_WORDS), CLUSTER_WORDS)]);
  const n = [l.t.buildings.length / BUILDING_WORDS, ...count, nc], sizes = Buffer.from(Uint32Array.from([MAGIC, ...n]).buffer), crc = zlib.crc32(body, zlib.crc32(sizes)) >>> 0;
  return { file: zlib.gzipSync(Buffer.concat([sizes, Buffer.from(Uint32Array.of(crc).buffer), body]), { level: 9 }), crc: crc.toString(16).padStart(8, '0'), n };
}

// --- geometry
/** Height of a building's roof at a place, or -Infinity beside it. */
function top(tris: number[][], x: number, y: number): number {
  let z = -Infinity;
  for (const t of tris) {
    const ux = t[3]! - t[0]!, uy = t[4]! - t[1]!, vx = t[6]! - t[0]!, vy = t[7]! - t[1]!, d = ux * vy - vx * uy; if (Math.abs(d) < 1e-6) continue;
    const px = x - t[0]!, py = y - t[1]!, a = (px * vy - vx * py) / d, b = (ux * py - px * uy) / d; if (a >= 0 && b >= 0 && a + b <= 1) z = Math.max(z, t[2]! + a * (t[5]! - t[2]!) + b * (t[8]! - t[2]!));
  }
  return z;
}
const trisIn = (b: Building, x0: number, y0: number, x1: number, y1: number) => b.tris.map((w) => triOf(b.tile, w)).filter((t) => Math.min(t[0]!, t[3]!, t[6]!) < x1 && Math.max(t[0]!, t[3]!, t[6]!) > x0 && Math.min(t[1]!, t[4]!, t[7]!) < y1 && Math.max(t[1]!, t[4]!, t[7]!) > y0);
/** What two buildings share on the ground: area, how much of it has a's roof under b's and the other way about, and how close the two roofs come. */
export interface Lap { a: Building; b: Building; area: number; under: number; over: number; level: number }
export function laps(all: Building[], cell = 50): Lap[] {
  const grid = new Map<number, Building[]>(), out: Lap[] = [], seen = new Set<number>(), use = all.filter((b) => !b.gone && b.tris.length && b.walls.length && b.x1 - b.x0 < 900 && b.y1 - b.y0 < 900);
  for (const b of use) for (let i = Math.floor(b.x0 / cell); i <= b.x1 / cell; i++) for (let j = Math.floor(b.y0 / cell); j <= b.y1 / cell; j++) { const k = i * 4096 + j, l = grid.get(k); if (l) l.push(b); else grid.set(k, [b]); }
  for (const list of grid.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i]!, b = list[j]!, x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1), y0 = Math.max(a.y0, b.y0), y1 = Math.min(a.y1, b.y1); if (x1 - x0 < .3 || y1 - y0 < .3 || Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) < .5) continue;
    const key = Math.min(a.id, b.id) * 262144 + Math.max(a.id, b.id); if (seen.has(key)) continue; seen.add(key);
    const ta = trisIn(a, x0, y0, x1, y1), tb = trisIn(b, x0, y0, x1, y1); if (!ta.length || !tb.length) continue;
    const N = 12, dx = (x1 - x0) / N, dy = (y1 - y0) / N; let n = 0, under = 0, over = 0, level = 0;
    // off centre, or a party wall that runs from corner to corner of the shared box would have every sample of the diagonal on it
    for (let p = 0; p < N; p++) for (let q = 0; q < N; q++) { const x = x0 + (p + .37) * dx, y = y0 + (q + .58) * dy, za = top(ta, x, y); if (za === -Infinity) continue; const zb = top(tb, x, y); if (zb === -Infinity) continue; n++; if (za < zb - .02) under++; else if (zb < za - .02) over++; else level++; }
    if (n * dx * dy > .8) out.push({ a, b, area: n * dx * dy, under: under / n, over: over / n, level: level / n });
  }
  return out;
}

// --- 1. blocks drawn twice
const SHORT: Record<string, string> = { avenue: 'ave', street: 'st', road: 'rd', drive: 'dr', crescent: 'cres', central: 'ctrl', close: 'cl', place: 'pl', north: 'nth', south: 'sth', bukit: 'bt', jalan: 'jln', lorong: 'lor', upper: 'upp', gardens: 'gdns', terrace: 'ter', heights: 'hts', park: 'pk', commonwealth: "c'wealth", tanjong: 'tg', kampong: 'kg', block: 'blk' };
/** An address in one spelling: HDB writes Ave, OpenStreetMap Avenue. */
export const plain = (s: string) => s.toLowerCase().split(/[\s,.]+/).map((w) => SHORT[w] ?? w).filter((w) => w && w !== 'blk').join(' ');
const address = (b: Building) => b.meta ? plain(b.meta[1] || b.meta[0]) : '', osm = (b: Building) => b.meta ? b.meta[3] : '';
/** Records of one building: a landmark is several, one for each colour. */
const siteKey = (b: Building) => b.meta ? osm(b) && !osm(b).startsWith('auto') ? osm(b) : `${b.meta[4]},${b.meta[5]}` : `#${b.id}`;
/** A plain block: walls all the way round from the ground up, under one roof. */
function solid(b: Building): boolean {
  const ends = new Map<string, number>(); let low = 0;
  for (const w of b.walls) { const v = wallOf(b.tile, w); if (v[4] > b.z0 + .3) continue; low++; for (const [k, s] of [[`${v[0]},${v[1]}`, 1], [`${v[2]},${v[3]}`, -1]] as const) ends.set(k, (ends.get(k) ?? 0) + s); }
  return low > 2 && b.kind !== 'Shelter' && b.kind !== 'Structure' && [...ends.values()].every((v) => v === 0);
}
export function twins(all: Building[]): { doubles: Building[]; hidden: Building[] } {
  const sites = new Map<string, Building[]>(); for (const b of all) { const k = siteKey(b), l = sites.get(k); if (l) l.push(b); else sites.set(k, [b]); }
  const doubles = new Set<Building>(), hidden = new Set<Building>(), at = (b: Building) => sites.get(siteKey(b))!, footprint = (b: Building) => Math.max(...at(b).map((q) => q.area));
  for (const p of laps(all)) {
    const { a, b } = p; if (doubles.has(a) || doubles.has(b) || hidden.has(a) || hidden.has(b) || osm(a).startsWith('mrt') || osm(b).startsWith('mrt') || !a.meta || !b.meta) continue;
    const share = p.area / Math.max(1, Math.min(a.area, b.area)), alike = p.area / Math.max(1, a.area + b.area - p.area), tall = (Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)) / Math.max(1, Math.min(a.z1 - a.z0, b.z1 - b.z0));
    if (siteKey(a) !== siteKey(b) && tall > .6) {
      const hdb = !osm(a) ? a : !osm(b) ? b : undefined, other = hdb === a ? b : a;
      if (hdb && osm(other)) {
        const same = address(a) !== '' && address(a) === address(b), size = footprint(other) / Math.max(1, hdb.area);
        if (same && share > .12 && size < 2.2 && size > .4 || alike > .45) {
          // a site HDB still lists as being built, or a building modelled piece by piece, gives way to or stands in for the plain outline
          if (hdb.kind === 'Under construction' || at(other).length > 2) doubles.add(hdb); else for (const q of at(other)) doubles.add(q);
          continue;
        }
      } else if (alike > .72 && at(a).length === 1 && at(b).length === 1) { doubles.add(a.z1 > b.z1 ? b : a); continue; }
    }
    for (const [q, r, below] of [[a, b, p.under], [b, a, p.over]] as const) if (p.area > q.area * .985 && below > .995 && r.z0 < q.z0 + .4 && solid(r) && solid(q)) { hidden.add(q); break; }
  }
  return { doubles: [...doubles], hidden: [...hidden] };
}
/** Take a building out, with the inner faces of its parapet, which bake.py files under the tile. */
function remove(b: Building) {
  b.gone = true; const t = b.tile; for (const w of b.walls) { t.levels[w.l]!.gone[0].add(w.at); t.levels[w.l]!.dirty = true; } for (const w of b.tris) { t.levels[w.l]!.gone[1].add(w.at); t.levels[w.l]!.dirty = true; }
  const ring = b.walls.map((w) => wallOf(t, w)), near = (x: number, y: number) => ring.some((s) => { const dx = s[2] - s[0], dy = s[3] - s[1], u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - s[0] - dx * u, y - s[1] - dy * u) < .45; });
  for (const w of t.buildings[0]!.walls) { const v = wallOf(t, w); if (Math.abs(v[5] - b.z1) > 3 || !ring.some((s) => Math.abs(s[5] - v[5]) < .015) || v[0] < b.x0 - 1 || v[0] > b.x1 + 1 || v[1] < b.y0 - 1 || v[1] > b.y1 + 1 || !near(v[0], v[1]) || !near(v[2], v[3])) continue; t.levels[w.l]!.gone[0].add(w.at); }
}

// --- 2. pitched roofs of houses in a row
type P2 = [number, number];
export interface House { b: Building; q: [P2, P2, P2, P2]; eave: number; ridge: number; party: [number, number, number, number] }
/** The four corners a house's roof should stand on: its own, or those of the rectangle moved onto the nearest of them. Null if it is not such a house. */
export function house(b: Building): House | null {
  if (b.gone || b.tris.length !== 6 || b.walls.length < 4) return null;
  const tris = b.tris.map((w) => triOf(b.tile, w)), zs = tris.flatMap((t) => [t[2]!, t[5]!, t[8]!]), eave = Math.min(...zs), ridge = Math.max(...zs); if (ridge - eave < .3) return null;
  const seen = new Map<string, P2>(); for (const t of tris) for (let k = 0; k < 9; k += 3) if (Math.abs(t[k + 2]! - eave) < .011) seen.set(`${t[k]},${t[k + 1]}`, [t[k]!, t[k + 1]!]); if (seen.size !== 4) return null;
  const mid = [...seen.values()].reduce((s, p) => [s[0]! + p[0] / 4, s[1]! + p[1] / 4], [0, 0]) as P2, turn = (p: P2) => Math.atan2(p[1] - mid[1], p[0] - mid[0]);
  const ends: P2[] = []; for (const w of b.walls) { const v = wallOf(b.tile, w); if (Math.abs(v[5] - eave) > .015) return null; ends.push([v[0], v[1]]); }
  let q = [...seen.values()].sort((a, c) => turn(a) - turn(c)); const short = Math.min(Math.hypot(q[1]![0] - q[0]![0], q[1]![1] - q[0]![1]), Math.hypot(q[2]![0] - q[1]![0], q[2]![1] - q[1]![1]));
  if (ends.length === 4) q = [...ends].sort((a, c) => turn(a) - turn(c));
  else q = q.map((p) => { const c = ends.reduce((s, e) => Math.hypot(e[0] - p[0], e[1] - p[1]) < Math.hypot(s[0] - p[0], s[1] - p[1]) ? e : s, ends[0]!); return Math.hypot(c[0] - p[0], c[1] - p[1]) < short * .3 ? c : p; });
  let area = 0; for (let k = 0; k < 4; k++) { const [x, y] = q[k]!, [u, v] = q[(k + 1) % 4]!, [r, s] = q[(k + 2) % 4]!; area += (x * v - u * y) / 2; if ((u - x) * (s - v) - (v - y) * (r - u) < .5) return null; }      // must stay convex
  return area > 8 ? { b, q: q as House['q'], eave, ridge, party: [0, 0, 0, 0] } : null;
}
/** Six triangles over four corners, with the ridge from the middle of side 3 to the middle of side 1, set in at both ends by `inset` of its length. */
export function pitched(q: House['q'], eave: number, ridge: number, inset: number): number[][] {
  const [a, b, c, d] = q, m0: P2 = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], m1: P2 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], R = (u: number) => [m0[0] + (m1[0] - m0[0]) * u, m0[1] + (m1[1] - m0[1]) * u, ridge], r0 = R(inset), r1 = R(1 - inset), [A, B, C, D] = [a, b, c, d].map((p) => [...p, eave]) as [number[], number[], number[], number[]];
  return [[A, B, r1], [A, r1, r0], [C, D, r0], [C, r0, r1], [D, A, r0], [B, C, r1]].map((t) => t.flat() as number[]);
}
function terraces(all: Building[]): { laid: number; rows: number } {
  const houses = all.map(house).filter((h): h is House => !!h), grid = new Map<number, [House, number][]>(), side = (h: House, k: number) => [h.q[k]!, h.q[(k + 1) % 4]!] as const;
  const key = (x: number, y: number) => Math.floor(x / 12) * 8192 + Math.floor(y / 12); for (const h of houses) for (let k = 0; k < 4; k++) { const [a, b] = side(h, k), i = key((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), l = grid.get(i); if (l) l.push([h, k]); else grid.set(i, [[h, k]]); }
  // a party wall: two sides back to back, close together, and side by side for much of their length
  const pairs: [House, House][] = [];
  for (const h of houses) for (let k = 0; k < 4; k++) {
    const [a, b] = side(h, k), l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [o, s] of grid.get(key(mx + i * 12, my + j * 12)) ?? []) {
      if (o === h) continue; const [c, d] = side(o, s), w = Math.hypot(d[0] - c[0], d[1] - c[1]), ex = (d[0] - c[0]) / w, ey = (d[1] - c[1]) / w; if (dx * ex + dy * ey > -.97) continue;
      const off = Math.abs(((c[0] + d[0]) / 2 - a[0]) * dy - ((c[1] + d[1]) / 2 - a[1]) * dx), u = (c[0] - a[0]) * dx + (c[1] - a[1]) * dy, v = (d[0] - a[0]) * dx + (d[1] - a[1]) * dy, on = Math.min(l, Math.max(u, v)) - Math.max(0, Math.min(u, v)); if (off > 1.1 || on < Math.min(l, w) * .4) continue;
      h.party[k]! += on; if (h.b.id < o.b.id) pairs.push([h, o]);
    }
  }
  // houses in a row with nearly the same height get the same
  const up = new Map<House, House>(), find = (h: House): House => { let r = h; while (up.has(r)) r = up.get(r)!; while (up.has(h)) { const n = up.get(h)!; if (n !== r) up.set(h, r); h = n; } return r; }, span = new Map<House, [number, number, House[]]>(); for (const h of houses) span.set(h, [h.eave, h.eave, [h]]);
  for (const [a, b] of pairs.sort((p, q) => Math.abs(p[0].eave - p[1].eave) - Math.abs(q[0].eave - q[1].eave))) {
    const x = find(a), y = find(b); if (x === y) continue; const s = span.get(x)!, t = span.get(y)!, lo = Math.min(s[0], t[0]), hi = Math.max(s[1], t[1]); if (hi - lo > 1.4) continue; up.set(y, x); span.set(x, [lo, hi, [...s[2], ...t[2]]]); span.delete(y);
  }
  const middle = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!; let rows = 0;
  for (const [, , row] of span.values()) if (row.length > 1) { rows++; const e = middle(row.map((h) => h.eave)), r = middle(row.map((h) => h.ridge - h.eave)); for (const h of row) { h.eave = e; h.ridge = e + r; } }
  let laid = 0;
  for (const h of houses) {
    const len = (k: number) => { const [a, b] = side(h, k); return Math.hypot(b[0] - a[0], b[1] - a[1]); }, p = h.party, joined = p[0]! + p[2]! > 0 || p[1]! + p[3]! > 0; let turn: boolean, inset = 0;
    if (joined) turn = p[0]! + p[2]! > p[1]! + p[3]!;                    // the ridge runs from party wall to party wall
    else { const a = (len(0) + len(2)) / 2, b = (len(1) + len(3)) / 2; turn = a < b; const long = Math.max(a, b), wide = Math.min(a, b); if (long > 1.7 * wide) turn = !turn; else inset = Math.min(.49, wide / 2 / long); }      // as roof() in bake.py has it
    const q = (turn ? [h.q[1], h.q[2], h.q[3], h.q[0]] : h.q) as House['q'], t = h.b.tile, now = pitched(q, h.eave, h.ridge, inset), was = h.b.tris.map((w) => triOf(t, w));
    if (now.every((n) => was.some((w) => [0, 3, 6].some((s) => n.every((v, i) => Math.abs(v - w[(i + s) % 9]!) < .06))))) continue;
    now.forEach((v, i) => setTri(t, h.b.tris[i]!, v)); for (const w of h.b.walls) { const v = wallOf(t, w); v[5] = h.eave; setWall(t, w, v); } measure(h.b); laid++;
  }
  return { laid, rows };
}

// --- 3. walls in one plane
const STEP = .08;
function coplanar(all: Building[]): { covered: number; stepped: number } {
  type Face = { b: Building; w: Wall; v: ReturnType<typeof wallOf>; turn: number; gone?: boolean; steps: number };
  const cells = new Map<number, Face[]>(), CELL = 24; let covered = 0, stepped = 0;
  for (const b of all) if (!b.gone) for (const w of b.walls) {
    const v = wallOf(b.tile, w), l = Math.hypot(v[2] - v[0], v[3] - v[1]); if (l < .6 || v[5] - v[4] < .5) continue; const f: Face = { b, w, v, turn: Math.atan2(v[3] - v[1], v[2] - v[0]), steps: 0 }; let was = -1;
    for (let k = 0, n = Math.ceil(l / CELL * 2); k <= n; k++) { const c = Math.floor((v[0] + (v[2] - v[0]) * k / n) / CELL) * 8192 + Math.floor((v[1] + (v[3] - v[1]) * k / n) / CELL); if (c === was) continue; was = c; const q = cells.get(c); if (q) q.push(f); else cells.set(c, [f]); }
  }
  /** Is `f` in the plane of `g`, facing the same way, and over the same stretch? Then how much of f that is, 0 to 1. */
  const share = (f: Face, g: Face) => {
    const l = Math.hypot(g.v[2] - g.v[0], g.v[3] - g.v[1]), dx = (g.v[2] - g.v[0]) / l, dy = (g.v[3] - g.v[1]) / l, side = (x: number, y: number) => (x - g.v[0]) * dy - (y - g.v[1]) * dx, on = (x: number, y: number) => (x - g.v[0]) * dx + (y - g.v[1]) * dy;
    if (Math.abs(side(f.v[0], f.v[1])) > .045 || Math.abs(side(f.v[2], f.v[3])) > .045) return 0; const u = on(f.v[0], f.v[1]), v = on(f.v[2], f.v[3]); if (v <= u) return 0;
    const wide = Math.min(l, v) - Math.max(0, u), high = Math.min(f.v[5], g.v[5]) - Math.max(f.v[4], g.v[4]); return wide < .4 || high < .4 ? 0 : wide / (v - u) * (high / (f.v[5] - f.v[4]));
  };
  for (const list of cells.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const f = list[i]!, g = list[j]!; if (f.gone || g.gone || f.b === g.b) continue; const bend = Math.abs(f.turn - g.turn); if (bend > .03 && bend < 2 * Math.PI - .03) continue; const p = share(f, g), q = share(g, f); if (!p || !q) continue;
    const lose = p > .985 && (q <= .985 || f.b.area <= g.b.area) ? f : q > .985 ? g : f.b.area < g.b.area || f.b.area === g.b.area && f.b.id > g.b.id ? f : g, t = lose.b.tile;
    if ((lose === f ? p : q) > .985) { t.levels[lose.w.l]!.gone[0].add(lose.w.at); t.levels[lose.w.l]!.dirty = true; lose.gone = true; covered++; continue; }
    if (lose.steps > 3) continue; const v = lose.v, l = Math.hypot(v[2] - v[0], v[3] - v[1]), nx = -(v[3] - v[1]) / l * STEP, ny = (v[2] - v[0]) / l * STEP; setWall(t, lose.w, [v[0] + nx, v[1] + ny, v[2] + nx, v[3] + ny, v[4], v[5]]); lose.v = wallOf(t, lose.w); if (!lose.steps++) stepped++;
  }
  return { covered, stepped };
}

// --- 4. flat roofs at one height
function flats(all: Building[]): number {
  const level = new Map<Building, number>(), flat = (b: Building) => { const z = new Set<number>(); for (const w of b.tris) { const t = triOf(b.tile, w); if (t[2] !== t[5] || t[2] !== t[8]) return undefined; z.add(t[2]!); } return z.size === 1 ? [...z][0] : undefined; }; let n = 0;
  for (const p of laps(all).filter((q) => q.level > .5).sort((a, b) => b.area - a.area)) {
    const [big, small] = p.a.area > p.b.area || p.a.area === p.b.area && p.a.id < p.b.id ? [p.a, p.b] : [p.b, p.a], x = flat(big), y = flat(small); if (x === undefined || y === undefined || Math.abs(x - y) > .035) continue;
    const k = (level.get(big) ?? 0) + 1; if (k > 4 || level.has(small)) continue; level.set(small, k); for (const w of small.tris) { const t = triOf(small.tile, w); t[2] = t[5] = t[8] = x - .06; setTri(small.tile, w, t); } n++;
  }
  return n;
}

/** A mark for a set of tiles, kept in the manifest: with the same tiles there is nothing left to do. */
const mark = (m: Manifest) => (zlib.crc32(m.tiles.map((t) => t.v.join()).join(';')) >>> 0).toString(16);
export function unclip(dir: string, dry = false): Record<string, number> {
  const had = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as Manifest; if (!dry && had.unclipped === mark(had)) return { 'nothing to do': 1 };
  const t0 = performance.now(), { m, tiles } = readCity(dir), all = tiles.flatMap((t) => t.buildings.slice(1)), report: Record<string, number> = { buildings: all.length };
  const { doubles, hidden } = twins(all); for (const b of [...doubles, ...hidden]) remove(b); report['drawn twice'] = doubles.length; report['hidden inside another'] = hidden.length;
  const t = terraces(all); report['house roofs laid again'] = t.laid; report['rows evened out'] = t.rows;
  const c = coplanar(all); report['walls covered by another'] = c.covered; report['walls stepped back'] = c.stepped; report['flat roofs lowered'] = flats(all);
  let files = 0, saved = 0;
  if (!dry) {
    for (const tile of tiles) {
      if (!tile.levels.some((l) => l.dirty)) continue; const info = m.tiles.find((q) => q.id === tile.id)!, sum = [0, 0, 0, 0, 0, 0];
      for (const l of tile.levels) {
        if (!l.dirty) { [l.t.buildings.length / BUILDING_WORDS, ...l.t.prims.map((p, k) => p.length / PRIM_WORDS[k]!), l.t.clusters.length / CLUSTER_WORDS].forEach((v, k) => { sum[k]! += v; }); continue; }
        const e = encode(tile, l), file = path.join(dir, `${tile.id}.${l.k}.bin`); fs.writeFileSync(file + '.next', e.file); fs.renameSync(file + '.next', file); saved += info.gz[l.k]! - e.file.length; info.gz[l.k] = e.file.length; info.v[l.k] = e.crc; e.n.forEach((v, k) => { sum[k]! += v; }); files++;
      }
      info.n = sum as typeof info.n;
    }
    m.totals = m.tiles.reduce((s, q) => s.map((v, k) => v + q.n[k]!), [0, 0, 0, 0, 0, 0]); m.unclipped = mark(m); const file = path.join(dir, 'manifest.json'); fs.writeFileSync(file + '.next', JSON.stringify(m)); fs.renameSync(file + '.next', file);
  }
  report['files written'] = files; report['kB saved'] = Math.round(saved / 1000); report['seconds'] = Math.round((performance.now() - t0) / 100) / 10; return report;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), dir = args.find((a) => !a.startsWith('--')) ?? new URL('../public/city', import.meta.url).pathname; console.log(unclip(dir, args.includes('--dry')));
}
