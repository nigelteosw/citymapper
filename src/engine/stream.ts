import type { Manifest, TileInfo } from './format.ts';

/** What the streamer needs to know about a view: the eye, its frustum (planes relative to the eye), the point looked at, how far off that is, and pixels per metre at one metre. */
export interface View { eye: [number, number, number]; planes: number[][]; x: number; y: number; dist: number; px: number }
export interface Want { tile: TileInfo; level: number; rank: number; k: string;
  /** In view, or right beside you. The rest is fetched ahead, in case you turn or zoom out. */
  seen: boolean }

/** Smallest thing worth downloading, in pixels. In view it is the renderer's own limit for walls, so what is drawn is the same as with the whole city loaded; outside, enough that turning round finds the large things there. */
const SEEN = 1.5, ASIDE = 20;
/** Everything this close is loaded in full, whichever way you look: walking needs the walls. */
export const CLOSE = 300;

const corners = new WeakMap<TileInfo, [number, number]>();
/** South-west corner of a tile. */
export function corner(m: Manifest, t: TileInfo): [number, number] {
  let c = corners.get(t); if (!c) { const [a, b] = t.id.split('_').map(Number) as [number, number]; corners.set(t, c = [m.x0 + a * m.tile, m.y0 + b * m.tile]); }
  return c;
}
/** Metres from a point to the nearest part of a tile, along the ground. */
export const away = (m: Manifest, t: TileInfo, x: number, y: number) => { const [a, b] = corner(m, t); return Math.hypot(Math.max(a - x, 0, x - a - m.tile), Math.max(b - y, 0, y - b - m.tile)); };

/**
 * The tile files a view needs, most useful first. Level 0 of a tile holds its land and largest buildings; each level after that holds
 * things smaller than `m.cuts[level - 1]` metres, so it is wanted only from where those are big enough on screen to see.
 */
export function wants(m: Manifest, v: View): Want[] {
  const out: Want[] = [];
  for (const t of m.tiles) {
    const [x, y] = corner(m, t), lo = [x - v.eye[0], y - v.eye[1], -5 - v.eye[2]], hi = [lo[0]! + m.tile, lo[1]! + m.tile, t.top + 5 - v.eye[2]];
    const near = Math.hypot(...lo.map((l, i) => Math.max(l, 0, -hi[i]!))), focus = away(m, t, v.x, v.y), close = Math.min(focus, away(m, t, v.eye[0], v.eye[1])) < CLOSE;
    const seen = v.planes.slice(0, 5).every((p) => p[3]! + p.slice(0, 3).reduce((s, n, i) => s + Math.max(n * lo[i]!, n * hi[i]!), 0) >= 0);
    for (let k = 0; k < t.gz.length; k++) {
      if (!t.gz[k]) continue;
      const size = (k ? m.cuts[k - 1]! : 200) * v.px / Math.max(near, 1);
      if (!(close || size >= (seen ? SEEN : ASIDE) || (k === 0 && seen))) continue;
      out.push({ tile: t, level: k, k: `${t.id}.${k}`, seen: seen || close, rank: size * (seen ? 1 : .01) * (t.sg ? 1 : .1) * (focus < v.dist * .75 || close ? 40 : 1) });
    }
  }
  return out.sort((a, b) => b.rank - a.rank);
}
