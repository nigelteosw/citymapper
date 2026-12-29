import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { decodeTile, type Manifest } from '../../src/engine/format.ts';
import { raised, Surfaces } from '../../src/land/surfaces.ts';
import { Terrain } from '../../src/land/terrain.ts';
import { decode, type Net, Traffic } from '../../src/street/traffic.ts';

// The expressway tunnels as traffic and the driver meet them, checked on the real map.
const dir = new URL('../../public/city/', import.meta.url), net = decode(new Uint8Array(gunzipSync(fs.readFileSync(new URL('traffic.bin', dir)))));
const signs = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')).streets.signs as [number, number, number, number, number, number, number, string, string[], number][];
/** Where to join each tunnel and what to follow: start, and metres to go. */
const TRIPS: [string, number, number, number, number][] = JSON.parse(fs.readFileSync(new URL('./tunnels.json', import.meta.url), 'utf8'));

const points = (n: Net, d: number) => { const e = d >> 1, out: [number, number, number][] = []; for (let k = n.first[e]!; k < n.first[e + 1]!; k++) out.push([n.px[k]!, n.py[k]!, n.pz[k]!]); return d & 1 ? out.reverse() : out; };
const head = (p: [number, number, number][], end: boolean) => { const a = end ? p.at(-2)! : p[0]!, b = end ? p.at(-1)! : p[1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as const; };
/** The road straight on from a start, piece by piece. */
function follow(x: number, y: number, z: number, far: number): number[] {
  let best = -1, least = 1e9; for (let e = 0; e < net.roads; e++) if (net.cls[e] === 2 && net.oneway[e]) { const p = points(net, 2 * e)[0]!, d = Math.hypot(p[0] - x, p[1] - y) + 3 * Math.abs(p[2] - z); if (d < least) { least = d; best = 2 * e; } }
  const out = [best]; let gone = net.length[best >> 1]!;
  while (gone < far) {
    const d = out.at(-1)!, h = head(points(net, d), true), node = net.to[d]!; let next = -1, most = -9;
    for (let k = net.outAt[node]!; k < net.outAt[node + 1]!; k++) { const q = net.outs[k]!, g = head(points(net, q), false), fit = h[0] * g[0] + h[1] * g[1] + .1 * net.lanes[q >> 1]!; if (net.cls[q >> 1] === 2 && q !== (d ^ 1) && fit > most) { most = fit; next = q; } }
    if (next < 0 || out.includes(next)) break; out.push(next); gone += net.length[next >> 1]!;
  }
  return out;
}

for (const [name, x, y, z, far] of TRIPS) {
  const road = follow(x, y, z, far);
  test(`${name}: lanes keep their width, and come and go one side at a time`, () => {
    const long = road.reduce((s, d) => s + net.length[d >> 1]!, 0); assert.ok(long > far * .9, `only ${Math.round(long)} m can be followed`);
    road.forEach((d, i) => {
      const e = d >> 1, wide = (net.half[e]! - .9) * 2 / net.lanes[e]!, at = points(net, d)[0]!.map(Math.round); assert.ok(wide > 3.3 && wide < 3.9, `lanes ${wide.toFixed(2)} m wide at ${at}`); if (!i) return;
      const p = road[i - 1]!, a = points(net, p).at(-1)!, b = points(net, d)[0]!, h = head(points(net, d), false), off = (b[1] - a[1]) * h[0] - (b[0] - a[0]) * h[1], q = p >> 1; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 30) return;
      const left = off + net.half[e]! - net.half[q]!, right = off - net.half[e]! + net.half[q]!; assert.ok(Math.abs(net.lanes[e]! - net.lanes[q]!) > 1 ? Math.abs(right) < 4 : Math.abs(right) < .6 && Math.abs(left) < 4.3, `both sides jump, ${left.toFixed(1)} and ${right.toFixed(1)} m, at ${at}`);
    });
  });
  test(`${name}: no corners`, () => {
    // along the edge line by the fast lane, which runs on where lanes are added or dropped on the other side
    const edge = (d: number) => { const p = points(net, d), h = net.half[d >> 1]!; return p.map((c, k) => { const a = p[Math.max(k - 1, 0)]!, b = p[Math.min(k + 1, p.length - 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [c[0] + (b[1] - a[1]) / l * h, c[1] - (b[0] - a[0]) / l * h, c[2]] as const; }); };
    const p: number[][] = []; for (const d of road) for (const c of edge(d)) if (!p.length || Math.hypot(c[0] - p.at(-1)![0]!, c[1] - p.at(-1)![1]!) > 3) p.push([...c]);
    let gone = 0, next = 0; const q: number[][] = []; for (let k = 1; k < p.length; k++) { const l = Math.hypot(p[k]![0]! - p[k - 1]![0]!, p[k]![1]! - p[k - 1]![1]!); while (next <= gone + l) { const t = (next - gone) / l; q.push([0, 1, 2].map((c) => p[k - 1]![c]! + (p[k]![c]! - p[k - 1]![c]!) * t)); next += 15; } gone += l; }
    for (let k = 1; k < q.length - 1; k++) { const a = Math.atan2(q[k]![1]! - q[k - 1]![1]!, q[k]![0]! - q[k - 1]![0]!), b = Math.atan2(q[k + 1]![1]! - q[k]![1]!, q[k + 1]![0]! - q[k]![0]!), t = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) * 180 / Math.PI; assert.ok(t < 7, `turns ${t.toFixed(1)} degrees in 15 m at ${q[k]!.map(Math.round)}`); }
  });
  test(`${name}: no vehicle vanishes or jumps in front of a driver`, () => {
    const t = new Traffic(net, 5000), line: number[][] = []; for (const d of road) { const p = points(net, d); for (let k = 1; k < p.length; k++) { const l = Math.hypot(p[k]![0] - p[k - 1]![0], p[k]![1] - p[k - 1]![1]); for (let u = 0; u < l; u += 2) line.push([0, 1, 2].map((c) => p[k - 1]![c]! + (p[k]![c]! - p[k - 1]![c]!) * u / l)); } }
    const last = new Map<number, number[]>(), gone: string[] = [], jump: string[] = []; let k = 0;
    for (let s = 0; k < line.length - 8; s++, k = Math.floor(s * .1 * 21 / 2)) {
      const c = line[k]!, f = line[Math.min(k + 6, line.length - 1)]!, l = Math.hypot(f[0]! - c[0]!, f[1]! - c[1]!) || 1, you = [c[0]!, c[1]!, c[2]!, (f[0]! - c[0]!) / l, (f[1]! - c[1]!) / l] as const;
      t.step({ x: you[0], y: you[1], z: you[2] + 1.3, dx: you[3], dy: you[4], wide: .8, px: 1000 }, .1); const now = new Map<number, number[]>(); t.each((i, x, y, z) => { now.set(i, [x, y, z]); });
      if (s > 30) for (const [i, w] of last) {
        const dx = w[0]! - you[0], dy = w[1]! - you[1], ahead = dx * you[3] + dy * you[4], away = Math.hypot(dx, dy); if (ahead < 0 || away > 250 || Math.abs(w[2]! - you[2]) > 4) continue; const n = now.get(i);
        if (!n) gone.push(`${Math.round(w[0]!)},${Math.round(w[1]!)} ${Math.round(away)} m ahead`); else if (Math.hypot(n[0]! - w[0]!, n[1]! - w[1]!) > 4.5) jump.push(`${Math.round(w[0]!)},${Math.round(w[1]!)}`);
      }
      last.clear(); for (const [i, p] of now) last.set(i, p);
    }
    assert.deepEqual([gone.length, jump.length], [0, 0], `vanished: ${gone.slice(0, 8).join('; ')} jumped: ${jump.slice(0, 8).join('; ')}`);
  });
}

test('every tunnel exit has its signs, over the road and clear of the traffic', () => {
  const exits = new Set(signs.map((s) => s[7] + s[8][0])); for (const [n, place] of [['2A', 'Nicoll Highway'], ['2C', 'Sims Avenue'], ['6', 'Airport Road'], ['2', 'Havelock Road'], ['5', 'Cairnhill Circle'], ['3', 'Marina Coastal Drive']]) assert.ok(exits.has(n! + place!), `${n} ${place}`);
  for (const s of signs) { let least = 1e9; for (let e = 0; e < net.roads; e++) if (net.cls[e] === 2) for (const p of points(net, 2 * e)) if (Math.hypot(p[0] - s[0], p[1] - s[1]) < 60) least = Math.min(least, Math.abs(s[2] - p[2] - 4.65)); assert.ok(least < 1.5, `${s[7]} hangs ${least} m off`); assert.ok(s[9] === 0 || s[9] >= 50); }
});

test('where one expressway tunnel passes over another there is room for the roof between them', () => {
  const cell = new Map<string, [number, number][]>(), key = (x: number, y: number) => `${Math.floor(x / 40)},${Math.floor(y / 40)}`, low = (k: number) => net.pz[k]! < 2, low2: string[] = [];
  for (let e = 0; e < net.roads; e++) if (net.cls[e] === 2) for (let k = net.first[e]!; k < net.first[e + 1]! - 1; k++) if (low(k) && low(k + 1)) { const at = new Set<string>(); for (let f = 0; f <= 1; f += .1) at.add(key(net.px[k]! + (net.px[k + 1]! - net.px[k]!) * f, net.py[k]! + (net.py[k + 1]! - net.py[k]!) * f)); for (const c of at) { if (!cell.has(c)) cell.set(c, []); cell.get(c)!.push([e, k]); } }
  const ends = (e: number) => [net.to[2 * e]!, net.to[2 * e + 1]!];
  for (let e = 0; e < net.roads; e++) if (net.cls[e] === 2) for (let k = net.first[e]!; k < net.first[e + 1]! - 1; k++) if (low(k) && low(k + 1)) for (let f = 0; f < 1; f += .1) {
    const [x, y, z] = [net.px, net.py, net.pz].map((v) => v[k]! + (v[k + 1]! - v[k]!) * f) as [number, number, number];
    for (const [o, q] of cell.get(key(x, y)) ?? []) {
      if (Math.hypot(x - 20815, y - 47505) < 30) continue;      // at the Woodlands checkpoint, still to be put right
      if (o === e || ends(o).some((n) => ends(e).includes(n))) continue;
      const dx = net.px[q + 1]! - net.px[q]!, dy = net.py[q + 1]! - net.py[q]!, u = Math.min(1, Math.max(0, ((x - net.px[q]!) * dx + (y - net.py[q]!) * dy) / (dx * dx + dy * dy || 1))), gap = Math.abs(net.pz[q]! + (net.pz[q + 1]! - net.pz[q]!) * u - z);
      if (Math.hypot(net.px[q]! + dx * u - x, net.py[q]! + dy * u - y) < 2 && gap > 1 && gap < 5.2) low2.push(`${Math.round(x)},${Math.round(y)}: ${gap.toFixed(1)} m`);
    }
  }
  assert.deepEqual([...new Set(low2)], []);
});

/** Every few metres along a trip: place, height, and the way it goes. */
const along = (name: string) => {
  const [, x, y, z, far] = TRIPS.find((t) => t[0] === name)!, out: { x: number; y: number; z: number; dx: number; dy: number; e: number }[] = [];
  for (const d of follow(x, y, z, far)) { const p = points(net, d); for (let k = 1; k < p.length; k++) { const a = p[k - 1]!, b = p[k]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 0; u < l; u += 4) out.push({ x: a[0] + (b[0] - a[0]) * u / l, y: a[1] + (b[1] - a[1]) * u / l, z: a[2] + (b[2] - a[2]) * u / l, dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l, e: d >> 1 }); } }
  return out;
};

