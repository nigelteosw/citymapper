/**
 * People on the pavements and at bus stops, near the eye. No drawing and no browser APIs here, so tests can run it.
 *
 * Like the traffic, people are moved a few times a second: each step gives where everyone is now and will be one step on, and the GPU does the rest.
 * They walk along the pavements of life.bin, go round corners, cross small roads as they come to them and large ones when the cars have red,
 * wait at bus stops, and get on and off the buses that call there.
 */
import type { Life, Stop } from './life.ts';
import { held } from './times.ts';
import type { Call } from './traffic.ts';
export type { Call };

/** Seconds between steps. */
export const PACE = .2;
/** Numbers per person handed to the GPU: x, y, z, heading and stride now, the same a step later, then how they look and what they are doing, as bits. */
export const PERSON = 12;
/** How far off (m) people are kept, and from how near they fade in. */
export const REACH = 420;
const CELL = 200, FREE = 0, WALKING = 1, BETWEEN = 2, HELD = 3, WAITING = 4, BOARDING = 5, ALIGHTED = 6;
/** What someone is doing, for the drawing: walking, standing, sitting. */
export const WALK = 0, STAND = 1, SIT = 2;

export interface Watcher { x: number; y: number; z: number; dx: number; dy: number; wide: number }

/** How many are about at an hour of the day, 0 to 1. */
export function bustle(hour: number): number {
  const at: [number, number][] = [[0, .12], [2, .04], [5, .06], [6.5, .5], [8, 1], [9.5, .75], [12, 1], [14, .8], [18, 1], [20.5, .9], [22.5, .45], [24, .12]]; const k = at.findIndex(([h]) => h >= hour); if (k <= 0) return at[0]![1];
  const [a, p] = at[k - 1]!, [b, q] = at[k]!; return p + (q - p) * (hour - a) / (b - a);
}
/** How busy the stations and trains are. Never as empty as the pavements: whoever looks in late at night should still see people come, wait and go. */
export const stir = (hour: number) => .45 + .55 * bustle(hour);
/** People per metre of pavement. */
export const crowding = (busy: number) => .24 * (busy / 255) ** .7;

/** Someone on their way from the pavement into a station, or back: where they are to be seen, and who they are. */
export interface Walker { x: number; y: number; z: number; turn: number; stride: number; look: number; speed: number }

export class Crowd {
  count = 0; time = 0; /** 0 to 1: rain puts umbrellas up and keeps some at home. */ rain = 0; hour = 12;
  readonly most: number; readonly life: Life; private ground: (x: number, y: number) => number; private seed: number;
  private state: Uint8Array; private x: Float32Array; private y: Float32Array; private z: Float32Array; private turn: Float32Array; private stride: Float32Array; private was: Float32Array; private look: Uint32Array; private pose: Uint8Array; private age: Uint8Array;
  private run: Int32Array; private s: Float32Array; private way: Int8Array; private side: Float32Array; private speed: Float32Array;
  /** Where someone off the pavement is bound for, and what then: a link, a place at a stop, a door. */
  private gx: Float32Array; private gy: Float32Array; private link: Int32Array; private stop: Int32Array; private slot: Int8Array; private wait: Float32Array;
  private free: number[] = []; private cells = new Map<number, number[]>(); private active = new Map<number, number>(); private nearStops = new Map<number, Int32Array>(); private stopCells = new Map<number, number[]>(); private seen = new Map<number, number>(); private looked = -9;
  private corner = new Map<number, [number, number] | null>();

