// Station interiors. Every underground station is planned, and on each: every way out reaches every platform on foot, the walls are closed,
// and no floor, stair or thing stands in a train's way. Stations that cannot are listed in KNOWN, not hidden.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { footprint, plan, SWEPT, edge } from '../../src/rail/station/plan.ts';
import { Space } from '../../src/rail/station/space.ts';
import { factsFor, local, place, READY, settle, SILL, survey, underground, type Station } from '../../src/rail/station/site.ts';
import { LINE_STOCK, STOCK, section } from '../../src/rail/fleet.ts';
import type { RailData } from '../../src/rail/rail.ts';

/** Stations the planner cannot yet do, with what is wrong. None may be marked ready. */
const KNOWN: string[] = [
  'Chinatown', 'Downtown', 'Telok Ayer',     // no room for stairs between platforms one over the other
  'Dhoby Ghaut', 'Harbourfront',            // lines at angles: the walk does not reach two platforms
  'Esplanade',                              // one way out whose stairs cannot miss another
];

const skip = !existsSync('public/city/rail.bin');
const read = () => { let raw = readFileSync('public/city/rail.bin'); if (raw[0] === 31) raw = gunzipSync(raw); return JSON.parse(raw.toString()) as RailData; };

function faults(S: Station): string[] {
  const p = plan(S), space = new Space(p), out = [...p.fails], W = (x: number, y: number): [number, number] => [x + S.origin[0], y + S.origin[1]];
  // nothing in a train's way
  const swept = (x: number, y: number, z0: number, z1: number) => S.groups.some((g) => {
    const [u, v] = local(g, x, y);
    return Math.abs(u) < 89 && g.platforms.some((q) => q.tracks.some((t) => Math.abs(v - t.v) < SWEPT - .05 && z1 > q.z - SILL + .15 && z0 < q.z - SILL + 3.8));
  });
  const within = (poly: [number, number][], z0: number, z1: number) => {
    const [a, b, , d] = poly as [[number, number], [number, number], [number, number], [number, number]];
    for (let i = 0; i <= 80; i++) for (let j = 0; j <= 40; j++) if (swept(a[0] + (b[0] - a[0]) * i / 80 + (d[0] - a[0]) * j / 40, a[1] + (b[1] - a[1]) * i / 80 + (d[1] - a[1]) * j / 40, z0, z1)) return true;
    return false;
  };
  if (p.floors.some((f) => f.poly.length === 4 && within(f.poly, f.z, f.z + .1))) out.push('a floor in a train\'s way');
  if (p.flights.some((f) => { for (let s = 0; s <= f.len; s += .5) for (const t of [-.5, 0, .5]) { const h = f.z0 + (f.z1 - f.z0) * s / f.len; if (swept(f.a[0] + f.d[0] * s - f.d[1] * t * f.w, f.a[1] + f.d[1] * s + f.d[0] * t * f.w, h - .5, h + 1)) return true; } return false; })) out.push('a stair in a train\'s way');
  if (p.blocks.some((b) => { const f = footprint({ a: [b.c[0] - Math.cos(b.h) * b.l / 2, b.c[1] - Math.sin(b.h) * b.l / 2], d: [Math.cos(b.h), Math.sin(b.h)], len: b.l, w: b.w }); return within(f, b.z, b.z + b.tall - .1); })) out.push('a part in a train\'s way');
  // one walk from the first way out must reach the rest, and every platform edge
  const e = p.ways[0]!, [x, y] = W(e.head[0] + e.d[0], e.head[1] + e.d[1]), got = space.reach(x, y, e.g, undefined, .5).all;
  const near = (x: number, y: number, z: number, r: number) => got.some((n) => Math.abs(n.z - z) < .1 && Math.hypot(n.x - x, n.y - y) < r);
  for (const w of p.ways) if (!near(w.head[0] + w.d[0], w.head[1] + w.d[1], w.g, 1)) out.push(`exit ${w.code} not reached`);
  for (const g of S.groups) for (const q of g.platforms) for (const t of q.tracks) {
    const missed = [-.8, 0, .8].filter((f) => ![0, 3, -3].some((s) => near(...place(g, f * q.half + s, edge(t.v) - Math.sign(t.v) * .9), q.z, 1.2)));
    if (missed.length) out.push(`platform ${t.letter} not reached at ${missed.join(' ')}`);
  }
  // and nowhere off the floor, but the street round a head
  for (const n of got) assert.ok(!Number.isNaN(space.at(n.x, n.y, n.z).z), `${S.name}: stepped off the floor at ${n.x},${n.y},${n.z}`);
  return out;
}

