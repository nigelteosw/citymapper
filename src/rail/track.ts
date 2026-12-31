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

/** Catmull-Rom 1D value and derivative wrt t in [0, 1]. */
function cr(p0: number, p1: number, p2: number, p3: number, t: number): [number, number] {
  const t2 = t * t, t3 = t2 * t;
  const v = .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  const d = .5 * ((-p0 + p2) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t2);
  return [v, d];
}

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
  const idx = (k: number) => r.loop ? ((k % (n - 1)) + (n - 1)) % (n - 1) : Math.max(0, Math.min(n - 1, k));
  const p0 = P[idx(i - 1)]!, p1 = P[i]!, p2 = P[i + 1]!, p3 = P[idx(i + 2)]!;

  const [x, dx] = cr(p0[0], p1[0], p2[0], p3[0], t);
  const [y, dy] = cr(p0[1], p1[1], p2[1], p3[1], t);
  const [zr, dzr] = cr(p0[2], p1[2], p2[2], p3[2], t);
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

/** Build 3D refined train tracks along every above-ground route stretch from the exact `sampleTrack` spline.
 * Returns interleaved vertex data (10 floats/vertex: pos3, normal3, rgba4) compatible with `STATIC_SHADER`. */
export function buildTrackGeometry(data: RailData): Float32Array {
  const out: number[] = [];
  const seen = new Map<string, [number, number, number][]>();
  const isDup = (mx: number, my: number, mz: number): boolean => {
    const cx = Math.floor(mx / 4), cy = Math.floor(my / 4);
    for (let u = cx - 1; u <= cx + 1; u++) {
      for (let v = cy - 1; v <= cy + 1; v++) {
        const list = seen.get(`${u}:${v}`);
        if (!list) continue;
        for (const [qx, qy, qz] of list) {
          if (Math.hypot(mx - qx, my - qy) < .65 && Math.abs(mz - qz) < .5) return true;
        }
      }
    }
    const key = `${cx}:${cy}`;
    let list = seen.get(key);
    if (!list) { list = []; seen.set(key, list); }
    list.push([mx, my, mz]);
    return false;
  };

  const STEP = 4;
  const MAX_RUN = 24;
  const tmp: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };

  for (const route of data.routes) {
    if (!route.pts.some((p) => p[3] === 1)) continue;
    const isMono = route.line === 'SE';
    const isApm = APM_LINES.has(route.line);
    const L = route.len;
    const n = Math.max(2, Math.ceil(L / STEP));
    const ds = L / n;

    // Collect contiguous above-ground runs of fine frames
    let run: Frame[] = [];
    const flush = () => {
      if (run.length < 2) { run = []; return; }
      // Adaptively simplify straight runs while keeping curves at 4 m resolution
      const kept: Frame[] = [run[0]!];
      let acc = 0;
      for (let k = 1; k + 1 < run.length; k++) {
        const prev = kept[kept.length - 1]!, cur = run[k]!, next = run[k + 1]!;
        const dyaw = Math.abs(Math.atan2(Math.sin(next.yaw - prev.yaw), Math.cos(next.yaw - prev.yaw)));
        const dpitch = Math.abs(next.pitch - prev.pitch);
        acc += ds;
        if (dyaw > .008 || dpitch > .004 || acc >= MAX_RUN) {
          kept.push(cur);
          acc = 0;
        }
      }
      kept.push(run[run.length - 1]!);

      for (let k = 0; k + 1 < kept.length; k++) {
        const a = kept[k]!, b = kept[k + 1]!;
        const mx = (a.x + b.x) * .5, my = (a.y + b.y) * .5, mz = (a.z + b.z) * .5;
        if (isDup(mx, my, mz)) continue;

        if (isMono) {
          // Straddle monorail beam (top at z = 0.08 under the car floor, bottom at z = -0.78)
          extrudeBar(out, a, b, 0, .38, -.78, .08, MONO_TOP, MONO_SIDE);
        } else if (isApm) {
          // Central steel guide rail + twin concrete tyre running pads above the deck (z = 0)
          extrudeBar(out, a, b, 0, .09, .01, .12, STEEL_TOP, STEEL_SIDE);
          for (const side of [-.82, .82]) {
            extrudeBar(out, a, b, side, .24, .01, .04, APM_RUN, STEEL_SIDE);
          }
        } else {
          // Standard-gauge MRT tracks: two steel running rails rising from deck (z = 0.01) to railhead (z = 0.15) + side third rail
          extrudeBar(out, a, b, -GAUGE_HALF, .045, .01, .15, STEEL_TOP, STEEL_SIDE);
          extrudeBar(out, a, b, GAUGE_HALF, .045, .01, .15, STEEL_TOP, STEEL_SIDE);
          extrudeBar(out, a, b, 1.08, .06, .02, .24, THIRD_TOP, THIRD_SIDE);
        }
      }
      run = [];
    };

    const limit = route.loop ? n : n;
    for (let k = 0; k <= limit; k++) {
      sampleTrack(route, k * ds, tmp);
      if (tmp.above) {
        run.push({ x: tmp.x, y: tmp.y, z: tmp.z, lx: -Math.sin(tmp.yaw), ly: Math.cos(tmp.yaw), yaw: tmp.yaw, pitch: tmp.pitch });
      } else {
        flush();
      }
    }
    flush();
  }

  return new Float32Array(out);
}