  constructor(life: Life, ground: (x: number, y: number) => number, most: number, seed = 1) {
    this.life = life; this.ground = ground; this.most = most; this.seed = seed; const f = () => new Float32Array(most), i = () => new Int32Array(most), b = () => new Uint8Array(most);
    this.state = b(); this.x = f(); this.y = f(); this.z = f(); this.turn = f(); this.stride = f(); this.was = new Float32Array(most * 5); this.look = new Uint32Array(most); this.pose = b(); this.age = b(); this.run = i(); this.s = f(); this.way = new Int8Array(most); this.side = f(); this.speed = f();
    this.gx = f(); this.gy = f(); this.link = i(); this.stop = i(); this.slot = new Int8Array(most); this.wait = f(); for (let k = most; k--;) this.free.push(k);
    const w = life.walks, put = (m: Map<number, number[]>, x: number, y: number, v: number) => { const k = this.key(x, y), l = m.get(k); if (!l) m.set(k, [v]); else if (l.at(-1) !== v) l.push(v); };
    for (let r = 0; r < w.runs; r++) put(this.cells, (w.x[w.first[r]!]! + w.x[w.first[r + 1]! - 1]!) / 2, (w.y[w.first[r]!]! + w.y[w.first[r + 1]! - 1]!) / 2, r);
    life.stops.forEach((s, k) => put(this.stopCells, s.x, s.y, k));
  }
  private key(x: number, y: number) { return Math.floor(x / CELL) * 4096 + Math.floor(y / CELL); }
  private random() { let t = this.seed = this.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  // --- people
  private add(state: number, x: number, y: number): number {
    const i = this.free.pop(); if (i === undefined) return -1; this.state[i] = state; this.x[i] = x; this.y[i] = y; this.z[i] = this.ground(x, y) + .06; this.stride[i] = this.random() * 6.28; this.age[i] = 0; this.pose[i] = WALK; this.link[i] = this.stop[i] = -1; this.slot[i] = -1; this.wait[i] = 0;
    const [look, speed] = someone(() => this.random()); this.look[i] = look; this.speed[i] = speed; this.side[i] = (this.random() - .5) * .9; this.turn[i] = this.random() * 6.28; this.count++; return i;
  }
  private remove(i: number) { if (this.slot[i]! >= 0) { const s = this.nearStops.get(this.stop[i]!); if (s) s[this.slot[i]!] = -1; } this.state[i] = FREE; this.count--; this.free.push(i); }
  private p = [0, 0, 0];
  /** Point s metres along run r, `side` metres to the left, and the way the run goes there, into this.p. */
  private at(r: number, s: number, side: number) {
    const w = this.life.walks; let a = w.first[r]!; const last = w.first[r + 1]! - 1; while (a < last - 1 && w.s[a + 1]! < s) a++;
    const l = w.s[a + 1]! - w.s[a]! || 1, t = Math.max(0, Math.min(1, (s - w.s[a]!) / l)), dx = (w.x[a + 1]! - w.x[a]!) / l, dy = (w.y[a + 1]! - w.y[a]!) / l; this.p[0] = w.x[a]! + dx * l * t - dy * side; this.p[1] = w.y[a]! + dy * l * t + dx * side; this.p[2] = Math.atan2(dy, dx);
  }
  private stroll(r: number, s: number, way: number) { this.at(r, s, 0); const i = this.add(WALKING, this.p[0]!, this.p[1]!); if (i < 0) return; this.run[i] = r; this.s[i] = s; this.way[i] = way; this.at(r, s, this.side[i]!); this.x[i] = this.p[0]!; this.y[i] = this.p[1]!; this.turn[i] = this.p[2]! + (way < 0 ? Math.PI : 0);
    if (this.life.walks.park[r] && this.random() < .22) { this.look[i] = runner(this.look[i]!); this.speed[i] = 2.3 + this.random() * .9; } }

  // --- at a stop
  /** Places to wait at a stop: six on the two seats where it has a roof, the rest standing. */
  private place(s: Stop, slot: number): [number, number, number] { const u = slot < 6 && s.roof ? [-3.6, -2.9, -2.2, -.6, .1, .8][slot]! : [2.2, 3.1, -1.6, 4, -4.4, 1.5, 5, -5.3, 2.7, 3.6, -3.4, -.4][slot % 12]!, v = slot < 6 && s.roof ? .62 : [.25, .85, .1, .5, .7, 0][slot % 6]! + s.back; return [s.x + s.dx * u - s.dy * v, s.y + s.dy * u + s.dx * v, Math.atan2(-s.dx, s.dy)]; }
  /** The pavement nearest a stop, on its own side of the road: which run, and how far along it. */
  private beside(k: number): [number, number] | null {
    let c = this.corner.get(k); if (c !== undefined) return c; const s = this.life.stops[k]!, w = this.life.walks; let best = 14; c = null;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const r of this.cells.get(this.key(s.x + i * CELL, s.y + j * CELL)) ?? []) for (let a = w.first[r]!; a < w.first[r + 1]! - 1; a++) {
      const l = w.s[a + 1]! - w.s[a]! || 1, dx = (w.x[a + 1]! - w.x[a]!) / l, dy = (w.y[a + 1]! - w.y[a]!) / l, t = Math.max(0, Math.min(l, (s.x - w.x[a]!) * dx + (s.y - w.y[a]!) * dy)), ux = w.x[a]! + dx * t - s.x, uy = w.y[a]! + dy * t - s.y, d = Math.hypot(ux, uy); if (ux * s.dy - uy * s.dx > 2) continue; if (d < best) { best = d; c = [r, w.s[a]! + t]; }
    }
    this.corner.set(k, c); return c;
  }
  private waits(i: number, k: number, slot: number, there: boolean) {
    const s = this.life.stops[k]!, [x, y, t] = this.place(s, slot); this.nearStops.get(k)![slot] = i; this.state[i] = WAITING; this.stop[i] = k; this.slot[i] = slot; this.gx[i] = x; this.gy[i] = y; if (there) { this.x[i] = x; this.y[i] = y; this.turn[i] = t; }
  }
  /** Who is waiting at a stop, and where. */
  waiting(k: number) { return [...this.nearStops.get(k) ?? []].filter((i) => i >= 0 && this.state[i] === WAITING).length; }

