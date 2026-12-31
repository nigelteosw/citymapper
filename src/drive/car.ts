/**
 * Driving a vehicle by hand. No drawing and no browser APIs here, so that tests can drive it too.
 *
 * It is meant to be easy rather than exact: the wheels never turn further than the tyres could hold at that speed, so it goes where it is
 * pointed, and only the handbrake makes it slide. Tyres share their grip: turning hard takes away pull and slows the car to a speed at which
 * the bend is tight, so holding a key down through a junction works. Headings are compass ones, as for the camera: 0 is north (+y) and they grow clockwise.
 */
import { KINDS } from '../street/vehicle-spec.ts';

/** Seconds per step. At 50 m/s that is 40 cm, less than half the width of anything driven, so walls cannot be skipped. */
export const STEP = 1 / 120;
const G = 9.8;
/** Half width and height (m), pull and braking (m/s2), top speed (m/s) and how hard it corners (m/s2), in the order of KINDS. */
export const HANDLING = KINDS.map((k) => ({ wide: k.half, tall: k.tall, ...k.handling }));

export interface Floor { z: number; deck: boolean; wet?: boolean }
/** x0, y0, x1, y1 */
export type Side = readonly [number, number, number, number];
/** Another vehicle: its middle, the way it points, half its length and width, and its speed. */
export interface Other { x: number; y: number; z: number; dx: number; dy: number; long: number; wide: number; v: number }
export interface World {
  /** The surface a wheel at height z stands on. */
  floor(x: number, y: number, z: number): Floor;
  /** What stands in the way near the vehicle. Looked up once a frame, not once a step. */
  sides: Side[]; others: Other[];
}
/** go: -1 to 1, forward or back; steer: -1 (left) to 1 (right). */
export interface Input { go: number; steer: number; hand: boolean }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export class Car {
  kind: number;
  /** Midway between the axles; heights of the road under the front and rear axles. */
  x = 0; y = 0; front = 0; rear = 0; yaw = 0;
  vx = 0; vy = 0; steer = 0;
  /** How fast it is turning (rad/s, clockwise). */
  turning = 0;
  /** Turn of the wheels (rad), lean into bends, dip under braking, vertical suspension heave (m), last hit (m/s), and kerb step impulse. */
  spin = 0; roll = 0; dip = 0; heave = 0; hit = 0; kerb = 0; braking = false; wet = false;
  private fall = [0, 0]; private safe = { x: 0, y: 0, yaw: 0, front: 0, rear: 0 };
  private rollV = 0; private dipV = 0; private heaveV = 0; private wasFL = NaN; private wasFR = NaN; private gearWas = 0;
  constructor(kind = 0) { this.kind = kind; }
  get z() { return (this.front + this.rear) / 2; }
  get base() { return KINDS[this.kind]!.base; }
  get pitch() { return Math.atan2(this.front - this.rear, this.base); }
  /** Speed along the way it points; below 0 in reverse. */
  get speed() { return this.vx * Math.sin(this.yaw) + this.vy * Math.cos(this.yaw); }
  /** From the middle of the axles to the middle of the body. */
  get lead() { const K = KINDS[this.kind]!; return K.base / 2 + K.nose - K.long / 2; }

  place(x: number, y: number, z: number, yaw: number, w: World) {
    this.x = x; this.y = y; this.yaw = yaw; this.vx = this.vy = this.steer = this.turning = this.roll = this.dip = this.heave = this.hit = this.kerb = 0;
    this.rollV = this.dipV = this.heaveV = 0; this.wasFL = this.wasFR = NaN; this.gearWas = 0;
    this.fall = [0, 0]; this.wet = false;
    const s = Math.sin(yaw) * this.base / 2, c = Math.cos(yaw) * this.base / 2; this.front = w.floor(x + s, y + c, z).z; this.rear = w.floor(x - s, y - c, z).z; this.keep();
  }
  private keep() { this.safe = { x: this.x, y: this.y, yaw: this.yaw, front: this.front, rear: this.rear }; }

