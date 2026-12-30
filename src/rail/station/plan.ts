/** Where one can stand inside a station, worked out from its data: floors on a half-metre grid and sloping flights. One cannot leave them, so
 * whatever is not floor is wall, and the same grid says where walls are drawn. Pure geometry, no drawing. */
import { levelZ, toLocal, toWorld, type Rect, type Site } from './site.ts';

export const CELL = .5;
/** Radius of a body inside; the highest step; metres of flight for each metre climbed to the street; half width of a way out. */
const BODY = .3, STEP = .6, RUN = 1.75, HALF = 2;
const U0 = -150, V0 = -40, NU = 600, NV = 160;

export interface Ramp { from: number; to: number; z0: number; z1: number; v0: number; v1: number; kind: 'stair' | 'escalator'; exit: number }
/** A way out as built: where its foot and head are along u, its middle across, and the street there. */
export interface Exit { code: string; to: string; out: 1 | -1; v: number; foot: number; head: number; g: number }

export class Plan {
  readonly site: Site; readonly exits: Exit[] = []; readonly ramps: Ramp[] = [];
  /** One grid per level: 1 where there is floor. */
  readonly grid: Uint8Array[];
  /** `points` are the LTA exits: code, x, y. `ground` gives the street height there. */
  constructor(site: Site, points: readonly (readonly [string, number, number, ...unknown[]])[], ground: (x: number, y: number) => number) {
    this.site = site;
    const passages: Rect[] = [];
    for (const w of site.ways) {
      const p = points.find((q) => q[0] === w.code); if (!p) continue;
      // to the grid, so that floor and flight meet without a gap
      const snap = (q: number) => Math.round(q / CELL) * CELL, [pu, pv] = toLocal(site, p[1], p[2]), u = snap(pu), v = snap(pv), g = ground(p[1], p[2]) + .05, b1 = site.levels[0]!.z, foot = snap(u - w.out * (g - b1) * RUN);
      this.ramps.push({ from: foot, to: u, z0: b1, z1: g, v0: v - HALF, v1: v + HALF, kind: 'escalator', exit: this.exits.length });
      this.exits.push({ code: w.code, to: w.to, out: w.out, v, foot, head: u, g });
      passages.push([Math.min(w.start, foot), Math.max(w.start, foot), v - HALF, v + HALF]);
      // and across to the middle of the concourse, for a way out that lies well off to one side of it
      const inner = w.out > 0 ? Math.min(w.start, foot) : Math.max(w.start, foot);
      passages.push([Math.min(inner, inner - w.out * 4), Math.max(inner, inner - w.out * 4), Math.min(v - HALF, 0), Math.max(v + HALF, 0)]);
    }
    for (const f of site.flights) this.ramps.push({ from: f.from, to: f.to, z0: levelZ(site, f.lo), z1: levelZ(site, f.hi), v0: f.v[0], v1: f.v[1], kind: f.kind, exit: -1 });
    this.grid = site.levels.map((l, k) => {
      const g = new Uint8Array(NU * NV), paint = (r: Rect, on: number, round?: (u: number, v: number) => boolean) => {
        for (let i = Math.max(0, Math.floor((r[0] - U0) / CELL)); i < Math.min(NU, Math.ceil((r[1] - U0) / CELL)); i++) for (let j = Math.max(0, Math.floor((r[2] - V0) / CELL)); j < Math.min(NV, Math.ceil((r[3] - V0) / CELL)); j++) {
          const u = U0 + (i + .5) * CELL, v = V0 + (j + .5) * CELL; if (u > r[0] && u < r[1] && v > r[2] && v < r[3] && (!round || round(u, v))) g[i * NV + j] = on;
        }
      };
      for (const f of site.floors[l.id] ?? []) Array.isArray(f) ? paint(f, 1) : paint([f.c[0] - f.r, f.c[0] + f.r, f.c[1] - f.r, f.c[1] + f.r], 1, (u, v) => Math.hypot(u - f.c[0], v - f.c[1]) < f.r);
      if (k === 0) for (const r of passages) paint(r, 1);
      for (const r of site.voids[l.id] ?? []) paint(r, 0);
      // a flight takes the floor it rises from and the opening it comes up through
      for (const r of this.ramps) if (r.z0 === l.z || r.z1 === l.z) paint([Math.min(r.from, r.to), Math.max(r.from, r.to), r.v0, r.v1], 0);
      return g;
    });
  }

