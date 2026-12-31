/** Where one can stand inside a station, worked out from its data: floors on a half-metre grid and sloping flights. One cannot leave them, so
 * whatever is not floor is wall, and the same grid says where walls are drawn. Pure geometry, no drawing.
 * Floors may be rectangles, discs or arbitrary polygons; passages and flights may run at any angle. */
import { levelZ, toLocal, toWorld, type Rect, type Shape, type Site } from './site.ts';

export const CELL = .5;
/** Radius of a body inside; the highest step; metres of flight for each metre climbed to the street; half width of a way out. */
const BODY = .3, STEP = .6, RUN = 1.75, HALF = 2;

export interface Ramp {
  /** Legacy along-u fields (Bayfront and straight flights). */ from: number; to: number; v0: number; v1: number;
  /** Segment in the site frame: foot a at z0, head b at z1, half width hw. */
  ax: number; ay: number; bx: number; by: number; hw: number;
  z0: number; z1: number; kind: 'stair' | 'escalator'; exit: number;
}
/** A way out as built: where its foot and head are, its middle across, and the street there. */
export interface Exit { code: string; to: string; out: 1 | -1; v: number; foot: number; head: number; g: number;
  headUV: [number, number]; footUV: [number, number]; dir: [number, number] }

const distSeg = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};
const inPoly = (poly: [number, number][], u: number, v: number) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
    if ((yi > v) !== (yj > v) && u < (xj - xi) * (v - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

export class Plan {
  readonly site: Site; readonly exits: Exit[] = []; readonly ramps: Ramp[] = [];
  /** One grid per level: 1 where there is floor. */
  readonly grid: Uint8Array[];
  /** Grid origin and size in the site frame. */
  readonly U0: number; readonly V0: number; readonly NU: number; readonly NV: number;

  /** `points` are the LTA exits: code, x, y. `ground` gives the street height there. */
  constructor(site: Site, points: readonly (readonly [string, number, number, ...unknown[]])[], ground: (x: number, y: number) => number) {
    this.site = site;
    const snaps = (q: number) => Math.round(q / CELL) * CELL;
    const wayPassages: { a: [number, number]; b: [number, number] }[] = [];
    const oldPassages: Rect[] = [];

    // --- ways out: head at the mapped exit, a flight up to the street, and a passage to the concourse
    for (const w of site.ways) {
      const p = points.find((q) => q[0] === w.code); if (!p) continue;
      const [pu, pv] = toLocal(site, p[1], p[2]);
      const g = ground(p[1], p[2]) + .05, b1 = site.levels[0]!.z;
      if (w.startUV && w.dir) {
        const u = snaps(pu), v = snaps(pv), dl = Math.hypot(w.dir[0], w.dir[1]) || 1, dir: [number, number] = [w.dir[0] / dl, w.dir[1] / dl];
        const run = Math.max(2, Math.abs(g - b1) * RUN), foot: [number, number] = [snaps(u - dir[0] * run), snaps(v - dir[1] * run)];
        this.ramps.push({ from: foot[0], to: u, v0: v - HALF, v1: v + HALF, ax: foot[0], ay: foot[1], bx: u, by: v, hw: HALF, z0: b1, z1: g, kind: w.kind ?? 'escalator', exit: this.exits.length });
        this.exits.push({ code: w.code, to: w.to, out: w.out, v, foot: foot[0], head: u, g, headUV: [u, v], footUV: foot, dir });
        if (w.path && w.path.length > 1) {
          for (let i = 0; i + 1 < w.path.length; i++) wayPassages.push({ a: w.path[i]!, b: w.path[i + 1]! });
          const last = w.path[w.path.length - 1]!;
          if (Math.hypot(last[0] - foot[0], last[1] - foot[1]) > .2) wayPassages.push({ a: last, b: foot });
        } else {
          wayPassages.push({ a: w.startUV, b: foot });
        }
      } else {
        // Bayfront's straight along-u ways, unchanged.
        const snap = snaps, u = snap(pu), v = snap(pv), foot = snap(u - w.out * Math.abs(g - b1) * RUN);
        this.ramps.push({ from: foot, to: u, v0: v - HALF, v1: v + HALF, ax: foot, ay: v, bx: u, by: v, hw: HALF, z0: b1, z1: g, kind: 'escalator', exit: this.exits.length });
        this.exits.push({ code: w.code, to: w.to, out: w.out, v, foot, head: u, g, headUV: [u, v], footUV: [foot, v], dir: [w.out, 0] });
        oldPassages.push([Math.min(w.start, foot), Math.max(w.start, foot), v - HALF, v + HALF]);
        const inner = w.out > 0 ? Math.min(w.start, foot) : Math.max(w.start, foot);
        oldPassages.push([Math.min(inner, inner - w.out * 4), Math.max(inner, inner - w.out * 4), Math.min(v - HALF, 0), Math.max(v + HALF, 0)]);
      }
    }
    for (const f of site.flights) {
      const z0 = levelZ(site, f.lo), z1 = levelZ(site, f.hi);
      if (f.a && f.b) {
        const hw = f.hw ?? Math.abs(f.v[1] - f.v[0]) / 2;
        this.ramps.push({ from: f.from, to: f.to, v0: f.v[0], v1: f.v[1], ax: f.a[0], ay: f.a[1], bx: f.b[0], by: f.b[1], hw, z0, z1, kind: f.kind, exit: -1 });
      } else {
        const mid = (f.v[0] + f.v[1]) / 2;
        this.ramps.push({ from: f.from, to: f.to, v0: f.v[0], v1: f.v[1], ax: f.from, ay: mid, bx: f.to, by: mid, hw: (f.v[1] - f.v[0]) / 2, z0, z1, kind: f.kind, exit: -1 });
      }
    }

    // --- bounds of everything that can be floor or flight, with a margin
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    const grow = (u: number, v: number) => { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); };
    for (const fs of Object.values(site.floors)) for (const f of fs) {
      if (Array.isArray(f)) { grow(f[0], f[2]); grow(f[1], f[3]); }
      else if ('poly' in f) for (const q of f.poly) grow(q[0], q[1]);
      else { grow(f.c[0] - f.r, f.c[1] - f.r); grow(f.c[0] + f.r, f.c[1] + f.r); }
    }
    for (const r of this.ramps) {
      grow(r.ax - r.hw, r.ay - r.hw); grow(r.ax + r.hw, r.ay + r.hw); grow(r.bx - r.hw, r.by - r.hw); grow(r.bx + r.hw, r.by + r.hw);
      for (const e of [0, .5, 1]) grow(r.ax + (r.bx - r.ax) * e, r.ay + (r.by - r.ay) * e);
    }
    for (const e of this.exits) { grow(e.headUV[0] + e.dir[0] * 4 + 3, e.headUV[1] + e.dir[1] * 4 + 3); grow(e.headUV[0] - 3, e.headUV[1] - 3); }
    for (const q of wayPassages) { grow(q.a[0], q.a[1]); grow(q.b[0], q.b[1]); }
    if (!Number.isFinite(u0)) { u0 = -20; u1 = 20; v0 = -20; v1 = 20; }
    const pad = 3;
    this.U0 = Math.floor((u0 - pad) / CELL) * CELL; this.V0 = Math.floor((v0 - pad) / CELL) * CELL;
    this.NU = Math.max(1, Math.ceil((u1 + pad - this.U0) / CELL)); this.NV = Math.max(1, Math.ceil((v1 + pad - this.V0) / CELL));

    const paintShape = (g: Uint8Array, f: Shape, on: number) => {
      let b: [number, number, number, number];
      if (Array.isArray(f)) b = f;
      else if ('poly' in f) { let a0 = Infinity, a1 = -Infinity, c0 = Infinity, c1 = -Infinity; for (const q of f.poly) { a0 = Math.min(a0, q[0]); a1 = Math.max(a1, q[0]); c0 = Math.min(c0, q[1]); c1 = Math.max(c1, q[1]); } b = [a0, a1, c0, c1]; }
      else b = [f.c[0] - f.r, f.c[0] + f.r, f.c[1] - f.r, f.c[1] + f.r];
      const i0 = Math.max(0, Math.floor((b[0] - this.U0) / CELL)), i1 = Math.min(this.NU, Math.ceil((b[1] - this.U0) / CELL));
      const j0 = Math.max(0, Math.floor((b[2] - this.V0) / CELL)), j1 = Math.min(this.NV, Math.ceil((b[3] - this.V0) / CELL));
      for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
        const u = this.U0 + (i + .5) * CELL, v = this.V0 + (j + .5) * CELL;
        let inside: boolean;
        if (Array.isArray(f)) inside = u > f[0] && u < f[1] && v > f[2] && v < f[3];
        else if ('poly' in f) inside = inPoly(f.poly, u, v);
        else inside = Math.hypot(u - f.c[0], v - f.c[1]) < f.r;
        if (inside) g[i * this.NV + j] = on;
      }
    };
    const paintSeg = (g: Uint8Array, a: [number, number], b: [number, number], hw: number, on: number) => {
      const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - hw - this.U0) / CELL)), i1 = Math.min(this.NU, Math.ceil((Math.max(a[0], b[0]) + hw - this.U0) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - hw - this.V0) / CELL)), j1 = Math.min(this.NV, Math.ceil((Math.max(a[1], b[1]) + hw - this.V0) / CELL));
      for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
        const u = this.U0 + (i + .5) * CELL, v = this.V0 + (j + .5) * CELL;
        if (distSeg(u, v, a[0], a[1], b[0], b[1]) <= hw) g[i * this.NV + j] = on;
      }
    };

    const paintBoxSeg = (g: Uint8Array, a: [number, number], b: [number, number], hw: number, on: number) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, dl = Math.sqrt(l2);
      const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - hw - this.U0) / CELL)), i1 = Math.min(this.NU, Math.ceil((Math.max(a[0], b[0]) + hw - this.U0) / CELL));
      const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - hw - this.V0) / CELL)), j1 = Math.min(this.NV, Math.ceil((Math.max(a[1], b[1]) + hw - this.V0) / CELL));
      for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
        const u = this.U0 + (i + .5) * CELL, v = this.V0 + (j + .5) * CELL, t = ((u - a[0]) * dx + (v - a[1]) * dy) / l2;
        if (t < 0 || t > 1) continue;
        const lat = Math.abs((u - a[0]) * -dy / dl + (v - a[1]) * dx / dl);
        if (lat <= hw) g[i * this.NV + j] = on;
      }
    };
    this.grid = site.levels.map((l, k) => {
      const g = new Uint8Array(this.NU * this.NV);
      for (const f of site.floors[l.id] ?? []) paintShape(g, f, 1);
      if (k === 0) {
        for (const r of oldPassages) paintShape(g, r, 1);
        for (const s of wayPassages) paintSeg(g, s.a, s.b, HALF, 1);
      }
      for (const r of site.voids[l.id] ?? []) paintShape(g, r, 0);
      // a flight takes the floor it rises from and the opening it comes up through
      for (const r of this.ramps) if (r.exit < 0 && (Math.abs(r.z0 - l.z) < .05 || Math.abs(r.z1 - l.z) < .05)) {
        // leave a rim of floor at each landing so a body fits round the end of the flight
        const dx = r.bx - r.ax, dy = r.by - r.ay, dl = Math.hypot(dx, dy) || 1, k = Math.min(.45, dl * .2) / dl;
        paintBoxSeg(g, [r.ax + dx * k, r.ay + dy * k], [r.bx - dx * k, r.by - dy * k], r.hw, 0);
      }
      return g;
    });
  }

  local(x: number, y: number): [number, number] { return toLocal(this.site, x, y); }
  cell(level: number, u: number, v: number): boolean {
    const i = Math.floor((u - this.U0) / CELL), j = Math.floor((v - this.V0) / CELL);
    return i >= 0 && j >= 0 && i < this.NU && j < this.NV && this.grid[level]![i * this.NV + j] === 1;
  }
  /** The floor cells of a level, merged into rectangles. `keep` leaves cells out. */
  rects(level: number, keep?: (u: number, v: number) => boolean): Rect[] {
    const g = this.grid[level]!, out: Rect[] = [], open = new Map<string, Rect>(), NV = this.NV, NU = this.NU, U0 = this.U0, V0 = this.V0;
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
    const landing = (u: number, v: number) => this.ramps.some((r) => {
      if (Math.abs(r.z0 - z) > .05 && Math.abs(r.z1 - z) > .05) return false;
      const dx = r.bx - r.ax, dy = r.by - r.ay, dl = Math.hypot(dx, dy) || 1, t = ((u - r.ax) * dx + (v - r.ay) * dy) / (dl * dl), lat = Math.abs((u - r.ax) * -dy / dl + (v - r.ay) * dx / dl);
      if (lat > r.hw + CELL) return false;
      const nearEnd = Math.min(Math.hypot(u - r.ax, v - r.ay), Math.hypot(u - r.bx, v - r.by));
      return t >= -CELL * 2 / dl && t <= 1 + CELL * 2 / dl && nearEnd < Math.max(CELL * 2, r.hw);
    });
    const U0 = this.U0, V0 = this.V0, NU = this.NU, NV = this.NV;
    for (const alongU of [true, false]) for (const face of [1, -1] as const) {
      const na = alongU ? NV : NU, nl = alongU ? NU : NV, has = (p: number, q: number) => p >= 0 && q >= 0 && p < nl && q < na && this.grid[level]![alongU ? p * NV + q : q * NV + p] === 1;
      for (let q = 0; q < na; q++) {
        let start = -1;
        for (let p = 0; p <= nl; p++) {
          const at = (alongU ? V0 : U0) + (face > 0 ? q : q + 1) * CELL, mid = (alongU ? U0 : V0) + (p + .5) * CELL;
          const pu = alongU ? mid : at - face * CELL / 2, pv = alongU ? at - face * CELL / 2 : mid;
          const on = has(p, q) && !has(p, q - face) && !landing(pu, pv);
          if (on && start < 0) start = p;
          if (!on && start >= 0) { const o = alongU ? U0 : V0; out.push({ alongU, at, a: o + start * CELL, b: o + p * CELL, face }); start = -1; }
        }
      }
    }
    return out;
  }

  /** Projection of (u,v) onto a ramp: t along a->b, lateral distance, height, and whether on its width and length. */
  private rampAt(r: Ramp, u: number, v: number) {
    const dx = r.bx - r.ax, dy = r.by - r.ay, l2 = dx * dx + dy * dy || 1, t = ((u - r.ax) * dx + (v - r.ay) * dy) / l2;
    const px = r.ax + dx * t, py = r.ay + dy * t, lat = Math.hypot(u - px, v - py);
    return { t, lat, z: r.z0 + (r.z1 - r.z0) * t, on: t >= 0 && t <= 1 && lat <= r.hw };
  }
  /** The station surface at a point in its own frame, within a step of height z; NaN if there is none. `ramp` is the flight it is part of. */
  at(u: number, v: number, z: number): { z: number; ramp: Ramp | null } {
    let best = NaN, ramp: Ramp | null = null;
    for (let k = 0; k < this.site.levels.length; k++) { const h = this.site.levels[k]!.z; if (Math.abs(h - z) <= STEP && this.cell(k, u, v)) best = h; }
    for (const r of this.ramps) {
      const q = this.rampAt(r, u, v); if (!q.on) continue;
      // a flight takes over from the floor it rises out of: at the same height the flight wins, so one can walk up it
      if (Math.abs(q.z - z) <= STEP && (ramp === null || Math.abs(q.z - z) < Math.abs(best - z) - 1e-9)) { best = q.z; ramp = r; }
    }
    // the landing at the head of a way out, flush with the street
    if (Number.isNaN(best)) for (const e of this.exits) {
      const proj = (u - e.headUV[0]) * e.dir[0] + (v - e.headUV[1]) * e.dir[1], lat = Math.abs((u - e.headUV[0]) * -e.dir[1] + (v - e.headUV[1]) * e.dir[0]);
      if (lat < HALF && proj > 0 && proj < 2 && Math.abs(e.g - z) <= STEP) { best = e.g; ramp = null; }
    }
    return { z: best, ramp };
  }
  private solid(u: number, v: number, z: number): boolean {
    return this.site.blocks.some((b) => { const bz = levelZ(this.site, b.level); return z >= bz - .2 && z <= bz + b.h + .2 && u > b.rect[0] - BODY && u < b.rect[1] + BODY && v > b.rect[2] - BODY && v < b.rect[3] + BODY; });
  }
  private street(u: number, v: number, z: number): boolean {
    return this.exits.some((e) => {
      if (Math.abs(e.g - z) >= STEP) return false;
      const proj = (u - e.headUV[0]) * e.dir[0] + (v - e.headUV[1]) * e.dir[1], lat = Math.abs((u - e.headUV[0]) * -e.dir[1] + (v - e.headUV[1]) * e.dir[0]);
      return Math.abs(lat) < HALF + 1 && proj > -1;
    });
  }
  /** May a body stand at this point of the surface at height z? */
  private fits(u: number, v: number, z: number): boolean {
    if (this.solid(u, v, z)) return false;
    if (this.at(u, v, z).ramp) return true;   // on a flight the width of the flight is the limit
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, p = u + Math.cos(a) * BODY, q = v + Math.sin(a) * BODY; if (Number.isNaN(this.at(p, q, z).z) && !this.street(p, q, z)) return false; }
    return true;
  }
  /** Is someone with feet at z below the street, inside the station? */
  under(x: number, y: number, z: number): boolean {
    const [u, v] = toLocal(this.site, x, y), s = this.at(u, v, z).z; if (Number.isNaN(s)) return false;
    const e = this.ramps.find((r) => r.exit >= 0 && this.rampAt(r, u, v).on);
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
        for (const r of [was.ramp, s.ramp]) if (r && was.ramp !== s.ramp) {
          const e = this.rampAt(r, p, q), dl = Math.hypot(r.bx - r.ax, r.by - r.ay) || 1, tol = Math.max(.05, 1.0 / dl);
          if (e.t < -tol || e.t > 1 + tol) return NaN;
          if (r === s.ramp && e.lat > r.hw + .45) return NaN;
        }
        if (!this.fits(p, q, s.z)) return NaN;
        z = s.z; inside = true;
      }
      was = s; u = p; v = q;
    }
    return Number.isNaN(was.z) ? undefined : z;
  }
  /** The street landing of the way out nearest a point. */
  doorstep(x: number, y: number): [number, number] {
    const [u, v] = toLocal(this.site, x, y), e = [...this.exits].sort((a, b) => Math.hypot(a.headUV[0] - u, a.headUV[1] - v) - Math.hypot(b.headUV[0] - u, b.headUV[1] - v))[0]!;
    return toWorld(this.site, e.headUV[0] + e.dir[0] * 3, e.headUV[1] + e.dir[1] * 3);
  }
  floor(x: number, y: number, z: number): number { const [u, v] = toLocal(this.site, x, y); return this.at(u, v, z).z; }
  owns(x: number, y: number, z: number): boolean {
    if (!Number.isNaN(this.floor(x, y, z))) return true;
    const [u, v] = toLocal(this.site, x, y);
    return this.exits.some((e) => Math.abs(e.g - z) < 2 && Math.hypot(e.headUV[0] - u, e.headUV[1] - v) < 5);
  }
  carry(): [number, number] | null { return null; }
  /** Which side(s) of a train at (x, y, z, yaw) have a platform: [left (+y), right (-y)] in the train's frame. */
  doorSides(x: number, y: number, z: number, yaw: number): [boolean, boolean] | null {
    const [u, v] = toLocal(this.site, x, y), lx = -Math.sin(yaw), ly = Math.cos(yaw);
    let left = false, right = false, hit = false;
    for (const tr of this.site.tracks) {
      const tz = levelZ(this.site, tr.level);
      if (Math.abs(z - tz) > 3.5 || Math.abs(u) > 90) continue;
      if (Math.abs(v - tr.v) < 4.5) {
        hit = true;
        // Platform lies on the opposite side of the track from tr.v's outer edge: probe ±2.5 m across the track
        const [pxL, pyL] = toWorld(this.site, u, tr.v + 2.5);
        const [pxR, pyR] = toWorld(this.site, u, tr.v - 2.5);
        const hasL = !Number.isNaN(this.at(u, tr.v + 2.5, tz).z);
        const hasR = !Number.isNaN(this.at(u, tr.v - 2.5, tz).z);
        if (hasL) { if ((pxL - x) * lx + (pyL - y) * ly >= 0) left = true; else right = true; }
        if (hasR) { if ((pxR - x) * lx + (pyR - y) * ly >= 0) left = true; else right = true; }
      }
    }
    return hit && (left || right) ? [left, right] : null;
  }
  /** Walls at street level round each way down, open at the head: x0, y0, x1, y1. */
  walls(z: number): [number, number, number, number][] {
    const out: [number, number, number, number][] = [];
    for (const e of this.exits) {
      if (Math.abs(z - e.g) > 2) continue;
      const nx = -e.dir[1], ny = e.dir[0], P = (u: number, v: number, s: number): [number, number] => toWorld(this.site, u + nx * s * (HALF + .15), v + ny * s * (HALF + .15));
      const foot = e.footUV, head = [e.headUV[0] + e.dir[0] * 1.5, e.headUV[1] + e.dir[1] * 1.5] as [number, number];
      for (const s of [-1, 1]) out.push([...P(foot[0], foot[1], s), ...P(head[0], head[1], s)]);
      out.push([...P(foot[0], foot[1], -1), ...P(foot[0], foot[1], 1)]);
    }
    return out;
  }
  /** A click that looks along a flight of stairs or an escalator means: go to its other end. The points to walk by, or null for an ordinary click. */
  along(x: number, y: number, z: number, eye: readonly number[], dir: readonly number[]): [number, number][] | null {
    const [u, v] = toLocal(this.site, x, y), [eu, ev] = toLocal(this.site, eye[0]!, eye[1]!), [au, av] = toLocal(this.site, eye[0]! + dir[0]!, eye[1]! + dir[1]!), du = au - eu, dv = av - ev;
    const on = this.at(u, v, z).ramp;
    if (on) {
      const towardHead = (du * (on.bx - on.ax) + dv * (on.by - on.ay)) > 0;
      return [this.beyond(on, towardHead ? [on.bx, on.by] : [on.ax, on.ay])];
    }
    for (let t = .3; t < 40; t += .25) {
      const p = eu + du * t, q = ev + dv * t, h = eye[2]! + dir[2]! * t;
      for (const r of this.ramps) {
        const qr = this.rampAt(r, p, q); if (!qr.on) continue;
        const s = qr.z; if (h > s + .3 || h < s - 1.5) continue;
        const nearA = Math.abs(z - r.z0) < 1;
        const end: [number, number] = nearA ? [r.ax, r.ay] : [r.bx, r.by], other: [number, number] = nearA ? [r.bx, r.by] : [r.ax, r.ay], endZ = nearA ? r.z0 : r.z1;
        if (Math.abs(z - endZ) > 1) continue;
        const dx = other[0] - end[0], dy = other[1] - end[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, lx = -uy, ly = ux;
        const fromX = u - end[0], fromY = v - end[1], alongEnd = fromX * ux + fromY * uy, lat = fromX * lx + fromY * ly;
        if (alongEnd < -12 || Math.hypot(alongEnd, lat) > 30) continue;
        const via: [number, number][] = [];
        if (alongEnd < 1.8 && Math.abs(lat) > HALF - BODY) via.push(toWorld(this.site, end[0] + lx * (lat < 0 ? -1 : 1) * (r.hw + 1.2) - ux * 1.5, end[1] + ly * (lat < 0 ? -1 : 1) * (r.hw + 1.2) - uy * 1.5));
        via.push(toWorld(this.site, end[0] - ux * (r.exit >= 0 && nearA ? 3.2 : 0.8), end[1] - uy * (r.exit >= 0 && nearA ? 3.2 : 0.8)), this.beyond(r, other));
        return via;
      }
    }
    return null;
  }
  /** Just past one end of a flight. */
  private beyond(r: Ramp, end: [number, number]): [number, number] {
    const other: [number, number] = end[0] === r.bx && end[1] === r.by ? [r.ax, r.ay] : [r.bx, r.by];
    const dx = end[0] - other[0], dy = end[1] - other[1], dl = Math.hypot(dx, dy) || 1;
    return toWorld(this.site, end[0] + dx / dl * 1.5, end[1] + dy / dl * 1.5);
  }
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