  step(i: Input, w: World, dt = STEP) {
    const H = HANDLING[this.kind]!; let s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = this.vx * s + this.vy * c, l = this.vx * c - this.vy * s; const v = Math.abs(f), grounded = this.fall[0] === 0 || this.fall[1] === 0;
    // steering: as far as the tyres would hold. Full lock takes the same time at any speed, so a tap is a small correction on an expressway too
    const slide = i.hand && v > 4, most = Math.min(.62, Math.atan(this.base / 4.9), Math.atan(this.base * H.turn * (slide ? 1.5 : 1) / Math.max(v * v, 1))), want = clamp(i.steer, -1, 1) * most, rate = Math.max(most, .02) * (want * this.steer < 0 || Math.abs(want) < Math.abs(this.steer) ? 6 : 3.2) * dt;
    const slow = Math.sqrt(H.turn * 10), work = Math.min(1, Math.abs(this.steer) / most) ** 2 * clamp((v - slow * .6) / 5, 0, 1);   // the share of the grip that goes into turning
    this.steer = clamp(this.steer + clamp(want - this.steer, -rate, rate), -most - .02, most + .02);
    let a = 0; this.braking = false;
    if (grounded) {
      const against = i.go && f * i.go < -.4;
      if (against) { a = Math.sign(i.go) * H.brake * Math.abs(i.go) * (1 - .35 * work); this.braking = true; }
      else if (i.go > 0) a = i.go * H.pull * (1 - (Math.max(0, f) / H.top) ** 2) * (1 - .9 * work); else if (i.go < 0) a = i.go * H.pull * .6 * (1 - Math.min(1, v / 7));
      const drag = (i.go ? .1 : 1.3) + .0009 * v * v * (i.go ? 0 : 1) + (i.hand ? 6 : 0) + work * H.turn * .5 * clamp((v - slow) / 6, 0, 1); a -= G * .6 * Math.sin(this.pitch);
      const still = !i.go && v < .4; if (still) { f = 0; a = 0; } else { const n = f + a * dt, d = drag * dt; f = Math.abs(n) <= d && !i.go ? 0 : n - Math.sign(n) * d; }
      const turn = f / this.base * Math.tan(this.steer); l -= this.turning * this.base / 2; this.turning = turn; this.yaw += turn * dt;
      // the rear wheels follow the front ones, so the middle moves a little into the bend; the tyres take off all other sideways speed, little of it with the handbrake on
      const vx = f * s + l * c, vy = f * c - l * s; s = Math.sin(this.yaw); c = Math.cos(this.yaw); f = vx * s + vy * c; l = vx * c - vy * s; const hold = (i.hand ? 4 : 26) * dt; l += turn * this.base / 2 - clamp(l, -hold, hold);
      // Spring-damper suspension: roll from cornering G (taller vehicles lean more), dip from accel/braking + gear-shift kicks, vertical heave
      const kmh = v * 3.6;
      const gNow = kmh < 18 ? 0 : kmh < 36 ? 1 : kmh < 58 ? 2 : kmh < 84 ? 3 : 4;
      if (gNow > this.gearWas && i.go > 0.3 && f > 2) this.dipV += 0.14;
      this.gearWas = gNow;
      const tall = H.tall > 2.4 ? 1.35 : 1;
      const targetRoll = clamp(-turn * f * 0.007 * tall, -0.085, 0.085);
      const targetDip = clamp(a * -0.0038, -0.035, 0.045);
      this.rollV += ((targetRoll - this.roll) * 32 - this.rollV * 6.2) * dt;
      this.dipV += ((targetDip - this.dip) * 36 - this.dipV * 7.0) * dt;
      this.heaveV += (-this.heave * 58 - this.heaveV * 7.2) * dt;
      this.roll = clamp(this.roll + this.rollV * dt, -0.09, 0.09);
      this.dip = clamp(this.dip + this.dipV * dt, -0.055, 0.06);
      this.heave = clamp(this.heave + this.heaveV * dt, -0.12, 0.12);
    }
    this.vx = f * s + l * c; this.vy = f * c - l * s; this.x += this.vx * dt; this.y += this.vy * dt; this.spin = (this.spin + f * dt / .33) % (2 * Math.PI);
    this.bump(w); this.settle(w, dt);
  }

