import { flight } from './flight.ts';
import { clamp, cross, type Mat4, mul, norm, perspective, planes, type Vec3, viewRotation } from '../engine/math.ts';

export interface Pose { x: number; y: number; dist: number; yaw: number; pitch: number }
export const FOV = 42 * Math.PI / 180;
const MIN = 40, MAX = 70000;
/** How quickly `cur` closes on `goal`, per second: normally, under a finger, and coasting after a flick. */
const EASE = 14, TOUCH = 50, COAST = 3.5;

/** A view held by something else, such as a car: the eye, where it looks, how it leans, how wide it sees, and how near it draws. */
export interface Mount { eye: Vec3; yaw: number; pitch: number; roll: number; fov: number; near: number; moving: boolean;
  /** Ground speed (m/s), so that what lies ahead can be fetched in time. */
  vx: number; vy: number;
  /** Turn the view by hand (rad). */
  look(yaw: number, pitch: number): void }

/** Orbit camera about a ground point. `goal` is where input puts it; `cur` eases toward it. */
export class Camera {
  cur: Pose; goal: Pose;
  w = 1; h = 1;
  eye: Vec3 = [0, 0, 0]; right: Vec3 = [1, 0, 0]; up: Vec3 = [0, 0, 1]; fwd: Vec3 = [0, 1, 0];
  vp: Mat4 = new Float64Array(16); planes: number[][] = [];
  /** At street level: x, y is where you stand and pitch may look up. */
  walk = false;
  /** While set, the view comes from here, and `cur` and `goal` only follow. Set together with `walk`. */
  mount: Mount | null = null;
  /** Angle seen from top to bottom. */
  fov = FOV; near = .5;
  /** A finger is on the map. */
  held = false;
  private rate = EASE;
  /** Height of the point looked at over the bare ground: 0 but for bridges and the like. Eases toward `rise`. */
  lift = 0; rise = 0;
  /** At street level, the height of the floor at a point near where you stand. */
  floor: ((x: number, y: number) => number) | null = null;
  private z = 0; private trip: { at: (t: number) => Pose; seconds: number; t: number; done?: () => void } | null = null;
  private ground: (x: number, y: number) => number;

  constructor(p: Pose, ground: (x: number, y: number) => number) { this.cur = { ...p }; this.goal = { ...p }; this.ground = ground; this.update(0); }

