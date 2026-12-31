/** Realistic Singapore MRT bored tunnel interiors (precast concrete rings, ring joints, emergency walkways,
 * cable trays, LED luminaires, underground 3D rails) and tunnel portals (ramped U-trough retaining walls,
 * overhead light-transition baffle beams, monolithic headwall, hazard stripes, signal head, dark recessed throat).
 * Pure geometry: no WebGPU dependency. */
import type { RailData, Route } from './rail.ts';
import { lin } from './model.ts';
import { GAUGE_HALF, sampleTrack, type TrackSample } from './track.ts';

type RGBA = [number, number, number, number];
const col = (hex: string, a = 1): RGBA => { const c = lin(hex); return [c[0], c[1], c[2], a]; };

// Tunnel interior palette (precast concrete linings, cast floors)
const LINING = col('#8d9094', 0), BOX = col('#96979a', 0), BED = col('#6b6a66', 0), PLINTH = col('#85827b', 0), WALK = col('#a3a49f', 0), WALK_SIDE = col('#7d7e7c', 0), HANDRAIL = col('#c3c8cc', 0), CABLE = col('#24272b', 0), BRACKET = col('#8c9298', 0);
const RAIL_TOP = col('#c5cace', 0), RAIL_SIDE = col('#6b6259', 0), COVER = col('#d8cfb4', 0), WIRE = col('#c79a68', 0), LAMP = col('#eef6ff', 1), DOOR = col('#5d6a63', 0), EXIT = col('#2ce86a', 1), CALL = col('#2a8cff', 1), DAY = col('#c4dcf2', 1), BLOCK = col('#c9372c', 0), DARK = col('#3b3d40', 0);

// Portal exterior palette (reinforced concrete retaining walls, coping, baffle beams, dark throat)
const CONCRETE = col('#a9adaa');
const CONCRETE_DARK = col('#8a8e8c');
const COPING = col('#c6c9c5');
const FENCE = col('#3a3e42');
const THROAT_WALL = col('#26292d');
const THROAT_CEIL = col('#1b1d20');
const HAZARD_Y = col('#e2b626');
const HAZARD_B = col('#1d1f22');
const SIG_BODY = col('#181a1c');
const SIG_GREEN = col('#24d862');
const SIG_RED = col('#e03228');

interface Frame {
  x: number; y: number; z: number;
  fx: number; fy: number;
  lx: number; ly: number;
}

function makeFrame(t: TrackSample, dir = 1): Frame {
  const yaw = dir > 0 ? t.yaw : t.yaw + Math.PI;
  const fx = Math.cos(yaw), fy = Math.sin(yaw);
  return { x: t.x, y: t.y, z: t.z, fx, fy, lx: -fy, ly: fx };
}

function pushQuad(
  out: number[],
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  dx: number, dy: number, dz: number,
  nx: number, ny: number, nz: number,
  c: RGBA,
) {
  const [r, g, b, a] = c;
  out.push(
    ax, ay, az, nx, ny, nz, r, g, b, a,
    bx, by, bz, nx, ny, nz, r, g, b, a,
    cx, cy, cz, nx, ny, nz, r, g, b, a,
    ax, ay, az, nx, ny, nz, r, g, b, a,
    cx, cy, cz, nx, ny, nz, r, g, b, a,
    dx, dy, dz, nx, ny, nz, r, g, b, a,
  );
}

/** Extrude a single strip between two frames at local (lat0, z0) -> (lat1, z1) with inward/outward normal. */
function strip(out: number[], a: Frame, b: Frame, lat0: number, z0: number, lat1: number, z1: number, c: RGBA, nxSign = 1) {
  const a0x = a.x + a.lx * lat0, a0y = a.y + a.ly * lat0, a0z = a.z + z0;
  const a1x = a.x + a.lx * lat1, a1y = a.y + a.ly * lat1, a1z = a.z + z1;
  const b0x = b.x + b.lx * lat0, b0y = b.y + b.ly * lat0, b0z = b.z + z0;
  const b1x = b.x + b.lx * lat1, b1y = b.y + b.ly * lat1, b1z = b.z + z1;
  // Normal perpendicular to cross-section chord (lat1 - lat0, z1 - z0) in the cross-section plane
  const dl = lat1 - lat0, dz = z1 - z0, len = Math.hypot(dl, dz) || 1;
  const nl = (-dz / len) * nxSign, nz = (dl / len) * nxSign;
  const mx = (a.lx + b.lx) * .5, my = (a.ly + b.ly) * .5, ml = Math.hypot(mx, my) || 1;
  pushQuad(out, a0x, a0y, a0z, b0x, b0y, b0z, b1x, b1y, b1z, a1x, a1y, a1z, (mx / ml) * nl, (my / ml) * nl, nz, c);
}