  /** Push the body, taken as a row of discs, out of whatever it touches. */
  private bump(w: World) {
    const H = HANDLING[this.kind]!, K = KINDS[this.kind]!, r = H.wide, half = K.long / 2 - r, n = Math.max(2, Math.ceil(half / r) + 1);
    for (let k = 0; k < n; k++) {
      const at = this.lead - half + 2 * half * k / (n - 1); let s = Math.sin(this.yaw), c = Math.cos(this.yaw), px = this.x + s * at, py = this.y + c * at;
      const push = (nx: number, ny: number, deep: number, ovx = 0, ovy = 0) => {
        this.x += nx * deep; this.y += ny * deep; const turn = (c * nx - s * ny) * at * deep / (K.long * K.long / 5); this.yaw += clamp(turn, -.05, .05);   // touched at one end, it swings round
        const into = (this.vx - ovx) * nx + (this.vy - ovy) * ny; if (into < 0) { this.hit = Math.max(this.hit, -into); this.vx -= nx * into * 1.15; this.vy -= ny * into * 1.15; this.vx *= .998; this.vy *= .998; }
        s = Math.sin(this.yaw); c = Math.cos(this.yaw); px = this.x + s * at; py = this.y + c * at;
      };
      for (const [x0, y0, x1, y1] of w.sides) {
        const dx = x1 - x0, dy = y1 - y0, t = clamp(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1), ex = px - x0 - dx * t, ey = py - y0 - dy * t, d = Math.hypot(ex, ey);
        if (d < r && d > 1e-6) push(ex / d, ey / d, r - d);
      }
      for (const o of w.others) {
        if (Math.abs(o.z - this.z) > 2.5) continue; const rx = px - o.x, ry = py - o.y, u = rx * o.dx + ry * o.dy, q = rx * -o.dy + ry * o.dx, du = Math.abs(u) - o.long, dq = Math.abs(q) - o.wide; if (du > r || dq > r) continue;
        let a: number, b: number, deep: number;
        if (du > 0 && dq > 0) { const d = Math.hypot(du, dq); if (d >= r) continue; a = Math.sign(u) * du / d; b = Math.sign(q) * dq / d; deep = r - d; } else if (du > dq) { a = Math.sign(u) || 1; b = 0; deep = r - du; } else { a = 0; b = Math.sign(q) || 1; deep = r - dq; }
        push(a * o.dx - b * o.dy, a * o.dy + b * o.dx, Math.min(deep, .3), o.dx * o.v, o.dy * o.v);
      }
    }
  }
  /** Stand all four wheels on what is under them, detect sharp kerb steps, or let the body fall. */
  private settle(w: World, dt: number) {
    const H = HANDLING[this.kind]!;
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), hb = this.base / 2, hw = H.wide * 0.82;
    const fx = this.x + sn * hb, fy = this.y + cs * hb, rx = this.x - sn * hb, ry = this.y - cs * hb;
    // Left vector is (-cs, sn)
    const flF = w.floor(fx - cs * hw, fy + sn * hw, this.front), frF = w.floor(fx + cs * hw, fy - sn * hw, this.front);
    const rlF = w.floor(rx - cs * hw, ry + sn * hw, this.rear), rrF = w.floor(rx + cs * hw, ry - sn * hw, this.rear);
    const F = [
      { z: (flF.z + frF.z) * 0.5, deck: flF.deck || frF.deck, wet: !!(flF.wet || frF.wet) },
      { z: (rlF.z + rrF.z) * 0.5, deck: rlF.deck || rrF.deck, wet: !!(rlF.wet || rrF.wet) },
    ] as const;
    const z = [this.front, this.rear];
    if (F.some((q, k) => q.wet || q.z > z[k]! + .9)) {      // the sea, or a face too steep to climb
      this.wet = F.some((q) => q.wet); this.hit = Math.max(this.hit, Math.hypot(this.vx, this.vy)); const b = this.safe; this.x = b.x; this.y = b.y; this.yaw = b.yaw; this.front = b.front; this.rear = b.rear; this.vx *= -.2; this.vy *= -.2; this.wasFL = this.wasFR = NaN; return;
    }
    // Kerb step detection: a sharp wheel height jump (subtracting normal ramp climb) kicks suspension heave & roll
    const av = Math.hypot(this.vx, this.vy);
    if (Number.isFinite(this.wasFL) && av > 1.2) {
      const kL = Math.abs(flF.z - this.wasFL) - av * dt * 0.25;
      const kR = Math.abs(frF.z - this.wasFR) - av * dt * 0.25;
      const step = Math.max(kL, kR);
      if (step > 0.055 && step < 0.45) {
        this.heaveV += clamp(av * 0.045, 0.06, 0.35);
        this.rollV += (flF.z > frF.z ? 1 : -1) * clamp(av * 0.035, 0.05, 0.28);
        this.kerb = Math.max(this.kerb, clamp(av * 0.22, 0.3, 2.2));
      }
    }
    this.wasFL = flF.z; this.wasFR = frF.z;
    F.forEach((q, k) => {
      const drop = z[k]! - q.z;
      if (drop > .25 || this.fall[k]! > 0 && drop > 0) { this.fall[k]! += G * dt; z[k] = Math.max(q.z, z[k]! - this.fall[k]! * dt); if (z[k] === q.z) { this.hit = Math.max(this.hit, this.fall[k]! * .4); this.heaveV -= Math.min(0.6, this.fall[k]! * 0.08); this.fall[k] = 0; } }
      else { this.fall[k] = 0; z[k]! -= drop * Math.min(1, dt * (drop < 0 ? 30 : 22)); }
    });
    [this.front, this.rear] = z as [number, number]; this.keep();
  }
}