  /** Advance easing; true while still moving. */
  update(dt: number): boolean {
    if (this.mount) return this.ride(this.mount);
    this.fov = FOV;
    const g = this.goal, c = this.cur, k = 1 - Math.exp(-dt * this.rate), trip = this.trip;
    if (trip) {
      trip.t = Math.min(1, trip.t + dt / trip.seconds); Object.assign(g, trip.at(trip.t)); Object.assign(c, g);
      if (trip.t === 1) { this.trip = null; trip.done?.(); }
    }
    g.dist = clamp(g.dist, MIN, MAX); g.pitch = clamp(g.pitch, this.walk ? -1.3 : .06, this.walk ? 1.2 : Math.PI / 2 - .001);
    g.x = clamp(g.x, 1000, 59000); g.y = clamp(g.y, 15000, 55000);
    const far = Math.hypot(g.x - c.x, g.y - c.y) / c.dist + Math.abs(Math.log(g.dist / c.dist)) + Math.abs(g.yaw - c.yaw) + Math.abs(g.pitch - c.pitch);
    const g0 = this.ground(c.x, c.y); if (this.walk && this.floor) this.rise = this.floor(c.x, c.y) - g0;
    const climb = this.rise - this.lift, moving = far > 2e-4 || !!trip || Math.abs(climb) > .01;
    if (moving) {
      c.x += (g.x - c.x) * k; c.y += (g.y - c.y) * k; c.yaw += (g.yaw - c.yaw) * k; c.pitch += (g.pitch - c.pitch) * k;
      c.dist *= Math.exp(Math.log(g.dist / c.dist) * k); this.lift += climb * k;
    } else { Object.assign(c, g); this.lift = this.rise; }
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), s = Math.sin(c.yaw), co = Math.cos(c.yaw);
    this.fwd = [s * cp, co * cp, -sp]; this.right = [co, -s, 0]; this.up = cross(this.right, this.fwd);
    this.z = this.ground(c.x, c.y) + this.lift;
    const e: Vec3 = [c.x - this.fwd[0] * c.dist, c.y - this.fwd[1] * c.dist, this.z - this.fwd[2] * c.dist];
    if (this.walk) { e[0] = c.x; e[1] = c.y; e[2] = this.z + 1.7; } else e[2] = Math.max(e[2], this.ground(e[0], e[1]) + 3);
    this.eye = e;
    this.near = this.walk ? .15 : clamp(c.dist * .02, .5, 60);
    this.vp = mul(perspective(FOV, this.w / this.h, this.near), viewRotation(this.right, this.up, this.fwd));
    this.planes = planes(this.vp);
    return moving;
  }
  private ride(m: Mount): boolean {
    this.trip = null; Object.assign(this.goal, { x: m.eye[0], y: m.eye[1], dist: 120, yaw: m.yaw, pitch: m.pitch }); Object.assign(this.cur, this.goal);
    const cp = Math.cos(m.pitch), sp = Math.sin(m.pitch), s = Math.sin(m.yaw), c = Math.cos(m.yaw), a = Math.cos(m.roll), b = Math.sin(m.roll), right: Vec3 = [c, -s, 0];
    this.fwd = [s * cp, c * cp, -sp]; const up = cross(right, this.fwd); this.right = [0, 1, 2].map((i) => right[i]! * a - up[i]! * b) as Vec3; this.up = [0, 1, 2].map((i) => up[i]! * a + right[i]! * b) as Vec3;
    this.eye = m.eye; this.z = this.ground(m.eye[0], m.eye[1]); this.fov = m.fov; this.near = m.near; this.vp = mul(perspective(m.fov, this.w / this.h, m.near), viewRotation(this.right, this.up, this.fwd)); this.planes = planes(this.vp); return m.moving;
  }
  /** Unit ray through a pixel. */
  ray(px: number, py: number, p: Vec3[] = [this.right, this.up, this.fwd]): Vec3 {
    const t = Math.tan(this.fov / 2), x = (px / this.w * 2 - 1) * t * this.w / this.h, y = (1 - py / this.h * 2) * t;
    return norm([0, 1, 2].map((i) => p[0]![i]! * x + p[1]![i]! * y + p[2]![i]!) as Vec3);
  }
  /** Where that ray meets the horizontal plane through the orbit point. */
  hit(px: number, py: number): [number, number] | null {
    const r = this.ray(px, py); if (r[2] > -.02) return null;
    const t = (this.z - this.eye[2]) / r[2];
    return t > this.cur.dist * 12 ? null : [this.eye[0] + r[0] * t, this.eye[1] + r[1] * t];
  }
  /** World point to CSS pixels, with distance; null if behind the eye. */
  project(x: number, y: number, z: number, out: [number, number, number] = [0, 0, 0]): [number, number, number] | null {
    const dx = x - this.eye[0], dy = y - this.eye[1], dz = z - this.eye[2], m = this.vp;
    const w = m[3]! * dx + m[7]! * dy + m[11]! * dz; if (w <= 1) return null;
    const X = m[0]! * dx + m[4]! * dy + m[8]! * dz, Y = m[1]! * dx + m[5]! * dy + m[9]! * dz;
    out[0] = (X / w * .5 + .5) * this.w; out[1] = (.5 - Y / w * .5) * this.h; out[2] = w; return out;
  }
  /** Where a pixel meets the ground once `cur` has caught up with `goal`; null near or above the horizon. */
  private goalHit(px: number, py: number): [number, number] | null {
    const { x, y, dist, yaw, pitch } = this.goal, cp = Math.cos(pitch), sp = Math.sin(pitch), s = Math.sin(yaw), c = Math.cos(yaw);
    const fwd: Vec3 = [s * cp, c * cp, -sp], right: Vec3 = [c, -s, 0], r = this.ray(px, py, [right, cross(right, fwd), fwd]);
    const t = dist * sp / -r[2]; if (r[2] >= 0 || t > dist * 4) return null;
    return [x - fwd[0] * dist + r[0] * t, y - fwd[1] * dist + r[1] * t];
  }
  /** A finger went down: follow it closely, and stop any coasting. */
  grip() { this.interrupt(); this.held = true; this.rate = TOUCH; }
  /** The last finger lifted: coast on at vx, vy metres per second. */
  release(vx = 0, vy = 0) {
    this.held = false; this.rate = EASE;
    const v = Math.hypot(vx, vy), g = this.goal; if (v < g.dist * .08 || this.walk || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const k = Math.min(1, g.dist * 4 / v) / COAST; g.x = this.cur.x + vx * k; g.y = this.cur.y + vy * k; this.rate = COAST;
  }
  /** Move the ground under one pixel to another, scaling and turning about it. */
  drag(x0: number, y0: number, x1: number, y1: number, f = 1, turn = 0) {
    const g = this.goal, a = this.goalHit(x0, y0);
    g.dist = clamp(g.dist * f, MIN, MAX); g.yaw += turn;
    const b = this.goalHit(x1, y1); if (a && b) { g.x += a[0] - b[0]; g.y += a[1] - b[1]; return; }
    const k = g.dist * 2 * Math.tan(FOV / 2) / this.h, s = Math.sin(g.yaw), c = Math.cos(g.yaw), dx = (x1 - x0) * k, dy = (y1 - y0) * k;
    g.x -= dx * c - dy * s; g.y += dx * s + dy * c;
  }
  zoom(f: number, px: number, py: number) {
    const at = this.hit(px, py), g = this.goal, d = clamp(g.dist * f, MIN, MAX), k = 1 - d / g.dist;
    if (at) { g.x += (at[0] - g.x) * k; g.y += (at[1] - g.y) * k; }
    g.dist = d;
  }
  /** Travel to a pose along a smooth arc; jumps if the user prefers reduced motion. */
  travel(p: Partial<Pose>, done?: () => void) {
    const to = { ...this.cur, ...p }; to.x = clamp(to.x, 1000, 59000); to.y = clamp(to.y, 15000, 55000); to.dist = clamp(to.dist, MIN, MAX);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(this.goal, to); Object.assign(this.cur, to); done?.(); return; }
    this.rate = EASE; this.trip = { ...flight(this.cur, to), t: 0, done };
  }
  /** The view this one is heading for: the end of a trip, or wherever input has put the goal. */
  ahead(): Camera {
    if (this.mount) { const m = this.mount, c = new Camera(this.goal, this.ground); c.walk = true; c.w = this.w; c.h = this.h; c.mount = { ...m, eye: [m.eye[0] + m.vx * 3, m.eye[1] + m.vy * 3, m.eye[2]] }; c.update(0); return c; }   // three seconds on
    const p = this.trip ? this.trip.at(1) : this.goal, c = new Camera(p, this.ground);
    c.walk = this.walk; c.lift = c.rise = this.rise; c.w = this.w; c.h = this.h; Object.assign(c.goal, p); Object.assign(c.cur, p); c.update(0); return c;
  }
  /** Any direct input takes over from a trip. */
  interrupt() { if (this.trip || this.rate === COAST) { this.trip = null; this.rate = EASE; Object.assign(this.goal, this.cur); } }
  fly(p: Partial<Pose>) {
    this.interrupt(); Object.assign(this.goal, p); this.cur.yaw = this.goal.yaw + Math.atan2(Math.sin(this.cur.yaw - this.goal.yaw), Math.cos(this.cur.yaw - this.goal.yaw)); }
}
