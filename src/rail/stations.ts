/** Where the platforms and roofs of above-ground stations go, worked out from every track that passes: platforms lie between the two
 * tracks where there is room and outside them where there is not, follow the curve, and stop short of any track. Pure geometry. */
import type { RailData, Route } from './rail.ts';

export interface Piece { x: number; y: number; z: number; yaw: number; len: number; width: number }
export interface Shell { station: number; line: string; x: number; y: number; z: number; yaw: number; roofed: boolean; platforms: Piece[]; roof: Piece[] }

export const CLEAR = 1.7;      // metres from a track's centre to a platform edge; the widest car is 1.6 to a side
const STEP = 6, SIDE = 3.2, LRT = ['BP', 'SK', 'PG', 'SE'];

/** Position and heading at a distance along a route, wrapping on a loop. */
function at(r: Route, s: number) {
  const L = r.len, n = r.pts.length, d = r.loop ? ((s % L) + L) % L : Math.max(0, Math.min(L, s)), f = d / (L / (n - 1)), i = Math.max(0, Math.min(n - 2, Math.floor(f))), t = f - i, a = r.pts[i]!, b = r.pts[i + 1]!;
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, yaw: Math.atan2(b[1] - a[1], b[0] - a[0]), above: a[3] === 1 && b[3] === 1 };
}

/** Every above-ground stretch of track, cut into segments and filed by 100 m square. */
function trackIndex(data: RailData) {
  const cells = new Map<string, [number, number, number, number, number][]>();
  for (const r of data.routes) for (let i = 0; i + 1 < r.pts.length; i++) {
    const a = r.pts[i]!, b = r.pts[i + 1]!; if (a[3] !== 1 && b[3] !== 1) continue;
    const key = Math.floor(a[0] / 100) + ':' + Math.floor(a[1] / 100);
    let q = cells.get(key); if (!q) cells.set(key, q = []); q.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2]);
  }
  /** Distance in plan to the nearest track within 3 m of this height. */
  return (x: number, y: number, z: number) => {
    let best = Infinity; const i = Math.floor(x / 100), j = Math.floor(y / 100);
    for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) for (const [ax, ay, bx, by, h] of cells.get(u + ':' + v) ?? []) {
      if (Math.abs(h - z) > 3) continue;
      const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    }
    return best;
  };
}

export function stationShells(data: RailData): Shell[] {
  const near = trackIndex(data), stops = new Map<string, [Route, number][]>();
  for (const r of data.routes) for (const [d, si] of r.stops) { const k = si + ':' + r.line; if (!stops.has(k)) stops.set(k, []); stops.get(k)!.push([r, d]); }
  const out: Shell[] = [];
  for (const [key, list] of stops) {
    const station = Number(key.split(':')[0]), line = key.split(':')[1]!, lrt = LRT.includes(line), L = line === 'SE' ? 26 : lrt ? 52 : 138;
    const [r0, d0] = list[0]!, mid = at(r0, d0); if (!mid.above) continue;
    const shell: Shell = { station, line, x: mid.x, y: mid.y, z: mid.z, yaw: mid.yaw, roofed: !!data.stations[station]?.roofed?.includes(line), platforms: [], roof: [] };
    const n = Math.max(1, Math.round(L / STEP)), len = L / n;
    for (let i = 0; i < n; i++) {
      const p = at(r0, d0 - L / 2 + (i + .5) * len); if (!p.above) continue;
      const lx = -Math.sin(p.yaw), ly = Math.cos(p.yaw);
      // how far to the side each other track of this line is, where it runs alongside
      const sides = [0];
      for (const [r, d] of list.slice(1)) {
        let best = Infinity, off = 0;
        for (let s = d - L; s <= d + L; s += 2) { const q = at(r, s), dx = q.x - p.x, dy = q.y - p.y, gap = Math.hypot(dx, dy); if (gap < best && Math.abs(q.z - p.z) < 3) { best = gap; off = dx * lx + dy * ly; } }
        if (best < 30 && sides.every((v) => Math.abs(v - off) > 2)) sides.push(off);
      }
      sides.sort((a, b) => a - b);
      const piece = (off: number, width: number): Piece => ({ x: p.x + lx * off, y: p.y + ly * off, z: p.z, yaw: p.yaw, len, width });
      const slabs: Piece[] = [];
      for (let k = 0; k + 1 < sides.length; k++) { const gap = sides[k + 1]! - sides[k]!; if (gap - 2 * CLEAR >= 2) slabs.push(piece((sides[k]! + sides[k + 1]!) / 2, gap - 2 * CLEAR)); }
      if (!slabs.length) slabs.push(piece(sides[0]! - CLEAR - SIDE / 2, SIDE), piece(sides.at(-1)! + CLEAR + SIDE / 2, SIDE));
      // keep only what is clear of every track, sampling along and across the piece
      const clear = slabs.filter((q) => [-.5, 0, .5].every((a) => [-.5, -.25, 0, .25, .5].every((c) =>
        near(q.x + Math.cos(q.yaw) * a * q.len - Math.sin(q.yaw) * c * q.width, q.y + Math.sin(q.yaw) * a * q.len + Math.cos(q.yaw) * c * q.width, q.z) >= CLEAR - .06)));
      shell.platforms.push(...clear);
      if (clear.length) {
        const lo = Math.min(sides[0]!, ...clear.map((q) => (q.x - p.x) * lx + (q.y - p.y) * ly - q.width / 2)) - 1, hi = Math.max(sides.at(-1)!, ...clear.map((q) => (q.x - p.x) * lx + (q.y - p.y) * ly + q.width / 2)) + 1;
        shell.roof.push(piece((lo + hi) / 2, hi - lo));
      }
    }
    if (shell.platforms.length) out.push(shell);
  }
  return out;
}
