/** Lays the tunnels so that they can be built. Maps give a buried track no depth, and often draw two tracks as one line or cross them at a hand's breadth.
 * This takes rail.bin as rail.py left it and
 *   1. puts the tracks at every buried platform where the station has it: sg-mrt's planned depths, from published figures and floor directories,
 *   2. makes one track of the services that share it,
 *   3. moves tracks apart wherever two lined tunnels would run into each other: beside each other, or one above the other where they cross or lie stacked,
 * and leaves alone what is above ground and what lies at a platform. A second run changes next to nothing.
 *
 *   node pipeline/bores.ts [folder] [--dry]
 *   node pipeline/bores.ts --laid    only says, by its exit code, whether this has been done
 */
import fs from 'node:fs';
import path from 'node:path';
import { crc32, gunzipSync, gzipSync } from 'node:zlib';
import type { RailData, Route } from '../src/rail/rail.ts';
import { mapOf, plain, plan as lay, settle } from '../src/rail/station/refit.ts';
import { sampleTrack, type TrackSample } from '../src/rail/track.ts';
import type { StationPlan } from '../vendor/sg-mrt/index.js';

/** Between the middles of two linings 5.8 m across (m). */
const APART = 6.15, /** from the street down to the rails, away from where a tunnel opens */ COVER = 7.5;
const sample = (): TrackSample => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true });
const CELL = 16, key = (x: number, y: number) => Math.floor(x / CELL) * 65536 + Math.floor(y / CELL);

