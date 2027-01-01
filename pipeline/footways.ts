/**
 * How people walk through every station, for src/rail/station/passengers.ts: from the pavement to each way in, through the gates, up and down, to where they wait at the
 * platform doors, and back. Worked out once here, so that the map has only to move people along lines.
 *
 *   node pipeline/footways.ts            all stations, into public/city/ways/, and their checksum into the manifest
 *   node pipeline/footways.ts --check    tell whether that has been done for this data
 *
 * The floors, obstacles and links are sg-mrt's own grid (vendor/sg-mrt/js/app/people.nav.js). Each line found is then walked with the rule the walker on foot obeys
 * (src/rail/station/space.ts), on both sides of its middle, and only kept where that lets it pass.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { decodeTile, KINDS, type Manifest } from '../src/engine/format.ts';
import { bookFile, type Book } from '../src/rail/station/book.ts';
import { mapOf, plain, plan as lay } from '../src/rail/station/refit.ts';
import { Rooms, within } from '../src/rail/station/space.ts';
import { decodeLife } from '../src/street/life.ts';
import { load } from '../test/tools/stationdata.ts';
import { Nav, type NavPort, type NavTrack } from '../vendor/sg-mrt/js/app/people.nav.js';

type P4 = [number, number, number, number]; type P2 = [number, number];
const DIR = new URL('../public/city', import.meta.url).pathname, JOBS = 4, CS = .4, args = process.argv.slice(2);
const raw = (f: string) => { const b = fs.readFileSync(f); return new Uint8Array(b[0] === 31 ? zlib.gunzipSync(b) : b); };
const sum = (b: string | Uint8Array, was = 0) => zlib.crc32(b, was) >>> 0, hex = (n: number) => n.toString(16).padStart(8, '0');
const manifest = () => JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8')) as Manifest;
/** What the lines depend on: the tracks, the pavements, and this program. */
const from = () => hex(sum(fs.readFileSync(import.meta.filename), sum(fs.readFileSync(path.join(DIR, 'life.bin')), sum(fs.readFileSync(path.join(DIR, 'rail.bin'))))));

