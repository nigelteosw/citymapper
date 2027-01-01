import type { Camera } from './camera.ts';
import type { Surfaces } from '../land/surfaces.ts';

/** `key` tells tiles apart; the walls of one tile may come in several of these. */
/** A place with floors and walls of its own, such as a station below the street. */
export interface Space {
  /** Height after walking a straight line; NaN if it forbids that; undefined if it is the street's business. */
  tread(ax: number, ay: number, bx: number, by: number, z: number): number | undefined;
  floor(x: number, y: number, z: number): number;
  /** Below the street, where buildings above count for nothing. */
  under(x: number, y: number, z: number): boolean;
  walls(z: number): [number, number, number, number][];
  /** Where buildings do not stand in the way: on its own floors and at its doors. */
  owns(x: number, y: number, z: number): boolean;
  /** Metres a second, east and north, that the floor carries whoever stands on it: an escalator. */
  carry(x: number, y: number, z: number): [number, number] | null;
  /** The points to walk by for a click along a way up or down; null for an ordinary click. */
  along(x: number, y: number, z: number, eye: readonly number[], dir: readonly number[]): [number, number][] | null;
}
export interface TileWalls { x: number; y: number; key: number; walls: Uint32Array }
/** x0, y0, x1, y1, building key, bottom, top, and how high the ground is at its middle */
type Seg = [number, number, number, number, number, number, number, number];
/** Radius of a body; how far off walls are kept to hand; the highest step up, the deepest step down, and headroom (m). */
const BODY = .6, NEAR = 140, UP = .6, DOWN = 1, HEAD = 1.9;
/** Metres a second: a brisk walk and a run. How quickly either is reached, in parts of a second. */
export const WALK = 2.2, RUN = 7; const GAIN = 8, HALT = 14;

/** Street-level movement: keeps the eye out of buildings, sliding along walls it meets, and carries it over bridges, ramps and stairs. */
export class Walker {
  /** Height of what is underfoot. */
  feet = NaN;
  space: Space | null = null;
  /** What the stick or the keys ask for: ahead and to the right, each -1 to 1. */
  wish: [number, number] = [0, 0]; run = false;
  private pace: [number, number] = [0, 0];
  private near: Seg[] = []; private segs: Seg[] = []; private level = NaN; private at: [number, number, number] = [NaN, NaN, 0];
  private cam: Camera; private tiles: () => TileWalls[]; private ground: (x: number, y: number) => number; private surfaces: Surfaces | null;
  private target: [number, number, number] | null = null; private next: [number, number][] = [];
  constructor(cam: Camera, tiles: () => TileWalls[], ground: (x: number, y: number) => number, surfaces: Surfaces | null = null) { this.cam = cam; this.tiles = tiles; this.ground = ground; this.surfaces = surfaces; }

