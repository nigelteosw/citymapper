/** Refined rail spline, two-bogie carriage tracking, and 3D rail track geometry built from the exact same curve.
 * Pure geometry: no WebGPU dependency, so it can be unit-tested directly. */
import type { RailData, Route } from './rail.ts';
import type { Stock } from './fleet.ts';
import { lin } from './model.ts';

export interface TrackSample {
  x: number; y: number; z: number;
  yaw: number; pitch: number;
  above: boolean;
}

export interface CarTrackPose extends TrackSample {
  /** Front and rear bogie positions on the rail centerline. */
  fx: number; fy: number; fz: number;
  rx: number; ry: number; rz: number;
}

/** Longitudinal distance from car centre to each bogie centre (metres). */
export function bogieHalf(s: Stock): number {
  if (s.family === 'metro') return s.length * .33;
  if (s.family === 'apm') return s.length * .26;
  return s.length * .30;
}

/** Catmull-Rom in one dimension, and its derivative wrt t in [0, 1]. Two plain functions, since every carriage asks three times a frame. */
const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
const crd = (p0: number, p1: number, p2: number, p3: number, t: number) => .5 * (p2 - p0 + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t * t);
const round = (k: number, n: number, loop: boolean) => loop ? (k % (n - 1) + n - 1) % (n - 1) : Math.max(0, Math.min(n - 1, k));

/** The mapped point nearest to arc-length `s`: within half a step of where `sampleTrack` puts it, at a fraction of the work. For sifting out what is far away. */
export function nearby(r: Route, s: number): Route['pts'][number] { const n = r.pts.length - 1, d = r.loop ? ((s % r.len) + r.len) % r.len : s; return r.pts[Math.max(0, Math.min(n, Math.round(d / r.len * n)))]!; }

/** Smooth Catmull-Rom sample along a route at arc-length `s` (wrapping on loops, clamping on open routes). */
export function sampleTrack(r: Route, s: number, out: TrackSample): TrackSample {
  const L = r.len, P = r.pts, n = P.length;
  if (n < 2) {
    const p = P[0] ?? [0, 0, 0, 1];
    out.x = p[0]; out.y = p[1]; out.z = p[2]; out.yaw = 0; out.pitch = 0; out.above = p[3] === 1;
    return out;
  }
  const d = r.loop ? ((s % L) + L) % L : Math.max(0, Math.min(L, s));
  const step = L / (n - 1), f = d / step;
  const i = Math.max(0, Math.min(n - 2, Math.floor(f))), t = f - i;
  const p0 = P[round(i - 1, n, r.loop)]!, p1 = P[i]!, p2 = P[i + 1]!, p3 = P[round(i + 2, n, r.loop)]!;

  const x = cr(p0[0], p1[0], p2[0], p3[0], t), dx = crd(p0[0], p1[0], p2[0], p3[0], t), y = cr(p0[1], p1[1], p2[1], p3[1], t), dy = crd(p0[1], p1[1], p2[1], p3[1], t), zr = cr(p0[2], p1[2], p2[2], p3[2], t), dzr = crd(p0[2], p1[2], p2[2], p3[2], t);
  // Clamp vertical overshoot near sharp grade transitions (e.g. tunnel portals)
  const zLo = Math.min(p1[2], p2[2]), zHi = Math.max(p1[2], p2[2]);
  const z = Math.max(zLo - .12, Math.min(zHi + .12, zr));
  const horiz = Math.hypot(dx, dy);
  out.x = x; out.y = y; out.z = z;
  out.yaw = horiz > 1e-6 ? Math.atan2(dy, dx) : Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
  out.pitch = horiz > 1e-6 ? Math.atan2(dzr, horiz) : 0;
  out.above = t < .5 ? p1[3] === 1 : p2[3] === 1;
  return out;
}

const _f: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
const _r: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
const _m: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };

/** Place a rigid carriage so both its front and rear bogies sit directly on the rail spline. */
export function sampleCarPose(r: Route, s: number, bogieDist: number, out: CarTrackPose): CarTrackPose {
  sampleTrack(r, s + bogieDist, _f);
  sampleTrack(r, s - bogieDist, _r);
  sampleTrack(r, s, _m);
  const dx = _f.x - _r.x, dy = _f.y - _r.y, dz = _f.z - _r.z;
  const horiz = Math.hypot(dx, dy);
  out.fx = _f.x; out.fy = _f.y; out.fz = _f.z;
  out.rx = _r.x; out.ry = _r.y; out.rz = _r.z;
  out.x = (_f.x + _r.x) * .5;
  out.y = (_f.y + _r.y) * .5;
  out.z = (_f.z + _r.z) * .5;
  out.yaw = horiz > 1e-3 ? Math.atan2(dy, dx) : _m.yaw;
  out.pitch = horiz > 1e-3 ? Math.atan2(dz, horiz) : _m.pitch;
  out.above = _m.above;
  return out;
}

