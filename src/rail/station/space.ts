/** Where one can stand in a built station, and what stands in the way. The floors and obstacles are the builder's own, so what is drawn is what is
 * walked on. Pure geometry; the street is asked for through `street`. */
import { Walker, type Floor, type Kit, type P2, type StationPlan } from '../../../vendor/sg-mrt/index.js';
import type { Space } from '../../view/walk.ts';
import { mapOf } from './refit.ts';

/** Highest step up, deepest step down, and how far below the pavement still counts as the street (m). */
const UP = .55, DOWN = 1.3, SUNK = .6;
/** How far a shoulder may brush a handrail or a post (m). */
const BRUSH = .12;
/** Highest step from the pavement onto a way in, whose own steps were drawn for a slightly different street (m). */
const KERB = 1.25;
/** Is a point inside a ring? */
export const within = (r: P2[], x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i]!, b = r[j]!; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

export class Rooms implements Space {
  readonly plan: StationPlan; readonly m: ReturnType<typeof mapOf>;
  private w = new Walker(); private street: (x: number, y: number, z: number) => number; private bare: (x: number, y: number) => number;
  /** `street` is the height of the city's own surface at a point, near height z; `bare` that of the ground itself. */
  constructor(plan: StationPlan, kit: Pick<Kit, 'floors' | 'solids'>, street: (x: number, y: number, z: number) => number, bare: (x: number, y: number) => number) {
    this.plan = plan; this.m = mapOf(plan); this.street = street; this.bare = bare; this.w.load(kit, { x: 0, z: 0, yaw: 0, y: 0 });
  }
  /** Ways out a person can use. */
  get doors() { return this.plan.exits.filter((e) => !e.lost); }
  private cut(s: number, t: number) { return this.plan.cuts.some((c) => within(c.ring, s, t)); }
  private pave(s: number, t: number, y: number): number { if (this.cut(s, t)) return NaN; const [px, py] = this.m.out(s, t); return this.street(px, py, y + this.m.ground) - this.m.ground; }
  /** What one stands on at a point, coming from height y: a floor of the station, or the street (`f` null). */
  private stand(s: number, t: number, y: number): { y: number; f: Floor | null } | null {
    const g = this.pave(s, t, y), q = this.w.floorAt(s, t, y, Math.abs(g - y) < .3 && this.door(s, t, 9) ? KERB : UP);
    if (q && q.y >= y - DOWN && (Number.isNaN(g) || q.y >= g - .4 || y < g - .4)) return q;
    return !Number.isNaN(g) && g <= y + UP && g >= y - DOWN ? { y: g, f: null } : null;
  }
  private door(s: number, t: number, near: number) { return this.doors.some((e) => Math.hypot(e.top.s - s, e.top.t - t) < near); }
  /** How deep a shoulder is in something solid (m). */
  tight(s: number, t: number, y: number) { return this.squeeze(s, t, y); }
  /** The nearest point where nothing solid is touched. */
  clear(s: number, t: number, y: number): [number, number] { const [a, b] = this.w.push(s, t, y); return [a, b]; }
  private squeeze(s: number, t: number, y: number) { const [a, b] = this.w.push(s, t, y); return Math.hypot(a - s, b - t); }

  /** `brush` is how far a shoulder may go into what it passes. */
  tread(ax: number, ay: number, bx: number, by: number, z: number, brush = BRUSH): number | undefined {
    const [as, at] = this.m.in(ax, ay), [bs, bt] = this.m.in(bx, by), n = Math.ceil(Math.hypot(bs - as, bt - at) / .1) || 1; let y = z - this.m.ground;
    const own = (s: number, t: number, h: number) => { const q = this.w.floorAt(s, t, h, this.door(s, t, 9) ? KERB : UP); return !!q && q.y >= h - DOWN; };
    let mine = own(as, at, y), tight = this.squeeze(as, at, y);
    for (let i = 1; i <= n; i++) {
      const s = as + (bs - as) * i / n, t = at + (bt - at) * i / n;
      if (!mine && !own(s, t, y) && !this.cut(s, t)) { if (this.squeeze(s, t, y) > Math.max(brush, tight)) return NaN; continue; }
      mine = true; const q = this.stand(s, t, y); if (!q) return NaN;
      if (this.w.low(s, t, q.y) && !this.w.low(as, at, y)) return NaN;
      const p = this.squeeze(s, t, q.y); if (p > Math.max(brush, tight + 1e-6)) return NaN; tight = p; y = q.y;
    }
    return mine ? y + this.m.ground : undefined;
  }
  floor(x: number, y: number, z: number): number { const [s, t] = this.m.in(x, y), h = z - this.m.ground, q = this.w.floorAt(s, t, h, UP); return q && q.y >= h - DOWN ? q.y + this.m.ground : NaN; }
  /** Height of the station's own steps and floor by a way in, for someone who comes from the pavement at height z; NaN where there are none. */
  stoop(x: number, y: number, z: number): number { const [s, t] = this.m.in(x, y), h = z - this.m.ground; if (!this.door(s, t, 9)) return NaN; const q = this.w.floorAt(s, t, h, KERB); return q && q.y >= h - .3 ? q.y + this.m.ground : NaN; }
  under(x: number, y: number, z: number): boolean { const f = this.floor(x, y, z); return !Number.isNaN(f) && f < this.bare(x, y) - SUNK; }
  /** On the station's floors, or at one of its doors: the walls of the building it stands in do not count. */
  owns(x: number, y: number, z: number): boolean { if (!Number.isNaN(this.floor(x, y, z))) return true; const [s, t] = this.m.in(x, y), h = z - this.m.ground; return this.doors.some((e) => Math.abs(e.top.y - h) < 2 && Math.hypot(e.top.s - s, e.top.t - t) < 5); }
  walls(): [number, number, number, number][] { return []; }

