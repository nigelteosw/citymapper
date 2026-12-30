/** Stations with walkable interiors, as data. A station has its own frame: u metres along the platforms, v to the left of u, heights as in the
 * map. Everything inside is laid out in that frame, so another station is another entry here. Sources and judged figures: docs/rail.md. */
import type { RailData } from '../rail.ts';
import { straight, toLocal as fToLocal, toWorld as fToWorld, type Frame } from './frame.ts';

export type Rect = [u0: number, u1: number, v0: number, v1: number];
export type Shape = Rect | { c: [number, number]; r: number } | { poly: [number, number][] };
export interface Level { id: string; z: number; ceil: number }
/** A stair or escalator. `from` is u at the foot on level `lo`, `to` is u at the head on level `hi`. */
export interface Flight { lo: string; hi: string; from: number; to: number; v: [number, number]; kind: 'stair' | 'escalator';
  /** Optional arbitrary-angle endpoints in the site's own frame (override from/to/v). */
  a?: [number, number]; b?: [number, number]; hw?: number }
/** A way out. Its head is the LTA exit point; `out` is the way u grows going up and out; the passage runs from `start` to the foot. */
export interface Way { code: string; out: 1 | -1; start: number; to: string;
  /** Optional generated route: where the passage starts on the concourse and which way it points toward the exit. */
  startUV?: [number, number]; dir?: [number, number]; kind?: 'stair' | 'escalator'; path?: [number, number][] }
/** A track beside a platform: which way along u its trains run, where it lies, and the platform it serves. */
export interface Track { line: string; dir: 1 | -1; v: number; level: string; letter: string; to: string;
  /** Optional endpoints in the site's frame, for tracks that do not run parallel to u (interchange wings). */
  a?: [number, number]; b?: [number, number];
  /** Sampled centreline and platform screen-door edge in the site's frame (curved platforms). */
  path?: [number, number][]; edge?: [number, number][] }
export interface Block { level: string; rect: Rect; h: number; kind: 'column' | 'gate' | 'barrier' | 'booth' | 'machine' }
export interface Site {
  name: string; origin: [number, number]; /** Heading of u, radians anticlockwise from east. */ bearing: number;
  codes: [code: string, line: string][]; names: [string, string];
  levels: Level[]; platform: { levels: string[]; half: number; edge: number; wall: number };
  floors: Record<string, Shape[]>; voids: Record<string, Rect[]>;
  flights: Flight[]; ways: Way[]; blocks: Block[]; tracks: Track[];
  /** Curved centreline, if the platform bends; absent means the straight origin/bearing case. */
  frame?: Frame;
  /** Named style from styles.ts. */
  style?: string;
  /** Set for a station whose layout is hand-made rather than generated. */
  hand?: string;
  art?: { title: string; artist?: string; where?: string };
  /** Above-ground station: the baked viaduct's concourse floor and columns, if rail.bin carries them. */
  viaduct?: { floorZ?: number; columns?: [number, number][]; outline?: [number, number][] };
}

/** Rail top below a platform floor: the height of a metro car's floor. */
export const SILL = 1.1;

const blocks: Block[] = [];
// fare gate lines: cabinets with lanes between, and glass barriers out to the walls
for (const u of [-28, 36]) {
  blocks.push({ level: 'B1', rect: [u - .1, u + .1, -17, -8.4], h: 1.2, kind: 'barrier' }, { level: 'B1', rect: [u - .1, u + .1, 8.4, 17], h: 1.2, kind: 'barrier' });
  for (let v = -8.25; v <= 8.3; v += 1.5) blocks.push({ level: 'B1', rect: [u - .9, u + .9, v - .15, v + .15], h: 1.05, kind: 'gate' });
}
for (const u of [-38, -16, 16, 28]) for (const v of [-11, 11]) blocks.push({ level: 'B1', rect: [u - .6, u + .6, v - .6, v + .6], h: 4.2, kind: 'column' });
for (const [level, h] of [['B2', 6.4], ['B3', 4.4]] as const) for (const u of [-37, -12.5, 12.5, 37]) blocks.push({ level, rect: [u - .75, u + .75, -.75, .75], h, kind: 'column' });
blocks.push({ level: 'B1', rect: [38.5, 44, 10.5, 15], h: 3, kind: 'booth' });
for (let u = 39; u < 45; u += 1.4) blocks.push({ level: 'B1', rect: [u, u + 1, -17, -16.2], h: 2, kind: 'machine' });

