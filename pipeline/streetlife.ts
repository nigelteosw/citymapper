/**
 * Where buses stop and where people walk, for src/street/crowd.ts and src/street/traffic.ts. Works from the finished files in public/city:
 *
 *   node pipeline/streetlife.ts [folder]
 *
 * Bus stops are LTA's: walkways.py has built each into the tiles, so they are read back from there and tied to the lane whose kerb they stand at.
 * Pavements are not surveyed. They run beside the roads that traffic uses, just past the kerb, wherever the map has open ground there: not through buildings,
 * water, other roads, rails or the middle of a divided road. A street is crossed only where a crossing is painted, or, for a small one, at its mouth. How busy each is goes by what stands next to it. Writes life.bin and its checksum in the manifest.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { KINDS, type Manifest } from '../src/engine/format.ts';
import { Terrain } from '../src/land/terrain.ts';
import { CROSSING, footing, LANE, OPEN, ROAD, SHUT, type Strip } from './footing.ts';
import { LIFE_MAGIC } from '../src/street/life.ts';
import { decode, type Net } from '../src/street/traffic.ts';

const SIGN = 44, CANOPY = 38, STEP = 4;
/** How far to either side of a pavement's line its walkers may be, elbows included (m). */
const SPREAD = .65;

interface Sign { x: number; y: number; z: number; dx: number; dy: number }
export interface Stop { x: number; y: number; z: number; road: number; s: number; roof: boolean; dx: number; dy: number; back: number }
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