interface Near { r: number; i: number; k: number; h: number; dx: number; dy: number; dz: number; turn: number }
/** The nearest place on every other route to a point, if within reach. */
function finder(routes: Route[]) {
  const grid = new Map<number, [number, number][]>(); routes.forEach((r, k) => r.pts.forEach((p, i) => { if (p[3]) return; const c = key(p[0], p[1]); let l = grid.get(c); if (!l) grid.set(c, l = []); l.push([k, i]); }));
  return (own: number, i: number): Near[] => {
    const r = routes[own]!, p = r.pts[i]!, a = r.pts[Math.max(0, i - 1)]!, b = r.pts[Math.min(r.pts.length - 1, i + 1)]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / L, fy = (b[1] - a[1]) / L, best = new Map<number, Near>();
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const [k, j] of grid.get(key(p[0] + u * CELL, p[1] + v * CELL)) ?? []) {
      if (k === own) continue; const q = routes[k]!.pts, c = q[j]!, d = q[j + 1]; if (!d) continue; const ex = d[0] - c[0], ey = d[1] - c[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((p[0] - c[0]) * ex + (p[1] - c[1]) * ey) / l2)), dx = p[0] - c[0] - ex * t, dy = p[1] - c[1] - ey * t, h = Math.hypot(dx, dy); if (h > 9) continue;
      const was = best.get(k), dz = p[2] - c[2] - (d[2] - c[2]) * t, far = Math.hypot(h, dz); if (!was || far < Math.hypot(was.h, was.dz)) best.set(k, { r: k, i: j, k: t, h, dx, dy, dz, turn: (fx * ex + fy * ey) / Math.sqrt(l2) });
    }
    return [...best.values()];
  };
}
/** How free each point is to move: not at all above ground and at a platform, and more and more from there. */
function freedom(data: RailData, lines: Map<string, number>): Float64Array[] {
  return data.routes.map((r) => {
    const n = r.pts.length, step = r.len / (n - 1), out = new Float64Array(n).fill(1), hold = (i: number, flat: number, ease: number) => { const w = Math.ceil((flat + ease) / step); for (let j = -w; j <= w; j++) { let k = i + j; if (r.loop) k = (k + n - 1) % (n - 1); if (k < 0 || k >= n) continue; out[k] = Math.min(out[k]!, Math.max(0, Math.min(1, (Math.abs(j) * step - flat) / ease))); } };
    for (const s of r.stops) { const i = Math.round(s[0] / step); if (!r.pts[Math.min(n - 1, i)]![3]) hold(i, (lines.get(r.line) ?? 140) / 2 + 18, 70); }
    for (let i = 0; i + 1 < n; i++) if (r.pts[i]![3] !== r.pts[i + 1]![3]) hold(i, 20, 70); r.pts.forEach((p, i) => { if (p[3]) out[i] = 0; }); if (r.loop) out[n - 1] = out[0]!; return out;
  });
}
/** Some services are mapped with the track they come from first: in on one track, and back past the first platform on the other. Only the way out is kept. */
function unfold(data: RailData) {
  let n = 0; for (const r of data.routes) {
    if (r.loop) continue; const P = r.pts, step = r.len / (P.length - 1); let cut = 0; for (let i = 1; i < Math.min(P.length - 1, 400); i++) { const [a, b, c] = [P[i - 1]!, P[i]!, P[i + 1]!]; if ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < .3 * step * step && !b[3]) cut = i + 1; } if (!cut) continue;
    for (const s of r.stops) { const at = s[0] / step; if (at >= cut) { s[0] -= cut * step; continue; } const p = P[Math.round(at)]!; let best = 1e9, k = cut; for (let j = cut; j < Math.min(P.length, cut * 3 + 20); j++) { const d = Math.hypot(P[j]![0] - p[0], P[j]![1] - p[1]); if (d < best) { best = d; k = j; } } s[0] = (k - cut) * step; }
    r.pts = P.slice(cut); r.len -= cut * step; n++;
  } return n;
}
/** A buried line ends 34 m past its last platform: how far the sidings behind it go is not known, and drawn on they would cross other lines. */
function trim(data: RailData, lines: Map<string, number>) {
  for (const r of data.routes) {
    if (r.loop || !r.stops.length) continue; const step = r.len / (r.pts.length - 1), past = (lines.get(r.line) ?? 140) / 2 + 34, a = r.stops[0]!, b = r.stops.at(-1)!;
    const tail = Math.floor((r.len - b[0] - past) / step); if (tail > 0 && r.pts.slice(-tail - 1).every((p) => !p[3])) { r.pts.length -= tail; r.len -= tail * step; }
    const head = Math.floor((a[0] - past) / step); if (head > 0 && r.pts.slice(0, head + 1).every((p) => !p[3])) { r.pts.splice(0, head); r.len -= head * step; for (const s of r.stops) s[0] -= head * step; }
  }
}
/** Services that share a track get one geometry: a later one is put on the earlier one wherever they run the same way within 1.6 m. */
function share(data: RailData) {
  let n = 0; const t = sample(); data.routes.forEach((r, own) => {
    const find = finder(data.routes), move = r.pts.map(() => null as null | [number, number, number]); r.pts.forEach((p, i) => {
      if (p[3]) return; const q = find(own, i).filter((q) => q.r < own && data.routes[q.r]!.line === r.line && q.turn > .9 && q.h < 1.6 && Math.abs(q.dz) < 1.6).sort((a, b) => a.r - b.r)[0]; if (!q) return; const o = data.routes[q.r]!; sampleTrack(o, (q.i + q.k) * o.len / (o.pts.length - 1), t); if (t.above) return; move[i] = [t.x - p[0], t.y - p[1], t.z - p[2]]; n++;
    });
    // what lies beside a shared stretch follows it over five points
    const soft = move.map((m, i) => { if (m) return m; for (let d = 1; d < 6; d++) for (const j of [i - d, i + d]) { const q = move[j]; if (q) { const k = 1 - d / 6; return [q[0] * k, q[1] * k, q[2] * k] as [number, number, number]; } } return null; });
    r.pts.forEach((p, i) => { const m = soft[i]; if (m && !p[3]) { p[0] += m[0]; p[1] += m[1]; p[2] += m[2]; } });
  }); return n;
}
/** Heights along the buried stretches: from the open air at either end, or the end of the line, by way of every platform, with no steps between. */
function profile(data: RailData, lines: Map<string, number>) {
  for (const r of data.routes) {
    const n = r.pts.length, step = r.len / (n - 1), P = r.pts, held = new Uint8Array(n); P.forEach((p, i) => { if (p[3]) held[i] = 1; });
    for (const s of r.stops) { const m = Math.round(s[0] / step), w = Math.floor(((lines.get(r.line) ?? 140) / 2 + 14) / step); if (P[Math.min(n - 1, m)]![3]) continue; for (let j = -w; j <= w; j++) { let i = m + j; if (r.loop) i = (i + n - 1) % (n - 1); if (i >= 0 && i < n) held[i] = 1; } }
    if (r.loop) held[n - 1] = held[0]!; const N = r.loop ? (n - 1) * 2 : n, at = (i: number) => r.loop ? i % (n - 1) : i, know: number[] = []; for (let i = 0; i < N; i++) if (held[at(i)]) know.push(i); if (!know.length) continue;
    // the slope at the edge of what is held, eased to a third so that a platform's own lie or a steep way in does not carry on
    const z = P.map((p) => p[2]), slope = (i: number, way: number) => { const j = i - way; return j >= 0 && j < N && held[at(j)] ? Math.max(-.03, Math.min(.03, (z[at(i)]! - z[at(j)]!) / step * way)) / 3 : 0; };
    for (let k = 0; k + 1 < know.length; k++) { const a = know[k]!, b = know[k + 1]!; if (b - a < 2) continue; const L = (b - a) * step, za = z[at(a)]!, zb = z[at(b)]!, ma = slope(a, 1), mb = slope(b, -1), g = (zb - za) / L, lim = (m: number) => g === 0 ? 0 : m * g > 0 ? m : 0;
      for (let i = a + 1; i < b; i++) { const t = (i - a) / (b - a), t2 = t * t, t3 = t2 * t, end = 60 / L < .25 ? 60 / L : .25, u = t < end ? t * t / (2 * end) : t > 1 - end ? 1 - end - (1 - t) ** 2 / (2 * end) : t - end / 2, even = za + (zb - za) * u / (1 - end), herm = za * (2 * t3 - 3 * t2 + 1) + L * lim(ma) * (t3 - 2 * t2 + t) + zb * (3 * t2 - 2 * t3) + L * lim(mb) * (t3 - t2); P[at(i)]![2] = Math.abs(g) > .02 ? even : herm; } }   // steep: an even slope with rounded ends; else a curve
    if (!r.loop) { const a = know[0]!, b = know.at(-1)!; for (let i = 0; i < a; i++) P[i]![2] = z[a]!; for (let i = b + 1; i < n; i++) P[i]![2] = z[b]!; } else P[n - 1]![2] = P[0]![2];
  }
}
/** Moves tracks apart, each half the way, and eases the moves along the track. */
function spread(data: RailData, free: Float64Array[], turns: number, ground: (x: number, y: number) => number, deep: Uint8Array[]): number {
  const base = data.routes.map((r) => r.pts.map((p) => [p[0], p[1], p[2]] as [number, number, number])), D = data.routes.map((r) => new Float64Array(r.pts.length * 3)); let left = 0;
  for (let t = 0; t < turns; t++) {
    const find = finder(data.routes), push = data.routes.map((r) => new Float64Array(r.pts.length * 3)); left = 0;
    data.routes.forEach((r, a) => r.pts.forEach((p, i) => {
      if (p[3]) return; const f0 = free[a]![i]!; if (deep[a]![i] && f0 > 0) { const over = p[2] - (ground(p[0], p[1]) - COVER); if (over > 0) push[a]![i * 3 + 2]! -= over * f0; }
      for (const q of find(a, i)) {
        const o = data.routes[q.r]!; if (o.line === r.line && q.turn > .5) continue; const far = Math.hypot(q.h, q.dz), short = APART - far; if (short <= 0) continue; const fa = free[a]![i]!, fb = free[q.r]![q.i]!; if (fa + fb === 0) continue; if (short > .3) left++;
        let ux: number, uy: number, uz: number; if (Math.abs(q.turn) < .94 || Math.abs(q.dz) > 3.2) { ux = uy = 0; uz = q.dz >= 0 ? 1 : -1; if (q.dz === 0) uz = a < q.r ? 1 : -1; const need = Math.sqrt(Math.max(0, APART * APART - q.h * q.h)) - Math.abs(q.dz); const lift = uz * need * fa / (fa + fb), n = r.pts.length; for (let w = -6; w <= 6; w++) { const k = r.loop ? (i + w + n - 1) % (n - 1) : i + w; if (k >= 0 && k < n && !r.pts[k]![3]) push[a]![k * 3 + 2]! += lift * (1 - Math.abs(w) / 7) / (Math.abs(q.turn) < .94 ? 1 : 7); } continue; }   // a crossing is short: the way up to it is lifted with it
        if (q.h > .3) { ux = q.dx / far; uy = q.dy / far; uz = q.dz / far; if (Math.abs(q.dz) < 1.5) { ux = q.dx / q.h; uy = q.dy / q.h; uz = 0; } } else { const b = r.pts[Math.min(r.pts.length - 1, i + 1)]!, c = r.pts[Math.max(0, i - 1)]!, L = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1; ux = -(b[1] - c[1]) / L; uy = (b[0] - c[0]) / L; uz = 0; }   // trains keep to the left here
        const need = uz === 0 ? Math.sqrt(Math.max(0, APART * APART - q.dz * q.dz)) - q.h : short, k = need * fa / (fa + fb); push[a]![i * 3]! += ux * k; push[a]![i * 3 + 1]! += uy * k; push[a]![i * 3 + 2]! += uz * k;
      }
    }));
    data.routes.forEach((r, a) => {
      const d = D[a]!, n = r.pts.length; for (let i = 0; i < n * 3; i++) d[i]! += push[a]![i]! * .6;
      for (let s = 0; s < 3; s++) { const e = d.slice(); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const l = r.loop ? (i + n - 2) % (n - 1) : Math.max(0, i - 1), h = r.loop ? (i + 1) % (n - 1) : Math.min(n - 1, i + 1); d[i * 3 + c] = (e[i * 3 + c]! * 2 + e[l * 3 + c]! + e[h * 3 + c]!) / 4 * (free[a]![i]! > .999 ? 1 : Math.min(1, free[a]![i]! * 1.5 + (free[a]![i]! > 0 ? .5 : 0))); } }
      r.pts.forEach((p, i) => { if (!p[3]) for (let c = 0; c < 3; c++) p[c] = base[a]![i]![c]! + d[i * 3 + c]!; });
    });
  }
  return left;
}

