/** Where one can stand inside a planned station, for the walker. One cannot leave the floors and flights, so whatever is neither is wall. */
import { footprint, HALF, inside, opening, type Flight, type Floor, type Plan } from './plan.ts';
import type { Pt } from './site.ts';

/** Radius of a body inside, the highest step, and the size of the squares floors are filed under. */
const BODY = .3, STEP = .6, BIN = 8;

export class Space {
  readonly plan: Plan; readonly ox: number; readonly oy: number;
  private bins = new Map<number, { floors: Floor[]; flights: Flight[] }>();
  private holes = new Map<number, Pt[][]>();
  constructor(plan: Plan) {
    this.plan = plan; [this.ox, this.oy] = plan.station.origin;
    for (const { z } of plan.floors) if (!this.holes.has(z)) this.holes.set(z, [...plan.flights.flatMap((f) => { const q = opening(f, z); return q ? [q] : []; }), ...plan.voids.flatMap((v) => (v.z === z ? [v.poly] : []))]);
    const file = <T>(poly: Pt[], item: T, list: 'floors' | 'flights') => {
      const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
      for (let i = Math.floor(Math.min(...xs) / BIN); i <= Math.floor(Math.max(...xs) / BIN); i++) for (let j = Math.floor(Math.min(...ys) / BIN); j <= Math.floor(Math.max(...ys) / BIN); j++) {
        let b = this.bins.get(i * 4096 + j); if (!b) this.bins.set(i * 4096 + j, b = { floors: [], flights: [] });
        (b[list] as T[]).push(item);
      }
    };
    for (const f of plan.floors) file(f.poly, f, 'floors');
    for (const f of plan.flights) file(footprint(f), f, 'flights');
  }
  /** Distance up a flight from its foot, and across it. */
  private on(f: Flight, x: number, y: number): [number, number] { const dx = x - f.a[0], dy = y - f.a[1]; return [dx * f.d[0] + dy * f.d[1], dy * f.d[0] - dx * f.d[1]]; }

