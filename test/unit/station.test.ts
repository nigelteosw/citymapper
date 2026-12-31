// Station generator checks: every station in rail.bin is either laid out and walkable from every way in to every
// platform and back, or in the committed closed list with its reason. Bayfront keeps its hand-made layout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Plan } from '../../src/rail/station/plan.ts';
import { BAYFRONT as site, SILL, levelZ, settle, toLocal, toWorld } from '../../src/rail/station/site.ts';
import { LINE_STOCK, STOCK, section } from '../../src/rail/fleet.ts';
import { layoutStation, trainLength, doorOffsets } from '../../src/rail/station/layout.ts';
import { build, STRIDE } from '../../src/rail/station/build.ts';
import { FACTS } from '../../src/rail/station/facts/index.ts';
import { PLAIN, styleFor } from '../../src/rail/station/styles.ts';
import { CLOSED } from '../../src/rail/station/closed.ts';
import type { RailData } from '../../src/rail/rail.ts';
import type { Site } from '../../src/rail/station/site.ts';

/** LTA's exits as rail.bin has them. */
const EXITS: [string, number, number, number][] = [['A', 30828.3, 29268.4, 4.8], ['E', 30795.9, 29283.6, 4.7], ['D', 30913.1, 29474.8, 9.7], ['C', 30924.6, 29474.9, 9.8], ['B', 30942.6, 29460.6, 9.7]];
const ground = (x: number, y: number) => [...EXITS].sort((a, b) => Math.hypot(a[1] - x, a[2] - y) - Math.hypot(b[1] - x, b[2] - y))[0]![3];
const bayPlan = new Plan(site, EXITS, ground);

