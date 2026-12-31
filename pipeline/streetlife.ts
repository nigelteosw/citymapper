/**
 * Where buses stop and where people walk, for src/street/crowd.ts and src/street/traffic.ts. Works from the finished files in public/city:
 *
 *   node pipeline/streetlife.ts [folder]
 *
 * Bus stops are LTA's: walkways.py has built each into the tiles, so they are read back from there and tied to the lane whose kerb they stand at.
 * Pavements are not surveyed. They run beside the roads that traffic uses, just past the kerb, wherever the map has open ground there: not through buildings,
 * water, other roads or rails. How busy each is goes by what stands next to it. Writes life.bin and its checksum in the manifest.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { decodeTile, KINDS, type Manifest } from '../src/engine/format.ts';
import { Terrain } from '../src/land/terrain.ts';
import { LIFE_MAGIC } from '../src/street/life.ts';
import { decode, type Net } from '../src/street/traffic.ts';

const SIGN = 44, CANOPY = 38, STEP = 4;
/** What covers a square metre of ground, for someone on foot. */
const OPEN = 0, ROAD = 1, SHUT = 2;
/** Ground that nobody walks on: water, pools, ponds, creeks, runways, rails. */
const NEVER = new Set([11, 12, 13, 14, 20, 23, 24]), ROADS = new Set([16, 17, 18, 19]);
const TILE = 1000;

interface Sign { x: number; y: number; z: number; dx: number; dy: number }
interface Side { e: number; left: 1 | -1; pts: [number, number][]; ok: Uint8Array[]; off: number[] }
export interface Stop { x: number; y: number; z: number; road: number; s: number; roof: boolean; dx: number; dy: number }
export interface Run { pts: [number, number][]; busy: number; e: number; links: { run: number; end: 0 | 1; kind: number; lamp: number }[][] }

const gz = (f: string) => new Uint8Array(zlib.gunzipSync(fs.readFileSync(f)));

/** Point and direction u metres along road e as drawn. */
function along(n: Net, e: number, u: number): [number, number, number, number, number] {
  let a = n.first[e]!, b = n.first[e + 1]! - 1; u = Math.max(0, Math.min(n.length[e]!, u)); while (b - a > 1) { const m = a + b >> 1; if (n.ps[m]! <= u) a = m; else b = m; }
  const w = n.ps[b]! - n.ps[a]!, t = (u - n.ps[a]!) / w, dx = n.tx[a]! + (n.tx[b]! - n.tx[a]!) * t, dy = n.ty[a]! + (n.ty[b]! - n.ty[a]!) * t, l = Math.hypot(dx, dy) || 1;
  return [n.px[a]! + (n.px[b]! - n.px[a]!) * t, n.py[a]! + (n.py[b]! - n.py[a]!) * t, n.pz[a]! + (n.pz[b]! - n.pz[a]!) * t, dx / l, dy / l];
}

/** Squares of the map that remember what lies in them. */
class Near<T> {
  private at = new Map<number, T[]>(); private size: number; constructor(size: number) { this.size = size; }
  put(x: number, y: number, v: T) { const k = Math.floor(x / this.size) * 65536 + Math.floor(y / this.size), l = this.at.get(k); if (l) l.push(v); else this.at.set(k, [v]); }
  *about(x: number, y: number, r: number) { for (let i = Math.floor((x - r) / this.size); i <= (x + r) / this.size; i++) for (let j = Math.floor((y - r) / this.size); j <= (y + r) / this.size; j++) yield* this.at.get(i * 65536 + j) ?? []; }
}

function fillTri(g: Uint8Array, v: number, t: number[], ox: number, oy: number) {
  const x = [t[0]! - ox, t[2]! - ox, t[4]! - ox] as const, y = [t[1]! - oy, t[3]! - oy, t[5]! - oy] as const, y0 = Math.max(0, Math.ceil(Math.min(...y) - .5)), y1 = Math.min(TILE - 1, Math.floor(Math.max(...y) - .5));
  for (let j = y0; j <= y1; j++) {
    const cy = j + .5; let a = 1e9, b = -1e9; for (let k = 0; k < 3; k++) { const q = (k + 1) % 3, p0 = y[k]!, p1 = y[q]!; if (p0 === p1 || cy < Math.min(p0, p1) || cy > Math.max(p0, p1)) continue; const u = x[k]! + (x[q]! - x[k]!) * (cy - p0) / (p1 - p0); a = Math.min(a, u); b = Math.max(b, u); }
    for (let i = Math.max(0, Math.ceil(a - .5)), e = Math.min(TILE - 1, Math.floor(b - .5)); i <= e; i++) { const k = j * TILE + i; if (g[k]! < v) g[k] = v; }
  }
}