// --- the street: what covers the ground near a way in, in squares of half a metre
const NEVER = new Set([11, 12, 13, 14, 20, 23, 24]), ROADS = new Set([16, 17, 18, 19]), R = 150, N = R * 4, ROAD = 1, SHUT = 2;
class Streets {
  private m = manifest(); private tiles = new Map<string, { flats: [number, number[]][] }>(); readonly life = decodeLife(raw(path.join(DIR, 'life.bin'))); private cells = new Map<string, number[]>(); private ground: (x: number, y: number) => number;
  constructor(ground: (x: number, y: number) => number) { this.ground = ground; const w = this.life.walks; for (let r = 0; r < w.runs; r++) for (let k = w.first[r]!; k < w.first[r + 1]!; k++) { const key = `${Math.floor(w.x[k]! / 100)},${Math.floor(w.y[k]! / 100)}`, l = this.cells.get(key); if (!l) this.cells.set(key, [r]); else if (!l.includes(r)) l.push(r); } }
  /** Triangles on the ground of one tile: 1 a road, 2 what nobody walks through. The buildings that stand for stations are left out, since the station itself is drawn there. */
  private tile(id: string) {
    let t = this.tiles.get(id); if (t) return t; t = { flats: [] }; this.tiles.set(id, t); const info = this.m.tiles.find((q) => q.id === id); if (!info) return t;
    const [ti, tj] = id.split('_').map(Number) as [number, number], ox = this.m.x0 + ti * 1000 - 512, oy = this.m.y0 + tj * 1000 - 512, px = (v: number) => (v & 0xffff) / 32 + ox, py = (v: number) => (v >>> 16) / 32 + oy, z = (v: number) => v / 100 - 60;
    const metas = info.meta ? JSON.parse(new TextDecoder().decode(raw(path.join(DIR, `${id}.meta`)))) as (0 | string[])[] : [], parts = info.gz.flatMap((g, k) => g ? [decodeTile(raw(path.join(DIR, `${id}.${k}.bin`)))] : []), recs = parts[0]!.buildings;
    for (const p of parts) {
      const q = p.prims[2]; for (let i = 0; i < q.length; i += 6) { const mat = q[i + 4]! >>> 16, v = NEVER.has(mat) ? SHUT : ROADS.has(mat) ? ROAD : 0; if (v) t.flats.push([v, [px(q[i]!), py(q[i]!), px(q[i + 1]!), py(q[i + 1]!), px(q[i + 2]!), py(q[i + 2]!)]]); }
      const r = p.prims[1]; for (let i = 0; i < r.length; i += 6) {
        if (r[i + 4]! >>> 16) continue; const b = r[i + 5]!, rec = b * 4, kind = KINDS[recs[rec]! >>> 24 & 15], base = (recs[rec + 3]! >>> 16) / 10 - 60, x = px(r[i]!), y = py(r[i]!), low = Math.min(z(r[i + 3]! & 0xffff), z(r[i + 3]! >>> 16), z(r[i + 4]! & 0xffff)), g = this.ground(x, y);
        if (String((metas[b] as string[] | 0) && (metas[b] as string[])[3]).startsWith('mrt:')) continue; if (kind === 'Structure' && low > g + 2.4 || base > g + 2.5 || low < g + .5) continue;
        t.flats.push([SHUT, [x, y, px(r[i + 1]!), py(r[i + 1]!), px(r[i + 2]!), py(r[i + 2]!)]]);
      }
    }
    return t;
  }
  /** The ground within R metres of a point. */
  around(x: number, y: number): Uint8Array {
    const g = new Uint8Array(N * N), x0 = x - R, y0 = y - R, ids = new Set([-1, 1].flatMap((a) => [-1, 1].map((b) => `${Math.floor((x + a * (R + 90) - this.m.x0) / 1000)}_${Math.floor((y + b * (R + 90) - this.m.y0) / 1000)}`)));
    for (const id of ids) for (const [v, t] of this.tile(id).flats) {
      const X = [t[0]!, t[2]!, t[4]!].map((q) => (q - x0) * 2), Y = [t[1]!, t[3]!, t[5]!].map((q) => (q - y0) * 2); const a0 = Math.max(0, Math.ceil(Math.min(...Y) - .5)), a1 = Math.min(N - 1, Math.floor(Math.max(...Y) - .5)); if (a0 > a1 || Math.min(...X) > N || Math.max(...X) < 0) continue;
      for (let j = a0; j <= a1; j++) { const cy = j + .5; let a = 1e9, b = -1e9; for (let k = 0; k < 3; k++) { const q = (k + 1) % 3, p0 = Y[k]!, p1 = Y[q]!; if (p0 === p1 || cy < Math.min(p0, p1) || cy > Math.max(p0, p1)) continue; const u = X[k]! + (X[q]! - X[k]!) * (cy - p0) / (p1 - p0); a = Math.min(a, u); b = Math.max(b, u); } for (let i = Math.max(0, Math.ceil(a - .5)), e = Math.min(N - 1, Math.floor(b - .5)); i <= e; i++) if (g[j * N + i]! < v) g[j * N + i] = v; }
    }
    return g;
  }
  /** Pavements with a point near here. */
  runs(x: number, y: number) { const out = new Set<number>(); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const r of this.cells.get(`${Math.floor(x / 100) + i},${Math.floor(y / 100) + j}`) ?? []) out.add(r); return out; }
}
/** The shortest line from just outside a way in to a pavement, round buildings and whatever the station has standing there, and off the road if there is a way at all. */
function toPavement(S: Streets, rooms: Rooms, ground: (x: number, y: number) => number, e: { s: number; y: number; t: number; yaw: number }, id: string): { walk: P2[]; run: number; s: number; road: number } | null {
  const u = Math.cos(e.yaw), v = Math.sin(e.yaw), [x, y] = rooms.m.out(e.s + u * 2, e.t + v * 2), g = S.around(x, y), x0 = x - R, y0 = y - R, W = S.life.walks, near = new Float32Array(N * N).fill(1e9), which = new Int32Array(N * N).fill(-1), along = new Float32Array(N * N), at = (i: number): P2 => [x0 + (i % N + .5) / 2, y0 + (Math.floor(i / N) + .5) / 2], cell = (a: number, b: number) => { const i = Math.floor((a - x0) * 2), j = Math.floor((b - y0) * 2); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  for (const r of S.runs(x, y)) for (let k = W.first[r]!; k < W.first[r + 1]! - 1; k++) { const l = W.s[k + 1]! - W.s[k]! || 1, n = Math.ceil(l * 3); for (let q = 0; q <= n; q++) { const c = cell(W.x[k]! + (W.x[k + 1]! - W.x[k]!) * q / n, W.y[k]! + (W.y[k + 1]! - W.y[k]!) * q / n); if (c >= 0) { which[c] = r; along[c] = W.s[k]! + l * q / n; near[c] = 0; } } }
  // room for a body: half a metre from walls; in the station's own frame its openings and what stands there
  const fit = new Int8Array(N * N).fill(-1), free = (c: number) => {
    if (fit[c]! >= 0) return fit[c] === 1; const i = c % N, j = Math.floor(c / N); let ok = g[c] !== SHUT; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= N || q >= N || g[q * N + p] === SHUT) ok = false; }
    if (ok) { const [px, py] = at(c), z = ground(px, py), own = rooms.tread(px, py, px + .05, py, z); if (own !== undefined && Number.isNaN(own)) ok = false; const [s, t] = rooms.m.in(px, py); if (ok && rooms.plan.cuts.some((q) => [[0, 0], [.45, 0], [-.45, 0], [0, .45], [0, -.45]].some(([a, b]) => within(q.ring, s + a!, t + b!)))) ok = false; }
    fit[c] = ok ? 1 : 0; return ok;
  };
  const cost = new Float32Array(N * N).fill(1e9), was = new Int32Array(N * N).fill(-1), heap: [number, number][] = [], push = (f: number, n: number) => { let i = heap.length; heap.push([f, n]); while (i) { const p = i - 1 >> 1; if (heap[p]![0] <= f) break; heap[i] = heap[p]!; i = p; } heap[i] = [f, n]; }, pop = () => { const t = heap[0]!, e = heap.pop()!, L = heap.length; if (L) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && heap[c + 1]![0] < heap[c]![0]) c++; if (heap[c]![0] >= e[0]) break; heap[i] = heap[c]!; i = c; } heap[i] = e; } return t; };
  let a = -1; for (let f = 1.2; f < 6 && a < 0; f += .4) for (const q of [0, .5, -.5, 1, -1]) { const [px, py] = rooms.m.out(e.s + u * f - v * q, e.t + v * f + u * q), c = cell(px, py); if (c >= 0 && free(c) && g[c] !== ROAD) { a = c; break; } }
  if (a < 0) { if (process.env.WHY) console.error(id, 'no room outside', g[cell(x, y)], x, y); return null; } cost[a] = 0; push(0, a); let end = -1;
  while (heap.length) { const [f, c] = pop(); if (f > cost[c]! + 1e-4) continue; if (which[c]! >= 0 && g[c] !== ROAD) { end = c; break; } const i = c % N, j = Math.floor(c / N); for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { if (!p && !q) continue; const k = i + p, l = j + q; if (k < 0 || l < 0 || k >= N || l >= N) continue; const d = l * N + k; if (!free(d) || p && q && !(free(j * N + k) && free(l * N + i))) continue; const h = f + Math.hypot(p, q) * .5 * (g[d] === ROAD ? 12 : 1); if (h < cost[d]! - 1e-5) { cost[d] = h; was[d] = c; push(h, d); } } }
  if (end < 0) { if (process.env.WHY) console.error(id, 'reached', cost.filter((v) => v < 1e9).length, 'squares'); return null; } const L: number[] = []; for (let c = end; c >= 0; c = was[c]!) L.push(c); L.reverse(); let road = 0; for (const c of L) if (g[c] === ROAD) road += .5;
  const sight = (p: number, q: number) => { const [ax, ay] = at(p), [bx, by] = at(q), n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4); for (let k = 0; k <= n; k++) { const c = cell(ax + (bx - ax) * k / n, ay + (by - ay) * k / n); if (c < 0 || !free(c) || g[c] === ROAD && g[p] !== ROAD && g[q] !== ROAD) return false; } return true; };
  const O = [L[0]!]; for (let i = 0; i < L.length - 1;) { let j = Math.min(L.length - 1, i + 60); while (j > i + 1 && !sight(L[i]!, L[j]!)) j--; O.push(L[j]!); i = j; }
  void id; return { walk: O.map(at), run: which[end]!, s: along[end]!, road };
}