export function streetlife(dir: string) {
  const t0 = performance.now(), m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as Manifest, net = decode(gz(path.join(dir, 'traffic.bin'))), land = new Terrain(m, gz(path.join(dir, 'terrain.bin')));
  // what covers the ground, bus stop signs and roofs, and what sort of place it is
  const signs: Sign[] = [], roofs: [number, number][] = [], pull = new Near<[number, number, number]>(120);
  const foot = footing(dir, m, land, (info, parts, ox, oy) => {
    const px = (v: number) => (v & 0xffff) / 32 + ox, py = (v: number) => (v >>> 16) / 32 + oy, z = (v: number) => v / 100 - 60, small = new Map<string, number[][]>(), recs = parts[0]!.buildings;
    for (const t of parts) {
      const r = t.prims[1]; for (let i = 0; i < r.length; i += 6) {
        const mat = r[i + 4]! >>> 16; if (mat !== SIGN && mat !== CANOPY) continue; const p = [px(r[i]!), py(r[i]!), z(r[i + 3]! & 0xffff), px(r[i + 1]!), py(r[i + 1]!), z(r[i + 3]! >>> 16), px(r[i + 2]!), py(r[i + 2]!), z(r[i + 4]! & 0xffff)];
        if (mat === SIGN && Math.max(p[0]!, p[3]!, p[6]!) - Math.min(p[0]!, p[3]!, p[6]!) < .75 && Math.max(p[1]!, p[4]!, p[7]!) - Math.min(p[1]!, p[4]!, p[7]!) < .75) { const k = `${Math.round((p[0]! + p[3]! + p[6]!) / 3 / 2)},${Math.round((p[1]! + p[4]! + p[7]!) / 3 / 2)}`, l = small.get(k); if (l) l.push(p); else small.set(k, [p]); }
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
  });
  const cover = (x: number, y: number) => foot.cover(x, y);
  /** How much of a straight line lies on a street, on a lane of a car park or block, and on a painted crossing (m); null where it is barred. */
  const over = (a: readonly [number, number], b: readonly [number, number]) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / .5)), r = { d, road: 0, lane: 0, painted: 0 }; for (let k = 0; k <= n; k++) { const c = cover(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); if (c === SHUT) return null; if (c === ROAD) r.road += d / (n + 1); else if (c === LANE) r.lane += d / (n + 1); else if (c === CROSSING) r.painted += d / (n + 1); } return r; };
  // the middle lines of the roads, to tell which of them a line crosses and which way traffic on one runs
  const lines = new Near<[number, number]>(40); for (let e = 0; e < net.roads; e++) for (let k = net.first[e]!; k < net.first[e + 1]! - 1; k++) { const x0 = net.px[k]!, y0 = net.py[k]!, x1 = net.px[k + 1]!, y1 = net.py[k + 1]!, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 40)); for (let q = 0; q < n; q++) lines.put(x0 + (x1 - x0) * (q + .5) / n, y0 + (y1 - y0) * (q + .5) / n, [e, k]); }
  const crossed = (a: readonly [number, number], b: readonly [number, number]) => {
    const r = new Map<number, { e: number; x: number; y: number; cos: number; s: number }>(), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    for (const [e, k] of lines.about((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / 2 + 41)) {
      const x0 = net.px[k]!, y0 = net.py[k]!, ex = net.px[k + 1]! - x0, ey = net.py[k + 1]! - y0, q = dx * ey - dy * ex; if (Math.abs(q) < 1e-9) continue; const t = ((x0 - a[0]) * ey - (y0 - a[1]) * ex) / q, u = ((x0 - a[0]) * dy - (y0 - a[1]) * dx) / q;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && Math.abs(net.pz[k]! - land.at(x0, y0)) < 3) r.set(e, { e, x: a[0] + dx * t, y: a[1] + dy * t, cos: Math.abs(dx * ex + dy * ey) / d / (Math.hypot(ex, ey) || 1), s: net.ps[k]! + u * Math.hypot(ex, ey) });
    }
    return [...r.values()];
  };
  /** Is this a strip between two streets, such as a median or an island? Looks across it from the kerb of road e, whose side it is on. */
  const island = (x: number, y: number, nx: number, ny: number, from: number) => {
    for (let o = .5; o <= 14; o += .5) {
      const a = x + nx * o, b = y + ny * o, c = cover(a, b); if (c === SHUT) return false; if (c !== ROAD && c !== CROSSING) continue; if (from + o < 11) return true;
      let best = 9, other = false; for (const [e, k] of lines.about(a + nx * 2, b + ny * 2, 41)) { const ex = net.px[k + 1]! - net.px[k]!, ey = net.py[k + 1]! - net.py[k]!, l = Math.hypot(ex, ey) || 1, t = Math.max(0, Math.min(l, ((a - net.px[k]!) * ex + (b - net.py[k]!) * ey) / l)), u = net.px[k]! + ex / l * t - a, v = net.py[k]! + ey / l * t - b, d = Math.hypot(u, v) - net.half[e]!; if (d < best) { best = d; other = !!net.oneway[e] && net.cls[e]! > 0 && u * ey - v * ex < 0; } }
      return other;      // the far road's traffic keeps left, so its right-hand side is the middle of a divided road
    }
    return false;
  };

  // both sides of every street on the ground, tried at a few distances from the kerb. Someone walking a little to either side must have room too
  const OFF = [1.3, 1.7, 2.2, 2.8, 3.5, 4.3, 5.2], runs: Run[] = []; let medians = 0;
  for (let e = 0; e < net.roads; e++) {
    if (net.still[e] || net.cls[e] === 2 || net.length[e]! < 14) continue; const n = Math.max(2, Math.round(net.length[e]! / STEP)), at = Array.from({ length: n + 1 }, (_, i) => along(net, e, net.length[e]! * i / n)), flat = at.map(([x, y, z]) => Math.abs(z - land.at(x, y)) < 1.1); if (flat.filter(Boolean).length < flat.length * .5) continue;
    for (const left of (net.oneway[e] && net.cls[e] ? [1] : [1, -1]) as (1 | -1)[]) {
      const spot = (i: number, o: number): [number, number] => { const [x, y, , dx, dy] = along(net, e, net.length[e]! * i / n), d = (net.half[e]! + o) * left; return [x - dy * d, y + dx * d]; };
      const ok = OFF.map((o) => at.map((_, i) => {
        if (!flat[i]) return false; for (let q = -.5; q <= .5; q += .125) { const [x, y, , dx, dy] = along(net, e, net.length[e]! * Math.max(0, Math.min(n, i + q)) / n), nx = -dy * left, ny = dx * left, d = net.half[e]! + o; for (const w of [-SPREAD, 0, SPREAD]) if (cover(x + nx * (d + w), y + ny * (d + w)) !== OPEN) return false; if (!q && island(x + nx * d, y + ny * d, nx, ny, o)) { medians++; return false; } }
        return true;
      }));
      const free = at.map(() => true), score = ok.map((l) => l.filter(Boolean).length), rank = OFF.map((_, o) => o).sort((a, b) => score[b]! - score[a]! - (b - a) * n * .03);
      for (const o of rank) { let from = -1; for (let i = 0; i <= n + 1; i++) { const good = i <= n && free[i]! && ok[o]![i]!; if (good && from < 0) from = i; if (good || from < 0) continue; if (i - from >= 4) { const pts = Array.from({ length: i - from }, (_, k) => spot(from + k, OFF[o]!)); free.fill(false, from, i); if (left < 0) pts.reverse(); runs.push({ pts: thin(pts, .25), busy: 0, e, links: [[], []] }); } from = -1; } }
    }
  }
  // how busy: what stands within 90 m, nearer things counting for more
  for (const r of runs) {
    let v = 0, n = 0; for (let k = 0; k < r.pts.length; k += Math.max(1, r.pts.length >> 2)) { const [x, y] = r.pts[k]!; n++; for (const [a, b, w] of pull.about(x, y, 90)) { const d = Math.hypot(a - x, b - y); if (d < 90) v += w * (1 - d / 90); } }
    r.busy = Math.max(2, Math.min(255, Math.round(v / n * (net.cls[r.e] ? 1.15 : .85) * .9)));
  }
  const quiet = 6, some = runs.filter((r) => r.busy >= quiet); runs.length = 0; runs.push(...some);      // hardly anyone would be seen on the rest
  const parks = parkways(path.join(dir, '../../data/work/parkways.json'), runs, over, cover);
  const joined = join(runs, foot.strips, net, over, crossed);
  // a scrap that leads nowhere would have people pacing up and down it
  const home = runs.map((_, i) => i), top = (i: number): number => home[i] === i ? i : home[i] = top(home[i]!), room = new Map<number, number>(); runs.forEach((r, i) => r.links.flat().forEach((l) => { home[top(i)] = top(l.run); })); runs.forEach((r, i) => room.set(top(i), (room.get(top(i)) ?? 0) + measure(r))); let scraps = 0; runs.forEach((r, i) => { if (r.busy && room.get(top(i))! < 60) { r.busy = 0; scraps++; } });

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
    const e = best.d >> 1, rev = best.d & 1, [, , , dx, dy] = along(net, e, rev ? net.length[e]! - best.s : best.s), g = rev ? -1 : 1;
    // those who stand are kept off the road: as far back as it takes, if that is not far
    let back = 0, least = 1e9; for (let b = 0; b <= 3; b += .5) { let bad = 0; for (let u = -5; u <= 5; u++) for (const v of [b - .1, b + .5, b + 1]) { const c = cover(at[0] + (dx * u - dy * v) * g, at[1] + (dy * u + dx * v) * g); if (c !== OPEN && c !== LANE) bad++; } if (bad < least - .5) { least = bad; back = b; } }
    stops.push({ x: at[0], y: at[1], z: s.z, road: best.d, s: best.s, roof: !!roof, dx: dx * g, dy: dy * g, back });
  }

  // the check: as rounded for the file, no pavement has its walkers on a street, and nobody is sent over more than a side road where no crossing is painted
  let wrong = 0, walked = 0, bare = 0; const snap = (p: At): At => [Math.round(p[0] * 4) / 4, Math.round(p[1] * 4) / 4];
  for (const r of runs) {
    for (let k = 0; k + 1 < r.pts.length; k++) { const a = snap(r.pts[k]!), b = snap(r.pts[k + 1]!), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (let u = 0; u < d; u += .5) { walked++; for (const w of r.busy ? [-.45, 0, .45] : [0]) if (cover(a[0] + ((b[0] - a[0]) * u - (b[1] - a[1]) * w) / d, a[1] + ((b[1] - a[1]) * u + (b[0] - a[0]) * w) / d) === ROAD) { wrong++; break; } } }
    for (const end of [0, 1] as const) for (const l of r.links[end]) { const o = over(end ? r.pts.at(-1)! : r.pts[0]!, l.end ? runs[l.run]!.pts.at(-1)! : runs[l.run]!.pts[0]!); if (o && o.road > 11.5) bare++; }
  }
  if (wrong > walked * 5e-4 || bare > 40) throw new Error(`people would walk on the road: ${(wrong / 2000).toFixed(1)} km of ${(walked / 2000).toFixed(0)}, and ${bare} ways across without a crossing`);

  // --- the file: numbers of runs, points, links and stops, then the columns
  const pts = runs.flatMap((r) => r.pts), links = runs.flatMap((r) => r.links.flatMap((l) => l)), q8 = (v: number) => Math.round(v * 8), q4 = (v: number) => Math.round(v * 4);
  const order = stops.map((_, i) => i).sort((a, b) => stops[a]!.road - stops[b]!.road || stops[a]!.s - stops[b]!.s), S = order.map((i) => stops[i]!);
  const body = cols([runs.map((r) => r.pts.length), runs.map((r) => r.busy), runs.map((r) => r.links[0]!.length | r.links[1]!.length << 3 | +(r.e === PARK) << 6), pts.map((p) => q4(p[0])), pts.map((p) => q4(p[1])), links.map((l) => l.run), links.map((l) => l.end), links.map((l) => l.kind), links.map((l) => l.lamp),
    S.map((s) => s.road), S.map((s) => q8(s.s)), S.map((s) => q8(s.x)), S.map((s) => q8(s.y)), S.map((s) => Math.round((s.z + 60) * 20)), S.map((s) => Math.round(Math.atan2(s.dy, s.dx) * 1000)), S.map((s) => +s.roof), S.map((s) => q8(s.back))]);
  const raw = Buffer.concat([Buffer.from(Uint32Array.of(LIFE_MAGIC, runs.length, pts.length, links.length, S.length).buffer), body]), data = zlib.gzipSync(raw, { level: 9 }), file = path.join(dir, 'life.bin'); fs.writeFileSync(file + '.next', data); fs.renameSync(file + '.next', file);
  const now = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as Manifest; now.life = (zlib.crc32(raw) >>> 0).toString(16).padStart(8, '0'); fs.writeFileSync(path.join(dir, 'manifest.next'), JSON.stringify(now)); fs.renameSync(path.join(dir, 'manifest.next'), path.join(dir, 'manifest.json'));
  const { lit, plainly, mouths, islands, unused } = joined;
  return { 'km in parks': parks.km, 'park gates': parks.gates, 'pavement runs': runs.length, km: Math.round(runs.reduce((s, r) => s + measure(r), 0) / 1000), points: pts.length, 'crossings with lights': lit, 'without': plainly, 'not reached': unused, islands, 'side roads crossed at their mouth': mouths, 'medians left out': medians, scraps, 'm on the road': wrong / 2, 'ways over bare road': bare, 'dead ends': runs.reduce((s, r) => s + +!r.links[0]!.length + +!r.links[1]!.length, 0), 'bus stops': S.length, 'with a roof': S.filter((s) => s.roof).length, 'signs not at a road': lost, kB: Math.round(data.length / 1000), seconds: Math.round((performance.now() - t0) / 100) / 10 };
}