  local(x: number, y: number): [number, number] { return toLocal(this.site, x, y); }
  cell(level: number, u: number, v: number): boolean { const i = Math.floor((u - U0) / CELL), j = Math.floor((v - V0) / CELL); return i >= 0 && j >= 0 && i < NU && j < NV && this.grid[level]![i * NV + j] === 1; }
  /** The floor cells of a level, merged into rectangles. `keep` leaves cells out. */
  rects(level: number, keep?: (u: number, v: number) => boolean): Rect[] {
    const g = this.grid[level]!, out: Rect[] = [], open = new Map<string, Rect>();
    for (let i = 0; i <= NU; i++) {
      const runs = new Set<string>();
      for (let j = 0; i < NU && j < NV; j++) {
        const on = (q: number) => q < NV && g[i * NV + q] === 1 && (!keep || keep(U0 + (i + .5) * CELL, V0 + (q + .5) * CELL));
        if (!on(j)) continue; const a = j; while (on(j + 1)) j++;
        const key = a + ':' + j; runs.add(key); const r = open.get(key);
        if (r) r[1] += CELL; else open.set(key, [U0 + i * CELL, U0 + (i + 1) * CELL, V0 + a * CELL, V0 + (j + 1) * CELL]);
      }
      for (const [k, r] of open) if (!runs.has(k)) { out.push(r); open.delete(k); }
    }
    return out;
  }
  /** Where floor ends, as straight runs: `a` to `b` along u (or v), lying at `at` across, facing into the floor from side `face`. A flight's two ends are open. */
  edges(level: number): { alongU: boolean; at: number; a: number; b: number; face: 1 | -1 }[] {
    const out: { alongU: boolean; at: number; a: number; b: number; face: 1 | -1 }[] = [], z = this.site.levels[level]!.z;
    const landing = (u: number, v: number) => this.ramps.some((r) => v > r.v0 && v < r.v1 && ((r.z0 === z && Math.abs(u - r.from) < CELL && (u - r.from) * (r.to - r.from) > 0) || (r.z1 === z && Math.abs(u - r.to) < CELL && (u - r.to) * (r.from - r.to) > 0)));
    for (const alongU of [true, false]) for (const face of [1, -1] as const) {
      const na = alongU ? NV : NU, nl = alongU ? NU : NV, has = (p: number, q: number) => p >= 0 && q >= 0 && p < nl && q < na && this.grid[level]![alongU ? p * NV + q : q * NV + p] === 1;
      for (let q = 0; q < na; q++) {
        let start = -1;
        for (let p = 0; p <= nl; p++) {
          const at = (alongU ? V0 : U0) + (face > 0 ? q : q + 1) * CELL, mid = (alongU ? U0 : V0) + (p + .5) * CELL;
          const on = has(p, q) && !has(p, q - face) && !(!alongU && landing(at - face * CELL / 2, mid));
          if (on && start < 0) start = p;
          if (!on && start >= 0) { const o = alongU ? U0 : V0; out.push({ alongU, at, a: o + start * CELL, b: o + p * CELL, face }); start = -1; }
        }
      }
    }
    return out;
  }