/** Standard rail gauge half-width (1.435 m / 2). */
export const GAUGE_HALF = .7175;

const rgba = (hex: string): [number, number, number, number] => {
  const c = lin(hex);
  return [c[0], c[1], c[2], 1];
};

const STEEL_TOP = rgba('#9aa0a6');
const STEEL_SIDE = rgba('#4a4e52');
const THIRD_TOP = rgba('#cfa02c');
const THIRD_SIDE = rgba('#4c4f52');
const APM_RUN = rgba('#9b9c98');
const MONO_TOP = rgba('#b3b5b2');
const MONO_SIDE = rgba('#8d908d');

function pushQuad(
  out: number[],
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  dx: number, dy: number, dz: number,
  nx: number, ny: number, nz: number,
  col: [number, number, number, number],
) {
  const [r, g, b, al] = col;
  out.push(
    ax, ay, az, nx, ny, nz, r, g, b, al,
    bx, by, bz, nx, ny, nz, r, g, b, al,
    cx, cy, cz, nx, ny, nz, r, g, b, al,
    ax, ay, az, nx, ny, nz, r, g, b, al,
    cx, cy, cz, nx, ny, nz, r, g, b, al,
    dx, dy, dz, nx, ny, nz, r, g, b, al,
  );
}

interface Frame { x: number; y: number; z: number; lx: number; ly: number; yaw: number; pitch: number }

/** Extrude a rectangular rail profile (top + two sides) between two cross-section frames. */
function extrudeBar(
  out: number[], a: Frame, b: Frame,
  lat: number, halfW: number, z0: number, z1: number,
  topCol: [number, number, number, number], sideCol: [number, number, number, number],
) {
  const l0 = lat - halfW, l1 = lat + halfW;
  const a0x = a.x + a.lx * l0, a0y = a.y + a.ly * l0;
  const a1x = a.x + a.lx * l1, a1y = a.y + a.ly * l1;
  const b0x = b.x + b.lx * l0, b0y = b.y + b.ly * l0;
  const b1x = b.x + b.lx * l1, b1y = b.y + b.ly * l1;
  const mx = (a.lx + b.lx) * .5, my = (a.ly + b.ly) * .5, ml = Math.hypot(mx, my) || 1;
  const nx = mx / ml, ny = my / ml;
  // Top face
  pushQuad(out, a0x, a0y, a.z + z1, b0x, b0y, b.z + z1, b1x, b1y, b.z + z1, a1x, a1y, a.z + z1, 0, 0, 1, topCol);
  // +left side
  pushQuad(out, a1x, a1y, a.z + z0, b1x, b1y, b.z + z0, b1x, b1y, b.z + z1, a1x, a1y, a.z + z1, nx, ny, 0, sideCol);
  // -left side
  pushQuad(out, b0x, b0y, b.z + z0, a0x, a0y, a.z + z0, a0x, a0y, a.z + z1, b0x, b0y, b.z + z1, -nx, -ny, 0, sideCol);
}

const APM_LINES = new Set(['BP', 'SK', 'PG']);

/** What lies along a stretch of track: MRT rails, an LRT's running pads and guide rail, or the monorail's beam. Bars are given across the track and above it, in metres. */
export const TRACK_BARS: { lat: number; half: number; z0: number; z1: number; top: [number, number, number, number]; side: [number, number, number, number] }[][] = [
  // Standard-gauge MRT tracks: two steel running rails rising from deck (z = 0.01) to railhead (z = 0.15) + side third rail
  [{ lat: -GAUGE_HALF, half: .045, z0: .01, z1: .15, top: STEEL_TOP, side: STEEL_SIDE }, { lat: GAUGE_HALF, half: .045, z0: .01, z1: .15, top: STEEL_TOP, side: STEEL_SIDE }, { lat: 1.08, half: .06, z0: .02, z1: .24, top: THIRD_TOP, side: THIRD_SIDE }],
  // Central steel guide rail + twin concrete tyre running pads above the deck (z = 0)
  [{ lat: 0, half: .09, z0: .01, z1: .12, top: STEEL_TOP, side: STEEL_SIDE }, { lat: -.82, half: .24, z0: .01, z1: .04, top: APM_RUN, side: STEEL_SIDE }, { lat: .82, half: .24, z0: .01, z1: .04, top: APM_RUN, side: STEEL_SIDE }],
  // Straddle monorail beam (top at z = 0.08 under the car floor, bottom at z = -0.78)
  [{ lat: 0, half: .38, z0: -.78, z1: .08, top: MONO_TOP, side: MONO_SIDE }],
];

