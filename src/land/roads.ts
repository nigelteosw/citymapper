import type { Side } from '../drive/car.ts';
import type { Net } from '../street/traffic.ts';

const CELL = 64, WIDE = 1024;
/** A place on a road: which one, how far along and off its middle (m, left of the way it is drawn), its height, and its direction there. */
export interface Spot { road: number; x: number; y: number; z: number; dx: number; dy: number; off: number; away: number }

/** The part of a wall, from 0 to 1 along it, that is within c metres of the line from a to b. */
function inside(w: Side, ax: number, ay: number, bx: number, by: number, c: number): [number, number] | null {
  const wx = w[2] - w[0], wy = w[3] - w[1]; if (Math.max(w[0], w[2]) < Math.min(ax, bx) - c || Math.min(w[0], w[2]) > Math.max(ax, bx) + c || Math.max(w[1], w[3]) < Math.min(ay, by) - c || Math.min(w[1], w[3]) > Math.max(ay, by) + c) return null;
  let p = Infinity, q = -Infinity; const l = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / l, uy = (by - ay) / l, add = (a: number, b: number) => { a = Math.max(0, a); b = Math.min(1, b); if (a < b) { p = Math.min(p, a); q = Math.max(q, b); } };
  for (const [x, y] of [[ax, ay], [bx, by]] as const) { const ex = w[0] - x, ey = w[1] - y, A = wx * wx + wy * wy || 1e-9, B = ex * wx + ey * wy, D = B * B - A * (ex * ex + ey * ey - c * c); if (D > 0) add((-B - Math.sqrt(D)) / A, (-B + Math.sqrt(D)) / A); }
  let lo = 0, hi = 1; for (const [s, d, a, b] of [[(w[0] - ax) * ux + (w[1] - ay) * uy, wx * ux + wy * uy, 0, l], [(w[1] - ay) * ux - (w[0] - ax) * uy, wy * ux - wx * uy, -c, c]] as const) { if (Math.abs(d) < 1e-9) { if (s < a || s > b) hi = -1; continue; } const g = (a - s) / d, h = (b - s) / d; lo = Math.max(lo, Math.min(g, h)); hi = Math.min(hi, Math.max(g, h)); }
  add(lo, hi); return p < q ? [p, q] : null;
}
/** The road centre lines by 64 m squares, to find the road at a point. */
export class Roads {
  readonly net: Net; private at = new Map<number, number[]>(); private owner: Int32Array;
  constructor(net: Net) {
    this.net = net; this.owner = new Int32Array(net.px.length).fill(-1);
    for (let e = 0; e < net.roads; e++) for (let k = net.first[e]!; k < net.first[e + 1]! - 1; k++) {
      this.owner[k] = e; const x0 = net.px[k]!, y0 = net.py[k]!, x1 = net.px[k + 1]!, y1 = net.py[k + 1]!;
      for (let q = Math.floor(Math.min(y0, y1) / CELL); q <= Math.floor(Math.max(y0, y1) / CELL); q++) for (let p = Math.floor(Math.min(x0, x1) / CELL); p <= Math.floor(Math.max(x0, x1) / CELL); p++) { const i = q * WIDE + p, l = this.at.get(i); if (l) l.push(k); else this.at.set(i, [k]); }
    }
  }
  /** Cut out the parts of walls that stand on a road at height z near a point. The map has some, and there the road wins: its outer edges stay solid. */
  clear(walls: Side[], x: number, y: number, z: number, r: number): Side[] {
    const n = this.net; let left = walls;
    if (left.length) this.each(x, y, r + 12, (k) => {
      const ax = n.px[k]!, ay = n.py[k]!, bx = n.px[k + 1]!, by = n.py[k + 1]!, c = n.half[this.owner[k]!]! * .72; if (Math.abs((n.pz[k]! + n.pz[k + 1]!) / 2 - z) > 2.5 + Math.abs(n.pz[k]! - n.pz[k + 1]!) / 2) return;
      let next: Side[] | null = null;
      left.forEach((w, i) => { const cut = inside(w, ax, ay, bx, by, c); if (!cut) { next?.push(w); return; } next ??= left.slice(0, i); const [p, q] = cut, dx = w[2] - w[0], dy = w[3] - w[1]; if (p > 0) next.push([w[0], w[1], w[0] + dx * p, w[1] + dy * p]); if (q < 1) next.push([w[0] + dx * q, w[1] + dy * q, w[2], w[3]]); });
      if (next) left = next;
    });
    return left;
  }
  /** What wheels at height z stand on. Where the map has a stair or a slab on a road, wheels stay on the road under it, if there is one. Outside a ground carriageway's edge, the roadside kerb steps up 13 cm. */
  floor(at: (x: number, y: number, z: number, up?: number) => { z: number; deck: boolean }, x: number, y: number, z: number): { z: number; deck: boolean } {
    const f = at(x, y, z);
    const s = this.nearest(x, y, 12, z);
    if (!f.deck) {
      if (s && this.net.cls[s.road] !== 2) {
        const half = this.net.half[s.road]!;
        if (s.away > half + 0.04 && s.away < half + 2.4 && Math.abs(s.z - f.z) < 0.8) {
          return { z: f.z + 0.13, deck: false };
        }
      }
      return f;
    }
    if (!s || s.away > this.net.half[s.road]! * .85 || Math.abs(s.z - z) > 1.5 || f.z < s.z + .35) return f;
    const low = at(x, y, s.z, .3); return Math.abs(low.z - s.z) < .6 ? low : f;
  }
  private each(x: number, y: number, r: number, f: (k: number) => void) {
    const seen = new Set<number>(); for (let q = Math.floor((y - r) / CELL); q <= Math.floor((y + r) / CELL); q++) for (let p = Math.floor((x - r) / CELL); p <= Math.floor((x + r) / CELL); p++) for (const k of this.at.get(q * WIDE + p) ?? []) if (!seen.has(k)) { seen.add(k); f(k); }
  }
  /** The nearest road within r metres; with a height, one at that level is preferred. */
  nearest(x: number, y: number, r: number, z?: number): Spot | null {
    const n = this.net; let best: Spot | null = null, least = Infinity;
    this.each(x, y, r, (k) => {
      const x0 = n.px[k]!, y0 = n.py[k]!, ex = n.px[k + 1]! - x0, ey = n.py[k + 1]! - y0, l = Math.hypot(ex, ey) || 1, dx = ex / l, dy = ey / l, u = Math.min(l, Math.max(0, (x - x0) * dx + (y - y0) * dy)), px = x0 + dx * u, py = y0 + dy * u, away = Math.hypot(x - px, y - py), pz = n.pz[k]! + (n.pz[k + 1]! - n.pz[k]!) * u / l;
      const cost = away + (z === undefined ? 0 : Math.abs(pz - z) * 4); if (away > r || cost >= least) return; least = cost; best = { road: this.owner[k]!, x: px, y: py, z: pz, dx, dy, away, off: -(x - px) * dy + (y - py) * dx };
    });
    return best;
  }
  /** Where to put a vehicle near a point: in the left lane, facing the way that lane goes, and as near to `yaw` as that allows. */
  lane(x: number, y: number, yaw: number, z?: number): { x: number; y: number; z: number; yaw: number } | null {
    let s: Spot | null = null; for (const r of [40, 150, 600, 2500, 9000]) if ((s = this.nearest(x, y, r, z))) break; if (!s) return null;
    const n = this.net, one = n.oneway[s.road], lanes = n.lanes[s.road]!, half = n.half[s.road]!, back = !one && s.dx * Math.sin(yaw) + s.dy * Math.cos(yaw) < 0 ? -1 : 1, w = half - (n.cls[s.road] === 2 && half > 4 ? .9 : .35), left = w - w / lanes, dx = s.dx * back, dy = s.dy * back;
    return { x: s.x - dy * left, y: s.y + dx * left, z: s.z, yaw: Math.atan2(dx, dy) };
  }
}