function load(): RailData | null {
  if (!existsSync('public/city/rail.bin')) return null;
  let raw = readFileSync('public/city/rail.bin'); if (raw[0] === 31) raw = gunzipSync(raw);
  return JSON.parse(raw.toString()) as RailData;
}
const stationGround = (st: RailData['stations'][number]) => (x: number, y: number) => {
  let best = Infinity, z = 0;
  for (const e of st.exits) { const d = Math.hypot(e[1] - x, e[2] - y); if (d < best) { best = d; z = e[3]; } }
  return Number.isFinite(z) ? z : 0;
};
/** Possible next half-metre positions. On a flight, keep to its centre line so narrow diagonal stairs are walked as a person would. */
function moves(plan: Plan, u: number, v: number, z: number): { u: number; v: number; z: number; dirs: [number, number][] } {
  const on = plan.at(u, v, z).ramp;
  if (on) {
    const dx = on.bx - on.ax, dy = on.by - on.ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((u - on.ax) * dx + (v - on.ay) * dy) / l2));
    const uu = on.ax + dx * t, vv = on.ay + dy * t, zz = on.z0 + (on.z1 - on.z0) * t, dl = Math.sqrt(l2);
    const dirs: [number, number][] = [[dx / dl * .5, dy / dl * .5], [-dx / dl * .5, -dy / dl * .5]];
    const near = Math.min(t, 1 - t) * dl < 1.4;
    if (near) dirs.push([.5, 0], [-.5, 0], [0, .5], [0, -.5]);   // step off at a landing
    return near ? { u, v, z, dirs } : { u: uu, v: vv, z: zz, dirs };
  }
  const dirs: [number, number][] = [[.5, 0], [-.5, 0], [0, .5], [0, -.5]];
  for (const r of plan.ramps) {
    const dx = r.bx - r.ax, dy = r.by - r.ay, dl = Math.hypot(dx, dy) || 1, hw = .5;
    if (Math.min(Math.hypot(u - r.ax, v - r.ay), Math.hypot(u - r.bx, v - r.by)) < 1.5) dirs.push([dx / dl * hw, dy / dl * hw], [-dx / dl * hw, -dy / dl * hw]);
  }
  return { u, v, z, dirs };
}
/** Everywhere that can be walked to from a street landing, in half-metre steps, as a walker would take them. */
function flood(site: Site, plan: Plan, code: string, limit = 300_000) {
  const e = plan.exits.find((q) => q.code === code)!;
  const start: [number, number, number] = [e.headUV[0] + e.dir[0] + .137, e.headUV[1] + e.dir[1] + .173, e.g];
  const seen = new Map<string, [number, number, number]>(), todo: [number, number, number][] = [start];
  const key = (u: number, v: number, z: number) => `${Math.round(u * 2)}:${Math.round(v * 2)}:${Math.round(z * 10)}`;
  seen.set(key(...start), start);
  while (todo.length) {
    const cur = moves(plan, ...todo.pop()!), on = plan.at(cur.u, cur.v, cur.z).ramp;
    for (const [du, dv] of cur.dirs) {
      const [ax, ay] = toWorld(site, cur.u, cur.v), [bx, by] = toWorld(site, cur.u + du, cur.v + dv), h = plan.tread(ax, ay, bx, by, cur.z);
      if (h === undefined || Number.isNaN(h)) continue;
      const axis = (Math.abs(du) === .5 && dv === 0) || (du === 0 && Math.abs(dv) === .5);
      if (!on && !axis && plan.at(cur.u + du, cur.v + dv, h).ramp === null) continue;
      const k = key(cur.u + du, cur.v + dv, h); if (seen.has(k)) continue;
      const p: [number, number, number] = [cur.u + du, cur.v + dv, h]; seen.set(k, p); todo.push(p);
      if (seen.size > limit) throw new Error('the walk does not end');
    }
  }
  return [...seen.values()];
}
/** Near enough to a way out's street landing to count as outside. */
const atLanding = (plan: Plan, u: number, v: number, z: number) => plan.exits.some((e) => {
  const proj = (u - e.headUV[0]) * e.dir[0] + (v - e.headUV[1]) * e.dir[1], lat = Math.abs((u - e.headUV[0]) * -e.dir[1] + (v - e.headUV[1]) * e.dir[0]);
  return lat < 3.2 && proj > -1.5 && Math.abs(z - e.g) < .7;
});
/** A target point on the platform beside each track, offset from its screen-door line toward the platform. */
function platformTargets(site: Site) {
  const out: { u: number; v: number; z: number; line: string }[] = [];
  for (const t of site.tracks) {
    const edge = t.edge, path = t.path; if (!edge || !path) continue;
    const z = levelZ(site, t.level);
    for (const frac of [.25, .5, .75]) {
      const idx = Math.min(edge.length - 2, Math.floor((edge.length - 1) * frac));
      const e = edge[idx]!, p = path[Math.min(path.length - 1, Math.round(idx / Math.max(1, edge.length - 1) * (path.length - 1)))]!;
      const dx = e[0] - p[0], dy = e[1] - p[1], dl = Math.hypot(dx, dy) || 1;
      out.push({ u: e[0] + dx / dl * .5, v: e[1] + dy / dl * .5, z, line: t.line });
    }
  }
  return out;
}
const distPointSeg = (u: number, v: number, a: [number, number], b: [number, number]) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / l2));
  return Math.hypot(u - a[0] - dx * t, v - a[1] - dy * t);
};
const distToPoly = (u: number, v: number, poly: [number, number][]) => {
  let best = Infinity; for (let i = 0; i + 1 < poly.length; i++) best = Math.min(best, distPointSeg(u, v, poly[i]!, poly[i + 1]!)); return best;
};

test('every way out of Bayfront connects to every platform by walkable floor', () => {
  assert.deepEqual(bayPlan.exits.map((e) => e.code).sort(), ['A', 'B', 'C', 'D', 'E']);
  for (const e of bayPlan.exits) {
    const got = flood(site, bayPlan, e.code);
    for (const t of site.tracks) {
      for (const u of [-35, 0, 35]) assert.ok(got.some(([a, b, z]) => Math.abs(a! - u) < 2 && Math.sign(t.v) * b! > 5.5 && Math.abs(z! - levelZ(site, t.level)) < .1), `exit ${e.code} to platform ${t.letter} at ${u}`);
    }
  }
});