/** The paths of parks and park connectors, as furniture.py takes them from OpenStreetMap: cut where they meet, kept where the ground is open, and joined to the pavement where one ends beside it. */
function parkways(file: string, runs: Run[], over: Over, cover: (x: number, y: number) => number) {
  if (!fs.existsSync(file)) { console.warn('no parkways.json: nobody walks in the parks'); return { km: 0, gates: 0 }; }
  const ways = JSON.parse(fs.readFileSync(file, 'utf8')) as { ids: number[]; xy: At[]; busy: number }[], uses = new Map<number, number>(), first = runs.length, at = new Map<number, [number, 0 | 1][]>(); for (const w of ways) w.ids.forEach((n, i) => uses.set(n, (uses.get(n) ?? 0) + (i && i < w.ids.length - 1 ? 2 : 1)));
  const put = (pts: At[], busy: number, a?: number, b?: number) => { const p = thin(pts, .12) as At[]; if (p.length < 2 || p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]), 0) < 5) return; const i = runs.push({ pts: p, busy, e: PARK, links: [[], []] }) - 1; for (const [n, end] of [[a, 0], [b, 1]] as const) if (n !== undefined) at.set(n, [...at.get(n) ?? [], [i, end]]); };
  for (const w of ways) for (let i = 0, j = 1; j < w.ids.length; j++) {
    if (j < w.ids.length - 1 && uses.get(w.ids[j]!)! < 3) continue; let pts: At[] = [], start: number | undefined = w.ids[i];
    for (let k = i; k < j; k++) { const [x0, y0] = w.xy[k]!, [x1, y1] = w.xy[k + 1]!, d = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(1, Math.ceil(d / .5)), sx = (y0 - y1) / d * .7, sy = (x1 - x0) / d * .7; for (let q = k === i ? 0 : 1; q <= n; q++) { const x = x0 + (x1 - x0) * q / n, y = y0 + (y1 - y0) * q / n; if (cover(x, y) === OPEN && cover(x + sx, y + sy) !== ROAD && cover(x - sx, y - sy) !== ROAD) pts.push([x, y]); else { put(pts, w.busy, start); pts = []; start = undefined; } } }
    put(pts, w.busy, start, w.ids[j]); i = j;
  }
  const both = (a: [number, 0 | 1], b: [number, 0 | 1]) => { for (const [p, q] of [[a, b], [b, a]] as const) { const l = runs[p[0]]!.links[p[1]]; if (l.length < 7 && !l.some((v) => v.run === q[0] && v.end === q[1])) l.push({ run: q[0], end: q[1], kind: 0, lamp: 0 }); } };
  for (const l of at.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) both(l[i]!, l[j]!);
  // an end that leads nowhere goes on to the pavement beside it, which is cut there
  const near = new Near<[number, number]>(20), last = runs.length; for (let i = 0; i < first; i++) { const p = runs[i]!.pts; for (let k = 0; k + 1 < p.length; k++) { const n = Math.ceil(Math.hypot(p[k + 1]![0] - p[k]![0], p[k + 1]![1] - p[k]![1]) / 8) || 1; for (let q = 0; q <= n; q++) near.put(p[k]![0] + (p[k + 1]![0] - p[k]![0]) * q / n, p[k]![1] + (p[k + 1]![1] - p[k]![1]) * q / n, [i, k]); } }
  const cuts = new Map<number, { k: number; t: number; p: At; from: [number, 0 | 1] }[]>();
  for (let i = first; i < last; i++) for (const end of [0, 1] as const) {
    if (runs[i]!.links[end].length) continue; const a = end ? runs[i]!.pts.at(-1)! : runs[i]!.pts[0]!; let best: { r: number; k: number; t: number; p: At; d: number } | undefined;
    for (const [r, k] of near.about(a[0], a[1], 18)) { const [x0, y0] = runs[r]!.pts[k]!, [x1, y1] = runs[r]!.pts[k + 1]!, dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((a[0] - x0) * dx + (a[1] - y0) * dy) / (dx * dx + dy * dy || 1))), p: At = [x0 + dx * t, y0 + dy * t], d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d < 18 && (!best || d < best.d)) { const o = over(a, p); if (d < .1 || o && o.road < .6) best = { r, k, t, p, d }; } }
    if (best) cuts.set(best.r, [...cuts.get(best.r) ?? [], { k: best.k, t: best.t, p: best.p, from: [i, end] }]);
  }
  let gates = 0;
  for (const [r, l] of cuts) {
    l.sort((a, b) => a.k + a.t - b.k - b.t); const whole = runs[r]!; let here = r, done = 0, rest = whole.pts.slice();
    for (const c of l) {
      const k = c.k - done, lead: At[] = [...rest.slice(0, k + 1), c.p], tail: At[] = [c.p, ...rest.slice(k + 1)], long = (p: At[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i]![0], q[1] - p[i]![1]), 0); gates++;
      if (long(lead) < 4) { both([here, 0], c.from); continue; } if (long(tail) < 4) { both([here, 1], c.from); continue; }
      runs[here]!.pts = lead; const next = runs.push({ pts: tail, busy: whole.busy, e: whole.e, links: [[], []] }) - 1; both([here, 1], [next, 0]); both([here, 1], c.from); both([next, 0], c.from); here = next; rest = tail; done = c.k;
    }
  }
  return { km: Math.round(runs.slice(first, last).reduce((s, q) => s + measure(q), 0) / 1000), gates };
}
/** What a run in a park has for its road. */
const PARK = -2;