export const BAYFRONT: Site = {
  name: 'Bayfront', hand: 'bayfront', style: 'bayfront', origin: [30872.3, 29383], bearing: 57 * Math.PI / 180, codes: [['CC34', 'CC'], ['DT16', 'DT']], names: ['海湾舫', 'பேஃபிரண்ட்'],
  levels: [{ id: 'B1', z: -2.5, ceil: 4.2 }, { id: 'B2', z: -9.5, ceil: 6.4 }, { id: 'B3', z: -16.5, ceil: 4.4 }],
  // platform floor out to the screen doors at `edge`; track walls at `wall`
  platform: { levels: ['B2', 'B3'], half: 40, edge: 6.5, wall: 10.5 },
  floors: {
    B1: [[-46, 46, -17, 17], [46, 56, -9, 9], { c: [63, 0], r: 13 }, [60, 70, 8, 18], [60, 70, -18.5, -8], [-80, -46, -10, 10], [-70, -64, -27.5, -9], [-86, -78, 8, 12]],
    B2: [[-40, 40, -6.5, 6.5]], B3: [[-40, 40, -6.5, 6.5]],
  },
  voids: { B1: [[-18, 6, -4, 4]] },
  flights: [
    { lo: 'B2', hi: 'B1', from: -6, to: 6, v: [.5, 3.5], kind: 'escalator' },
    { lo: 'B2', hi: 'B1', from: -6, to: 6, v: [-3.5, -.5], kind: 'stair' },
    { lo: 'B3', hi: 'B2', from: -32, to: -20, v: [-2, 2], kind: 'escalator' },
    { lo: 'B3', hi: 'B2', from: 33, to: 20, v: [-2, 2], kind: 'stair' },
  ],
  ways: [
    { code: 'A', out: -1, start: -64, to: 'Bayfront Avenue · Bayfront Link' },
    { code: 'B', out: 1, start: 68, to: 'Marina Bay Sands Hotel · Gardens by the Bay' },
    { code: 'C', out: 1, start: 72, to: 'The Shoppes · Theatres · ArtScience Museum' },
    { code: 'D', out: 1, start: 68, to: 'Sands Expo · Helix Bridge' },
    { code: 'E', out: -1, start: -84, to: 'Bayfront Link · City Gallery' },
  ],
  blocks,
  tracks: [
    { line: 'DT', dir: -1, v: 8.2, level: 'B2', letter: 'A', to: 'Sungei Bedok' },
    { line: 'CC', dir: -1, v: -8.2, level: 'B2', letter: 'B', to: 'Marina Bay' },
    { line: 'DT', dir: 1, v: 8.2, level: 'B3', letter: 'C', to: 'Bukit Panjang' },
    { line: 'CC', dir: 1, v: -8.2, level: 'B3', letter: 'D', to: 'Promenade' },
  ],
};
export const SITES: Site[] = [BAYFRONT];

export const levelZ = (s: Site, id: string) => s.levels.find((l) => l.id === id)!.z;
export const frameOf = (s: Site): Frame => s.frame ?? straight(s.origin, s.bearing);
export const toLocal = (s: Site, x: number, y: number): [number, number] => fToLocal(frameOf(s), x, y);
export const toWorld = (s: Site, u: number, v: number): [number, number] => fToWorld(frameOf(s), u, v);
/** A track's centreline endpoints in the site frame. */
export function trackEnds(s: Site, t: Track): [[number, number], [number, number]] { return t.a && t.b ? [t.a, t.b] : [[-90, t.v], [90, t.v]]; }

/** Bend the mapped tracks into the station's real arrangement: exactly in place beside the platforms, easing back to the map over `OUT` metres,
 * with every train stopping at the middle. Works for straight and curved frames and for blocks at an angle. Changes `data` in place. */