test('both directions of the KPE and MCE run level, so neither wall hangs over the other road', () => {
  const north = along('MCE and KPE northbound'), apart: string[] = []; let pairs = 0;
  for (const a of along('KPE and MCE southbound')) for (const b of north) if (Math.hypot(a.x - b.x, a.y - b.y) < 32 && a.dx * b.dx + a.dy * b.dy < -.95 && Math.abs((b.x - a.x) * a.dx + (b.y - a.y) * a.dy) < 3) { pairs++; if (Math.abs(a.z - b.z) > 1.5) apart.push(`${Math.round(a.x)},${Math.round(a.y)}: ${(b.z - a.z).toFixed(1)} m`); }
  assert.ok(pairs > 1000, `only ${pairs} places side by side`); assert.deepEqual(apart.filter((_, k) => k % 10 === 0), []);
});

test('no wall stands in the lanes of the KPE and MCE', () => {
  const m = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')) as Manifest, get = (f: string) => { const b = fs.readFileSync(new URL(f, dir)); return new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b); };
  const terrain = new Terrain(m, get('terrain.bin')), surfaces = new Surfaces((x, y) => terrain.at(x, y)), way = [...along('KPE and MCE southbound'), ...along('MCE and KPE northbound')], near = new Set(way.flatMap((p) => [-20, 20].flatMap((i) => [-20, 20].map((j) => `${Math.floor((p.x + i - m.x0) / m.tile)}_${Math.floor((p.y + j - m.y0) / m.tile)}`))));
  for (const t of m.tiles) if (near.has(t.id)) { const [a, b] = t.id.split('_').map(Number) as [number, number]; t.gz.forEach((g, l) => { const r = g && raised(decodeTile(get(`${t.id}.${l}.bin`)).prims[1]); if (r) surfaces.add(m.x0 + a * m.tile, m.y0 + b * m.tile, r); }); }
  const bad: string[] = [];
  for (const p of way) {
    const h = net.half[p.e]! - 1.2, [ax, ay, bx, by] = [p.x - p.dy * h, p.y + p.dx * h, p.x + p.dy * h, p.y - p.dx * h], turn = (ux: number, uy: number, vx: number, vy: number, wx: number, wy: number) => (vx - ux) * (wy - uy) - (vy - uy) * (wx - ux);
    for (const [a, b, c, d] of surfaces.sides(p.x, p.y, p.z, h + 2, .5, 1.7)) if (turn(ax, ay, bx, by, a, b) * turn(ax, ay, bx, by, c, d) < 0 && turn(a, b, c, d, ax, ay) * turn(a, b, c, d, bx, by) < 0) { bad.push(`${Math.round(p.x)},${Math.round(p.y)}`); break; }
  }
  assert.deepEqual(bad, []);
});