  /** Which pavements and stops have people: those near the eye and roughly in view. */
  private survey(eye: Watcher) {
    const w = this.life.walks, on = new Map<number, number>(), much = bustle(this.hour) * (1 - .45 * this.rain), flat = Math.sqrt(Math.max(0, REACH * REACH - eye.z * eye.z)), seen = (x: number, y: number, had: boolean) => { const u = x - eye.x, v = y - eye.y, d = Math.hypot(u, v); return d < flat + (had ? 60 : 30) && (d < 110 || Math.abs(Math.atan2(eye.dx * v - eye.dy * u, eye.dx * u + eye.dy * v)) < eye.wide + (had ? .7 : .4)); };
    let want = 0; const stops = new Set<number>();
    if (eye.z < REACH) for (let i = Math.floor((eye.x - flat - 100) / CELL); i <= (eye.x + flat + 100) / CELL; i++) for (let j = Math.floor((eye.y - flat - 100) / CELL); j <= (eye.y + flat + 100) / CELL; j++) {
      const k = i * 4096 + j; for (const r of this.cells.get(k) ?? []) { const a = w.first[r]!, b = w.first[r + 1]! - 1, had = this.active.has(r); if (seen(w.x[a]!, w.y[a]!, had) || seen(w.x[b]!, w.y[b]!, had) || seen((w.x[a]! + w.x[b]!) / 2, (w.y[a]! + w.y[b]!) / 2, had)) { const n = w.long[r]! * crowding(w.busy[r]!) * much; on.set(r, n); want += n; } }
      for (const s of this.stopCells.get(k) ?? []) if (seen(this.life.stops[s]!.x, this.life.stops[s]!.y, this.nearStops.has(s))) stops.add(s);
    }
    const room = this.most * .8 / Math.max(want, 1), k = Math.min(1, room); if (k < 1) for (const [r, n] of on) on.set(r, n * k);
    for (let i = 0; i < this.most; i++) { const q = this.state[i]!; if (q === FREE) continue; if (q === WALKING || q === BETWEEN || q === HELD ? !on.has(this.run[i]!) : !stops.has(this.stop[i]!)) this.remove(i); }
    const first = !this.active.size && !this.count; for (const s of [...this.nearStops.keys()]) if (!stops.has(s)) this.nearStops.delete(s);
    for (const [r, n] of on) if (!this.active.has(r)) for (let c = Math.floor(n + this.random()); c--;) this.stroll(r, this.random() * w.long[r]!, this.random() < .5 ? 1 : -1);
    for (const s of stops) if (!this.nearStops.has(s)) { this.nearStops.set(s, new Int32Array(12).fill(-1)); for (let c = this.liking(s, much); c--;) this.join(s, true); }
    this.active = on; void first;
    // people come out of doors and go in again, so that no street empties or fills up
    const have = new Map<number, number>(); for (let i = 0; i < this.most; i++) if (this.state[i] === WALKING) have.set(this.run[i]!, (have.get(this.run[i]!) ?? 0) + 1);
    for (const [r, n] of on) { const h = have.get(r) ?? 0; if (h < n * .7 - .5 && this.random() < .5) this.stroll(r, this.random() * w.long[r]!, this.random() < .5 ? 1 : -1); }
    for (let i = 0; i < this.most; i++) if (this.state[i] === WALKING && this.age[i]! > 60) { const r = this.run[i]!, n = on.get(r)!, h = have.get(r)!; if (h > n * 1.6 + 1.5 && this.random() < .25) { this.age[i] = 255; have.set(r, h - 1); } }
    for (const s of stops) if (this.waiting(s) < this.liking(s, much) && this.random() < .22) this.join(s, false);
  }
  /** How many a stop usually has waiting: always the same for one stop at one hour. */
  private liking(k: number, much: number) { const c = this.beside(k), busy = c ? this.life.walks.busy[c[0]]! : 8; return Math.min(11, Math.round((1 + (k * 7919 % 5) * .7 + busy / 26) * much)); }
  private join(k: number, there: boolean) {
    const taken = this.nearStops.get(k)!, open = [...taken.keys()].filter((q) => taken[q]! < 0); if (!open.length) return; const slot = open[Math.floor(this.random() * open.length)]!;
    const c = this.beside(k), s = this.life.stops[k]!; let x = s.x, y = s.y; if (!there && c) { const l = this.life.walks.long[c[0]]!; this.at(c[0], Math.max(0, Math.min(l, c[1] + (this.random() < .5 ? -14 : 14))), 0); [x, y] = this.p as [number, number]; } const i = this.add(WAITING, x, y); if (i >= 0) this.waits(i, k, slot, there);
  }

