import type { Side } from './car.ts';
import type { Net } from './traffic.ts';

const CELL = 64, WIDE = 1024;
/** A place on a road: which one, how far along and off its middle (m, left of the way it is drawn), its height, and its direction there. */
export interface Spot { road: number; x: number; y: number; z: number; dx: number; dy: number; off: number; away: number }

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
  /** Pieces of centre line within r metres and `tall` metres of height. */
  near(x: number, y: number, z: number, r: number, tall = 3): Side[] {
    const out: Side[] = [], n = this.net; this.each(x, y, r, (k) => { if (Math.abs((n.pz[k]! + n.pz[k + 1]!) / 2 - z) < tall) out.push([n.px[k]!, n.py[k]!, n.px[k + 1]!, n.py[k + 1]!]); }); return out;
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
    const n = this.net, one = n.oneway[s.road], lanes = n.lanes[s.road]!, half = n.half[s.road]!, back = !one && s.dx * Math.sin(yaw) + s.dy * Math.cos(yaw) < 0 ? -1 : 1, left = half - half / lanes, dx = s.dx * back, dy = s.dy * back;
    return { x: s.x - dy * left, y: s.y + dx * left, z: s.z, yaw: Math.atan2(dx, dy) };
  }
}
