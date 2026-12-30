/** Stations with walkable interiors, as data. A station has its own frame: u metres along the platforms, v to the left of u, heights as in the
 * map. Everything inside is laid out in that frame, so another station is another entry here. Sources and judged figures: docs/rail.md. */
import type { RailData } from '../rail.ts';

export type Rect = [u0: number, u1: number, v0: number, v1: number];
export interface Level { id: string; z: number; ceil: number }
/** A stair or escalator. `from` is u at the foot on level `lo`, `to` is u at the head on level `hi`. */
export interface Flight { lo: string; hi: string; from: number; to: number; v: [number, number]; kind: 'stair' | 'escalator' }
/** A way out. Its head is the LTA exit point; `out` is the way u grows going up and out; the passage runs from `start` to the foot. */
export interface Way { code: string; out: 1 | -1; start: number; to: string }
/** A track beside a platform: which way along u its trains run, where it lies, and the platform it serves. */
export interface Track { line: string; dir: 1 | -1; v: number; level: string; letter: string; to: string }
export interface Block { level: string; rect: Rect; h: number; kind: 'column' | 'gate' | 'barrier' | 'booth' | 'machine' }
export interface Site {
  name: string; origin: [number, number]; /** Heading of u, radians anticlockwise from east. */ bearing: number;
  codes: [code: string, line: string][]; names: [string, string];
  levels: Level[]; platform: { levels: string[]; half: number; edge: number; wall: number };
  floors: Record<string, (Rect | { c: [number, number]; r: number })[]>; voids: Record<string, Rect[]>;
  flights: Flight[]; ways: Way[]; blocks: Block[]; tracks: Track[];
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
  name: 'Bayfront', origin: [30872.3, 29383], bearing: 57 * Math.PI / 180, codes: [['CC34', 'CC'], ['DT16', 'DT']], names: ['海湾舫', 'பேஃபிரண்ட்'],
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
export function toLocal(s: Site, x: number, y: number): [number, number] { const c = Math.cos(s.bearing), n = Math.sin(s.bearing), dx = x - s.origin[0], dy = y - s.origin[1]; return [dx * c + dy * n, dy * c - dx * n]; }
export function toWorld(s: Site, u: number, v: number): [number, number] { const c = Math.cos(s.bearing), n = Math.sin(s.bearing); return [s.origin[0] + u * c - v * n, s.origin[1] + u * n + v * c]; }

/** Bend the mapped tracks into the station's real arrangement: exactly in place beside the platforms, easing back to the map over `OUT` metres,
 * with every train stopping at the middle. Changes `data` in place. */
export function settle(data: RailData, sites: Site[] = SITES) {
  const IN = 70, OUT = 220;
  for (const site of sites) {
    const si = data.stations.findIndex((q) => q.name === site.name); if (si < 0) continue;
    const move = (p: number[], t: Track) => {
      const [u, v] = toLocal(site, p[0]!, p[1]!); if (Math.abs(u) >= OUT || Math.abs(v - t.v) > 20) return;
      const k = Math.min(1, (OUT - Math.abs(u)) / (OUT - IN)), w = k * k * (3 - 2 * k), [x, y] = toWorld(site, u, v + (t.v - v) * w);
      p[0] = x; p[1] = y; p[2] = p[2]! + (levelZ(site, t.level) - SILL - p[2]!) * w;
    };
    for (const route of data.routes) {
      const stop = route.stops.find((q) => q[1] === si); if (!stop) continue;
      const n = route.pts.length, i = Math.min(n - 2, Math.floor(stop[0] / (route.len / (n - 1)))), k = stop[0] / (route.len / (n - 1)) - i, a = route.pts[i]!, b = route.pts[i + 1]!;
      const u = toLocal(site, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)[0], dir = toLocal(site, b[0], b[1])[0] > toLocal(site, a[0], a[1])[0] ? 1 : -1;
      const t = site.tracks.find((q) => q.line === route.line && q.dir === dir); if (!t) continue;
      stop[0] -= u * dir;
      for (const p of route.pts) move(p, t);
    }
    // tunnel tubes have no direction of their own: each follows the track of its line nearest in height
    for (const tube of data.tunnels) {
      let near: number[] | undefined; for (const p of tube.pts) if (Math.hypot(p[0] - site.origin[0], p[1] - site.origin[1]) < (near ? Math.hypot(near[0]! - site.origin[0], near[1]! - site.origin[1]) : OUT)) near = p;
      if (!near) continue;
      const t = site.tracks.filter((q) => q.line === tube.line).sort((a, b) => Math.abs(levelZ(site, a.level) - SILL - near![2]!) - Math.abs(levelZ(site, b.level) - SILL - near![2]!))[0];
      if (t) for (const p of tube.pts) move(p, t);
    }
  }
}