  /** Move everyone on by one step. `calls` are the buses standing at stops, `clock` the time the traffic lights go by. */
  step(eye: Watcher, calls: readonly Call[] = [], clock = this.time) {
    const dt = PACE, w = this.life.walks; this.time += dt; if (this.time - this.looked > .95) { this.looked = this.time; this.survey(eye); }
    for (let i = 0; i < this.most; i++) if (this.state[i]) { const o = i * 5; this.was[o] = this.x[i]!; this.was[o + 1] = this.y[i]!; this.was[o + 2] = this.z[i]!; this.was[o + 3] = this.turn[i]!; this.was[o + 4] = this.stride[i]!; }
    for (const c of calls) {
      if (this.seen.has(c.id) || !this.nearStops.has(c.stop)) continue; this.seen.set(c.id, this.time); let k = 0;
      for (const i of this.nearStops.get(c.stop)!) if (i >= 0 && this.state[i] === WAITING && (k === 0 || this.random() < .75) && k * .8 + Math.hypot(this.x[i]! - c.inX, this.y[i]! - c.inY) / (this.speed[i]! * 1.25) < c.left - 1) { this.nearStops.get(c.stop)![this.slot[i]!] = -1; this.slot[i] = -1; this.state[i] = BOARDING; this.gx[i] = c.inX; this.gy[i] = c.inY; this.wait[i] = k++ * .8; }
      const on = this.beside(c.stop); for (let n = 1 + Math.floor(this.random() * 3.4), q = 0; q < n; q++) {
        const slot = on ? -1 : this.nearStops.get(c.stop)!.indexOf(-1); if (!on && slot < 0) break; const i = this.add(ALIGHTED, c.outX, c.outY); if (i < 0) break; this.stop[i] = c.stop; this.wait[i] = .6 + q * 1.3;
        if (!on) { this.waits(i, c.stop, slot, false); this.state[i] = ALIGHTED; continue; }      // with no pavement by, they stay to change buses
        this.run[i] = on[0]; this.s[i] = Math.max(0, Math.min(w.long[on[0]]!, on[1] + (this.random() - .5) * 8)); this.at(on[0], this.s[i]!, this.side[i]!); this.gx[i] = this.p[0]!; this.gy[i] = this.p[1]!;
      }
    }
    for (const [id, t] of this.seen) if (this.time - t > 90) this.seen.delete(id);
    for (let i = 0; i < this.most; i++) {
      const q = this.state[i]!; if (!q) continue; if (this.age[i] === 255) { this.remove(i); continue; } if (this.age[i]! < 250) this.age[i]!++;
      let v = this.speed[i]! * dt * (1 + .12 * this.rain); this.pose[i] = WALK;
      if (this.wait[i]! > 0 && (q === BOARDING || q === ALIGHTED)) { this.wait[i]! -= dt; this.pose[i] = STAND; continue; }
      if (q === WALKING) {
        const r = this.run[i]!, d = this.way[i]!, s = this.s[i]! + v * d; if (s >= 0 && s <= w.long[r]!) { this.s[i] = s; this.at(r, s, this.side[i]! * (d < 0 ? -1 : 1)); this.go(i, this.p[0]!, this.p[1]!); }
        else this.onward(i, r, d > 0 ? 1 : 0);
        continue;
      }
      if (q === HELD) {      // at the kerb, until the cars have red for as long as it takes to cross
        const l = this.link[i]!, code = w.kind[l]! - 2, lamp = w.lamp[l]!, far = Math.hypot(this.gx[i]! - this.x[i]!, this.gy[i]! - this.y[i]!) / this.speed[i]!; this.pose[i] = STAND; this.face(i, Math.atan2(this.gy[i]! - this.y[i]!, this.gx[i]! - this.x[i]!));
        if (held(code, lamp, clock) && held(code, lamp, clock + Math.min(far, 9) * .5) && held(code, lamp, clock + Math.min(far, 9))) { this.state[i] = BETWEEN; this.speed[i] = Math.min(1.75, this.speed[i]! * 1.08); }
        continue;
      }
      const dx = this.gx[i]! - this.x[i]!, dy = this.gy[i]! - this.y[i]!, left = Math.hypot(dx, dy); if (q === BOARDING) v *= 1.25;
      if (left > v) { this.go(i, this.x[i]! + dx / left * v, this.y[i]! + dy / left * v); continue; }
      if (q === WAITING) { const s = this.life.stops[this.stop[i]!]!, [x, y, t] = this.place(s, this.slot[i]!); this.x[i] = x; this.y[i] = y; this.z[i] = s.z + .13; this.pose[i] = this.slot[i]! < 6 && s.roof ? SIT : STAND; this.face(i, t); continue; }
      if (q === BOARDING) { this.remove(i); continue; }
      if (q === ALIGHTED) { if (this.slot[i]! >= 0) { this.state[i] = WAITING; continue; } this.state[i] = WALKING; this.way[i] = this.random() < .5 ? 1 : -1; continue; }
      const l = this.link[i]!, r = this.run[i] = w.to[l]!; this.way[i] = w.end[l] ? -1 : 1; this.s[i] = w.end[l] ? w.long[r]! : 0; this.state[i] = WALKING; if (!this.active.has(r)) this.age[i] = 255;
    }
  }
  private face(i: number, to: number) { const d = Math.atan2(Math.sin(to - this.turn[i]!), Math.cos(to - this.turn[i]!)); this.turn[i]! += Math.max(-1.1, Math.min(1.1, d)); }
  private go(i: number, x: number, y: number) {
    const dx = x - this.x[i]!, dy = y - this.y[i]!, d = Math.hypot(dx, dy); if (d > .02) this.face(i, Math.atan2(dy, dx)); this.x[i] = x; this.y[i] = y; this.z[i] = this.ground(x, y) + .06; this.stride[i]! += d * 4.5;
  }
  /** At the end of a pavement: choose a way on, or turn back. */
  private onward(i: number, r: number, end: 0 | 1) {
    const w = this.life.walks, a = w.linkAt[2 * r + end]!, b = w.linkAt[2 * r + end + 1]!; let sum = 0, pick = -1;
    for (let l = a; l < b; l++) { const f = (w.kind[l]! > 1 ? .35 : w.kind[l] ? .5 : 1) * (this.active.has(w.to[l]!) ? 1 : .15) * (.3 + w.busy[w.to[l]!]! / 60); sum += f; if (this.random() * sum < f) pick = l; }
    if (pick < 0 || this.random() < .04) { this.way[i] = -this.way[i]!; this.side[i] = -this.side[i]!; return; }
    const to = w.to[pick]!, e = w.end[pick]! ? w.long[to]! : 0; this.at(to, e, this.side[i]! * (w.end[pick] ? -1 : 1)); this.gx[i] = this.p[0]!; this.gy[i] = this.p[1]!; this.link[i] = pick; this.state[i] = w.kind[pick]! > 1 ? HELD : BETWEEN;
  }