export function settle(data: RailData, sites: Site[] = SITES) {
  const IN = 70, OUT = 220;
  for (const site of sites) {
    const si = data.stations.findIndex((q) => q.name === site.name); if (si < 0) continue;
    /** Move a map point toward its track by weight w; also its height. */
    const move = (p: number[], t: Track, a: [number, number], b: [number, number]) => {
      const [u, v] = toLocal(site, p[0]!, p[1]!);
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, k = ((u - a[0]) * dx + (v - a[1]) * dy) / L2;
      // distance along the track line and perpendicular offset from it
      const pu = a[0] + dx * k, pv = a[1] + dy * k, nl = Math.hypot(dx, dy) || 1, nx = -dy / nl, ny = dx / nl;
      const off = (u - pu) * nx + (v - pv) * ny;
      const along = Math.abs(k * nl - nl / 2), lat = Math.abs(off);
      const targetZ = levelZ(site, t.level) - SILL, dz = targetZ - p[2]!;
      // height may ease back over a longer stretch so the added slope stays within 4%
      const spanH = Math.max(OUT, 40 * Math.abs(dz) + IN), minH = 20;
      if (along >= spanH || lat > 20) return;
      const q = Math.min(1, Math.max(0, (OUT - along) / (OUT - IN))), w = q * q * (3 - 2 * q);
      const qh = Math.min(1, Math.max(0, (spanH - along) / (spanH - minH))), wh = qh * qh * (3 - 2 * qh);
      const nu = pu + nx * off * (1 - w), nv = pv + ny * off * (1 - w), [x, y] = toWorld(site, nu, nv);
      p[0] = x; p[1] = y; p[2] = p[2]! + dz * wh;
    };
    for (const route of data.routes) {
      const stop = route.stops.find((q) => q[1] === si); if (!stop) continue;
      const n = route.pts.length, step = route.len / Math.max(1, n - 1);
      const at = (s: number) => { const d = route.loop ? ((s % route.len) + route.len) % route.len : Math.max(0, Math.min(route.len, s)), fi = d / step, i = Math.max(0, Math.min(n - 2, Math.floor(fi))), t = fi - i, a = route.pts[i]!, b = route.pts[i + 1]!; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as [number, number]; };
      const p0 = at(stop[0]), pA = at(stop[0] + 4), pB = at(stop[0] - 4), [u0] = toLocal(site, p0[0], p0[1]), [uA] = toLocal(site, pA[0], pA[1]), [uB] = toLocal(site, pB[0], pB[1]);
      const dir = uA >= uB ? 1 : -1;
      const t = site.tracks.find((q) => q.line === route.line && q.dir === dir); if (!t) continue;
      const [a, b] = trackEnds(site, t), mu = (a[0] + b[0]) / 2, mv = (a[1] + b[1]) / 2;
      // extend the track segment to cut the whole station length for the stop adjustment
      const dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
      // where the stop lies along the track, measured along the track direction, and the station stop should sit at the block midpoint
      const alongStop = (u0 - mu) * ux + (toLocal(site, p0[0], p0[1])[1] - mv) * uy;
      stop[0] += (0 - alongStop) * dir;
      for (const p of route.pts) move(p, t, [mu - ux * 400, mv - uy * 400], [mu + ux * 400, mv + uy * 400]);
    }
    // tunnel tubes have no direction of their own: each follows the track of its line nearest in height
    for (const tube of data.tunnels) {
      let near: number[] | undefined, best = OUT;
      for (const p of tube.pts) { const d = Math.hypot(p[0] - site.origin[0], p[1] - site.origin[1]); if (d < best) { best = d; near = p; } }
      if (!near) continue;
      const [nu, nv] = toLocal(site, near[0]!, near[1]!);
      // nearest track in height and across
      let chosen: Track | undefined, score = Infinity;
      for (const t of site.tracks.filter((q) => q.line === tube.line)) {
        const [a, b] = trackEnds(site, t), dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, k = ((nu - a[0]) * dx + (nv - a[1]) * dy) / L2;
        const pu = a[0] + dx * k, pv = a[1] + dy * k, lat = Math.hypot(nu - pu, nv - pv), dz = Math.abs(levelZ(site, t.level) - SILL - near![2]!);
        const s = lat + dz * .5; if (s < score) { score = s; chosen = t; }
      }
      if (chosen) { const [a, b] = trackEnds(site, chosen), dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1; for (const p of tube.pts) move(p, chosen, [a[0] - dx / dl * 400, a[1] - dy / dl * 400], [b[0] + dx / dl * 400, b[1] + dy / dl * 400]); }
    }
  }
}