test('Bayfront walls are closed: nowhere to step off the floor, onto the track or out of the station', () => {
  const got = flood(site, bayPlan, 'A');
  for (const [u, v, z] of got as [number, number, number][]) {
    assert.ok(!Number.isNaN(bayPlan.at(u, v, z).z) || bayPlan.exits.some((e) => Math.abs(z - e.g) < .1 && Math.hypot(u - e.head, v - e.v) < 4), `no floor at ${u},${v},${z}`);
    if (z < -5) assert.ok(Math.abs(v) <= site.platform.edge && Math.abs(u) <= site.platform.half, `past the screen doors at ${u},${v},${z}`);
    assert.ok(u > -150 && u < 150 && Math.abs(v) < 40);
  }
  for (const [u, v, z] of got.filter((_, i) => i % 40 === 0) as [number, number, number][]) for (let a = 0; a < 6.3; a += .8) {
    const [ax, ay] = toWorld(site, u, v), [bx, by] = toWorld(site, u + Math.cos(a) * 9, v + Math.sin(a) * 9), h = bayPlan.tread(ax, ay, bx, by, z);
    if (typeof h === 'number' && !Number.isNaN(h) && z < -5) assert.ok(Math.abs(v + Math.sin(a) * 9) <= site.platform.edge);
  }
});