  /** How fast the floor itself carries someone standing there, in metres a second east and north: escalators and moving walkways. Null where it stands still. */
  carry(x: number, y: number, z: number): [number, number] | null {
    const [s, t] = this.m.in(x, y), h = z - this.m.ground, f = this.w.floorAt(s, t, h, .3)?.f; if (!f?.carry || !f.from || !f.to) return null;
    const a = f.to[0] - f.from[0], b = f.to[2] - f.from[2], k = f.carry * (f.rev ? -1 : 1) / (Math.hypot(a, b) || 1), [x0, y0] = this.m.out(0, 0), [x1, y1] = this.m.out(a * k, b * k); return [x1 - x0, y1 - y0];
  }

  /** Where a ray first meets a floor of the station: a spot to walk to. From above, only through an opening in the street. */
  hit(eye: readonly number[], dir: readonly number[], far = 60): [number, number, number] | null { return this.meet(eye, dir, far)?.at ?? null; }
  private meet(eye: readonly number[], dir: readonly number[], far: number): { at: [number, number, number]; f: Floor } | null {
    let was = eye[2]! - this.m.ground, open = false;
    for (let d = .2; d < far; d += .2) {
      const x = eye[0]! + dir[0]! * d, y = eye[1]! + dir[1]! * d, h = eye[2]! + dir[2]! * d - this.m.ground, [s, t] = this.m.in(x, y), q = this.w.floorAt(s, t, was, 0);
      if (q && h <= q.y) return { at: [x, y, q.y + this.m.ground], f: q.f };
      const g = this.bare(x, y) - this.m.ground; if (was > g && h <= g) { if (!this.cut(s, t)) return null; open = true; }
      if (h < g - 1 && !open && was > g) return null; was = h;
    }
    return null;
  }
  /** A click on stairs or an escalator means: go to its other end. One down a stairwell from the street means the same. */
  along(x: number, y: number, z: number, eye: readonly number[], dir: readonly number[]): [number, number][] | null {
    const m = this.meet(eye, dir, 45); if (!m) return null; const { f } = m, [s, t] = this.m.in(x, y), h = z - this.m.ground;
    if (!f.from || !f.to || Math.abs(f.to[1] - f.from[1]) < 1) return null;
    const low = Math.abs(f.from[1] - h) + Math.hypot(f.from[0] - s, f.from[2] - t) * .2, high = Math.abs(f.to[1] - h) + Math.hypot(f.to[0] - s, f.to[2] - t) * .2, [a, b] = low < high ? [f.from, f.to] : [f.to, f.from];
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, u = (b[0] - a[0]) / L, v = (b[2] - a[2]) / L, on = Math.abs((s - a[0]) * v - (t - a[2]) * u) < .8 && (s - a[0]) * u + (t - a[2]) * v > -.5;
    return [...(on ? [] : [this.m.out(a[0] - u * 1.6, a[2] - v * 1.6)]), this.m.out(a[0] + u * .2, a[2] + v * .2), this.m.out(b[0] + u * 1.6, b[2] + v * 1.6)];
  }
  /** The street just outside the way out nearest a point. */
  doorstep(x: number, y: number): [number, number] {
    const [s, t] = this.m.in(x, y), far = (e: StationPlan['exits'][number]) => Math.hypot(e.top.s - s, e.top.t - t) + (e.style === 'door' ? 1e4 : 0), e = [...this.doors].sort((a, b) => far(a) - far(b))[0]!;
    return this.m.out(e.top.s + Math.cos(e.top.yaw) * 4, e.top.t + Math.sin(e.top.yaw) * 4);
  }
}