  // --- to and from the stations (src/rail/station/passengers.ts)
  /** How far into the present step the picture is, 0 to 1; whether someone came or went since `write`. */
  shown = 1; changed = false;
  /** Someone who walks past this point of a pavement just now leaves the crowd; null if nobody does. */
  take(run: number, s: number): Walker | null {
    let best = 1.2, i = -1; if (!this.active.has(run)) return null; for (let k = 0; k < this.most; k++) if (this.state[k] === WALKING && this.run[k] === run && this.age[k]! > 2 && this.age[k]! < 251) { const d = Math.abs(this.s[k]! - s); if (d < best) { best = d; i = k; } } if (i < 0) return null;
    const o = i * 5, at = (k: number, to: number) => this.was[o + k]! + (to - this.was[o + k]!) * this.shown, who = { x: at(0, this.x[i]!), y: at(1, this.y[i]!), z: at(2, this.z[i]!), turn: at(3, this.turn[i]!), stride: at(4, this.stride[i]!), look: this.look[i]!, speed: this.speed[i]! }; this.remove(i); this.changed = true; return who;
  }
  /** The way along a pavement to this point of it from up to `far` metres off, as x, y, x, y and so on: from further along it, or from behind (`way` -1). */
  along(run: number, s: number, way: number, far: number): number[] {
    const w = this.life.walks, end = w.s[w.first[run + 1]! - 1]!, from = Math.max(0, Math.min(end, s + way * far)), n = Math.ceil(Math.abs(from - s) / 2), out: number[] = []; for (let k = 0; k < n; k++) { this.at(run, from + (s - from) * k / n, 0); out.push(this.p[0]!, this.p[1]!); } return out;
  }
  /** Someone joins the crowd at this point of a pavement, walking as they were. */
  give(run: number, s: number, who: Walker) {
    if (!this.active.has(run)) return; const way = (this.at(run, s, 0), Math.cos(who.turn - this.p[2]!) < 0 ? -1 : 1), t = this.p[2]!, side = -(who.x - this.p[0]!) * Math.sin(t) + (who.y - this.p[1]!) * Math.cos(t), i = this.add(WALKING, who.x, who.y); if (i < 0) return;
    this.run[i] = run; this.s[i] = s; this.way[i] = way; this.side[i] = Math.max(-.9, Math.min(.9, side)) * way; this.look[i] = who.look; this.speed[i] = who.speed; this.turn[i] = who.turn; this.stride[i] = who.stride; this.age[i] = 2; this.changed = true;
    const o = i * 5, v = who.speed * PACE, f = this.shown, dx = Math.cos(who.turn) * v, dy = Math.sin(who.turn) * v; this.was.set([who.x - dx * f, who.y - dy * f, who.z, who.turn, who.stride - v * 4.5 * f], o); this.x[i] = who.x + dx * (1 - f); this.y[i] = who.y + dy * (1 - f); this.z[i] = who.z; this.stride[i] = who.stride + v * 4.5 * (1 - f);
  }