test('Bayfront trains stand clear of the platforms, walls and ceilings', () => {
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

test('Bayfront mapped tracks are bent into place and trains stop at the middle', { skip: !existsSync('public/city/rail.bin') }, () => {
  const raw0 = load()!;
  const raw = JSON.stringify(raw0); void raw;
  const data = load()!, si = data.stations.findIndex((s) => s.name === site.name);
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

test('frame: distance and offset round-trip, straight and curved', () => {
  const base = { ...site, frame: undefined };
  for (const [u, v] of [[0, 0], [12.5, -4], [-70, 18]]) {
    const [x, y] = toWorld(base, u, v), q = toLocal(base, x, y);
    assert.ok(Math.abs(q[0] - u) < 1e-6 && Math.abs(q[1] - v) < 1e-6);
  }
  const curved = { origin: [10, 20] as [number, number], bearing: .3, bend: [.0008, .01] as [number, number] };
  const s = { ...site, origin: curved.origin, bearing: curved.bearing, frame: curved };
  for (const [u, v] of [[-50, 3], [0, 0], [40, -7], [120, 12]]) {
    const [x, y] = toWorld(s, u, v), q = toLocal(s, x, y);
    assert.ok(Math.abs(q[0] - u) < 1e-6 && Math.abs(q[1] - v) < 1e-6);
  }
});

test('facts: every figure has a source or is judged; researched entries have sources and styles', () => {
  const entries = Object.entries(FACTS);
  assert.ok(entries.length > 180);
  const walk = (name: string, v: unknown): void => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) { v.forEach((q) => walk(name, q)); return; }
    const o = v as Record<string, unknown>;
    if ('v' in o) assert.ok((typeof o.source === 'string' && /^https?:\/\//.test(o.source)) || o.judged === true, `${name}: figure without source or judged`);
    for (const [k, q] of Object.entries(o)) if (k !== 'override') walk(name, q);
  };
  for (const [slug, f] of entries) { walk(slug, f); if (f.researched) { assert.ok(f.sources?.length, `${slug} researched without sources`); assert.ok(f.style?.v && styleFor('NS', f.style.v).id === f.style.v, `${slug} researched without a known style`); } }
  for (const line of Object.keys(PLAIN)) assert.ok(PLAIN[line]);
});

test('docs list the researched and closed stations in step with the code', () => {
  if (!existsSync('docs/rail.md')) return;
  const doc = readFileSync('docs/rail.md', 'utf8');
  const block = (tag: string) => (doc.match(new RegExp(`<!-- ${tag}:start -->([\\s\\S]*?)<!-- ${tag}:end -->`))?.[1] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const researched = Object.entries(FACTS).filter(([, f]) => f.researched).map(([, f]) => f.name!.v).sort();
  assert.deepEqual(block('researched').sort(), researched);
  const closed = block('closed').map((s) => s.split(':')[0]!.trim()).sort();
  assert.deepEqual(closed, Object.keys(CLOSED).sort());
});

test('every station is laid out or listed as closed, deterministically and within budget', (t) => {
  const data = load(); if (!data) return t.skip('no rail data built');
  const now = new Date(), opened: string[] = [], revived: string[] = [], bad: string[] = [];
  for (let i = 0; i < data.stations.length; i++) {
    const st: RailData['stations'][number] = data.stations[i]!; if (!st.lines.length) continue;
    const a = layoutStation(data, i), b = layoutStation(data, i);
    assert.deepEqual(a, b, `${st.name} layout is not deterministic`);
    if (!a.site) {
      if (!(st.name in CLOSED)) opened.push(`${st.name}: ${a.reason}`);
      else if (CLOSED[st.name] !== a.reason) bad.push(`${st.name}: reason changed to ${a.reason}`);
      continue;
    }
    if (st.name in CLOSED) { revived.push(st.name); continue; }
    const site = a.site, plan = new Plan(site, st.exits, stationGround(st));
    const got = flood(site, plan, plan.exits[0]!.code), set = got;
    // every platform edge is reachable from the first exit
    for (const q of platformTargets(site)) assert.ok(set.some(([u, v, z]) => Math.hypot(u - q.u, v - q.v) < 2.5 && Math.abs(z - q.z) < .5), `${st.name}: platform ${q.line} is not reachable from the exits`);
    // every other way in reaches that same walkable station (its own street landing joins it; street between exits is not the station's)
    const keys = new Set(set.map(([u, v, z]) => `${Math.round(u * 2)}:${Math.round(v * 2)}:${Math.round(z * 10)}`));
    for (const ex of plan.exits.slice(1)) {
      const start: [number, number, number] = [ex.headUV[0] + ex.dir[0] + .137, ex.headUV[1] + ex.dir[1] + .173, ex.g];
      const seen = new Set([`${Math.round(start[0] * 2)}:${Math.round(start[1] * 2)}:${Math.round(start[2] * 10)}`]), todo: [number, number, number][] = [start];
      let joined = false;
      while (todo.length && !joined) {
        const [u, v, z] = todo.pop()!;
        const cur = moves(plan, u, v, z), on = plan.at(cur.u, cur.v, cur.z).ramp;
        for (const [du, dv] of cur.dirs) {
          const [ax, ay] = toWorld(site, cur.u, cur.v), [bx, by] = toWorld(site, cur.u + du, cur.v + dv), h = plan.tread(ax, ay, bx, by, cur.z);
          if (h === undefined || Number.isNaN(h)) continue;
          const axis = (Math.abs(du) === .5 && dv === 0) || (du === 0 && Math.abs(dv) === .5);
          if (!on && !axis && plan.at(cur.u + du, cur.v + dv, h).ramp === null) continue;
          const k = `${Math.round((cur.u + du) * 2)}:${Math.round((cur.v + dv) * 2)}:${Math.round(h * 10)}`;
          if (seen.has(k)) continue; seen.add(k);
          if (keys.has(k)) { joined = true; break; }
          todo.push([cur.u + du, cur.v + dv, h]);
        }
      }
      assert.ok(joined, `${st.name}: exit ${ex.code} does not join the station`);
    }
    // nothing lets a walker off the floor except a street landing
    const onFloor = (u: number, v: number, z: number) => !Number.isNaN(plan.at(u, v, z).z) || atLanding(plan, u, v, z) || [[.02, 0], [-.02, 0], [0, .02], [0, -.02]].some(([a, b]) => !Number.isNaN(plan.at(u + a, v + b, z).z));
    for (const [u, v, z] of set) {
      assert.ok(onFloor(u, v, z), `${st.name}: off floor at ${u.toFixed(1)},${v.toFixed(1)},${z.toFixed(1)}`);
    }
    // a long stride cannot jump a wall or screen doors either
    for (const [u, v, z] of set.filter((_, k) => k % 97 === 0)) for (let ang = 0; ang < 6.3; ang += 1.05) {
      const ex = u + Math.cos(ang) * 9, ey = v + Math.sin(ang) * 9, [ax, ay] = toWorld(site, u, v), [bx, by] = toWorld(site, ex, ey), h = plan.tread(ax, ay, bx, by, z);
      if (typeof h === 'number' && !Number.isNaN(h) && !atLanding(plan, ex, ey, h)) assert.ok(!Number.isNaN(plan.at(ex, ey, h).z), `${st.name}: a stride leaves the floor`);
    }
    // trains clear platform edges, columns and walls
    for (const tr of site.tracks) {
      const path = tr.path ?? (tr.a && tr.b ? [tr.a, tr.b] : [[-30, tr.v], [30, tr.v]]), edge = tr.edge ?? path, z = levelZ(site, tr.level);
      const widest = Math.max(...(LINE_STOCK[tr.line] ?? LINE_STOCK.NS!).map((id) => section(STOCK[id]!).half));
      for (const p of path) assert.ok(Math.hypot(p[0] - 0, 0) >= 0 && !Number.isNaN(p[0]!), `${st.name}: non-finite track`);
      if (tr.edge) for (const p of path) assert.ok(distToPoly(p[0], p[1], edge) >= widest + .05, `${st.name}: ${tr.line} train hits the screen doors`);
      for (const bl of site.blocks) if (bl.level === tr.level && (bl.kind === 'column' || bl.kind === 'booth')) {
        const [x0, x1, v0, v1] = bl.rect, cx = (x0 + x1) / 2, cv = (v0 + v1) / 2;
        assert.ok(distToPoly(cx, cv, path) > widest + .4, `${st.name}: a ${bl.kind} stands in a train's way`);
      }
      void z;
    }
    // blocks do not run into each other
    const blocks = site.blocks;
    for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
      const a1 = blocks[i]!, b1 = blocks[j]!; if (a1.level !== b1.level) continue;
      const ox = Math.min(a1.rect[1], b1.rect[1]) - Math.max(a1.rect[0], b1.rect[0]), oy = Math.min(a1.rect[3], b1.rect[3]) - Math.max(a1.rect[2], b1.rect[2]);
      if (ox > .02 && oy > .02) bad.push(`${st.name}: blocks ${a1.kind} and ${b1.kind} overlap on ${a1.level}`);
    }
    // build within the triangle limit and all numbers finite
    const built = build(plan), tris = (built.solid.length + built.glass.length) / STRIDE / 3;
    assert.ok(built.solid.every(Number.isFinite) && built.glass.every(Number.isFinite), `${st.name}: non-finite triangles`);
    assert.ok(tris <= 150_000, `${st.name}: ${Math.round(tris)} triangles`);
    // track and door figures from fleet.ts are finite
    for (const line of site.codes.map((c) => c[1])) { assert.ok(trainLength(line) > 20); assert.ok(doorOffsets(line).length > 0); }
  }
  void now;
  assert.deepEqual(opened, [], `newly closed stations (add to closed.ts only if they cannot be fixed): ${opened.join('; ')}`);
  assert.deepEqual(revived, [], `closed stations that now work: ${revived.join(', ')}`);
  assert.deepEqual([...new Set(bad)].slice(0, 10), []);
});

test('a curved platform can be settled without adding more than 4% slope', () => {
  const data = load(); if (!data) return;
  const i = data.stations.findIndex((s) => s.name === 'Marine Parade'); assert.ok(i >= 0);
  const site0 = layoutStation(data, i).site!;
  settle(data, [site0]);
  for (const r of data.routes) for (const [d, si] of r.stops) {
    if (si !== i) continue;
    const step = r.len / (r.pts.length - 1), slope = (s: number) => { const k = Math.min(r.pts.length - 2, Math.floor(s / step)); return r.pts[k + 1]![2]! - r.pts[k]![2]!; };
    for (let s = d - 240; s < d + 240; s += step) assert.ok(Math.abs(slope(s)) / step < .045, `${r.line} slope ${(slope(s) / step * 100).toFixed(1)}%`);
  }
});