export function streetlife(dir: string) {
  const t0 = performance.now(), m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as Manifest, net = decode(gz(path.join(dir, 'traffic.bin'))), land = new Terrain(m, gz(path.join(dir, 'terrain.bin')));
  // both sides of every street on the ground, at a few distances from the kerb
  const OFF = [1.4, 2.1, 3, 4.2], sides: Side[] = [];
  for (let e = 0; e < net.roads; e++) {
    if (net.still[e] || net.cls[e] === 2 || net.length[e]! < 14) continue; const n = Math.max(2, Math.round(net.length[e]! / STEP)), at = Array.from({ length: n + 1 }, (_, i) => along(net, e, net.length[e]! * i / n));
    const flat = at.map(([x, y, z]) => Math.abs(z - land.at(x, y)) < 1.1); if (flat.filter(Boolean).length < flat.length * .5) continue;
    for (const left of (net.oneway[e] && net.cls[e] ? [1] : [1, -1]) as (1 | -1)[]) sides.push({ e, left, pts: at.map(([x, y]) => [x, y]), off: at.map((_, i) => flat[i] ? 1 : 0), ok: OFF.map(() => new Uint8Array(n + 1)) });
  }
  const spot = (s: Side, i: number, o: number): [number, number] => { const n = s.pts.length - 1, [x, y, , dx, dy] = along(net, s.e, net.length[s.e]! * i / n), d = (net.half[s.e]! + OFF[o]!) * s.left; return [x - dy * d, y + dx * d]; };
  const wants = new Map<string, [Uint8Array, number, number, number][]>(), key = (x: number, y: number) => `${Math.floor((x - m.x0) / TILE)}_${Math.floor((y - m.y0) / TILE)}`;
  for (const s of sides) for (let o = 0; o < OFF.length; o++) for (let i = 0; i < s.pts.length; i++) { const [x, y] = spot(s, i, o), k = key(x, y), l = wants.get(k), v = [s.ok[o]!, i, x, y] as [Uint8Array, number, number, number]; if (l) l.push(v); else wants.set(k, [v]); }

  // what covers the ground, tile by tile; bus stop signs and roofs; and what sort of place it is
  const signs: Sign[] = [], roofs: [number, number][] = [], pull = new Near<[number, number, number]>(120), ground = new Map<string, Uint8Array>();
  const levels = (id: string, gzs: number[]) => gzs.flatMap((g, k) => g ? [decodeTile(gz(path.join(dir, `${id}.${k}.bin`)))] : []);
  const spill = new Map<string, number[][]>();      // buildings are filed under the tile that holds their middle, so some reach over its edge
  const city = new Map(m.tiles.filter((t) => t.sg).map((t) => [t.id, t]));
  for (const info of city.values()) {
    const [ti, tj] = info.id.split('_').map(Number) as [number, number], cx = m.x0 + ti * TILE, cy = m.y0 + tj * TILE, ox = cx - 512, oy = cy - 512, g = new Uint8Array(TILE * TILE); ground.set(info.id, g);
    const px = (v: number) => (v & 0xffff) / 32 + ox, py = (v: number) => (v >>> 16) / 32 + oy, z = (v: number) => v / 100 - 60, small = new Map<string, number[][]>();
    const parts = levels(info.id, info.gz), recs = parts[0]!.buildings;
    for (const t of parts) {
      const q = t.prims[2]; for (let i = 0; i < q.length; i += 6) { const mat = q[i + 4]! >>> 16, v = NEVER.has(mat) ? SHUT : ROADS.has(mat) ? ROAD : 0; if (v) fillTri(g, v, [px(q[i]!), py(q[i]!), px(q[i + 1]!), py(q[i + 1]!), px(q[i + 2]!), py(q[i + 2]!)], cx, cy); }
      const r = t.prims[1]; for (let i = 0; i < r.length; i += 6) {
        const mat = r[i + 4]! >>> 16, p = [px(r[i]!), py(r[i]!), z(r[i + 3]! & 0xffff), px(r[i + 1]!), py(r[i + 1]!), z(r[i + 3]! >>> 16), px(r[i + 2]!), py(r[i + 2]!), z(r[i + 4]! & 0xffff)];
        if (mat === 0) {
          const rec = r[i + 5]! * 4, kind = KINDS[recs[rec]! >>> 24 & 15], base = (recs[rec + 3]! >>> 16) / 10 - 60, low = Math.min(p[2]!, p[5]!, p[8]!); if (kind === 'Structure' && low > land.at(p[0]!, p[1]!) + 2.4 || base > land.at(p[0]!, p[1]!) + 2.5 || low < land.at(p[0]!, p[1]!) + .5) continue;
          const flat = [p[0]!, p[1]!, p[3]!, p[4]!, p[6]!, p[7]!]; fillTri(g, SHUT, flat, cx, cy);
          if (Math.min(flat[0]!, flat[2]!, flat[4]!) < cx || Math.max(flat[0]!, flat[2]!, flat[4]!) > cx + TILE || Math.min(flat[1]!, flat[3]!, flat[5]!) < cy || Math.max(flat[1]!, flat[3]!, flat[5]!) > cy + TILE) for (const id of new Set([0, 2, 4].map((k) => key(flat[k]!, flat[k + 1]!)))) if (id !== info.id) { const l = spill.get(id); if (l) l.push(flat); else spill.set(id, [flat]); }
        } else if (mat === SIGN && Math.max(p[0]!, p[3]!, p[6]!) - Math.min(p[0]!, p[3]!, p[6]!) < .75 && Math.max(p[1]!, p[4]!, p[7]!) - Math.min(p[1]!, p[4]!, p[7]!) < .75) { const k = `${Math.round((p[0]! + p[3]! + p[6]!) / 3 / 2)},${Math.round((p[1]! + p[4]! + p[7]!) / 3 / 2)}`, l = small.get(k); if (l) l.push(p); else small.set(k, [p]); }
        else if (mat === CANOPY) { const l = Math.max(Math.hypot(p[0]! - p[3]!, p[1]! - p[4]!), Math.hypot(p[3]! - p[6]!, p[4]! - p[7]!), Math.hypot(p[6]! - p[0]!, p[7]! - p[1]!)); if (l > 10.6 && l < 11.4) roofs.push([(Math.min(p[0]!, p[3]!, p[6]!) + Math.max(p[0]!, p[3]!, p[6]!)) / 2, (Math.min(p[1]!, p[4]!, p[7]!) + Math.max(p[1]!, p[4]!, p[7]!)) / 2]); }
      }
    }
    // a sign is a thin box .6 m long: its corners give its place and which way it runs
    for (const l of small.values()) {
      const pts = l.flatMap((p) => [[p[0]!, p[1]!, p[2]!], [p[3]!, p[4]!, p[5]!], [p[6]!, p[7]!, p[8]!]]), x = pts.reduce((s, p) => s + p[0]!, 0) / pts.length, y = pts.reduce((s, p) => s + p[1]!, 0) / pts.length; let far = 0, dx = 1, dy = 0;
      for (const a of pts) for (const b of pts) { const d = Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!); if (d > far) { far = d; dx = (a[0]! - b[0]!) / d; dy = (a[1]! - b[1]!) / d; } }
      if (far > .4 && !signs.some((q) => Math.abs(q.x - x) < 1.2 && Math.abs(q.y - y) < 1.2)) signs.push({ x, y, z: Math.min(...pts.map((p) => p[2]!)) - 2.3, dx, dy });
    }
    const metas: (0 | [string, string, string, string, number, number])[] = info.meta ? JSON.parse(new TextDecoder().decode(gz(path.join(dir, `${info.id}.meta`)))) : [], seen = new Set<number>();
    for (const t of parts) { const w = t.prims[0]; for (let i = 0; i < w.length; i += 4) { const b = w[i + 3]!; if (!b || seen.has(b)) continue; seen.add(b); const kind = KINDS[recs[b * 4]! >>> 24 & 15]!, tall = (recs[b * 4 + 2]! & 0xffff) / 10, named = !!(metas[b] && (metas[b] as string[])[0]);
      const v = kind === 'Commercial' ? 26 + Math.min(tall, 80) * .5 : kind === 'HDB block' ? 13 : kind === 'Residential' ? 7 : kind === 'Civic' || kind === 'Religious' ? 12 : kind === 'Transport' ? 14 : kind === 'Landed house' ? 1.1 : kind === 'Industrial' ? 3 : 2.4; pull.put(px(w[i]!), py(w[i]!), [px(w[i]!), py(w[i]!), v + (named ? 3 : 0)]); } }
  }
  for (const [id, list] of spill) { const g = ground.get(id); if (!g) continue; const [i, j] = id.split('_').map(Number) as [number, number]; for (const f of list) fillTri(g, SHUT, f, m.x0 + i * TILE, m.y0 + j * TILE); }
  const cover = (x: number, y: number) => { const g = ground.get(key(x, y)); return g ? g[Math.floor(y - m.y0) % TILE * TILE + Math.floor(x - m.x0) % TILE]! : SHUT; };
  /** Room to walk: nothing in the way within arm's reach. */
  const clear = (x: number, y: number) => { let worst = cover(x, y); for (const [a, b] of [[.7, 0], [-.7, 0], [0, .7], [0, -.7]] as const) if (cover(x + a, y + b) === SHUT) worst = SHUT; return worst; };
  for (const list of wants.values()) for (const [ok, i, x, y] of list) { const c = clear(x, y); ok[i] = c === OPEN ? 1 : 0; }

  // pavements: of the distances tried, the one with most room, cut where there is none
  const runs: Run[] = [];
  for (const s of sides) {
    const n = s.pts.length, score = s.ok.map((ok) => ok.reduce((a, v, i) => a + (v && s.off[i] ? 1 : 0), 0)), best = score.reduce((b, v, i) => v > score[b]! + n * .06 ? i : b, 0); let from = -1;
    for (let i = 0; i <= n; i++) {
      const good = i < n && s.ok[best]![i]! && s.off[i]!; if (good && from < 0) from = i; if (good || from < 0) continue;
      if (i - from >= 4) { let pts = Array.from({ length: i - from }, (_, k) => spot(s, from + k, best)); if (s.left < 0) pts.reverse(); runs.push({ pts: thin(pts, .25), busy: 0, e: s.e, links: [[], []] }); } from = -1;
    }
  }
  // how busy: what stands within 90 m, nearer things counting for more
  for (const r of runs) {
    let v = 0, n = 0; for (let k = 0; k < r.pts.length; k += Math.max(1, r.pts.length >> 2)) { const [x, y] = r.pts[k]!; n++; for (const [a, b, w] of pull.about(x, y, 90)) { const d = Math.hypot(a - x, b - y); if (d < 90) v += w * (1 - d / 90); } }
    r.busy = Math.max(2, Math.min(255, Math.round(v / n * (net.cls[r.e] ? 1.15 : .85) * .9)));
  }
  const quiet = 6, some = runs.filter((r) => r.busy >= quiet); runs.length = 0; runs.push(...some);      // hardly anyone would be seen on the rest
  // from the end of one to the next: round the corner, over a side road, or over a main road at its lights
  const ends = new Near<[number, 0 | 1]>(30); runs.forEach((r, i) => { ends.put(...r.pts[0]!, [i, 0]); ends.put(...r.pts.at(-1)!, [i, 1]); });
  const where = (i: number, end: 0 | 1) => end ? runs[i]!.pts.at(-1)! : runs[i]!.pts[0]!; let lit = 0, plainly = 0;
  const lights = new Near<number>(60); for (let d = 0; d < 2 * net.roads; d++) if (net.phase[d]) { const e = d >> 1, k = d & 1 ? net.first[e]! : net.first[e + 1]! - 1; lights.put(net.px[k]!, net.py[k]!, d); }
  runs.forEach((r, i) => { for (const end of [0, 1] as const) {
    const [x, y] = where(i, end), found: { run: number; end: 0 | 1; kind: number; lamp: number; d: number; way: number }[] = [];
    for (const [j, o] of ends.about(x, y, 34)) {
      if (j === i) continue; const [u, v] = where(j, o), d = Math.hypot(u - x, v - y); if (d > 34) continue; let road = 0, shut = false; const n = Math.max(1, Math.ceil(d)); for (let k = 0; k <= n && !shut; k++) { const c = cover(x + (u - x) * k / n, y + (v - y) * k / n); if (c === SHUT) shut = true; else if (c === ROAD) road += d / n; } if (shut) continue;
      if (road <= 9.5) { found.push({ run: j, end: o, kind: road > 1.5 ? 1 : 0, lamp: 0, d, way: Math.atan2(v - y, u - x) }); continue; }
      let best = 0, near = 30; for (const q of lights.about((x + u) / 2, (y + v) / 2, 30)) { const e = q >> 1, k = q & 1 ? net.first[e]! : net.first[e + 1]! - 1, sq = Math.abs((net.tx[k]! * (u - x) + net.ty[k]! * (v - y)) / d), w = Math.hypot(net.px[k]! - (x + u) / 2, net.py[k]! - (y + v) / 2); if (sq < .5 && w < near) { near = w; best = q; } }      // the lights of the road that is crossed
      if (near < 30) found.push({ run: j, end: o, kind: net.phase[best]! + 2, lamp: net.light[net.to[best]!]!, d, way: Math.atan2(v - y, u - x) });
    }
    const kept: typeof found = []; for (const f of found.sort((a, b) => a.d - b.d)) if (kept.length < 4 && kept.every((k) => Math.abs(Math.atan2(Math.sin(k.way - f.way), Math.cos(k.way - f.way))) > .5 || k.d < 3 !== f.d < 3)) kept.push(f);
    r.links[end] = kept.map(({ run, end, kind, lamp }) => ({ run, end, kind, lamp })); for (const k of kept) if (k.kind > 1) lit++; else plainly++;
  } });

  // bus stops: at the kerb on the left of a lane, facing it
  const roads = new Near<number>(80); for (let e = 0; e < net.roads; e++) if (!net.still[e] && net.length[e]! > 12) for (let u = 0, n = Math.ceil(net.length[e]! / 40); u <= n; u++) { const [x, y] = along(net, e, net.length[e]! * u / n); roads.put(x, y, e); }
  const shelter = new Near<[number, number]>(20); for (const r of roofs) shelter.put(...r, r); const stops: Stop[] = []; let lost = 0;
  for (const s of signs) {
    let roof: [number, number] | undefined; for (const r of shelter.about(s.x, s.y, 9)) if (Math.hypot(r[0] - s.x, r[1] - s.y) < 8.5) roof = r;
    // the sign stands 5.9 m along from the middle of the stop, at the kerb
    const at = roof ?? [s.x - s.dx * 3, s.y - s.dy * 3]; let best: { d: number; s: number; off: number } | undefined; const seen = new Set<number>();
    for (const e of roads.about(at[0], at[1], 45)) {
      if (seen.has(e)) continue; seen.add(e); const len = net.length[e]!; let u = 0, far = 1e9; for (let k = 0, n = Math.ceil(len / 2); k <= n; k++) { const q = along(net, e, len * k / n), d = Math.hypot(q[0] - at[0], q[1] - at[1]); if (d < far) { far = d; u = len * k / n; } }
      const [x, y, z, dx, dy] = along(net, e, u), left = (at[1] - y) * dx - (at[0] - x) * dy, back = left < 0, d = 2 * e + +back, gap = Math.abs(left) - net.half[e]!; if (back && net.oneway[e] || gap < -2.5 || gap > 9 || Math.abs(z - s.z) > 2.5 || Math.abs(far - Math.abs(left)) > 4) continue;
      const off = gap + (net.cls[e] === 2 ? 3 : 0) + (net.cls[e] === 0 ? 1.5 : 0); if (!best || off < best.off) best = { d, s: back ? len - u : u, off };
    }
    if (!best) { lost++; continue; }
    const e = best.d >> 1, back = best.d & 1, [, , , dx, dy] = along(net, e, back ? net.length[e]! - best.s : best.s), g = back ? -1 : 1;
    stops.push({ x: at[0], y: at[1], z: s.z, road: best.d, s: best.s, roof: !!roof, dx: dx * g, dy: dy * g });
  }

  // --- the file: numbers of runs, points, links and stops, then the columns
  const pts = runs.flatMap((r) => r.pts), links = runs.flatMap((r) => r.links.flatMap((l) => l)), q8 = (v: number) => Math.round(v * 8), q4 = (v: number) => Math.round(v * 4);
  const order = stops.map((_, i) => i).sort((a, b) => stops[a]!.road - stops[b]!.road || stops[a]!.s - stops[b]!.s), S = order.map((i) => stops[i]!);
  const body = cols([runs.map((r) => r.pts.length), runs.map((r) => r.busy), runs.map((r) => r.links[0]!.length | r.links[1]!.length << 3), pts.map((p) => q4(p[0])), pts.map((p) => q4(p[1])), links.map((l) => l.run), links.map((l) => l.end), links.map((l) => l.kind), links.map((l) => l.lamp),
    S.map((s) => s.road), S.map((s) => q8(s.s)), S.map((s) => q8(s.x)), S.map((s) => q8(s.y)), S.map((s) => Math.round((s.z + 60) * 20)), S.map((s) => Math.round(Math.atan2(s.dy, s.dx) * 1000)), S.map((s) => +s.roof)]);
  const raw = Buffer.concat([Buffer.from(Uint32Array.of(LIFE_MAGIC, runs.length, pts.length, links.length, S.length).buffer), body]), data = zlib.gzipSync(raw, { level: 9 }), file = path.join(dir, 'life.bin'); fs.writeFileSync(file + '.next', data); fs.renameSync(file + '.next', file);
  const now = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as Manifest; now.life = (zlib.crc32(raw) >>> 0).toString(16).padStart(8, '0'); fs.writeFileSync(path.join(dir, 'manifest.next'), JSON.stringify(now)); fs.renameSync(path.join(dir, 'manifest.next'), path.join(dir, 'manifest.json'));
  const km = (r: Run) => r.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - r.pts[i]![0], p[1] - r.pts[i]![1]), 0) / 1000;
  return { 'pavement runs': runs.length, km: Math.round(runs.reduce((s, r) => s + km(r), 0)), points: pts.length, 'ways on': plainly, 'over at lights': lit, 'dead ends': runs.reduce((s, r) => s + +!r.links[0]!.length + +!r.links[1]!.length, 0), 'bus stops': S.length, 'with a roof': S.filter((s) => s.roof).length, 'signs not at a road': lost, kB: Math.round(data.length / 1000), seconds: Math.round((performance.now() - t0) / 100) / 10 };
}

/** Leave out points that lie within `far` metres of the line through the rest. */
function thin(p: [number, number][], far: number): [number, number][] {
  if (p.length < 3) return p; const [a, b] = [p[0]!, p.at(-1)!], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let best = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((p[i]![0] - a[0]) * (b[1] - a[1]) - (p[i]![1] - a[1]) * (b[0] - a[0])) / l; if (d > best) { best = d; at = i; } }
  return best < far ? [a, b] : [...thin(p.slice(0, at + 1), far).slice(0, -1), ...thin(p.slice(at), far)];
}
/** The inverse of columns() in src/engine/columns.ts, as cols() in traffic.py does it. */
export function cols(parts: number[][]): Buffer {
  const n = parts.reduce((s, p) => s + p.length, 0), out = Buffer.alloc(n * 3); let i = 0;
  for (const p of parts) { let was = 0; for (const v of p) { const d = v - was, z = (d << 1 ^ d >> 31) >>> 0; if (z >= 1 << 24) throw new Error('too large a step for a column'); was = v; out[i] = z & 255; out[i + n] = z >>> 8 & 255; out[i + 2 * n] = z >>> 16; i++; } }
  return out;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(streetlife(process.argv[2] ?? new URL('../public/city', import.meta.url).pathname));