test('every underground station is planned: exits reach platforms, walls closed, trains clear', { skip, timeout: 600_000 }, () => {
  const data = read(), all = underground(data), bad: Record<string, string[]> = {};
  assert.ok(all.length > 90);
  for (const i of all) { const S = survey(data, i), f = S.doors.length ? faults(S) : ['no exits in the data']; if (f.length) bad[S.name] = f; }
  console.log(`${all.length - Object.keys(bad).length} of ${all.length} stations plan cleanly`);
  if (process.env['STATIONS']) console.log(bad);
  assert.deepEqual(Object.keys(bad).sort(), [...KNOWN].sort(), JSON.stringify(bad, null, 1));
  for (const n of READY) assert.ok(!bad[n], n);
});

test('Bayfront keeps its arrangement and has the link into The Shoppes', { skip }, () => {
  const data = read(), S = survey(data, data.stations.findIndex((s) => s.name === 'Bayfront')), p = plan(S);
  assert.ok(factsFor('Bayfront')!.sources!.length);
  assert.deepEqual(p.ways.map((w) => w.code).sort(), ['A', 'B', 'C', 'D', 'E', 'MBS']);
  assert.deepEqual(S.groups[0]!.platforms.map((q) => q.z), [-9.5, -16.5]);
  assert.ok(p.floors.some((f) => f.kind === 'mall'));
});

test('walls hold against a long stride', { skip }, () => {
  const data = read(), S = survey(data, data.stations.findIndex((s) => s.name === 'Bayfront')), space = new Space(plan(S)), g = S.groups[0]!, z = -9.5;
  for (let u = -35; u <= 35; u += 5) for (const v of [-5, 5]) for (let a = 0; a < 6.3; a += .5) {
    const at = place(g, u, v), to = place(g, u + Math.cos(a) * 9, v + Math.sin(a) * 9), x = at[0] + S.origin[0], y = at[1] + S.origin[1];
    const h = space.tread(x, y, to[0] + S.origin[0], to[1] + S.origin[1], z);
    if (h !== undefined && !Number.isNaN(h) && h < -5) assert.ok(Math.abs(v + Math.sin(a) * 9) <= 6.5, `past the screen doors from ${u},${v}`);
  }
});

test('trains stand clear of the platforms, walls and ceilings', { skip }, () => {
  const data = read();
  for (const i of underground(data)) for (const g of survey(data, i).groups) for (const q of g.platforms) for (const t of q.tracks) for (const id of LINE_STOCK[t.line]!) {
    const s = STOCK[id]!, half = section(s).half, rail = q.z - SILL;
    assert.ok(Math.abs(edge(t.v) - t.v) >= half, `${id} against the screen doors`);
    assert.ok(rail + s.height < q.z + q.ceil - .1, `${id} against the ceiling`);
    assert.ok(Math.abs(rail + section(s).floor - q.z) < .05, `${id} floor level with the platform`);
  }
});

test('the mapped tracks are bent into place and trains stop at the middle', { skip }, () => {
  const data = read(), si = data.stations.findIndex((s) => s.name === 'Bayfront'), [S] = settle(data), g = S!.groups[0]!;
  let n = 0;
  for (const r of data.routes) for (const [d, i] of r.stops) {
    if (i !== si) continue; n++;
    for (let s = d - 36; s <= d + 36; s += 4) {
      const f = s / (r.len / (r.pts.length - 1)), k = Math.floor(f), a = r.pts[k]!, b = r.pts[k + 1]!, at = (x: number, y: number) => local(g, x - S!.origin[0], y - S!.origin[1]);
      const [u, v] = at(a[0] + (b[0] - a[0]) * (f - k), a[1] + (b[1] - a[1]) * (f - k));
      assert.ok(Math.abs(Math.abs(v) - 8.2) < .15 && Math.abs(u - (s - d) * (at(b[0], b[1])[0] > at(a[0], a[1])[0] ? 1 : -1)) < 2.5, `${r.line} ${u} ${v}`);
    }
  }
  assert.equal(n, 4);
});