/** Extrude a rectangular bar (top + both sides) between two frames. */
function bar(out: number[], a: Frame, b: Frame, lat: number, halfW: number, z0: number, z1: number, topC: RGBA, sideC: RGBA) {
  const l0 = lat - halfW, l1 = lat + halfW;
  const a0x = a.x + a.lx * l0, a0y = a.y + a.ly * l0;
  const a1x = a.x + a.lx * l1, a1y = a.y + a.ly * l1;
  const b0x = b.x + b.lx * l0, b0y = b.y + b.ly * l0;
  const b1x = b.x + b.lx * l1, b1y = b.y + b.ly * l1;
  const mx = (a.lx + b.lx) * .5, my = (a.ly + b.ly) * .5, ml = Math.hypot(mx, my) || 1;
  const nx = mx / ml, ny = my / ml;
  pushQuad(out, a0x, a0y, a.z + z1, b0x, b0y, b.z + z1, b1x, b1y, b.z + z1, a1x, a1y, a.z + z1, 0, 0, 1, topC);
  pushQuad(out, a1x, a1y, a.z + z0, b1x, b1y, b.z + z0, b1x, b1y, b.z + z1, a1x, a1y, a.z + z1, nx, ny, 0, sideC);
  pushQuad(out, b0x, b0y, b.z + z0, a0x, a0y, a.z + z0, a0x, a0y, a.z + z1, b0x, b0y, b.z + z1, -nx, -ny, 0, sideC);
}

/** Axis-aligned box in a single frame's local coords (u along, v left, z up). */
function localBox(out: number[], f: Frame, u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, c: RGBA) {
  const P = (u: number, v: number, z: number): [number, number, number] => [
    f.x + f.fx * u + f.lx * v,
    f.y + f.fy * u + f.ly * v,
    f.z + z,
  ];
  const a000 = P(u0, v0, z0), a100 = P(u1, v0, z0), a110 = P(u1, v1, z0), a010 = P(u0, v1, z0);
  const a001 = P(u0, v0, z1), a101 = P(u1, v0, z1), a111 = P(u1, v1, z1), a011 = P(u0, v1, z1);
  // +u, -u, -v, +v, +z, -z
  pushQuad(out, ...a100, ...a110, ...a111, ...a101, f.fx, f.fy, 0, c);
  pushQuad(out, ...a010, ...a000, ...a001, ...a011, -f.fx, -f.fy, 0, c);
  pushQuad(out, ...a000, ...a100, ...a101, ...a001, -f.lx, -f.ly, 0, c);
  pushQuad(out, ...a110, ...a010, ...a011, ...a111, f.lx, f.ly, 0, c);
  pushQuad(out, ...a001, ...a101, ...a111, ...a011, 0, 0, 1, c);
  pushQuad(out, ...a100, ...a000, ...a010, ...a110, 0, 0, -1, c);
}

/** One end of the track's trough at a platform, as a station draws it: the middle of the rails there, the way out of the station, how far the walls stand
 * to the left and right of someone who looks out, and the ceiling over the rails. */
export interface Mouth { x: number; y: number; z: number; ox: number; oy: number; left: number; right: number; top: number }
export interface TrackBox { line: string; ends: [Mouth, Mouth] }

/** Radius of the lining, its middle over the rails, and the bed under them: 5.8 m across, as bored for the lines here. */
const R = 2.9, MID = 1.7, FLOOR = -.55, SIDE = 2.25, TOP = 4.6, SLAB = -.2;
/** Points of a cross-section, from the foot of the right wall up, over and down to the foot of the left one: each for the round lining and for the box. */
const N = 15, A0 = Math.asin((FLOOR - MID) / R), ROUND = Array.from({ length: N }, (_, i) => { const a = A0 + (Math.PI - 2 * A0) * i / (N - 1); return [-Math.cos(a) * R, MID + Math.sin(a) * R] as const; });
const CORNER_R = 5, CORNER_L = 9;
const step01 = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** A cross-section: where it is, and the points of its wall. `w`: 0 round, 1 a box. `gapL`, `gapR`: no wall there, for the next track shares the room. */
interface Section { s: number; k: number; f: Frame; w: number; wall: [number, number][]; left: number; right: number; gapL: boolean; gapR: boolean; light: number }