  /** Write what the GPU needs, farthest first in three bands: beyond `mid` metres, beyond `close`, and nearer. Returns how many in all, and how many are in the last two and the last. */
  write(out: Float32Array, eye: Watcher, close: number, mid = close): [number, number, number] {
    this.changed = false; const bits = new Uint32Array(out.buffer, out.byteOffset, out.length); let n = 0; const put = (i: number) => {
      const o = n++ * PERSON, k = i * 5, fresh = this.age[i]! <= 1; if (fresh) out.set([this.x[i]!, this.y[i]!, this.z[i]!, this.turn[i]!, this.stride[i]!], o); else for (let c = 0; c < 5; c++) out[o + c] = this.was[k + c]!;
      out[o + 5] = this.x[i]!; out[o + 6] = this.y[i]!; out[o + 7] = this.z[i]!; out[o + 8] = this.turn[i]!; out[o + 9] = this.stride[i]!; bits[o + 10] = this.look[i]!; bits[o + 11] = this.pose[i]! | (fresh ? 1 : this.age[i] === 255 ? 2 : 0) << 2 | (this.rain > .15 ? 16 : 0);
    };
    const off = (i: number) => (this.x[i]! - eye.x) ** 2 + (this.y[i]! - eye.y) ** 2 + eye.z ** 2, band = (from: number, to: number) => { for (let i = 0; i < this.most; i++) if (this.state[i]) { const d = off(i); if (d >= from * from && d < to * to) put(i); } return n; };
    const a = band(Math.max(mid, close), 1e6), b = band(close, Math.max(mid, close)), c = band(0, close); return [c, c - a, c - b];
  }
  /** For tests: everyone, where they are and what they are doing. */
  list() { const r = []; for (let i = 0; i < this.most; i++) if (this.state[i]) r.push({ id: i, state: this.state[i]!, x: this.x[i]!, y: this.y[i]!, z: this.z[i]!, stop: this.stop[i]!, link: this.link[i]!, pose: this.pose[i]! }); return r; }
}
export const STATES = { WALKING, BETWEEN, HELD, WAITING, BOARDING, ALIGHTED } as const;

