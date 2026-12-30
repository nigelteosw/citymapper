// Station interiors: every way out reaches every platform on foot, nothing lets a walker off the floor, and trains pass clear.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Plan } from '../../src/rail/station/plan.ts';
import { BAYFRONT as site, SILL, levelZ, settle, toLocal, toWorld } from '../../src/rail/station/site.ts';
import { LINE_STOCK, STOCK, section } from '../../src/rail/fleet.ts';
import type { RailData } from '../../src/rail/rail.ts';

/** LTA's exits as rail.bin has them. */
const EXITS: [string, number, number, number][] = [['A', 30828.3, 29268.4, 4.8], ['E', 30795.9, 29283.6, 4.7], ['D', 30913.1, 29474.8, 9.7], ['C', 30924.6, 29474.9, 9.8], ['B', 30942.6, 29460.6, 9.7]];
const ground = (x: number, y: number) => [...EXITS].sort((a, b) => Math.hypot(a[1] - x, a[2] - y) - Math.hypot(b[1] - x, b[2] - y))[0]![3];
const plan = new Plan(site, EXITS, ground);

/** Everywhere that can be walked to from a street landing, in half-metre steps, as a walker would take them. */
function flood(code: string) {
  const e = plan.exits.find((q) => q.code === code)!, start = [e.head + e.out, e.v, e.g], seen = new Map<string, number[]>(), todo = [start];
  const key = (u: number, v: number, z: number) => `${Math.round(u * 2)}:${Math.round(v * 2)}:${Math.round(z)}`;
  seen.set(key(start[0]!, start[1]!, start[2]!), start);
  while (todo.length) {
    const [u, v, z] = todo.pop() as [number, number, number];
    for (const [du, dv] of [[.5, 0], [-.5, 0], [0, .5], [0, -.5]]) {
      const [ax, ay] = toWorld(site, u, v), [bx, by] = toWorld(site, u + du!, v + dv!), h = plan.tread(ax, ay, bx, by, z);
      if (h === undefined || Number.isNaN(h)) continue;
      const k = key(u + du!, v + dv!, h); if (seen.has(k)) continue;
      const p = [u + du!, v + dv!, h]; seen.set(k, p); todo.push(p);
    }
    assert.ok(seen.size < 200_000, 'the walk does not end');
  }
  return [...seen.values()];
}

test('every way out connects to every platform by walkable floor', () => {
  assert.deepEqual(plan.exits.map((e) => e.code).sort(), ['A', 'B', 'C', 'D', 'E']);
  for (const e of plan.exits) {
    const got = flood(e.code);
    for (const t of site.tracks) {
      // the whole length of the platform edge, on the track's side
      for (const u of [-35, 0, 35]) assert.ok(got.some(([a, b, z]) => Math.abs(a! - u) < 2 && Math.sign(t.v) * b! > 5.5 && Math.abs(z! - levelZ(site, t.level)) < .1), `exit ${e.code} to platform ${t.letter} at ${u}`);
    }
  }
});

test('walls are closed: nowhere to step off the floor, onto the track or out of the station', () => {
  const got = flood('A');
  for (const [u, v, z] of got as [number, number, number][]) {
    // off the station's own floor only at the street, round the head of a way out
    assert.ok(!Number.isNaN(plan.at(u, v, z).z) || plan.exits.some((e) => Math.abs(z - e.g) < .1 && Math.hypot(u - e.head, v - e.v) < 4), `no floor at ${u},${v},${z}`);
    if (z < -5) assert.ok(Math.abs(v) <= site.platform.edge && Math.abs(u) <= site.platform.half, `past the screen doors at ${u},${v},${z}`);
    assert.ok(u > -150 && u < 150 && Math.abs(v) < 40);
  }
  // a long stride cannot jump a wall either
  for (const [u, v, z] of got.filter((_, i) => i % 40 === 0) as [number, number, number][]) for (let a = 0; a < 6.3; a += .8) {
    const [ax, ay] = toWorld(site, u, v), [bx, by] = toWorld(site, u + Math.cos(a) * 9, v + Math.sin(a) * 9), h = plan.tread(ax, ay, bx, by, z);
    if (typeof h === 'number' && !Number.isNaN(h) && z < -5) assert.ok(Math.abs(v + Math.sin(a) * 9) <= site.platform.edge);
  }
});

test('trains stand clear of the platforms, walls and ceilings', () => {
  for (const t of site.tracks) {
    const floor = levelZ(site, t.level), ceil = floor + site.levels.find((l) => l.id === t.level)!.ceil, rail = floor - SILL;
    for (const id of LINE_STOCK[t.line]!) {
      const s = STOCK[id]!, half = section(s).half;
      assert.ok(Math.abs(t.v) - half >= site.platform.edge, `${id} against the screen doors`);
      assert.ok(Math.abs(t.v) + half <= site.platform.wall, `${id} against the wall`);
      assert.ok(rail + s.height < ceil - .1, `${id} against the ceiling`);
      assert.ok(Math.abs(rail + section(s).floor - floor) < .05, `${id} floor level with the platform`);
    }
  }
});

test('the mapped tracks are bent into place and trains stop at the middle', { skip: !existsSync('public/city/rail.bin') }, () => {
  let raw = readFileSync('public/city/rail.bin'); if (raw[0] === 31) raw = gunzipSync(raw);
  const data = JSON.parse(raw.toString()) as RailData, si = data.stations.findIndex((s) => s.name === site.name);
  settle(data);
  let n = 0;
  for (const r of data.routes) for (const [d, i] of r.stops) {
    if (i !== si) continue; n++;
    for (let s = d - 36; s <= d + 36; s += 4) {
      const f = s / (r.len / (r.pts.length - 1)), k = Math.floor(f), a = r.pts[k]!, b = r.pts[k + 1]!, [u, v] = toLocal(site, a[0] + (b[0] - a[0]) * (f - k), a[1] + (b[1] - a[1]) * (f - k));
      assert.ok(Math.abs(Math.abs(v) - 8.2) < .15 && Math.abs(u - (s - d) * (toLocal(site, b[0], b[1])[0] > toLocal(site, a[0], a[1])[0] ? 1 : -1)) < 2.5, `${r.line} ${u} ${v}`);
    }
  }
  assert.equal(n, 4);
});