/** Corners for the graphics card, in an array that grows. */
class Corners {
  a = new Float32Array(1 << 18); n = 0;
  put(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: RGBA, k: number, m = c[3]) {
    if (this.n + 10 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    const q = this.a; let n = this.n; q[n++] = x; q[n++] = y; q[n++] = z; q[n++] = nx; q[n++] = ny; q[n++] = nz; q[n++] = c[0] * k; q[n++] = c[1] * k; q[n++] = c[2] * k; q[n++] = m; this.n = n;
  }
  /** A strip along the track from one section to the next, between two of their points, facing `n` (sideways, up) or, with two, turning from one to the other. */
  strip(a: Section, b: Section, a0: readonly [number, number], a1: readonly [number, number], b0: readonly [number, number], b1: readonly [number, number], n0: readonly [number, number], n1: readonly [number, number], c: RGBA, m0 = c[3], m1 = c[3]) {
    const P = (q: Section, p: readonly [number, number], n: readonly [number, number], m: number) => this.put(q.f.x + q.f.lx * p[0], q.f.y + q.f.ly * p[0], q.f.z + p[1], q.f.lx * n[0], q.f.ly * n[0], n[1], c, c[3] === 1 ? 1 : q.light, m);
    P(a, a0, n0, m0); P(b, b0, n0, m1); P(b, b1, n1, m1); P(a, a0, n0, m0); P(b, b1, n1, m1); P(a, a1, n1, m0);
  }
  /** A bar along the track: its top, and its sides down to z0; with `under` its underside too. */
  bar(a: Section, b: Section, l: number, half: number, z0: number, z1: number, top: RGBA, side: RGBA, under = false) {
    const q = [[l - half, z0], [l - half, z1], [l + half, z1], [l + half, z0]] as const;
    this.strip(a, b, q[1], q[2], q[1], q[2], [0, 1], [0, 1], top); this.strip(a, b, q[0], q[1], q[0], q[1], [-1, 0], [-1, 0], side); this.strip(a, b, q[2], q[3], q[2], q[3], [1, 0], [1, 0], side); if (under) this.strip(a, b, q[0], q[3], q[0], q[3], [0, -1], [0, -1], side);
  }
  box(f: Frame, u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, c: RGBA) { const l: number[] = []; localBox(l, f, u0, u1, v0, v1, z0, z1, c); for (let i = 0; i < l.length; i += 10) this.put(l[i]!, l[i + 1]!, l[i + 2]!, l[i + 3]!, l[i + 4]!, l[i + 5]!, c, .8); }
  /** A wall across a section that faces along the track, `way` 1 on or -1 back. */
  across(q: Section, way: number, c: RGBA) {
    const p = q.wall, o = [0, 1.7] as const, put = (v: readonly [number, number]) => this.put(q.f.x + q.f.lx * v[0], q.f.y + q.f.ly * v[0], q.f.z + v[1], q.f.fx * way, q.f.fy * way, 0, c, .75);
    for (let i = 0; i < N; i++) { put(o); put(p[i]!); put(p[(i + 1) % N]!); }
  }
}

/** Where a route passes the mouths of the open station's troughs, and the stretches between, where the station draws the track. */
function cuts(route: Route, boxes: TrackBox[], used: Set<Mouth>): { from: number; to: number; a?: Mouth; b?: Mouth }[] {
  const out: { from: number; to: number; a?: Mouth; b?: Mouth }[] = [], t: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
  for (const box of boxes) {
    if (box.line !== route.line) continue; const hit = box.ends.map((m) => {
      let best = 3, at = NaN, way = 0; const along = (s: number) => { sampleTrack(route, s, t); return (t.x - m.x) * m.ox + (t.y - m.y) * m.oy; };
      const h = route.len / (route.pts.length - 1); for (let i = 0; i < route.pts.length - 1; i++) { const p = route.pts[i]!; if (Math.abs(p[0] - m.x) + Math.abs(p[1] - m.y) > 60) continue; let s0 = i * h, s1 = s0 + h, u0 = along(s0); const u1 = along(s1); if (u0 < 0 === u1 < 0) continue; const w = u1 > u0 ? 1 : -1; for (let k = 0; k < 24; k++) { const sm = (s0 + s1) / 2, u = along(sm); if (u < 0 === u0 < 0) { s0 = sm; u0 = u; } else s1 = sm; } const d = Math.hypot(t.x - m.x, t.y - m.y, t.z - m.z); if (d < best) { best = d; at = (s0 + s1) / 2; way = w; } }
      if (way) used.add(m); return { m, at, way };
    });
    const go = hit.find((q) => q.way > 0), come = hit.find((q) => q.way < 0); if (!go && !come) continue;   // a mouth is passed outward where the way out runs with the route
    out.push({ from: come ? come.at : route.loop ? go!.at - 200 : -1e9, to: go ? go.at : route.loop ? come!.at + 200 : 1e9, ...(come ? { a: come.m } : {}), ...(go ? { b: go.m } : {}) });
    const q = out.at(-1)!; if (q.to < q.from) q.to += route.len;
  }
  return out;
}

/** The tunnels within `radius` m of a point, and the walls that close them where a track ends. The station that is open draws the track at its own
 * platforms (`boxes`); each tunnel there widens into the shape of the station's trough and ends exactly at its rim, so that nothing shows between them.
 * Where the next track is too near for a lining each, both run in one box, with a wall between them if a train fits beside it.
 * Output: 10 floats a corner [x, y, z, nx, ny, nz, r, g, b, m]; m: 0 plain, 1 a light, from 2 on a place along the lining, for its joints. */
export function buildTunnelWindow(data: RailData, cx: number, cy: number, radius = 450, boxes: TrackBox[] = []): Float32Array {
  const out = new Corners(), STEP = 4, used = new Set<Mouth>(), t: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true }, NEAR = 260;
  const routes = data.routes.filter((r) => r.pts.some((p) => p[3] === 0 && Math.hypot(p[0] - cx, p[1] - cy) < radius + 60));
  // samples of every route in the window, to find what runs beside what
  const lay = routes.map((r) => { const n = Math.max(1, Math.round(r.len / STEP)), ds = r.len / n, q: { s: number; k: number; f: Frame; above: boolean }[] = []; for (let i = 0; i <= n; i++) { sampleTrack(r, i * ds, t); if (Math.hypot(t.x - cx, t.y - cy) < radius + 30) q.push({ s: i * ds, k: i, f: makeFrame(t), above: t.above }); } return q; });
  const cell = (x: number, y: number) => Math.floor(x / 12) * 65536 + Math.floor(y / 12), grid = new Map<number, [number, Frame][]>(); lay.forEach((q, r) => { for (const p of q) if (!p.above) { const c = cell(p.f.x, p.f.y); let l = grid.get(c); if (!l) grid.set(c, l = []); l.push([r, p.f]); } });
  /** The nearest track on either side of a place, and whether an earlier route runs on this very one. */
  const beside = (f: Frame, own: number) => { let l = 99, r = 99, same = false; const lz = [0, 0]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [k, g] of grid.get(cell(f.x + i * 12, f.y + j * 12)) ?? []) { if (k === own || Math.abs(g.z - f.z) > 2.5 || Math.abs(g.fx * f.fx + g.fy * f.fy) < .9) continue; const dx = f.x - g.x, dy = f.y - g.y; if (Math.abs(dx * g.fx + dy * g.fy) > STEP) continue; const v = dx * g.lx + dy * g.ly, on = v * (g.fx * f.fx + g.fy * f.fy) > 0 ? -1 : 1, d = Math.abs(v); if (d < .15) { if (k < own) same = true; continue; } if (on > 0) { if (d < l) { l = d; lz[0] = g.z - f.z; } } else if (d < r) { r = d; lz[1] = g.z - f.z; } } return { l, r, same, lz }; };
  const make = (s: number, k: number, f: Frame, own: number, m?: Mouth, out = 1): Section & { same: boolean } => {
    const q = beside(f, own), gapL = q.l < 3.7, gapR = q.r < 3.7, left0 = Math.min(SIDE, q.l / 2 + (gapL ? .06 : 0)), right0 = Math.min(SIDE, q.r / 2 + (gapR ? .06 : 0)); let w = 1 - step01(5.95, 6.7, Math.min(q.l, q.r)), left = left0, right = right0, top = TOP;
    // up to 12 m from the station the section turns into that of the trough
    const near = m ? 1 - step01(0, 12, Math.hypot(f.x - m.x, f.y - m.y)) : 0; if (m && near > 0) { w = Math.max(w, near); const [ml, mr] = out > 0 ? [m.left, m.right] : [m.right, m.left]; left += (ml - left) * near; right += (mr - right) * near; top += (m.top - top) * near; }
    const wall = ROUND.map(([x, z], i): [number, number] => { const bx = i <= CORNER_R ? -right : i >= CORNER_L ? left : -right + (left + right) * (i - CORNER_R) / (CORNER_L - CORNER_R), bz = i <= CORNER_R ? FLOOR + (top - FLOOR) * i / CORNER_R : i >= CORNER_L ? FLOOR + (top - FLOOR) * (N - 1 - i) / (N - 1 - CORNER_L) : top; return [x + (bx - x) * w, z + (bz - z) * w]; });
    // a lamp every 12 m, at every third section, lights the lining round it
    return { s, k, f, w, wall, left, right, gapL, gapR, light: k < 0 ? .45 : k % 3 === 0 ? 1 : .24, same: q.same };
  };
  const wall = (n: Section, i: number): [number, number] => { const a = n.wall[Math.max(0, i - 1)]!, b = n.wall[Math.min(N - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };

  routes.forEach((route, own) => {
    const gaps = cuts(route, boxes, used), inGap = (s: number) => gaps.find((g) => s > g.from - .01 && s < g.to + .01 || route.loop && (s + route.len > g.from && s + route.len < g.to || s - route.len > g.from && s - route.len < g.to));
    const frameOf = (m: Mouth, way: number): Frame => ({ x: m.x, y: m.y, z: m.z, fx: m.ox * way, fy: m.oy * way, lx: -m.oy * way, ly: m.ox * way });
    const mouthNear = (s: number): [Mouth, number] | undefined => { let best = 13, hit: [Mouth, number] | undefined; for (const g of gaps) for (const [m, at, way] of [[g.a, g.from, -1], [g.b, g.to, 1]] as const) if (m) { let d = Math.abs(s - at); if (route.loop) d = Math.min(d, Math.abs(route.len - d)); if (d < best) { best = d; hit = [m, way]; } } return hit; };
    // runs of sections, cut at the station and at the open air
    let run: (Section & { same: boolean })[] = [], last: { s: number; f: Frame; above: boolean } | undefined, walk = false; const wire = route.line === 'NE', small = 'BPSKPGSE'.includes(route.line);
    const add = (q: Section & { same: boolean }) => {
      const p = run.at(-1); run.push(q); if (!p || p.same && q.same) { if (p) walk = false; return; }
      const lined = p.w < .5 && q.w < .5, u0 = lined ? 2 + p.s % 1.4 : 0, u1 = lined ? u0 + q.s - p.s : 0, c = lined ? LINING : BOX;
      for (let i = 0; i + 1 < N; i++) { if (i >= CORNER_L && p.gapL && q.gapL || i < CORNER_R && p.gapR && q.gapR) continue; out.strip(p, q, p.wall[i]!, p.wall[i + 1]!, q.wall[i]!, q.wall[i + 1]!, wall(q, i), wall(q, i + 1), c, u0, u1); }
      // where two tracks share their room but not quite their height, a sill closes the step
      if (p.gapL && q.gapL) for (const [z0, z1] of [[-1.6, FLOOR], [p.wall[7]![1], p.wall[7]![1] + 1]] as const) out.strip(p, q, [p.left, z0], [p.left, z1], [q.left, z0], [q.left, z1], [-1, 0], [-1, 0], BOX);
      if (p.gapR && q.gapR) for (const [z0, z1] of [[-1.6, FLOOR], [p.wall[7]![1], p.wall[7]![1] + 1]] as const) out.strip(p, q, [-p.right, z0], [-p.right, z1], [-q.right, z0], [-q.right, z1], [1, 0], [1, 0], BOX);
      const up = [0, 1] as const; out.strip(p, q, p.wall[0]!, p.wall[N - 1]!, q.wall[0]!, q.wall[N - 1]!, up, up, BED);
      if (!small) out.bar(p, q, 0, 1.25, FLOOR, SLAB, PLINTH, PLINTH); for (const e of small ? [] : [-GAUGE_HALF, GAUGE_HALF]) out.bar(p, q, e, .036, SLAB, 0, RAIL_TOP, RAIL_SIDE); if (small) for (const e of [-.8, .8]) out.bar(p, q, e, .22, FLOOR, 0, PLINTH, PLINTH);
      const near = Math.hypot(q.f.x - cx, q.f.y - cy) < NEAR; if (wire) out.bar(p, q, 0, .04, 4.28, 4.38, WIRE, WIRE, true); else if (!small && !p.gapL && !q.gapL) { out.bar(p, q, 1.44, .11, .06, .22, COVER, COVER); if (near) out.bar(p, q, 1.44, .03, FLOOR, .06, DARK, DARK); }
      // the walkway along the right wall, out of the train's way, with its rail; cables along the left one
      if (lined) {
        const y = 1, at = (n: Section): [number, number] => { let i = 0; while (n.wall[i + 1]![1] < y) i++; const a = n.wall[i]!, b = n.wall[i + 1]!, k = (y - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * k, y]; };
        out.strip(p, q, at(p), [-1.8, y], at(q), [-1.8, y], up, up, WALK); out.strip(p, q, [-1.8, FLOOR], [-1.8, y], [-1.8, FLOOR], [-1.8, y], [1, 0], [1, 0], WALK_SIDE); if (!walk) out.box(p.f, -.05, 0, -2.75, -1.8, FLOOR, y, WALK_SIDE);
        if (near) { out.bar(p, q, -2.62, .02, 1.96, 2, HANDRAIL, HANDRAIL); for (const [l, z] of [[2.62, 1.5], [2.66, 1.8], [2.62, 2.1]] as const) out.bar(p, q, l, .05, z - .05, z + .05, CABLE, CABLE); out.box(q.f, -.03, .03, 2.55, 2.85, 1.4, 2.2, BRACKET); }
      } else if (walk) out.box(p.f, 0, .05, -2.75, -1.8, FLOOR, 1, WALK_SIDE);
      walk = lined; const k = q.k;
      if (k > 0 && k % 3 === 0) { const f = q.f, l = q.w < .5 ? [-2.0, 3.55] as const : [-(q.right - .16), q.wall[7]![1] - .35] as const; if (!q.gapR || q.w < .5) out.box(f, -.7, .7, l[0] - .06, l[0] + .06, l[1], l[1] + .09, LAMP); else out.box(f, -.7, .7, -.06, .06, q.wall[7]![1] - .1, q.wall[7]![1] - .02, LAMP); }
      if (near && lined && k % 45 === 20) { out.box(q.f, .3, 1.6, -2.95, -2.62, 1, 3, DOOR); out.box(q.f, .6, 1.3, -2.6, -2.5, 3.08, 3.32, EXIT); }
      if (near && lined && k % 23 === 9) out.box(q.f, .2, .42, -2.76, -2.64, 2.2, 2.42, CALL);
    };
    const close = (way: number, c: RGBA) => { const q = way < 0 ? run.at(-1) : run[0]; if (q && !q.same) out.across(q, way, c); };
    const finish = () => { run = []; walk = false; };
    for (const p of lay[own]!) {
      if (last && p.s - last.s > STEP * 1.5) { finish(); last = undefined; }                 // left the window and came back
      const under = !p.above, was = last && !last.above, g = inGap(p.s), h = last && inGap(last.s);
      if (under && g) {
        if (last && was && !h && run.length && g.a) add(make(g.from < 0 ? g.from + route.len : g.from, -1, frameOf(g.a, -1), own, g.a, -1)); finish();
      } else if (under) {
        if (h && h.b) add(make(h.to % route.len, -1, frameOf(h.b, 1), own, h.b, 1));
        const m = mouthNear(p.s); add(make(p.s, p.k, p.f, own, m?.[0], m?.[1])); if (last && last.above) close(1, DAY); if (!last && !route.loop && p.s < .01) { close(1, BOX); out.box(p.f, .3, .9, -1.1, 1.1, SLAB, .95, BLOCK); }
      } else { if (was && run.length) close(-1, DAY); finish(); }
      last = p;
    }
    if (last && run.length && !route.loop && last.s > route.len - .01) { close(-1, BOX); out.box(last.f, -.9, -.3, -1.1, 1.1, SLAB, .95, BLOCK); }
  });
  // a trough that no track of ours leaves ends at a wall, with a buffer before it
  for (const b of boxes) for (const m of b.ends) if (!used.has(m) && Math.hypot(m.x - cx, m.y - cy) < radius) {
    const f: Frame = { x: m.x, y: m.y, z: m.z, fx: m.ox, fy: m.oy, lx: -m.oy, ly: m.ox }; out.box(f, 0, .3, -m.right - .1, m.left + .1, FLOOR - .1, m.top + .1, BOX); out.box(f, -1.2, -.6, -1.1, 1.1, SLAB, .95, BLOCK);
  }
  return out.a.slice(0, out.n);
}

interface PortalSite {
  route: Route;
  s: number;
  intoDir: 1 | -1;
  frame: Frame;
}

/** Build realistic Singapore MRT tunnel portals at every above-ground <-> underground transition:
 * ramped U-trough retaining walls, overhead concrete sunscreen/baffle beams, monolithic headwall with
 * line-colour fascia, yellow-black clearance stripe, tunnel entry signal, and a 20 m dark recessed throat. */
export function buildPortals(data: RailData): Float32Array {
  const out: number[] = [];
  const sites: PortalSite[] = [];
  const tmp: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };

  // Collect all above <-> underground transition points
  for (const route of data.routes) {
    const pts = route.pts, n = pts.length;
    if (n < 2) continue;
    const step = route.len / (n - 1);
    for (let i = 0; i + 1 < n; i++) {
      if (pts[i]![3] === pts[i + 1]![3]) continue;
      const intoDir: 1 | -1 = pts[i]![3] === 1 ? 1 : -1;
      const s = (i + .5) * step;
      sampleTrack(route, s, tmp);
      sites.push({ route, s, intoDir, frame: makeFrame(tmp, intoDir) });
    }
  }

  const tmpA: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
  const tmpB: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };

  for (let idx = 0; idx < sites.length; idx++) {
    const site = sites[idx]!;
    const { route, s, intoDir, frame } = site;
    const lineCol = col(data.lines[route.line]?.colour ?? '#708270');

    // Detect if a parallel neighbour track portal sits nearby on the left (+v) or right (-v) side
    // so twin-track portals (Kallang-Lavender, Bedok-Kembangan, Expo-Changi Airport, Bishan, Redhill)
    // share a slim center divider without encroaching on the adjacent track.
    let leftGap = 99, rightGap = 99;
    for (let j = 0; j < sites.length; j++) {
      if (j === idx) continue;
      const o = sites[j]!.frame;
      const dx = o.x - frame.x, dy = o.y - frame.y, dz = o.z - frame.z;
      if (Math.abs(dz) > 3.5 || Math.hypot(dx, dy) > 12) continue;
      const along = dx * frame.fx + dy * frame.fy;
      if (Math.abs(along) > 9) continue;
      const lat = dx * frame.lx + dy * frame.ly;
      if (lat > .8) leftGap = Math.min(leftGap, lat);
      else if (lat < -.8) rightGap = Math.min(rightGap, -lat);
    }

    const leftWallLat = leftGap < 6.5 ? Math.max(1.85, leftGap * .5) : 2.55;
    const leftWallHalf = leftGap < 6.5 ? .18 : .32;
    const rightWallLat = rightGap < 6.5 ? Math.max(1.85, rightGap * .5) : 2.55;
    const rightWallHalf = rightGap < 6.5 ? .18 : .32;
    const outerL = leftWallLat + leftWallHalf;
    const outerR = rightWallLat + rightWallHalf;

    // 1. Ramped approach U-trough (u = -36 m to 0 m along the above-ground approach)
    const approachLen = 36, approachSteps = 6, du = approachLen / approachSteps;
    for (let k = 0; k < approachSteps; k++) {
      const u0 = -approachLen + k * du, u1 = u0 + du;
      const s0 = s + intoDir * u0, s1 = s + intoDir * u1;
      if (s0 < 0 || s0 > route.len || s1 < 0 || s1 > route.len) continue;
      sampleTrack(route, s0, tmpA);
      sampleTrack(route, s1, tmpB);
      if (!tmpA.above && !tmpB.above) continue;
      const fa = makeFrame(tmpA, intoDir), fb = makeFrame(tmpB, intoDir);
      const t0 = k / approachSteps, t1 = (k + 1) / approachSteps;
      const h0 = 1.15 + 3.95 * t0 * t0 * (3 - 2 * t0);
      const h1 = 1.15 + 3.95 * t1 * t1 * (3 - 2 * t1);

      // Track-bed floor between retaining walls
      strip(out, fa, fb, -rightWallLat, -.02, leftWallLat, -.02, CONCRETE_DARK, 1);

      // Left and right ramped concrete retaining walls
      for (const [lat, hw, isOuter] of [[leftWallLat, leftWallHalf, leftGap >= 6.5], [-rightWallLat, rightWallHalf, rightGap >= 6.5]] as const) {
        const l0 = lat - hw, l1 = lat + hw;
        const a0x = fa.x + fa.lx * l0, a0y = fa.y + fa.ly * l0;
        const a1x = fa.x + fa.lx * l1, a1y = fa.y + fa.ly * l1;
        const b0x = fb.x + fb.lx * l0, b0y = fb.y + fb.ly * l0;
        const b1x = fb.x + fb.lx * l1, b1y = fb.y + fb.ly * l1;
        const mx = (fa.lx + fb.lx) * .5, my = (fa.ly + fb.ly) * .5, ml = Math.hypot(mx, my) || 1;
        const nx = mx / ml, ny = my / ml;
        // Top coping slope
        pushQuad(out, a0x, a0y, fa.z + h0, b0x, b0y, fb.z + h1, b1x, b1y, fb.z + h1, a1x, a1y, fa.z + h0, 0, 0, 1, COPING);
        // Inner and outer faces
        pushQuad(out, a1x, a1y, fa.z - .35, b1x, b1y, fb.z - .35, b1x, b1y, fb.z + h1, a1x, a1y, fa.z + h0, nx, ny, 0, CONCRETE);
        pushQuad(out, b0x, b0y, fb.z - .35, a0x, a0y, fa.z - .35, a0x, a0y, fa.z + h0, b0x, b0y, fb.z + h1, -nx, -ny, 0, CONCRETE);
        // Security fence top rail on outer walls
        if (isOuter) {
          pushQuad(out, a0x, a0y, fa.z + h0 + .75, b0x, b0y, fb.z + h1 + .75, b0x, b0y, fb.z + h1 + .85, a0x, a0y, fa.z + h0 + .85, -nx, -ny, 0, FENCE);
          localBox(out, fa, -.04, .04, lat - .04, lat + .04, h0, h0 + .85, FENCE);
        }
      }
    }

    // 2. Overhead concrete sunscreen / light-transition baffle beams across the final 16 m of the trough
    for (let u = -15; u <= -2.5; u += 2.6) {
      const su = s + intoDir * u;
      if (su < 0 || su > route.len) continue;
      sampleTrack(route, su, tmpA);
      const fu = makeFrame(tmpA, intoDir);
      localBox(out, fu, -.32, .32, -outerR, outerL, 4.45, 4.95, COPING);
    }

    // 3. Monolithic concrete portal headwall, coping, line-colour fascia, hazard bar & signal head
    // Left and right portal piers
    localBox(out, frame, -.65, 1.3, leftWallLat - leftWallHalf, outerL + (leftGap >= 6.5 ? .35 : 0), -.4, 5.55, CONCRETE);
    localBox(out, frame, -.65, 1.3, -outerR - (rightGap >= 6.5 ? .35 : 0), -rightWallLat + rightWallHalf, -.4, 5.55, CONCRETE);
    // Heavy overhead lintel & stepped coping cap
    const wL = outerL + (leftGap >= 6.5 ? .45 : 0), wR = outerR + (rightGap >= 6.5 ? .45 : 0);
    localBox(out, frame, -.75, 1.35, -wR, wL, 4.35, 5.60, CONCRETE);
    localBox(out, frame, -.88, 1.45, -wR - .08, wL + .08, 5.60, 5.90, COPING);
    // Line-colour architectural accent band on the front fascia
    localBox(out, frame, -.80, -.72, -wR + .1, wL - .1, 5.10, 5.42, lineCol);
    // Alternating yellow-and-black clearance hazard bar right above the tunnel aperture
    const span = leftWallLat + rightWallLat, segs = 8, segW = span / segs;
    for (let k = 0; k < segs; k++) {
      const v0 = -rightWallLat + k * segW, v1 = v0 + segW;
      localBox(out, frame, -.80, -.72, v0, v1, 4.36, 4.58, (k & 1) === 0 ? HAZARD_Y : HAZARD_B);
    }
    // Tunnel entry signal head mounted on the front face of the right pier (clear of the ±1.6 m train gauge)
    const sigV = -rightWallLat;
    localBox(out, frame, -.88, -.66, sigV - .16, sigV + .16, 2.55, 3.25, SIG_BODY);
    localBox(out, frame, -.91, -.87, sigV - .08, sigV + .08, 2.95, 3.12, SIG_RED);
    localBox(out, frame, -.91, -.87, sigV - .08, sigV + .08, 2.68, 2.85, SIG_GREEN);

    // The dark of the tunnel begins just inside, so that nothing the city has behind the mouth shows through it.
    localBox(out, frame, 1.3, 1.36, -rightWallLat, leftWallLat, -.4, 4.4, THROAT_CEIL);

    // 4. Deep dark recessed tunnel throat (u = 0 m to +20 m underground) so the entrance looks solid and deep
    const throatLen = 20, throatSteps = 5, dtu = throatLen / throatSteps;
    for (let k = 0; k < throatSteps; k++) {
      const s0 = s + intoDir * (k * dtu), s1 = s + intoDir * ((k + 1) * dtu);
      if (s0 < 0 || s0 > route.len || s1 < 0 || s1 > route.len) continue;
      sampleTrack(route, s0, tmpA);
      sampleTrack(route, s1, tmpB);
      const fa = makeFrame(tmpA, intoDir), fb = makeFrame(tmpB, intoDir);
      // Dark inner walls, dark ceiling, dark floor, and outer concrete roof cap
      strip(out, fa, fb, -rightWallLat, 4.4, -rightWallLat, 0, THROAT_WALL, 1);
      strip(out, fa, fb, leftWallLat, 0, leftWallLat, 4.4, THROAT_WALL, 1);
      strip(out, fa, fb, leftWallLat, 4.4, -rightWallLat, 4.4, THROAT_CEIL, 1);
      strip(out, fa, fb, -rightWallLat, -.02, leftWallLat, -.02, THROAT_WALL, 1);
      // Outer concrete box roof and walls for the first 8 m where the tunnel dives beneath the ground
      if (k < 2) {
        bar(out, fa, fb, (leftWallLat - rightWallLat) * .5, (outerL + outerR) * .5, 4.45, 5.15, CONCRETE_DARK, CONCRETE);
      }
    }
  }

  return new Float32Array(out);
}