  /** The surface at a plan point within a step of height z; NaN if there is none. `ramp` is the flight it is part of. */
  at(x: number, y: number, z: number): { z: number; ramp: Flight | null } {
    let best = NaN, ramp: Flight | null = null;
    const bin = this.bins.get(Math.floor(x / BIN) * 4096 + Math.floor(y / BIN));
    for (const f of bin?.floors ?? []) if (Math.abs(f.z - z) <= STEP && inside(f.poly, x, y) && !this.holes.get(f.z)!.some((h) => inside(h, x, y, -.01))) best = f.z;
    for (const f of bin?.flights ?? []) {
      const [s, t] = this.on(f, x, y); if (s < -1e-6 || s > f.len + 1e-6 || Math.abs(t) > f.w / 2) continue;
      const h = f.z0 + (f.z1 - f.z0) * Math.max(0, Math.min(f.len, s)) / f.len;
      if (Math.abs(h - z) <= STEP && (Number.isNaN(best) || Math.abs(h - z) < Math.abs(best - z))) { best = h; ramp = f; }
    }
    // the landing at the head of a way out, flush with the street
    if (Number.isNaN(best)) for (const e of this.plan.ways) if (Math.abs(e.g - z) <= STEP) { const [s, t] = this.from(e, x, y); if (Math.abs(t) < HALF && s > 0 && s < 2) best = e.g; }
    return { z: best, ramp };
  }
  /** Distance past the head of a way out, and across it. */
  private from(e: { head: Pt; d: Pt }, x: number, y: number): [number, number] { const dx = x - e.head[0], dy = y - e.head[1]; return [dx * e.d[0] + dy * e.d[1], dy * e.d[0] - dx * e.d[1]]; }
  private solid(x: number, y: number, z: number): boolean {
    return this.plan.blocks.some((b) => {
      if (Math.abs(b.z - z) >= 1.5) return false;
      const c = Math.cos(b.h), s = Math.sin(b.h), dx = x - b.c[0], dy = y - b.c[1];
      return Math.abs(dx * c + dy * s) < b.l / 2 + BODY && Math.abs(dy * c - dx * s) < b.w / 2 + BODY;
    });
  }
  private street(x: number, y: number, z: number): boolean { return this.plan.ways.some((e) => { if (Math.abs(e.g - z) >= STEP) return false; const [s, t] = this.from(e, x, y); return Math.abs(t) < HALF + 1 && s > -1; }); }
  /** May a body stand at this point of the surface at height z? */
  private fits(x: number, y: number, z: number): boolean {
    if (this.solid(x, y, z)) return false;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, p = x + Math.cos(a) * BODY, q = y + Math.sin(a) * BODY; if (Number.isNaN(this.at(p, q, z).z) && !this.street(p, q, z)) return false; }
    return true;
  }
  /** One short step in plan coordinates: the height at the end, or NaN. Flights are entered and left only by their ends. */
  private step(ax: number, ay: number, bx: number, by: number, z: number, was: { ramp: Flight | null }): { z: number; ramp: Flight | null } {
    const s = this.at(bx, by, z), no = { z: NaN, ramp: null };
    if (Number.isNaN(s.z)) return s;
    if (was.ramp !== s.ramp) for (const [r, x, y] of [[was.ramp, bx, by], [s.ramp, ax, ay]] as const) if (r) { const [q] = this.on(r, x, y); if (Math.min(q, r.len - q) > .05) return no; }
    return this.fits(bx, by, s.z) ? s : no;
  }

  /** Is someone with feet at z below the street, inside the station? */
  under(x: number, y: number, z: number): boolean {
    const s = this.at(x - this.ox, y - this.oy, z); if (Number.isNaN(s.z)) return false;
    return s.z < (s.ramp && s.ramp.exit >= 0 ? s.ramp.z1 : Math.min(...this.plan.ways.map((q) => q.g))) - .6;
  }
  /** Walk in a straight line with feet at z. The height at the end; NaN if the station forbids it; undefined if it is the street's business. */
  tread(ax: number, ay: number, bx: number, by: number, z: number): number | undefined {
    ax -= this.ox; ay -= this.oy; bx -= this.ox; by -= this.oy;
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / .12) || 1;
    let was = this.at(ax, ay, z), x = ax, y = ay, within = false;
    for (let i = 1; i <= n; i++) {
      const p = ax + (bx - ax) * i / n, q = ay + (by - ay) * i / n;
      let s = this.step(x, y, p, q, z, was);
      if (Number.isNaN(s.z)) {
        if (!Number.isNaN(this.at(p, q, z).z) || (!Number.isNaN(was.z) && !this.street(x, y, z)) || (within && !this.street(p, q, z))) return NaN;
      } else { z = s.z; within = true; }
      was = s; x = p; y = q;
    }
    return Number.isNaN(was.z) ? undefined : z;
  }
  floor(x: number, y: number, z: number): number { return this.at(x - this.ox, y - this.oy, z).z; }
  /** The street landing of a way out, `d` metres past its head, in map metres. */
  doorstep(x: number, y: number, d = 3): [number, number] {
    const e = [...this.plan.ways].sort((a, b) => Math.hypot(a.head[0] + this.ox - x, a.head[1] + this.oy - y) - Math.hypot(b.head[0] + this.ox - x, b.head[1] + this.oy - y))[0]!;
    return [this.ox + e.head[0] + e.d[0] * d, this.oy + e.head[1] + e.d[1] * d];
  }
  /** Walls at street level round each way down, open at the head: x0, y0, x1, y1. */
  walls(z: number): [number, number, number, number][] {
    const out: [number, number, number, number][] = [];
    for (const e of this.plan.ways) {
      if (Math.abs(z - e.g) > 2) continue;
      const P = (p: Pt, s: number, on = 0): Pt => [this.ox + p[0] + e.d[0] * on - e.d[1] * s * (HALF + .15), this.oy + p[1] + e.d[1] * on + e.d[0] * s * (HALF + .15)];
      for (const s of [-1, 1]) out.push([...P(e.foot, s), ...P(e.head, s, 1.5)]);
      out.push([...P(e.foot, -1), ...P(e.foot, 1)]);
    }
    return out;
  }
  /** A click that looks along a flight of stairs or an escalator means: go to its other end. The points to walk by, or null for an ordinary
   * click. A click ray meets the ground short of anything below it, so without this a walker stops part way down, with no way on by tap. */
  along(x: number, y: number, z: number, eye: readonly number[], dir: readonly number[]): [number, number][] | null {
    x -= this.ox; y -= this.oy; const ex = eye[0]! - this.ox, ey = eye[1]! - this.oy;
    const map = (f: Flight, s: number, t = 0): [number, number] => [this.ox + f.a[0] + f.d[0] * s - f.d[1] * t, this.oy + f.a[1] + f.d[1] * s + f.d[0] * t];
    const on = this.at(x, y, z).ramp;
    if (on) return [map(on, dir[0]! * on.d[0] + dir[1]! * on.d[1] > 0 ? on.len + 1.5 : -1.5)];
    for (let t = .3; t < 40; t += .25) {
      const p = ex + dir[0]! * t, q = ey + dir[1]! * t, h = eye[2]! + dir[2]! * t;
      for (const f of this.plan.flights) {
        const [s, across] = this.on(f, p, q); if (Math.abs(across) > f.w / 2 || s < 0 || s > f.len) continue;
        const height = f.z0 + (f.z1 - f.z0) * s / f.len; if (h > height + .3 || h < height - 1.5) continue;
        // from whichever end is on the walker's floor
        const low = Math.abs(z - f.z0) < 1; if (Math.abs(z - (low ? f.z0 : f.z1)) > 1) continue;
        const [s0, t0] = this.on(f, x, y), past = low ? -s0 : s0 - f.len;
        if (past < -12 || Math.hypot(s0 - (low ? 0 : f.len), t0) > 30) continue;
        const via: [number, number][] = [], o = low ? -1 : 1, end = low ? 0 : f.len;
        // from beside the stairs, come round to their open end first
        if (past < 1.8 && Math.abs(t0) > f.w / 2 - BODY) via.push(map(f, end + o * 2.5, Math.sign(t0) * Math.max(Math.abs(t0), f.w / 2 + 1)));
        via.push(map(f, end + o * (f.exit >= 0 && !low ? 1.8 : .8)), map(f, low ? f.len + 1.5 : -1.5));
        return via;
      }
    }
    return null;
  }
  /** Where a ray first meets a floor or flight below the eye: a spot to walk to. */
  hit(eye: readonly number[], dir: readonly number[], far = 60): [number, number, number] | null {
    let px = eye[0]! - this.ox, py = eye[1]! - this.oy, pz = eye[2]!;
    for (let t = .3; t < far; t += .3) {
      const x = eye[0]! + dir[0]! * t - this.ox, y = eye[1]! + dir[1]! * t - this.oy, z = eye[2]! + dir[2]! * t, s = this.at(x, y, z).z;
      if (!Number.isNaN(s) && z <= s && pz > s) return [x + this.ox, y + this.oy, s];
      if (Number.isNaN(this.at(x, y, z - STEP).z) && Number.isNaN(this.at(x, y, z - 2 * STEP).z) && !this.plan.floors.some((f) => z > f.z - .1 && z < f.z + f.ceil && inside(f.poly, x, y)) && !Number.isNaN(this.at(px, py, pz - 1.7).z)) break;   // a wall
      px = x; py = y; pz = z;
    }
    return null;
  }

  /** Every spot that can be walked to from a map point with feet at z, on a lattice along the first platforms, with the way back to the start.
   * Stops at the first spot `want` accepts. For tests and for finding a way. */
  reach(x: number, y: number, z: number, want?: (x: number, y: number, z: number) => boolean, pitch = .5) {
    x -= this.ox; y -= this.oy;
    const h = this.plan.station.groups[0]!.h, c = Math.cos(h) * pitch, s = Math.sin(h) * pitch;
    type Node = { i: number; j: number; x: number; y: number; z: number; ramp: Flight | null; back: Node | null };
    const start: Node = { i: 0, j: 0, x, y, z, ramp: this.at(x, y, z).ramp, back: null }, seen = new Set<string>(['0:0:' + Math.round(z)]), all = [start];
    for (let n = 0; n < all.length && all.length < 400_000; n++) {
      const a = all[n]!;
      if (want?.(a.x + this.ox, a.y + this.oy, a.z)) return { all, found: a };
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const i = a.i + di, j = a.j + dj, bx = x + i * c - j * s, by = y + i * s + j * c;
        // two samples to a step, so nothing thin is stepped over
        const mx = (a.x + bx) / 2, my = (a.y + by) / 2, m = this.step(a.x, a.y, mx, my, a.z, a); if (Number.isNaN(m.z)) continue;
        const b = this.step(mx, my, bx, by, m.z, m); if (Number.isNaN(b.z)) continue;
        const key = i + ':' + j + ':' + Math.round(b.z); if (seen.has(key)) continue;
        seen.add(key); all.push({ i, j, x: bx, y: by, z: b.z, ramp: b.ramp, back: a });
      }
    }
    return { all, found: null };
  }
  /** Map points to walk by, straight from one to the next, to a spot that `want` accepts. Null if there is no way. */
  route(x: number, y: number, z: number, want: (x: number, y: number, z: number) => boolean): [number, number][] | null {
    let node = this.reach(x, y, z, want).found; if (!node) return null;
    const out: [number, number][] = [];
    // only the goal and the corners
    for (let next: typeof node | null = null; node.back; next = node, node = node.back) if (!next || next.i - node.i !== node.i - node.back.i || next.j - node.j !== node.j - node.back.j) out.push([node.x + this.ox, node.y + this.oy]);
    return out.reverse();
  }
}
