/** Realistic Singapore MRT bored tunnel interiors (precast concrete rings, ring joints, emergency walkways,
 * cable trays, LED luminaires, underground 3D rails) and tunnel portals (ramped U-trough retaining walls,
 * overhead light-transition baffle beams, monolithic headwall, hazard stripes, signal head, dark recessed throat).
 * Pure geometry: no WebGPU dependency. */
import type { RailData, Route } from './rail.ts';
import { lin } from './model.ts';
import { GAUGE_HALF, sampleTrack, type TrackSample } from './track.ts';

type RGBA = [number, number, number, number];
const col = (hex: string, a = 1): RGBA => { const c = lin(hex); return [c[0], c[1], c[2], a]; };

// Tunnel interior palette (based on SMRT / LTA TBM precast segmental concrete tunnels)
const RING_A = col('#5d6166', 0);
const RING_B = col('#51555a', 0);
const JOINT = col('#2d3034', 0);
const INVERT = col('#43464a', 0);
const WALKWAY_TOP = col('#787b7f', 0);
const WALKWAY_SIDE = col('#56595d', 0);
const HANDRAIL = col('#9ea4aa', 0);
const CABLE = col('#202327', 0);
const BRACKET = col('#7e848a', 0);
const RAIL_TOP = col('#8f959b', 0);
const RAIL_SIDE = col('#4a4e52', 0);
const SLEEPER = col('#64686c', 0);
const THIRD_TOP = col('#cfa02c', 0);
const THIRD_SIDE = col('#4b4e52', 0);
const OCS_BAR = col('#b8895a', 0);
const OCS_CLAMP = col('#7d8389', 0);
const LED_GLOW = col('#eef6ff', 1);
const EXIT_DOOR = col('#474c52', 0);
const EXIT_SIGN = col('#2ce86a', 1);
const CALL_BLUE = col('#2a8cff', 1);
const FAN_BODY = col('#2a2e33', 0);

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

/** Circular bored-tunnel wall profile (angle from lower-right -32° around crown to lower-left 212°). */
const RING_R = 2.95, RING_CZ = 2.30;
const RING_PTS: [number, number][] = Array.from({ length: 11 }, (_, i) => {
  const a = (-32 + i * (244 / 10)) * Math.PI / 180;
  return [Math.cos(a) * RING_R, RING_CZ + Math.sin(a) * RING_R];
});

/** Exact half-length of an underground station platform box per line (metres), matching sg-mrt's train lengths. */
export function stationHalfLength(line: string): number {
  if (line === 'TE') return 47;                                  // 4-car TEL trains (e.g. Bayshore)
  if (line === 'CC' || line === 'DT') return 36;                 // 3-car CCL / DTL trains
  if (line === 'BP' || line === 'SK' || line === 'PG' || line === 'SE') return 26;
  return 69;                                                     // 6-car EWL / NSL / NEL trains
}

/** Check whether distance `s` along `route` lies inside an underground station platform box. */
function inStationBox(route: Route, s: number): boolean {
  const half = stationHalfLength(route.line);
  const L = route.len;
  for (const [stopS] of route.stops) {
    let d = Math.abs(s - stopS);
    if (route.loop) d = Math.min(d, L - d);
    if (d < half) return true;
  }
  return false;
}

/** Build detailed Singapore MRT bored tunnel interior geometry within `radius` m of `(cx, cy)`.
 * Output format: 10 floats/vertex [x, y, z, nx, ny, nz, r, g, b, glow]. */