  private gather(x: number, y: number) {
    const all = this.tiles();
    if (all.length === this.at[2] && Math.hypot(x - this.at[0], y - this.at[1]) < NEAR / 3) return this.sift(x, y);
    this.at = [x, y, all.length]; this.near = []; this.level = NaN;
    const g = this.ground(x, y);
    all.forEach((t) => {
      if (Math.abs(t.x + 500 - x) > 1100 || Math.abs(t.y + 500 - y) > 1100) return;
      const w = t.walls, ox = t.x - 512, oy = t.y - 512;
      for (let i = 0; i < w.length; i += 4) {
        const a = w[i]!, b = w[i + 1]!, x0 = (a & 0xffff) / 32 + ox, y0 = (a >>> 16) / 32 + oy, x1 = (b & 0xffff) / 32 + ox, y1 = (b >>> 16) / 32 + oy;
        if (Math.min(x0, x1) > x + NEAR || Math.max(x0, x1) < x - NEAR || Math.min(y0, y1) > y + NEAR || Math.max(y0, y1) < y - NEAR) continue;
        const z = w[i + 2]!, lo = (z & 0xffff) / 100 - 60, hi = (z >>> 16) / 100 - 60;
        this.near.push([x0, y0, x1, y1, t.key * 1e6 + w[i + 3]!, lo, hi, Math.max(g - 15, this.ground((x0 + x1) / 2, (y0 + y1) / 2))]);
      }
    });
    this.sift(x, y);
  }
  /** Keep the walls that stand in the way at this height: not overhead, nor low enough to step over. */
  private sift(x: number, y: number) {
    const g = this.ground(x, y), high = Number.isNaN(this.feet) ? 0 : Math.max(0, this.feet - g - .3); if (Math.abs(high - this.level) < .25) return; this.level = high;
    this.segs = this.near.filter(([, , , , , lo, hi, at]) => { const here = high > 1.5 ? this.feet : at + high; return lo <= here + 2.2 && hi >= here + .9; });
  }
  /** Is this point inside a building? Counts wall crossings separately for each one. */
  private inside(x: number, y: number): boolean {
    const odd = new Set<number>();
    for (const [x0, y0, x1, y1, id] of this.segs) if ((y0 > y) !== (y1 > y) && x < x0 + (y - y0) / (y1 - y0) * (x1 - x0)) { if (!odd.delete(id)) odd.add(id); }
    return odd.size > 0;
  }
  /** Nearest open spot to a point. */
  open(x: number, y: number): [number, number] {
    this.gather(x, y);
    for (let r = 0; r < NEAR; r += 2) for (let k = 0, n = Math.max(1, Math.ceil(r * 1.5)); k < n; k++) {
      const a = k / n * 2 * Math.PI, p = x + Math.cos(a) * r, q = y + Math.sin(a) * r;
      if (!this.inside(p, q) && this.push(p, q, BODY)[2] === 0) return [p, q];
    }
    return [x, y];
  }
  /** Step out of a building that arrived after you did. Only for use when every wall nearby is here. */
  settle() { const g = this.cam.goal; if (this.space?.owns(g.x, g.y, this.feet)) return; this.land(g.x, g.y, this.feet); if (this.surfaces?.at(g.x, g.y, this.feet).deck) return; this.gather(g.x, g.y); if (this.inside(g.x, g.y)) [g.x, g.y] = this.open(g.x, g.y); }
  /** Push a body of radius r out of any wall it touches. Third value counts contacts. */
  private push(x: number, y: number, r: number): [number, number, number] {
    let hits = 0; const sides = [...(this.surfaces && this.feet > -99 ? this.surfaces.sides(x, y, this.feet, r) : []), ...(this.space?.walls(this.feet) ?? [])];
    for (const [x0, y0, x1, y1] of sides.length ? [...this.segs, ...sides] : this.segs) {
      const dx = x1 - x0, dy = y1 - y0, t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
      const ex = x - x0 - dx * t, ey = y - y0 - dy * t, d = Math.hypot(ex, ey);
      if (d < r) { hits++; const k = d > 1e-6 ? (r - d) / d : 0; x += ex * k; y += ey * k; }
    }
    return [x, y, hits];
  }
  /** Stand at a point: on the surface at about height z, or on the ground if none is given. */
  land(x: number, y: number, z = NaN) { const own = this.space && !Number.isNaN(z) ? this.space.floor(x, y, z) : NaN; this.feet = !Number.isNaN(own) ? own : Number.isNaN(z) || !this.surfaces ? this.ground(x, y) : this.surfaces.at(x, y, z, 1).z; }
  /** Height of the floor for an eye that trails a little behind the feet, so may be cutting a corner over a drop. */
  floor(x: number, y: number): number { const own = this.space && !Number.isNaN(this.feet) ? this.space.floor(x, y, this.feet) : NaN; if (!Number.isNaN(own)) return own; if (!this.surfaces || Number.isNaN(this.feet)) return this.ground(x, y); const z = this.surfaces.at(x, y, this.feet, 1.5).z; return z < this.feet - 1.5 ? this.feet : z; }
  /** Walk the floor from one point to another, up and down stairs and ramps. The height at the end, or NaN if there is a drop, a step too high or too little headroom on the way. */
  private tread(ax: number, ay: number, bx: number, by: number): number {
    const own = this.space?.tread(ax, ay, bx, by, this.feet); if (own !== undefined) return own;
    const s = this.surfaces; if (!s) return this.ground(bx, by); if (Number.isNaN(this.feet)) this.land(ax, ay);
    let z = this.feet; const n = Math.ceil(Math.hypot(bx - ax, by - ay) / .12), raised = s.at(ax, ay, z).deck;
    for (let i = 1; i <= n; i++) { const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n, f = s.at(x, y, z, UP); if (raised && z - f.z > DOWN || s.over(x, y, f.z, UP) < f.z + HEAD) return NaN; z = f.z; }
    return z;
  }
  /** Move the goal by a vector, in steps shorter than the body so walls cannot be skipped. At the edge of a bridge the step is turned along it. */
  move(dx: number, dy: number): number {
    const g = this.cam.goal, sx = g.x, sy = g.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (BODY * .8)));
    this.gather(g.x, g.y);
    for (let i = 0; i < n; i++) {
      const deep = !!this.space?.owns(g.x, g.y, this.feet), bump = (p: number, q: number) => !deep && (this.push(p, q, BODY * .98)[2] > 0 || this.crosses(g.x, g.y, p, q));
      let x = g.x + dx / n, y = g.y + dy / n;
      if (!deep) { [x, y] = this.push(x, y, BODY); let c: number; [x, y, c] = this.push(x, y, BODY * .98); if (c > 1 || this.crosses(g.x, g.y, x, y)) break; }
      let z = this.tread(g.x, g.y, x, y);
      for (const a of Number.isNaN(z) ? [.5, -.5, 1, -1, 1.4, -1.4] : []) {
        const u = x - g.x, v = y - g.y, k = Math.cos(a), c = Math.cos(a) * k, s = Math.sin(a) * k, p = g.x + u * c - v * s, q = g.y + u * s + v * c; z = bump(p, q) ? NaN : this.tread(g.x, g.y, p, q);
        if (!Number.isNaN(z)) { x = p; y = q; break; }
      }
      if (Number.isNaN(z)) break;
      g.x = x; g.y = y; this.feet = z; this.sift(x, y);
    }
    return Math.hypot(g.x - sx, g.y - sy);
  }
  private crosses(ax: number, ay: number, bx: number, by: number): boolean {
    const side = (x0: number, y0: number, x1: number, y1: number, x: number, y: number) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
    return this.segs.some(([x0, y0, x1, y1]) => side(ax, ay, bx, by, x0, y0) * side(ax, ay, bx, by, x1, y1) < 0 && side(x0, y0, x1, y1, ax, ay) * side(x0, y0, x1, y1, bx, by) < 0);
  }
  /** Walk toward a point chosen with a click. */
  goTo(x: number, y: number) { this.next = []; this.head(x, y); }
  /** Walk by several points in turn. */
  route([first, ...rest]: [number, number][]) { if (!first) return; this.next = rest; this.head(...first); }
  private head(x: number, y: number) { const d = Math.hypot(x - this.cam.goal.x, y - this.cam.goal.y); this.target = [x, y, Math.min(this.run ? 2 * RUN : RUN, Math.max(this.run ? RUN : WALK, d / 5))]; }   // far ones at a run, so that a click down the road is no long wait
  stop() { this.target = null; this.next = []; }
  /** Walk as asked by stick or keys, gathering pace and slowing down over a step or so. True while moving. */
  private stroll(dt: number): boolean {
    const [f, r] = this.wish, p = this.pace, size = Math.max(1, Math.hypot(f, r)), top = (this.run ? RUN : WALK) / size, k = 1 - Math.exp(-dt * (f || r ? GAIN : HALT));
    if (!this.cam.walk || this.cam.mount) { p[0] = p[1] = 0; return false; }
    if (f || r) this.stop(); else if (Math.hypot(p[0], p[1]) < .05) { p[0] = p[1] = 0; return false; }
    p[0] += (f * top - p[0]) * k; p[1] += (r * top - p[1]) * k;
    const s = Math.sin(this.cam.goal.yaw), c = Math.cos(this.cam.goal.yaw); this.move((s * p[0] + c * p[1]) * dt, (c * p[0] - s * p[1]) * dt); return true;
  }
  /** Move on by dt seconds: by stick or keys, or toward a click; true while under way. */
  tick(dt: number): boolean {
    const c = this.space && this.cam.walk && !this.cam.mount && dt > 0 && !Number.isNaN(this.feet) ? this.space.carry(this.cam.goal.x, this.cam.goal.y, this.feet) : null, rode = !!c && this.move(c[0] * dt, c[1] * dt) > 0;
    if (this.stroll(dt)) return true; const t = this.target; if (!t) return rode;
    const g = this.cam.goal, dx = t[0] - g.x, dy = t[1] - g.y, d = Math.hypot(dx, dy), s = Math.min(d, t[2] * dt);
    if (d < .3) { this.target = null; const n = this.next.shift(); if (n) this.head(...n); }
    else if (this.move(dx / d * s, dy / d * s) < s * .15) this.stop();
    return this.target !== null;
  }
}