// --- what is in the way

export interface Walls { x: number; y: number; walls: Uint32Array }
const BOX = 32, ACROSS = 64;
interface Sorted { x: number; y: number; at: Uint32Array; ids: Uint32Array; walls: Uint32Array }
/** The walls of a tile by 32 m squares, so that those near a point are found at once. */
function sort(t: Walls): Sorted {
  const w = t.walls, n = ACROSS * ACROSS, at = new Uint32Array(n + 1), cell = (v: number) => clamp(Math.floor(v / BOX), 0, ACROSS - 1); let ids = new Uint32Array(0), next = at;
  for (const pass of [0, 1]) {   // count, then fill
    if (pass) { for (let k = 0; k < n; k++) at[k + 1]! += at[k]!; ids = new Uint32Array(at[n]!); for (let k = n; k > 0; k--) at[k] = at[k - 1]!; at[0] = 0; next = at.slice(); }
    for (let i = 0; i < w.length; i += 4) {
      const a = w[i]!, b = w[i + 1]!, x0 = (a & 0xffff) / 32, y0 = (a >>> 16) / 32, x1 = (b & 0xffff) / 32, y1 = (b >>> 16) / 32;
      for (let q = cell(Math.min(y0, y1)), qe = cell(Math.max(y0, y1)); q <= qe; q++) for (let p = cell(Math.min(x0, x1)), pe = cell(Math.max(x0, x1)); p <= pe; p++) { const k = q * ACROSS + p; if (pass) ids[next[k]!++] = i; else at[k]!++; }
    }
  }
  return { x: t.x - 512, y: t.y - 512, at, ids, walls: w };
}
/** Building walls near a moving point. Tiles are sorted one at a time, nearest first, so that driving into a new area never holds up a frame. */
export class Obstacles {
  private done = new Map<Walls, Sorted>(); private tiles: () => readonly Walls[];
  constructor(tiles: () => readonly Walls[]) { this.tiles = tiles; }
  /** Sort at most `most` more tiles within reach, and forget those left far behind. */
  ready(x: number, y: number, most = 1) {
    const off = (t: Walls) => Math.hypot(Math.max(t.x - x, 0, x - t.x - 1000), Math.max(t.y - y, 0, y - t.y - 1000));
    for (const t of this.done.keys()) if (off(t) > 1200) this.done.delete(t);
    const todo = this.tiles().filter((t) => t.walls.length && !this.done.has(t) && off(t) < 400).sort((a, b) => off(a) - off(b)); for (const t of todo.slice(0, most)) this.done.set(t, sort(t));
    return todo.length <= most;
  }
  /** Walls within r metres of a point that a body from `lo` to `hi` would meet. */
  near(x: number, y: number, r: number, lo: number, hi: number): Side[] {
    const out: Side[] = [], seen = new Set<number>();
    for (const t of this.done.values()) {
      const u = x - t.x, v = y - t.y; if (u < -r || v < -r || u > 2048 + r || v > 2048 + r) continue; seen.clear();
      for (let q = Math.max(0, Math.floor((v - r) / BOX)); q <= Math.min(ACROSS - 1, Math.floor((v + r) / BOX)); q++) for (let p = Math.max(0, Math.floor((u - r) / BOX)); p <= Math.min(ACROSS - 1, Math.floor((u + r) / BOX)); p++) {
        const k = q * ACROSS + p;
        for (let j = t.at[k]!; j < t.at[k + 1]!; j++) {
          const i = t.ids[j]!; if (seen.has(i)) continue; seen.add(i); const z = t.walls[i + 2]!; if ((z & 0xffff) / 100 - 60 > hi || (z >>> 16) / 100 - 60 < lo) continue;
          const a = t.walls[i]!, b = t.walls[i + 1]!, x0 = (a & 0xffff) / 32, y0 = (a >>> 16) / 32, x1 = (b & 0xffff) / 32, y1 = (b >>> 16) / 32;
          if (Math.min(x0, x1) > u + r || Math.max(x0, x1) < u - r || Math.min(y0, y1) > v + r || Math.max(y0, y1) < v - r) continue; out.push([x0 + t.x, y0 + t.y, x1 + t.x, y1 + t.y]);
        }
      }
    }
    return out;
  }
}
/** Do two segments cross? */
export function crosses(a: Side, b: Side): boolean {
  const side = (s: Side, x: number, y: number) => (s[2] - s[0]) * (y - s[1]) - (s[3] - s[1]) * (x - s[0]);
  return side(a, b[0], b[1]) * side(a, b[2], b[3]) < 0 && side(b, a[0], a[1]) * side(b, a[2], a[3]) < 0;
}