type At = [number, number];
type Over = (a: At, b: At) => { d: number; road: number; lane: number; painted: number } | null;
type Crossed = (a: At, b: At) => { e: number; x: number; y: number; cos: number; s: number }[];
/**
 * Joins the pavements. Each painted crossing gets a short run from the pavement to its kerb at either end, so that people wait there and cross on the paint; where
 * two meet on an island, one run joins them. Otherwise ends join where the ground between is open, past the entrance of a car park, or over the mouth of a small side road.
 */
function join(runs: Run[], strips: Strip[], net: Net, over: Over, crossed: Crossed) {
  const KERB = .6, kerbs = strips.flatMap((s, i) => { const d = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), x = (s.b[0] - s.a[0]) / d * KERB, y = (s.b[1] - s.a[1]) / d * KERB; return [{ i, p: [s.a[0] - x, s.a[1] - y] as At }, { i, p: [s.b[0] + x, s.b[1] + y] as At }]; });
  // where each kerb meets a pavement: the nearest point that can be reached without stepping on the road
  const line = new Near<[number, number]>(20), total = runs.length; runs.forEach((r, i) => { for (let k = 0; k + 1 < r.pts.length; k++) { const [x0, y0] = r.pts[k]!, [x1, y1] = r.pts[k + 1]!, n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 10) || 1; for (let q = 0; q <= n; q++) line.put(x0 + (x1 - x0) * q / n, y0 + (y1 - y0) * q / n, [i, k]); } });
  const meet = kerbs.map(({ p }) => {
    const found = new Map<number, { r: number; k: number; t: number; at: At; d: number }>(); for (const [r, k] of line.about(p[0], p[1], 42)) { const [x0, y0] = runs[r]!.pts[k]!, [x1, y1] = runs[r]!.pts[k + 1]!, dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - x0) * dx + (p[1] - y0) * dy) / l)), at: At = [x0 + dx * t, y0 + dy * t], d = Math.hypot(at[0] - p[0], at[1] - p[1]); if (d < 36 && d < (found.get(r)?.d ?? 1e9)) found.set(r, { r, k, t, at, d }); }
    for (const f of [...found.values()].sort((a, b) => a.d - b.d).slice(0, 14)) { const o = over(p, f.at); if (o && o.road < .8 && o.painted < 2 && o.lane < 6) return f; } return null;
  });
  // cut the pavements there. A cut close to an end, or to another, uses that
  const cuts = new Map<number, { s: number; kerbs: number[] }[]>(), run = (r: Run) => { const s = [0]; for (let k = 1; k < r.pts.length; k++) s.push(s[k - 1]! + Math.hypot(r.pts[k]![0] - r.pts[k - 1]![0], r.pts[k]![1] - r.pts[k - 1]![1])); return s; };
  meet.forEach((f, i) => { if (!f) return; const S = run(runs[f.r]!), long = S.at(-1)!; let s = S[f.k]! + (S[f.k + 1]! - S[f.k]!) * f.t; if (s < 4) s = 0; if (s > long - 4) s = long; const l = cuts.get(f.r) ?? []; cuts.set(f.r, l); const near = l.find((c) => Math.abs(c.s - s) < 4); if (near) near.kerbs.push(i); else l.push({ s, kerbs: [i] }); });
  const ends: [number, 0 | 1][][] = kerbs.map(() => []), spot = (i: number, end: 0 | 1): At => end ? runs[i]!.pts.at(-1)! : runs[i]!.pts[0]!, link = (a: [number, 0 | 1], b: [number, 0 | 1], kind: number, lamp = 0) => { const l = runs[a[0]]!.links[a[1]]; if (a[0] !== b[0] && l.length < 7 && !l.some((q) => q.run === b[0] && q.end === b[1])) l.push({ run: b[0], end: b[1], kind, lamp }); }, both = (a: [number, 0 | 1], b: [number, 0 | 1], kind: number, lamp = 0) => { link(a, b, kind, lamp); link(b, a, kind, lamp); };
  for (const [r, list] of cuts) {
    const whole = runs[r]!, S = run(whole), long = S.at(-1)!; list.sort((a, b) => a.s - b.s); const inner = list.filter((c) => c.s > 0 && c.s < long), at = [0, ...inner.map((c) => c.s), long], point = (s: number): At => { let k = 0; while (k < S.length - 2 && S[k + 1]! < s) k++; const t = (s - S[k]!) / (S[k + 1]! - S[k]! || 1), p = whole.pts[k]!, q = whole.pts[k + 1]!; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
    const pieces = at.slice(1).map((to, i) => ({ pts: [point(at[i]!), ...whole.pts.filter((_, k) => S[k]! > at[i]! + .3 && S[k]! < to - .3), point(to)], busy: whole.busy, e: whole.e, links: [[], []] as Run['links'] })), id = pieces.map((p, i) => { if (!i) { runs[r] = p; return r; } runs.push(p); return runs.length - 1; });
    // what already joined the whole, as the paths of parks do, now joins its first and its last piece
    const tip = id.at(-1)!; for (const l of whole.links[0]!) runs[r]!.links[0]!.push(l); for (const l of whole.links[1]!) { runs[tip]!.links[1]!.push(l); for (const q of runs[l.run]!.links[l.end]!) if (q.run === r && q.end === 1) q.run = tip; }
    for (let i = 1; i < id.length; i++) both([id[i - 1]!, 1], [id[i]!, 0], 0);
    for (const c of list) { const i = inner.indexOf(c), to: [number, 0 | 1][] = c.s === 0 ? [[id[0]!, 0]] : c.s === long ? [[id.at(-1)!, 1]] : [[id[i]!, 1], [id[i + 1]!, 0]]; for (const k of c.kerbs) ends[k] = to; }
  }
  // a short run from there to the kerb; or from kerb to kerb over an island
  const ramp: ([number, 0 | 1] | null)[] = kerbs.map(() => null), add = (a: At, b: At) => { runs.push({ pts: [a, b], busy: 0, e: -1, links: [[], []] }); return runs.length - 1; };
  kerbs.forEach((k, i) => { if (!ends[i]!.length) return; const at = spot(...ends[i]![0]!), d = Math.hypot(at[0] - k.p[0], at[1] - k.p[1]); if (d < .5) { const q = kerbs[i ^ 1]!.p, l = Math.hypot(q[0] - k.p[0], q[1] - k.p[1]); at[0] = k.p[0] - (q[0] - k.p[0]) / l * .6; at[1] = k.p[1] - (q[1] - k.p[1]) / l * .6; } const r = add([...at], k.p); ramp[i] = [r, 1]; for (const e of ends[i]!) both([r, 0], e, 0); });
  // ends that share an island or a corner are joined to one of them, one that meets a pavement if any does
  const close = new Near<number>(12), set = new Uint8Array(kerbs.length); kerbs.forEach((k, i) => close.put(...k.p, i)); let islands = 0;
  for (const i of kerbs.map((_, i) => i).sort((a, b) => +!ramp[a] - +!ramp[b])) {
    if (set[i]) continue; set[i] = 1; const mine: [number, 0 | 1][] = ramp[i] ? [ramp[i]] : [], late = !ramp[i];
    for (const j of [...new Set(close.about(...kerbs[i]!.p, 9))].sort((a, b) => a - b)) {
      if (set[j] || ramp[j] || j >> 1 === i >> 1) continue; const a: At = [...kerbs[i]!.p], b: At = [...kerbs[j]!.p], d = Math.hypot(b[0] - a[0], b[1] - a[1]), o = over(a, b); if (d > 9 || !o || o.road > 1) continue; if (d < .6) { a[0] += .4; b[0] -= .4; }
      const r = add(a, b); set[j] = 1; ramp[j] = [r, 1]; for (const m of mine) both(m, [r, 0], 0); mine.push([r, 0]); islands++;
    }
    if (late && mine.length) ramp[i] = mine[0]!;
  }
  // over the road on the paint, when its lights say so where it has them
  const lights = new Near<number>(60); for (let d = 0; d < 2 * net.roads; d++) if (net.phase[d]) { const e = d >> 1, k = d & 1 ? net.first[e]! : net.first[e + 1]! - 1; lights.put(net.px[k]!, net.py[k]!, d); }
  let lit = 0, plainly = 0, mouths = 0, unused = 0;
  strips.forEach((s, i) => {
    const a = ramp[2 * i], b = ramp[2 * i + 1]; if (!a || !b) { unused++; return; } const x = (s.a[0] + s.b[0]) / 2, y = (s.a[1] + s.b[1]) / 2, d = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); let best = 0, near = 30;
    if (s.lit) for (const q of lights.about(x, y, 30)) { const e = q >> 1, k = q & 1 ? net.first[e]! : net.first[e + 1]! - 1, sq = Math.abs((net.tx[k]! * (s.b[0] - s.a[0]) + net.ty[k]! * (s.b[1] - s.a[1])) / d), w = Math.hypot(net.px[k]! - x, net.py[k]! - y); if (sq < .5 && w < near) { near = w; best = q; } }      // the lights of the road that is crossed
    if (near < 30) { lit++; both(a, b, net.phase[best]! + 2, net.light[net.to[best]!]!); } else { plainly++; both(a, b, 1); }
  });
  // the ends that are left: round a corner, past a car park's entrance, or over the mouth of a small side road that has no crossing
  const tips = new Near<[number, 0 | 1]>(30), middle = new Near<At>(30); runs.forEach((r, i) => { if (r.e < 0) return; tips.put(...r.pts[0]!, [i, 0]); tips.put(...r.pts.at(-1)!, [i, 1]); }); for (const s of strips) middle.put((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]);
  runs.forEach((r, i) => { if (r.e < 0) return; for (const end of [0, 1] as const) {
    const at = spot(i, end), found: { to: [number, 0 | 1]; kind: number; d: number; way: number }[] = []; if (r.links[end].some((l) => l.kind === 0 && runs[l.run]!.e === r.e)) continue;
    for (const [j, o] of tips.about(...at, 30)) {
      if (j === i) continue; const q = spot(j, o), d = Math.hypot(q[0] - at[0], q[1] - at[1]); if (d > 30) continue; const c = over(at, q); if (!c || c.painted > 1) continue; const way = Math.atan2(q[1] - at[1], q[0] - at[0]);
      if (c.road < .6) { if (c.lane < 16) found.push({ to: [j, o], kind: c.lane > 1.5 ? 1 : 0, d, way }); continue; }
      if (c.road > 10.5) continue; const over1 = crossed(at, q), x = over1[0]; if (over1.length !== 1 || !x || net.cls[x.e] || net.half[x.e]! > 4.7 || x.cos > .45 || Math.min(x.s, net.length[x.e]! - x.s) > 20) continue;
      let paint = false; for (const p of middle.about(x.x, x.y, 18)) if (Math.hypot(p[0] - x.x, p[1] - x.y) < 18) paint = true; if (!paint) found.push({ to: [j, o], kind: 1, d, way });
    }
    const kept: typeof found = []; for (const f of found.sort((a, b) => a.d - b.d)) if (kept.length < 4 && kept.every((k) => Math.abs(Math.atan2(Math.sin(k.way - f.way), Math.cos(k.way - f.way))) > .5)) kept.push(f);
    for (const k of kept) { link([i, end], k.to, k.kind); if (k.kind) mouths++; }
  } });
  return { total, lit, plainly, mouths, islands, unused };
}

/** How long a run is (m). */
const measure = (r: Run) => r.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - r.pts[i]![0], p[1] - r.pts[i]![1]), 0);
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