/** The side of a train at a stop that has a platform, or both. */
function sides(r: Route, stop: number, plan: StationPlan): number {
  const t = sampleTrack(r, r.stops[stop]![0], sample()), m = mapOf(plan); let out = 0;
  for (const p of plan.platforms) { const [x, y] = m.out(p.s, p.t), [x2, y2] = m.out(p.s + Math.cos(p.yaw), p.t + Math.sin(p.yaw)), dx = x - t.x, dy = y - t.y, across = -Math.sin(t.yaw) * dx + Math.cos(t.yaw) * dy, along = Math.cos(t.yaw) * dx + Math.sin(t.yaw) * dy, skew = Math.abs((x2 - x) * Math.cos(t.yaw) + (y2 - y) * Math.sin(t.yaw)); if (skew > .95 && Math.abs(along) < p.length / 2 && Math.abs(Math.abs(across) - p.width / 2 - p.edge) < 3 && Math.abs(p.rail + plan.ground - t.z) < 1.5) out |= across > 0 ? 1 : 2; }
  return out;
}

/** Lays the tracks of `data` anew, in place. */
export function bores(data: RailData, plans: { station: number; plan: StationPlan }[], ground: (x: number, y: number) => number, turns = 160): Record<string, number> {
  const lines = new Map<string, number>(); for (const { plan } of plans) for (const p of plan.platforms) lines.set(p.line, Math.max(lines.get(p.line) ?? 0, p.length)); const under = plans.map((q) => ({ station: q.station, plan: { ...q.plan, platforms: q.plan.platforms.filter((p) => !p.up) } })).filter((q) => q.plan.platforms.length);
  const place = () => { for (const q of under) for (const b of settle(data, q.station, q.plan)) b.route.stops[b.stopIdx]![3] = sides(b.route, b.stopIdx, q.plan); }; trim(data, lines); for (let i = 0; i < 3; i++) { place(); profile(data, lines); } const shared = share(data), free = freedom(data, lines);
  // a buried stretch must keep under the street from 150 m past its opening on; short ones under a road or a building stay as level as they are
  const deep = data.routes.map((r) => { const n = r.pts.length, w = Math.ceil(150 / (r.len / (n - 1))), out = new Uint8Array(n); for (let i = 0; i < n; i++) { if (r.pts[i]![3]) continue; let ok = true; for (let j = -w; j <= w && ok; j++) { const k = r.loop ? (i + j + n - 1) % (n - 1) : i + j; if (k >= 0 && k < n && r.pts[k]![3]) ok = false; } out[i] = ok ? 1 : 0; } return out; }); let left = 0; for (let i = 0; i < 3; i++) { left = spread(data, free, turns, ground, deep); place(); share(data); } const steep = data.routes.flatMap((r) => r.pts.slice(1).map((p, i) => p[3] ? 0 : Math.abs(p[2] - r.pts[i]![2]) / (r.len / (r.pts.length - 1)))).sort((a, b) => b - a);
  for (const r of data.routes) { for (const p of r.pts) for (let c = 0; c < 3; c++) p[c] = Math.round(p[c]! * 1000) / 1000; for (const s of r.stops) s[0] = Math.round(s[0] * 100) / 100; if (r.loop) r.pts[r.pts.length - 1] = [...r.pts[0]!]; }
  return { 'stations placed': under.length, 'points shared': shared, 'places still near': left, 'steepest %': Math.round(steep[0]! * 1000) / 10, 'steeper than 4%': steep.filter((v) => v > .04).length };
}