export function buildTunnelWindow(data: RailData, cx: number, cy: number, radius = 450): Float32Array {
  const out: number[] = [];
  const R2 = (radius + 20) * (radius + 20);
  const STEP = 6;
  const tmpA: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
  const tmpB: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
  const tmpJ: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };

  for (const route of data.routes) {
    if (!route.pts.some((p) => p[3] === 0)) continue;
    // Quick bounding-box reject via route points
    if (!route.pts.some((p) => p[3] === 0 && (p[0] - cx) * (p[0] - cx) + (p[1] - cy) * (p[1] - cy) < (radius + 80) * (radius + 80))) continue;

    const L = route.len;
    const n = Math.max(2, Math.ceil(L / STEP));
    const ds = L / n;

    for (let k = 0; k < n; k++) {
      const s0 = k * ds, s1 = (k + 1) * ds, sm = (s0 + s1) * .5;
      sampleTrack(route, sm, tmpA);
      if (tmpA.above) continue;
      const dx = tmpA.x - cx, dy = tmpA.y - cy;
      if (dx * dx + dy * dy > R2) continue;
      if (inStationBox(route, sm)) continue;

      sampleTrack(route, s0, tmpA);
      sampleTrack(route, s1, tmpB);
      const fa = makeFrame(tmpA), fb = makeFrame(tmpB);
      const ringCol = (k & 1) === 0 ? RING_A : RING_B;

      // 1. Precast concrete segmental circular tunnel arch (10 segments)
      for (let j = 0; j + 1 < RING_PTS.length; j++) {
        const p0 = RING_PTS[j]!, p1 = RING_PTS[j + 1]!;
        strip(out, fa, fb, p0[0], p0[1], p1[0], p1[1], ringCol, 1);
      }

      // 2. Dark circumferential precast ring joint band at the start of every ring (0.32 m wide, slightly inset)
      sampleTrack(route, s0 + .32, tmpJ);
      const fj = makeFrame(tmpJ);
      for (let j = 0; j + 1 < RING_PTS.length; j++) {
        const p0 = RING_PTS[j]!, p1 = RING_PTS[j + 1]!;
        strip(out, fa, fj, p0[0] * .985, RING_CZ + (p0[1] - RING_CZ) * .985, p1[0] * .985, RING_CZ + (p1[1] - RING_CZ) * .985, JOINT, 1);
      }

      // 3. Concrete invert / track plinth floor + concrete sleeper plinth blocks every 2 m
      strip(out, fa, fb, -2.5, 0, 2.5, 0, INVERT, 1);
      for (const uOff of [1.0, 3.0, 5.0]) {
        localBox(out, fa, uOff - .22, uOff + .22, -1.08, 1.08, 0, .04, SLEEPER);
      }

      // 4. Underground 3D standard-gauge steel running rails + line-appropriate power collection
      //    (NEL uses overhead rigid catenary at the crown; TEL/DTL/CCL/NSL/EWL use 750V third rail)
      bar(out, fa, fb, -GAUGE_HALF, .045, .01, .15, RAIL_TOP, RAIL_SIDE);
      bar(out, fa, fb, GAUGE_HALF, .045, .01, .15, RAIL_TOP, RAIL_SIDE);
      if (route.line === 'NE') {
        bar(out, fa, fb, 0, .06, 4.30, 4.42, OCS_BAR, OCS_CLAMP);
        localBox(out, fa, -.06, .06, -.10, .10, 4.42, 5.18, OCS_CLAMP);
      } else {
        bar(out, fa, fb, 1.08, .06, .02, .24, THIRD_TOP, THIRD_SIDE);
      }

      // 5. Elevated concrete emergency evacuation walkway on the left wall + galvanized steel handrail
      bar(out, fa, fb, -2.14, .42, 0, 1.05, WALKWAY_TOP, WALKWAY_SIDE);
      bar(out, fa, fb, -1.78, .03, 1.98, 2.04, HANDRAIL, HANDRAIL);
      // Handrail stanchion post every ring
      localBox(out, fa, -.04, .04, -1.81, -1.75, 1.05, 2.04, HANDRAIL);

      // 6. 3-tier power & signalling cable trays along the right wall + support bracket every ring
      for (const [cyLat, cz] of [[2.58, 1.55], [2.72, 2.05], [2.74, 2.55]] as const) {
        bar(out, fa, fb, cyLat, .07, cz - .05, cz + .05, CABLE, CABLE);
      }
      localBox(out, fa, -.05, .05, 2.48, 2.86, 1.40, 2.70, BRACKET);

      // 7. Linear LED tunnel luminaires every 12 m (every 2nd ring) on the upper shoulder
      if ((k & 1) === 0) {
        const sL0 = s0 + 1.8, sL1 = s0 + 4.2;
        sampleTrack(route, sL0, tmpA);
        sampleTrack(route, sL1, tmpB);
        const fl0 = makeFrame(tmpA), fl1 = makeFrame(tmpB);
        bar(out, fl0, fl1, -1.82, .08, 4.22, 4.30, LED_GLOW, LED_GLOW);
      }

      // 8. Emergency cross-passage fire door + glowing green EXIT sign every 180 m (30 rings)
      if (k % 30 === 15) {
        localBox(out, fa, 2.2, 3.6, -2.88, -2.56, 1.05, 3.15, EXIT_DOOR);
        localBox(out, fa, 2.45, 3.35, -2.62, -2.48, 3.22, 3.52, EXIT_SIGN);
      }

      // 9. Emergency telephone blue-light beacon every 90 m (15 rings) along the walkway
      if (k % 15 === 7) {
        localBox(out, fa, 2.85, 3.15, -2.72, -2.52, 2.25, 2.55, CALL_BLUE);
      }

      // 10. Overhead tunnel ventilation jet fan housing every 120 m (20 rings)
      if (k % 20 === 10 && route.line !== 'NE') {
        localBox(out, fa, 1.4, 4.4, -.55, .55, 4.55, 5.05, FAN_BODY);
      }
    }
  }

  return new Float32Array(out);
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