/** Every above-ground stretch of track from the exact `sampleTrack` spline, long where it is straight and 4 m where it bends; track that two services share is given once. */
function pieces(data: RailData, each: (kind: number, a: Frame, b: Frame) => void) {
  const seen = new Map<number, number[]>();
  const isDup = (mx: number, my: number, mz: number): boolean => {
    const cx = Math.floor(mx / 4), cy = Math.floor(my / 4);
    for (let u = cx - 1; u <= cx + 1; u++) for (let v = cy - 1; v <= cy + 1; v++) {
      const l = seen.get(u * 65536 + v); if (l) for (let i = 0; i < l.length; i += 3) if (Math.hypot(mx - l[i]!, my - l[i + 1]!) < .65 && Math.abs(mz - l[i + 2]!) < .5) return true;
    }
    const key = cx * 65536 + cy, l = seen.get(key); if (l) l.push(mx, my, mz); else seen.set(key, [mx, my, mz]); return false;
  };
  const STEP = 4, MAX_RUN = 24, tmp: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };

  for (const route of data.routes) {
    if (!route.pts.some((p) => p[3] === 1)) continue;
    const kind = route.line === 'SE' ? 2 : APM_LINES.has(route.line) ? 1 : 0, n = Math.max(2, Math.ceil(route.len / STEP)), ds = route.len / n;
    let run: Frame[] = [];
    const flush = () => {
      if (run.length < 2) { run = []; return; }
      let prev = run[0]!, acc = 0; const keep = (f: Frame) => { if (!isDup((prev.x + f.x) * .5, (prev.y + f.y) * .5, (prev.z + f.z) * .5)) each(kind, prev, f); prev = f; acc = 0; };
      for (let k = 1; k + 1 < run.length; k++) {
        const next = run[k + 1]!, dyaw = Math.abs(Math.atan2(Math.sin(next.yaw - prev.yaw), Math.cos(next.yaw - prev.yaw))); acc += ds;
        if (dyaw > .008 || Math.abs(next.pitch - prev.pitch) > .004 || acc >= MAX_RUN) keep(run[k]!);
      }
      keep(run[run.length - 1]!); run = [];
    };
    for (let k = 0; k <= n; k++) {
      sampleTrack(route, k * ds, tmp);
      if (tmp.above) run.push({ x: tmp.x, y: tmp.y, z: tmp.z, lx: -Math.sin(tmp.yaw), ly: Math.cos(tmp.yaw), yaw: tmp.yaw, pitch: tmp.pitch }); else flush();
    }
    flush();
  }
}

/** The tracks as triangles: interleaved vertex data (10 floats/vertex: pos3, normal3, rgba4). Drawing uses `buildTrackRuns` instead, which is sixty times smaller. */
export function buildTrackGeometry(data: RailData): Float32Array {
  const out: number[] = []; pieces(data, (kind, a, b) => { for (const q of TRACK_BARS[kind]!) extrudeBar(out, a, b, q.lat, q.half, q.z0, q.z1, q.top, q.side); });
  return new Float32Array(out);
}

/** Stretches of one kind of track that lie near one another: `n` of them from number `at` on, all within `r` metres of a point. */
export interface TrackCell { kind: number; at: number; n: number; x: number; y: number; z: number; r: number }
/** Numbers in one stretch: x, y, z and heading at either end. */
export const RUN = 8;
const PATCH = 400;
/** The tracks as stretches, sorted into cells so that only those in view need drawing. */
export function buildTrackRuns(data: RailData): { runs: Float32Array<ArrayBuffer>; cells: TrackCell[] } {
  const by = new Map<number, number[]>(); let total = 0;
  pieces(data, (kind, a, b) => { const key = (Math.floor((a.x + b.x) / 2 / PATCH) * 4096 + Math.floor((a.y + b.y) / 2 / PATCH)) * 4 + kind; let l = by.get(key); if (!l) by.set(key, l = []); l.push(a.x, a.y, a.z, a.yaw, b.x, b.y, b.z, b.yaw); total++; });
  const runs = new Float32Array(total * RUN), cells: TrackCell[] = []; let at = 0;
  for (const [key, l] of by) {
    runs.set(l, at * RUN); const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < l.length; i += 4) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, l[i + k]!); hi[k] = Math.max(hi[k]!, l[i + k]!); }
    cells.push({ kind: key & 3, at, n: l.length / RUN, x: (lo[0]! + hi[0]!) / 2, y: (lo[1]! + hi[1]!) / 2, z: (lo[2]! + hi[2]!) / 2, r: Math.hypot(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) / 2 + 2 }); at += l.length / RUN;
  }
  return { runs, cells };
}