// --- inside
interface Found { slug: string; exits: number; linked: number; tracks: number; ways: number; lost: string[]; kB: number; shut: string[] }
const cm = (q: number) => Math.round(q * 100), flat = (l: P4[]) => l.flatMap((p) => p.map(cm));
function bookOf(slug: string, S: Streets, D: Awaited<ReturnType<typeof load>>, routes: Parameters<typeof lay>[4]): { book: Book; found: Found } {
  const { kit, net, facts, ground } = D, { net: fit, plan } = lay(kit, net, facts, slug, routes, ground), k = new kit.Kit({ text: new kit.Text() }); kit.draw(k, plan, { network: fit, facts });
  const nav = new Nav({ kit: k, plan }); for (const _ of nav.make()); const rooms = new Rooms(plan, k, (x, y) => ground(x, y), ground), G = plan.ground;
  // a line along floors: where it can be walked by the walker's own rule, `room` to either side of it
  let at = ''; const passes = (l: P4[], side: number) => { const ends2 = [...rooms.m.out(l[0]![0], l[0]![1]), ...rooms.m.out(l.at(-1)![0], l.at(-1)![1])]; let px = NaN, py = 0, z = 0; for (let i = 0; i + 1 < l.length; i++) { const a = l[i]!, b = l[i + 1]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 1e-3) continue; const nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, n = Math.max(1, Math.ceil(d / .2)); for (let q = 0; q <= n; q++) { const f = q / n, o = side * (a[3] + (b[3] - a[3]) * f), [x, y] = rooms.m.out(a[0] + (b[0] - a[0]) * f + nx * o, a[1] + (b[1] - a[1]) * f + ny * o), h = a[2] + (b[2] - a[2]) * f + G; if (Number.isNaN(px)) { px = x; py = y; z = h; continue; } const near = Math.min(Math.hypot(x - ends2[0]!, y - ends2[1]!), Math.hypot(x - ends2[2]!, y - ends2[3]!)) < .7, w = rooms.tread(px, py, x, y, z + .05, near ? .35 : .17);   // the ends are given, and may touch a post or a balustrade
       if (w === undefined ? Math.abs(ground(x, y) - h) > .7 : Number.isNaN(w) || Math.abs(w - h) > .45) { at = `${i}/${l.length} ${rooms.m.in(x, y).map((v) => v.toFixed(2))} h ${(h - G).toFixed(2)} tread ${w === undefined ? 'street' : (w - G).toFixed(2)} tight ${rooms.tight(...rooms.m.in(x, y), h - G).toFixed(2)}`; return false; } px = x; py = y; z = w === undefined ? ground(x, y) : w; } } return true; };
  const lost: string[] = [], ways: Book['ways'] = {};
  const walk = (key: string, a: [number, number, number], b: [number, number, number], na = nav.near(a[0], a[2], a[1], 4), nb = nav.near(b[0], b[2], b[1], 3)): boolean => {
    if (ways[key]) return true; if (na < 0 || nb < 0 || nav.comp[na] !== nav.comp[nb]) return false;
    for (const strict of [false, true]) {
      const raw = nav.path(na, nb, strict); if (!raw) return false; const pts = raw.map(([s, t, y]) => [s, t, y] as [number, number, number]); const ends = (p: [number, number, number], q: [number, number, number] | undefined) => !q || Math.hypot(p[0] - q[0], p[2] - q[1]) > .05;
      // from the very point to the very point
      const L: [number, number, number][] = [...pts]; if (ends(a, pts[0])) L.unshift([a[0], a[2], a[1]]); if (ends(b, pts.at(-1))) L.push([b[0], b[2], b[1]]); if (L.length > 3 && Math.hypot(L[0]![0] - L[1]![0], L[0]![1] - L[1]![1]) < .5) L.splice(1, 1); if (L.length > 3 && Math.hypot(L.at(-1)![0] - L.at(-2)![0], L.at(-1)![1] - L.at(-2)![1]) < .5) L.splice(-2, 1);
      // the floor's own height on the way, where it is not a plain slope; and how much room there is
      const out: P4[] = []; for (let i = 0; i < L.length; i++) { const p = L[i]!; if (i) { const o = L[i - 1]!, d = Math.hypot(p[0] - o[0], p[1] - o[1]), n = Math.ceil(d / 1.6); for (let q = 1; q < n; q++) { const s = o[0] + (p[0] - o[0]) * q / n, t = o[1] + (p[1] - o[1]) * q / n, h = nav.w.floorAt(s, t, out.at(-1)![2], .5)?.y ?? o[2] + (p[2] - o[2]) * q / n; out.push([s, t, h, 0]); } } out.push([p[0], p[1], p[2], 0]); }
      for (const p of out) { const n = nav.near(p[0], p[1], p[2], 1); p[3] = n < 0 ? 0 : Math.max(0, Math.min(.9, (nav.clear[n]! - 1) * CS - .1)); } out[0]![3] = Math.min(out[0]![3], .25); out.at(-1)![3] = 0;
      const slim = out.filter((p, i) => { if (!i || i === out.length - 1) return true; const o = out[i - 1]!, q = out[i + 1]!, d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, f = Math.hypot(p[0] - o[0], p[1] - o[1]) / d; return Math.abs((p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])) / d > .02 || Math.abs(o[2] + (q[2] - o[2]) * f - p[2]) > .02 || Math.abs(o[3] + (q[3] - o[3]) * f - p[3]) > .12; });
      for (const f of [1, .5, 0]) { const l = slim.map(([s, t, y, r]): P4 => [s, t, y, r * f]); if (passes(l, 0) && (!f || passes(l, 1) && passes(l, -1))) { ways[key] = flat(l); return true; } }
      // where the way grazes a post or the end of a wall: round it
      const fine: P4[] = [slim[0]!]; for (let i = 1; i < slim.length; i++) { const o = slim[i - 1]!, p = slim[i]!, n = Math.ceil(Math.hypot(p[0] - o[0], p[1] - o[1]) / .4); for (let q = 1; q <= n; q++) fine.push([0, 1, 2].map((k) => o[k]! + (p[k]! - o[k]!) * q / n).concat(0) as P4); }
      for (let n = 0; n < 5; n++) for (let i = 1; i < fine.length - 1; i++) { const o = fine[i - 1]!, p = fine[i]!, q = fine[i + 1]!, m = n < 4 ? .25 : 0; [p[0], p[1]] = rooms.clear(p[0] * (1 - m) + (o[0] + q[0]) * m / 2, p[1] * (1 - m) + (o[1] + q[1]) * m / 2, p[2]); }
      const round = fine.filter((p, i) => { if (!i || i === fine.length - 1) return true; const o = fine[i - 1]!, q = fine[i + 1]!, d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1; return Math.abs((p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])) / d > .004 || Math.abs((o[2] + q[2]) / 2 - p[2]) > .02; });
      if (passes(round, 0)) { ways[key] = flat(round); return true; }
    }
    if (process.env.WHY) console.error(slug, key, at); lost.push(key); return false;
  };
  // --- what joins the floors. Each lane of a gate is a port of its own
  const ports: Book['ports'] = [], ends: { a: [number, number, number]; b: [number, number, number] }[] = [], of = new Map<NavPort, number | number[]>(), put = (k: 'e' | 's' | 'g', line: P4[], gate?: [number, number]) => { const a = line[0]!, b = line.at(-1)!; ports.push({ k, line: flat(line), ...(gate && { gate }) }); ends.push({ a: [a[0], a[2], a[1]], b: [b[0], b[2], b[1]] }); return ports.length - 1; };
  for (const p of nav.ports) {
    if (p.kind === 'lift') continue; const f = p.f, c = Math.cos(f.yaw), n = Math.sin(f.yaw), on = (x: number, z: number): P2 => [f.s + c * x - n * z, f.t + n * x + c * z];
    if (p.kind === 'gate') { of.set(p, p.lanes.filter((l) => !l.wide || p.lanes.length < 2).map((l) => { const way = p.inn ? 1 : -1, L = [-1.9, -1.15, 1.15, 1.9].map((x): P4 => { const [s, t] = on(x * way, l.z); return [s, t, p.y, 0]; }); return put('g', L, [(plan as unknown as { gates: unknown[] }).gates.indexOf(p.g), l.k]); })); continue; }
    const L: P4[] = [], o = [0, 0] as number[], width = p.m.width ?? 1;
    if (p.kind === 'esc') { const E = p.line; L.push([...on(-1.35, 0), p.y, .25]); for (let q = 0; q <= 12; q++) { E.at(E.L * (q < 5 ? q * .05 : q > 7 ? 1 - (12 - q) * .05 : .2 + (q - 4) * .15), o); L.push([...on(o[0]!, 0), p.y + o[1]!, .25]); } L.push([...on(E.run + 1.35, 0), p.y + p.m.rise, .25]); }
    else { const E = p.line, q = {} as { y: number }, r = Math.max(.1, Math.min(.9, width / 2 - .45)), m = Math.ceil(p.m.run / .3); L.push([...on(-1.1, 0), p.y, r]); for (let i = 0; i <= m; i++) { const x = p.m.run * i / m; E.at(x, q); L.push([...on(x, 0), p.y + Math.min(p.m.rise, q.y), r]); } L.push([...on(p.m.run + 1, 0), p.y + p.m.rise, r]);
      for (let i = L.length - 2; i > 0; i--) { const a = L[i - 1]!, b = L[i]!, d = L[i + 1]!, f = Math.hypot(b[0] - a[0], b[1] - a[1]) / (Math.hypot(d[0] - a[0], d[1] - a[1]) || 1); if (Math.abs(a[2] + (d[2] - a[2]) * f - b[2]) < .015) L.splice(i, 1); } }
    of.set(p, put(p.kind === 'esc' ? 'e' : 's', p.up ? L : L.reverse()));
  }
  // --- platform edges and their doors. Nobody is to wait inside a post or the end of a screen
  for (const t of nav.tracks) for (const d of t.doors) d.spots = d.spots.map((l) => l.flatMap((q) => { const [s, u] = rooms.clear(q[0], q[1], t.y), [a, b] = rooms.clear(s, u, t.y); return Math.hypot(a - q[0], b - q[1]) < .6 && rooms.tight(a, b, t.y) < .1 ? [[a, b] as P2] : []; }));
  const T = nav.tracks.filter((t) => t.doors.length && !t.tr.idle), tracks: Book['tracks'] = T.map((t) => ({ p: t.p.id, side: t.side, doors: t.doors.map((d) => { const [es, et] = d.pt(0, 0), [is, it] = d.pt(0, 1); return { e: [cm(es!), cm(et!), cm(t.y)] as [number, number, number], n: [cm(is! - es!), cm(it! - et!)] as P2, f: d.spots.map((l) => l.flatMap((q) => [cm(q[0]!), cm(q[1]!)])) }; }) }));
  const tail = (t: NavTrack, d: number, f: number): [number, number, number] | null => { const q = t.doors[d]!.spots[f]!.at(-1); return q ? [q[0]!, t.y, q[1]!] : null; }, off = (t: NavTrack, d: number): [number, number, number] => { const q = t.doors[d]!.pt(0, t.p.up ? 2.1 : 1.7); return [q[0]!, t.y, q[1]!]; }, mid = (t: NavTrack) => { const d = t.doors[t.doors.length >> 1]!; return off(t, t.doors.indexOf(d)); };
  // --- chains of ports, a few for each pair; then the lines they need
  const indoors = !plan.exits.some((e) => !e.lost && e.style !== 'door' && e.style !== 'lift' && e.style !== 'over'), X = nav.exits.filter((e) => indoors ? e.e.style === 'door' : e.e.style !== 'door' && e.e.style !== 'lift'), into: Book['into'] = [], out: Book['out'] = [], change: Book['change'] = [], shut: string[] = [];
  nav.ports = nav.ports.filter((p) => p.kind !== 'lift');
  const links = (from: string, a: [number, number, number], chain: (number | number[])[], to: (key: string, b: [number, number, number]) => boolean): boolean => {
    let keys: [string, [number, number, number]][] = [[from, a]]; for (const c of chain) { const list = (Array.isArray(c) ? c : [c]).filter((p) => keys.every(([key, q]) => walk(`${key}>p${p}`, q, ends[p]!.a))); if (!list.length) return false; if (Array.isArray(c)) c.splice(0, c.length, ...list); keys = list.map((p) => [`p${p}`, ends[p]!.b]); } return keys.every(([key, q]) => to(key, q)); };
  const chains = (c0: number, p0: [number, number, number], c1: number, p1: [number, number, number], gates: number, n: number) => { const all = new Map<string, NavPort[]>(); let seed = 7; const was = Math.random; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647; try { for (let i = 0; i < 24 && all.size < n; i++) { const r = nav.route(c0, p0, c1, p1, i ? .45 : 0); if (!r || r.filter((p) => p.kind === 'gate').length !== gates) continue; all.set(r.map((p) => nav.ports.indexOf(p)).join(), r); } } finally { Math.random = was; } return [...all.values()].map((r) => r.map((p) => { const q = of.get(p)!; return Array.isArray(q) ? [...q] : q; })); };
  const toDoors = (t: NavTrack, i: number) => (key: string, q: [number, number, number]) => { let ok = 0; t.doors.forEach((_, d) => { for (const f of [0, 1]) { const w = `${key}>t${i}d${d}${f ? 'b' : 'a'}`; let b = tail(t, d, f); if (b && walk(w, q, b)) ok++; } }); return ok >= t.doors.length * .8; };
  const fromDoors = (t: NavTrack, i: number, c: (number | number[])[]) => { const first = c[0]!; let ok = 0; t.doors.forEach((_, d) => { if ((Array.isArray(first) ? first : [first]).every((p) => walk(`t${i}d${d}o>p${p}`, off(t, d), ends[p]!.a))) ok++; }); return ok >= t.doors.length * .4; };
  T.forEach((t, i) => {
    X.forEach((e, j) => {
      const A: [number, number, number] = [e.p[0], e.p[1], e.p[2]], B = mid(t); let a = 0, b = 0;
      for (const c of chains(e.c, A, t.c, B, 1, 3)) if (links(`x${j}`, A, c, toDoors(t, i))) { into.push([j, i, c]); a++; }
      for (const c of chains(t.c, B, e.c, A, 1, 3)) { if (!fromDoors(t, i, c)) continue; const rest = c.slice(1), first = c[0]!; let ok = true; for (const p of Array.isArray(first) ? first : [first]) ok &&= links(`p${p}`, ends[p]!.b, rest, (key, q) => walk(`${key}>x${j}`, q, A)); if (ok) { out.push([i, j, c]); b++; } }
      if (!a || !b) shut.push(`${e.e.id}${a ? '' : '>'}${b ? '' : '<'}${t.p.id}/${t.side}`);
    });
    T.forEach((o, j) => { if (o === t || o.p === t.p || o.c === t.c) return; for (const c of chains(t.c, mid(t), o.c, mid(o), 0, 2)) { if (!fromDoors(t, i, c)) continue; const first = c[0]!; let ok = true; for (const p of Array.isArray(first) ? first : [first]) ok &&= links(`p${p}`, ends[p]!.b, c.slice(1), toDoors(o, j)); if (ok) change.push([i, j, c]); } });
  });
  const exits: Book['exits'] = X.map((e) => { if (indoors) return { id: e.e.id }; const q = toPavement(S, rooms, ground, e.e.top, e.e.id); if (!q || q.road > 12) { lost.push(`${e.e.id} to the pavement${q ? `, over ${q.road} m of road` : ''}`); return { id: e.e.id }; } return { id: e.e.id, walk: q.walk.flatMap(([x, y]) => [Math.round((x - rooms.m.origin[0]) * 10), Math.round((y - rooms.m.origin[1]) * 10)]), run: q.run, s: Math.round(q.s * 10) / 10 }; });
  // leave out lines that nothing uses
  const used = new Set<string>(), keys = (c: number | number[]) => (Array.isArray(c) ? c : [c]), step = (from: string[], c: number | number[]) => { for (const f of from) for (const p of keys(c)) used.add(`${f}>p${p}`); return keys(c).map((p) => `p${p}`); }, doorsTo = (from: string[], t: number) => { for (const f of from) for (const w of Object.keys(ways)) if (w.startsWith(`${f}>t${t}d`)) used.add(w); };
  for (const [x, t, c] of into) { let f = [`x${x}`]; for (const p of c) f = step(f, p); doorsTo(f, t); } const offs = (t: number, c: number | number[]) => { for (const p of keys(c)) for (let d = 0; d < tracks[t]!.doors.length; d++) used.add(`t${t}d${d}o>p${p}`); return keys(c).map((p) => `p${p}`); };
  for (const [t, x, c] of out) { let f = offs(t, c[0]!); for (const p of c.slice(1)) f = step(f, p); for (const q of f) used.add(`${q}>x${x}`); } for (const [a, b, c] of change) { let f = offs(a, c[0]!); for (const p of c.slice(1)) f = step(f, p); doorsTo(f, b); }
  for (const w of Object.keys(ways)) if (!used.has(w)) delete ways[w];
  const book: Book = { ways, ports, exits, tracks, into, out, change, origin: mapOf(plan).origin };
  return { book, found: { slug, exits: X.length, linked: exits.filter((e) => e.walk).length, tracks: T.length, ways: Object.keys(ways).length, lost, kB: 0, shut } };
}