// --- how people look. Bits: hair 0-2, legs 3-4, top 5-8, bottom 9-11, skin 12-14, bag 15-16, height 17-19, hair colour 20-21, phone 22, umbrella 23
export const HAIR = { short: 0, long: 1, bun: 2, tudung: 3, cap: 4, bald: 5 } as const, LEGS = { trousers: 0, shorts: 1, skirt: 2, long: 3 } as const, BAG = { none: 0, backpack: 1, tote: 2 } as const;
export const SKIN = [0xf0cda8, 0xe6bb92, 0xd8a679, 0xc08a5e, 0x9c6a44, 0x7a4e33, 0xeac39c, 0x6a4029], HAIRS = [0x17130f, 0x2b1e16, 0x8f8b86, 0x5a3a22];
/** The last three are uniforms: school white, the army's green, and the orange of a cleaner's vest. */
export const TOPS = [0xf4f3ef, 0x24262b, 0x3b6ea8, 0xc7423a, 0xe7b740, 0x6f9f6b, 0x8f7fb8, 0xd98ba0, 0x5fb0b5, 0x9fa6ab, 0x274060, 0xd9753b, 0xefe3cb, 0xfafafa, 0x5b6b46, 0xf07a22];
export const BOTTOMS = [0x23262c, 0x34507a, 0x8a7d66, 0x55595e, 0x20304e, 0x4f5d3c, 0xc9bda4, 0x7a2f38];
/** The same person out for a run: in shorts, with nothing to carry, and hair short or tied up. */
export const runner = (look: number) => { const hair = look & 7; return look & ~(7 | 3 << 3 | 3 << 15 | 3 << 22) | (hair === HAIR.long ? HAIR.bun : hair) | (hair === HAIR.tudung ? LEGS.trousers : LEGS.shorts) << 3; };
/** Someone at random, as the city's streets have them: how they look, and how fast they walk (m/s). */
export function someone(random: () => number): [number, number] {
  const r = random(), pick = <T>(l: readonly T[]) => l[Math.floor(random() * l.length)]!; let hair: number = HAIR.short, legs: number = LEGS.trousers, top = Math.floor(random() * 13), bottom = Math.floor(random() * 5), bag: number = random() < .22 ? BAG.backpack : random() < .2 ? BAG.tote : BAG.none, tall = 2 + Math.floor(random() * 5), colour = random() < .8 ? 0 : random() < .7 ? 1 : 3, speed = 1.15 + random() * .4;
  let skin = random() < .7 ? pick([0, 1, 2, 6]) : random() < .55 ? pick([2, 3]) : pick([4, 5, 7]);
  if (r < .34) { hair = random() < .82 ? HAIR.short : HAIR.cap; legs = random() < .45 ? LEGS.shorts : LEGS.trousers; tall++; }
  else if (r < .64) { hair = random() < .6 ? HAIR.long : HAIR.bun; legs = pick([LEGS.trousers, LEGS.shorts, LEGS.skirt, LEGS.trousers]); if (random() < .4) bag = BAG.tote; tall--; }
  else if (r < .73) { hair = HAIR.tudung; legs = random() < .65 ? LEGS.long : LEGS.trousers; skin = pick([2, 3, 3, 1]); top = pick([2, 5, 6, 7, 8, 10, 12]); bottom = pick([0, 4, 7, 2]); tall--; }
  else if (r < .85) { colour = 2; hair = pick([HAIR.short, HAIR.short, HAIR.bald, HAIR.bun]); legs = pick([LEGS.trousers, LEGS.shorts]); speed = .7 + random() * .25; tall = Math.max(0, tall - 2); if (random() < .4) bag = BAG.tote; }      // older people take their time
  else if (r < .94) { top = 13; bottom = pick([1, 5, 4, 2]); legs = random() < .5 ? LEGS.skirt : LEGS.trousers; hair = legs === LEGS.skirt ? HAIR.long : HAIR.short; bag = BAG.backpack; tall = Math.max(0, tall - 2); }      // on the way to or from school
  else if (r < .97) { top = 14; bottom = 5; hair = random() < .5 ? HAIR.cap : HAIR.short; legs = LEGS.trousers; bag = BAG.backpack; tall++; speed += .1; }      // in the army's green, on the way to or from camp
  else { top = 15; bottom = 0; hair = HAIR.cap; bag = BAG.none; }
  return [hair | legs << 3 | top << 5 | bottom << 9 | skin << 12 | bag << 15 | Math.max(0, Math.min(7, tall)) << 17 | colour << 20 | +(random() < .22) << 22 | +(random() < .8) << 23, speed];
}