  /** The station surface at a point in its own frame, within a step of height z; NaN if there is none. `ramp` is the flight it is part of. */
  at(u: number, v: number, z: number): { z: number; ramp: Ramp | null } {
    let best = NaN, ramp: Ramp | null = null;
    for (let k = 0; k < this.site.levels.length; k++) { const h = this.site.levels[k]!.z; if (Math.abs(h - z) <= STEP && this.cell(k, u, v)) best = h; }
    for (const r of this.ramps) {
      if (v < r.v0 || v > r.v1 || (u - r.from) * (u - r.to) > 0) continue;
      const h = r.z0 + (r.z1 - r.z0) * (u - r.from) / (r.to - r.from);
      if (Math.abs(h - z) <= STEP && (Number.isNaN(best) || Math.abs(h - z) < Math.abs(best - z))) { best = h; ramp = r; }
    }
    // the landing at the head of a way out, flush with the street
    if (Number.isNaN(best)) for (const e of this.exits) if (Math.abs(v - e.v) < HALF && (u - e.head) * e.out > 0 && (u - e.head) * e.out < 2 && Math.abs(e.g - z) <= STEP) best = e.g;
    return { z: best, ramp };
  }
  private solid(u: number, v: number, z: number): boolean {
    return this.site.blocks.some((b) => Math.abs(levelZ(this.site, b.level) - z) < 1.5 && u > b.rect[0] - BODY && u < b.rect[1] + BODY && v > b.rect[2] - BODY && v < b.rect[3] + BODY);
  }
  private street(u: number, v: number, z: number): boolean { return this.exits.some((e) => Math.abs(e.g - z) < STEP && Math.abs(v - e.v) < HALF + 1 && (u - e.head) * e.out > -1); }
  /** May a body stand at this point of the surface at height z? */
  private fits(u: number, v: number, z: number): boolean {
    if (this.solid(u, v, z)) return false;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, p = u + Math.cos(a) * BODY, q = v + Math.sin(a) * BODY; if (Number.isNaN(this.at(p, q, z).z) && !this.street(p, q, z)) return false; }
    return true;
  }
  /** Is someone with feet at z below the street, inside the station? */
  under(x: number, y: number, z: number): boolean {
    const [u, v] = toLocal(this.site, x, y), s = this.at(u, v, z).z; if (Number.isNaN(s)) return false;
    const e = this.ramps.find((r) => r.exit >= 0 && v >= r.v0 && v <= r.v1 && (u - r.from) * (u - r.to) <= 0);
    return s < (e ? e.z1 : Math.min(...this.exits.map((q) => q.g))) - .6;
  }
  /** Walk in a straight line with feet at z. The height at the end; NaN if the station forbids it; undefined if it is the street's business. */
  tread(ax: number, ay: number, bx: number, by: number, z: number): number | undefined {
    const [au, av] = toLocal(this.site, ax, ay), [bu, bv] = toLocal(this.site, bx, by), n = Math.ceil(Math.hypot(bu - au, bv - av) / .12) || 1;
    let was = this.at(au, av, z), u = au, v = av, inside = false;
    for (let i = 1; i <= n; i++) {
      const p = au + (bu - au) * i / n, q = av + (bv - av) * i / n, s = this.at(p, q, z);
      if (Number.isNaN(s.z)) { if (!Number.isNaN(was.z) && !this.street(u, v, z)) return NaN; if (inside && !this.street(p, q, z)) return NaN; }
      else {
        // flights are entered and left only by their ends
        for (const r of [was.ramp, s.ramp]) if (r && was.ramp !== s.ramp && !(r === s.ramp ? (u - r.from) * (u - r.to) >= -.1 : (p - r.from) * (p - r.to) >= -.1)) return NaN;
        if (!this.fits(p, q, s.z)) return NaN;
        z = s.z; inside = true;
      }
      was = s; u = p; v = q;
    }
    return Number.isNaN(was.z) ? undefined : z;
  }
  /** The street landing of the way out nearest a point. */
  doorstep(x: number, y: number): [number, number] { const [u, v] = toLocal(this.site, x, y), e = [...this.exits].sort((a, b) => Math.hypot(a.head - u, a.v - v) - Math.hypot(b.head - u, b.v - v))[0]!; return toWorld(this.site, e.head + e.out * 3, e.v); }
  floor(x: number, y: number, z: number): number { const [u, v] = toLocal(this.site, x, y); return this.at(u, v, z).z; }
  /** Walls at street level round each way down, open at the head: x0, y0, x1, y1. */
  walls(z: number): [number, number, number, number][] {
    const out: [number, number, number, number][] = [];
    for (const e of this.exits) {
      if (Math.abs(z - e.g) > 2) continue;
      const P = (u: number, s: number) => toWorld(this.site, u, e.v + s * (HALF + .15));
      for (const s of [-1, 1]) out.push([...P(e.foot, s), ...P(e.head + e.out * 1.5, s)]);
      out.push([...P(e.foot, -1), ...P(e.foot, 1)]);
    }
    return out;
  }
  /** A click that looks along a flight of stairs or an escalator means: go to its other end. The points to walk by, or null for an ordinary
   * click. A click ray meets the ground short of anything below it, so without this a walker stops part way down, with no way on by tap. */
  along(x: number, y: number, z: number, eye: readonly number[], dir: readonly number[]): [number, number][] | null {
    const [u, v] = toLocal(this.site, x, y), [eu, ev] = toLocal(this.site, eye[0]!, eye[1]!), [au, av] = toLocal(this.site, eye[0]! + dir[0]!, eye[1]! + dir[1]!), du = au - eu, dv = av - ev;
    const on = this.at(u, v, z).ramp;
    if (on) return [this.beyond(on, du * (on.to - on.from) > 0 ? on.to : on.from)];
    for (let t = .3; t < 40; t += .25) {
      const p = eu + du * t, q = ev + dv * t, h = eye[2]! + dir[2]! * t;
      for (const r of this.ramps) {
        if (q < r.v0 || q > r.v1 || (p - r.from) * (p - r.to) > 0) continue;
        const s = r.z0 + (r.z1 - r.z0) * (p - r.from) / (r.to - r.from); if (h > s + .3 || h < s - 1.5) continue;
        // from whichever end is on the walker's floor
        const [end, other] = Math.abs(z - r.z0) < 1 ? [r.from, r.to] : [r.to, r.from], endZ = end === r.from ? r.z0 : r.z1, o = Math.sign(end - other), mid = (r.v0 + r.v1) / 2;
        if (Math.abs(z - endZ) > 1 || (u - end) * o < -12 || Math.hypot(u - end, v - mid) > 30) continue;
        const via: [number, number][] = [];
        // from beside the stairs, come round to their open end first
        if ((u - end) * o < 1.8 && Math.abs(v - mid) > HALF - BODY) via.push(toWorld(this.site, end + o * 2.5, v < mid ? Math.min(v, r.v0 - 1) : Math.max(v, r.v1 + 1)));
        via.push(toWorld(this.site, end + o * (r.exit >= 0 && end === r.to ? 1.8 : .8), mid), this.beyond(r, other));
        return via;
      }
    }
    return null;
  }
  /** Just past one end of a flight. */
  private beyond(r: Ramp, end: number): [number, number] { return toWorld(this.site, end + Math.sign(end - (end === r.to ? r.from : r.to)) * 1.5, (r.v0 + r.v1) / 2); }
  /** Where a ray first meets a floor or flight below the eye: a spot to walk to. */
  hit(eye: readonly number[], dir: readonly number[], far = 60): [number, number, number] | null {
    let [pu, pv] = toLocal(this.site, eye[0]!, eye[1]!), pz = eye[2]!;
    for (let t = .3; t < far; t += .3) {
      const x = eye[0]! + dir[0]! * t, y = eye[1]! + dir[1]! * t, z = eye[2]! + dir[2]! * t, [u, v] = toLocal(this.site, x, y), s = this.at(u, v, z).z;
      if (!Number.isNaN(s) && z <= s && pz > s) return [x, y, s];
      if (Number.isNaN(this.at(u, v, z - STEP).z) && Number.isNaN(this.at(u, v, z - 2 * STEP).z) && !this.site.levels.some((_, k) => this.cell(k, u, v)) && !Number.isNaN(this.at(pu, pv, pz - 1.7).z)) break;   // a wall
      pu = u; pv = v; pz = z;
    }
    return null;
  }
}