if (args.includes('--check')) { const m = manifest(); process.exit(m.ways && m.waysOf === from() ? 0 : 1); }
const part = args.findIndex((a) => a === '--part'), only = args.find((a) => a.startsWith('--only='))?.slice(7).split(','); process.chdir(new URL('..', import.meta.url).pathname); fs.mkdirSync(path.join(DIR, 'ways'), { recursive: true });
if (part >= 0 || only) {
  const D = await load(), routes = D.rail().routes, S = new Streets(D.ground), all = Object.keys(D.net.stations).sort(), found: Found[] = [];
  for (const slug of only ?? all.filter((_, i) => i % JOBS === +args[part + 1]!)) { const { book, found: f } = bookOf(slug, S, D, routes), data = zlib.gzipSync(JSON.stringify(book), { level: 9 }); fs.writeFileSync(path.join(DIR, bookFile(plain(slug))), data); f.kB = Math.round(data.length / 100) / 10; found.push(f); }
  console.log(JSON.stringify(found));
} else {
  const t0 = performance.now(), all = (await Promise.all(Array.from({ length: JOBS }, (_, i) => new Promise<Found[]>((done, fail) => { let s = ''; const p = spawn(process.execPath, [import.meta.filename, '--part', `${i}`], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', (d) => { s += d; }); p.on('close', (code) => (code ? fail(Error(`part ${i} failed`)) : done(JSON.parse(s) as Found[]))); })))).flat().sort((a, b) => a.slug < b.slug ? -1 : 1);
  let v = 0; for (const f of all) v = sum(fs.readFileSync(path.join(DIR, bookFile(plain(f.slug)))), v); const now = manifest(); now.ways = hex(v); now.waysOf = from(); fs.writeFileSync(path.join(DIR, 'manifest.next'), JSON.stringify(now)); fs.renameSync(path.join(DIR, 'manifest.next'), path.join(DIR, 'manifest.json'));
  const add = (f: (q: Found) => number) => all.reduce((n, q) => n + f(q), 0); console.log({ stations: all.length, 'ways in': add((q) => q.exits), 'of these to a pavement': add((q) => q.linked), lines: add((q) => q.ways), 'lines given up': add((q) => q.lost.length), 'way in and platform not joined': all.filter((q) => q.shut.length).map((q) => `${q.slug}: ${q.shut.join(' ')}`), kB: Math.round(add((q) => q.kB)), seconds: Math.round((performance.now() - t0) / 1000) });
}