/** Names rail.bin by its checksum in the manifest. Browsers keep the file under that name, so without a new one they would go on using the old tracks. */
const seal = (dir: string, write: boolean) => {
  const at = path.join(dir, 'manifest.json'), m = JSON.parse(fs.readFileSync(at, 'utf8')) as { rail?: string }, sum = (crc32(fs.readFileSync(path.join(dir, 'rail.bin'))) >>> 0).toString(16).padStart(8, '0'); if (m.rail === sum) return true;
  if (write) { m.rail = sum; fs.writeFileSync(at + '.next', JSON.stringify(m)); fs.renameSync(at + '.next', at); } return false;
};

if (import.meta.main) {
  const args = process.argv.slice(2), dir = args.find((a) => !a.startsWith('--')) ?? new URL('../public/city', import.meta.url).pathname, file = path.join(dir, 'rail.bin'); process.chdir(new URL('..', import.meta.url).pathname);
  const raw = fs.readFileSync(file), zipped = raw[0] === 31, data = JSON.parse((zipped ? gunzipSync(raw) : raw).toString()) as RailData & { laid?: number }; if (args.includes('--laid')) process.exit(data.laid && seal(dir, false) ? 0 : 1); if (data.laid && !args.includes('--again')) { console.log(seal(dir, true) ? 'nothing to do' : 'laid already; named anew in the manifest'); process.exit(0); } const { load } = await import('../test/tools/stationdata.ts'), { kit, net, facts, ground } = await load();
  const plans = Object.keys(net.stations).flatMap((slug) => { const station = data.stations.findIndex((s) => plain(s.name) === plain(slug)); return station < 0 ? [] : [{ station, plan: lay(kit, net, facts, slug, data.routes, ground).plan }]; });
  const cut = unfold(data), done = { ...bores(data, plans, ground), 'services cut to their way out': cut }; data.laid = 1;
  console.log(done);
  if (!args.includes('--dry')) { const out = Buffer.from(JSON.stringify(data)); fs.writeFileSync(file + '.next', zipped ? gzipSync(out, { level: 9 }) : out); fs.renameSync(file + '.next', file); seal(dir, true); }
}
