/**
 * Moving traffic on the road network baked by pipeline/traffic.py. No drawing and no browser APIs here: it runs in a worker, and in tests.
 *
 * Vehicles are simulated a few times a second, and only near the eye. Each step gives every vehicle's axles now and one step on; the GPU
 * moves it between the two, so frames in between cost the processor nothing.
 */
import { columns } from '../engine/columns.ts';
import { lights } from './ahead.ts';
import type { Stop } from './life.ts';
import { held as red } from './times.ts';
import { CAR, DECKER, BUS, KINDS, LORRY, SUV, TAXI, TRUCK, VAN, VEHICLES } from './vehicle-spec.ts';
export { CAR, DECKER, BUS, KINDS, LORRY, SUV, TAXI, TRUCK, VAN };

const MAGIC = 0x34524654, LAST = 0x33524654, OLD = 0x32524654;      // the old kind may still be in a browser's cache
/** Seconds between steps. */
export const TICK = .2;
/** Floats per vehicle handed to the GPU: front axle and rear axle now, the same a step later, then its kind and colour as bits. */
export const WORDS = 13;
/** Share of each kind by class of road: local, main road, expressway. */
const MIX = [0, 1, 2].map((c) => VEHICLES.map((v) => v.share[c]!));
/** Vehicles per metre of lane, by class of road. */
const CROWD = [.0025, .008, .011];
const CELL = 500;

/** Roads run between nodes. Each is two directed roads: 2e as drawn, and 2e + 1 the other way, which one-way roads do not use. */
export interface Net {
  nodes: number; roads: number;
  /** Points of road e are first[e] to first[e + 1]: position, and distance from its start. */
  first: Int32Array; px: Float32Array; py: Float32Array; pz: Float32Array; ps: Float32Array;
  /** Which way the road runs at each point. Vehicles follow a smooth curve through the points, not the straight pieces between them. */
  tx: Float32Array; ty: Float32Array;
  length: Float32Array; cls: Uint8Array; kmh: Uint8Array; lanes: Uint8Array; oneway: Uint8Array; inner: Uint8Array; half: Float32Array;
  /** Short roads inside a junction. Traffic crosses the junction in one curve instead of following them. */
  still: Uint8Array;
  /** Per directed road: node at its end, how far from each end traffic keeps out of the junction, turn at the lights (1 + turn | turns << 3) and whether it gives way. */
  to: Int32Array; start: Float32Array; stop: Float32Array; phase: Uint8Array; yields: Uint8Array;
  light: Int32Array;
  /** Per directed road: which ways each lane may go at its end, three bits a lane (left, on, right) with the leftmost lane lowest. 0 where nothing is marked. */
  arrow: Int32Array;
  /** Directed roads leaving node n are outs[outAt[n]] to outs[outAt[n + 1]]. */
  outAt: Int32Array; outs: Int32Array; inAt: Int32Array; ins: Int32Array;
  /** Ways through a junction that are not allowed or not there: directed road in * 2 * roads + directed road out. */
  bans: Set<number>;
  /** Points that a curve through a big junction passes, by way through (directed road in * 2 * roads + directed road out): x, y, z, direction, and how far left of there a lane may lie. */
  via: Map<number, number[]>;
  /** Roads are in order of the 500 m square they start in: its corner, and its first and last road. */
  cells: { x: number; y: number; a: number; b: number; load: number }[];
}

export function decode(raw: Uint8Array): Net {
  const h = new Uint32Array(raw.slice(0, 28).buffer), old = h[0] === OLD, now = h[0] === MAGIC; if (!now && !old && h[0] !== LAST) throw new Error('not a road network');
  const N = h[1]!, E = h[2]!, M = h[3]!, B = old ? 0 : h[4]!, W = old ? 0 : h[5]!, A = now ? h[6]! : 0, all_ = columns(raw, old ? 16 : now ? 28 : 24, [N, N, N, N, ...Array<number>(old ? 15 : 17).fill(E), M, M, M, ...(old ? [] : [B, B, W, W, W, W, W, W, W, W]), ...(now ? [A, A, A] : [])]); if (old) { all_.splice(19, 0, new Int32Array(E), new Int32Array(E)); all_.push(...Array.from({ length: 10 }, () => new Int32Array(0))); }
  const [nx, ny, nz, light, ea, eb, em, flags, kmh, lanes, half, t0, t1, p0, p1, ax, ay, bx, by, az, bz, mx, my, mz, ba, bb, vd, vq, vx, vy, vz, vh, vl, vr, ad, al, ah] = all_ as Int32Array[] & { length: 37 };
  const arrow = new Int32Array(2 * E); for (let k = 0; k < A; k++) arrow[ad![k]!] = al![k]! | ah![k]! << 12;
  const via = new Map<number, number[]>(); vd!.forEach((d, k) => { const key = d * 2 * E + vq![k]!, l = via.get(key) ?? [], a = vh![k]! / 1000; l.push(vx![k]! / 8, vy![k]! / 8, vz![k]! / 20 - 60, Math.cos(a), Math.sin(a), vl![k]! / 8, vr![k]! / 8); via.set(key, l); });
  const P = M + 2 * E, px = new Float32Array(P), py = new Float32Array(P), pz = new Float32Array(P), ps = new Float32Array(P), first = new Int32Array(E + 1), length = new Float32Array(E);
  for (let e = 0, k = 0, m = 0; e < E; e++) {
    first[e] = k; const put = (x: number, y: number, z: number) => { px[k] = x / 8; py[k] = y / 8; pz[k] = z / 20 - 60; ps[k] = k > first[e]! ? ps[k - 1]! + Math.max(.01, Math.hypot(px[k]! - px[k - 1]!, py[k]! - py[k - 1]!)) : 0; k++; };
    const a = ea![e]!, b = eb![e]!; put(nx![a]! + ax![e]!, ny![a]! + ay![e]!, nz![a]! + az![e]!); for (let j = 0; j < em![e]!; j++, m++) put(mx![m]!, my![m]!, mz![m]!); put(nx![b]! + bx![e]!, ny![b]! + by![e]!, nz![b]! + bz![e]!);
    length[e] = ps[k - 1]!; first[e + 1] = k;
  }
  const tx = new Float32Array(P), ty = new Float32Array(P);
  for (let e = 0; e < E; e++) {
    const a = first[e]!, b = first[e + 1]! - 1, run = (k: number) => { const w = ps[k + 1]! - ps[k]!; return [(px[k + 1]! - px[k]!) / w, (py[k + 1]! - py[k]!) / w, w] as const; }, set = (k: number, x: number, y: number) => { const l = Math.hypot(x, y) || 1; tx[k] = x / l; ty[k] = y / l; };
    for (let k = a + 1; k < b; k++) { const [x, y, w] = run(k - 1), [u, v, l] = run(k); set(k, x * l + u * w, y * l + v * w); }      // the shorter piece counts for more
    const [x, y] = run(a), [u, v] = run(b - 1); if (b - a < 2) { set(a, x, y); set(b, x, y); } else { set(a, 2 * x - tx[a + 1]!, 2 * y - ty[a + 1]!); set(b, 2 * u - tx[b - 1]!, 2 * v - ty[b - 1]!); }
  }
  const net: Net = {
    nodes: N, roads: E, first, px, py, pz, ps, tx, ty, length, light: light!, arrow, cls: Uint8Array.from(flags!, (f) => f & 3), oneway: Uint8Array.from(flags!, (f) => f >> 2 & 1), inner: Uint8Array.from(flags!, (f) => f >> 3 & 1), still: Uint8Array.from(flags!, (f) => f >> 4 & 1), via, bans: new Set(Array.from(ba!, (d, k) => d * 2 * E + bb![k]!)),
    kmh: Uint8Array.from(kmh!), lanes: Uint8Array.from(lanes!), half: Float32Array.from(half!, (v) => v / 8), to: new Int32Array(2 * E), start: new Float32Array(2 * E), stop: new Float32Array(2 * E), phase: new Uint8Array(2 * E), yields: new Uint8Array(2 * E),
    outAt: new Int32Array(N + 1), outs: new Int32Array(0), inAt: new Int32Array(N + 1), ins: new Int32Array(0), cells: [] };
  const ins: number[][] = Array.from({ length: N }, () => []), outs: number[][] = Array.from({ length: N }, () => []);
  for (let e = 0; e < E; e++) {
    net.to[2 * e] = eb![e]!; net.to[2 * e + 1] = ea![e]!; net.start[2 * e] = net.stop[2 * e + 1] = t0![e]! / 4; net.stop[2 * e] = net.start[2 * e + 1] = t1![e]! / 4; net.phase[2 * e] = p1![e]!; net.phase[2 * e + 1] = p0![e]!;
    outs[ea![e]!]!.push(2 * e); ins[eb![e]!]!.push(2 * e); if (!net.oneway[e]) { outs[eb![e]!]!.push(2 * e + 1); ins[ea![e]!]!.push(2 * e + 1); }
  }
  const all: number[] = []; outs.forEach((o, n) => { net.outAt[n] = all.length; all.push(...o); }); net.outAt[N] = all.length; net.outs = Int32Array.from(all);
  const into: number[] = []; ins.forEach((o, n) => { net.inAt[n] = into.length; into.push(...o); }); net.inAt[N] = into.length; net.ins = Int32Array.from(into);
  // Where roads cross without lights, the lesser one waits; between equals, whoever is there first goes. Joining and leaving traffic needs no rule: it waits for a gap.
  const size = (d: number) => net.cls[d >> 1]! * 100 + net.half[d >> 1]!;
  ins.forEach((list, n) => { if (list.length < 2 || outs[n]!.length < 2 || light![n]) return; const top = Math.max(...list.map(size)); for (const d of list) if (net.cls[d >> 1]! < 2) net.yields[d] = size(d) < top - .5 ? 2 : list.filter((q) => size(q) > top - .5).length > 2 ? 1 : 0; });
  for (let e = 0; e < E; e++) {
    const x = Math.floor(px[first[e]!]! / CELL) * CELL, y = Math.floor(py[first[e]!]! / CELL) * CELL; let c = net.cells.at(-1);
    if (!c || c.x !== x || c.y !== y) net.cells.push(c = { x, y, a: e, b: e, load: 0 }); c.b = e + 1; c.load += net.still[e] ? 0 : length[e]! * net.lanes[e]! * CROWD[net.cls[e]!]!;
  }
  return net;
}

/** Where the eye is, which way it looks, half the angle it takes in, and pixels per metre at one metre. */
export interface Eye { x: number; y: number; z: number; dx: number; dy: number; wide: number; px: number }

/** A vehicle driven by hand, which the traffic must not run into: its middle, direction, half length and width, and speed. */
export interface You { x: number; y: number; z: number; dx: number; dy: number; long: number; wide: number; v: number;
  /** It has just been put here: make room. */
  fresh?: boolean }

/** A bus standing at a stop with its doors open: which stop, a number that is new for every call, and where on the pavement its front and rear doors open. */
export interface Call { stop: number; id: number; inX: number; inY: number; outX: number; outY: number; /** Seconds until it leaves. */ left: number }
/** A bus stops with its front axle this far (m) beyond the middle of the stop, which puts its doors on either side of those who wait. */
const BEYOND = 1.4;
/** Its doors, from the front axle forwards (m): people get on at the front and off in the middle. */
const DOORS = [1.55, -3.5] as const, HALF = 1.25;
const isBus = (kind: number) => kind === BUS || kind === DECKER;

export class Traffic {
  /** Vehicles on the road, and how far off (m) they stop being drawn. */
  count = 0; range = 0; time = 0;
  readonly net: Net; private most: number; private seed = 1;
  private link: Int32Array; private lane: Uint8Array; private s: Float32Array; private v: Float32Array; private kind: Uint8Array; private colour: Uint8Array; private keen: Float32Array;
  private next: Int32Array; private nlane: Uint8Array; private side: Float32Array; private nside: Float32Array; private ahead: Int32Array; private still: Float32Array;
  /** The curve through the junction ahead: up to 5 points with heights and directions (25 numbers), how many there are and how long each piece between them is, and its whole length and safe speed. */
  private bend: Float32Array; private knots: Uint8Array; private piece: Float32Array; private turn: Float32Array; private slow: Float32Array; private onward: Uint8Array; private drift: Float32Array;
  /** Front and rear axle now and a step ago. `state`: 0 free, 1 on the road, 2 arriving, 3 leaving. */
  private now: Float32Array; private was: Float32Array; private state: Uint8Array; private free: number[] = [];
  private tail = new Map<number, number>();
  /** Vehicles on each directed road, counted as they join and leave its lanes. */
  private load?: Int32Array;
  private active: Uint8Array; private cellOn: Uint8Array; private entries: number[] = [];
  private busy: Float32Array; private by: Int32Array; private signs: ReturnType<typeof lights>;
  /** Where buses stop on each directed road, in order: which stop, and how far along the front axle comes to rest. */
  private halts = new Map<number, { stop: number; s: number }[]>();
  /** The place in that list a bus makes for next, how long (s) it still stands there, and the number of its call. */
  private halt: Uint8Array; private dwell: Float32Array; private call: Int32Array; private called = 0;

  constructor(net: Net, most: number, seed = 1, stops: readonly Stop[] = []) {
    this.net = net; this.most = most; this.seed = seed; const f = () => new Float32Array(most), i = () => new Int32Array(most), b = () => new Uint8Array(most);
    this.link = i(); this.lane = b(); this.s = f(); this.v = f(); this.kind = b(); this.colour = b(); this.keen = f(); this.next = i(); this.nlane = b(); this.side = f(); this.nside = f(); this.ahead = i(); this.still = f();
    this.bend = new Float32Array(most * 25); this.knots = b(); this.piece = new Float32Array(most * 4); this.turn = f(); this.slow = f(); this.onward = b(); this.drift = f(); this.now = new Float32Array(most * 6); this.was = new Float32Array(most * 6); this.state = b(); for (let k = most; k--;) this.free.push(k);
    this.active = new Uint8Array(net.roads); this.cellOn = new Uint8Array(net.cells.length); this.busy = new Float32Array(2 * net.roads); this.by = new Int32Array(2 * net.roads).fill(-1); this.signs = lights(net);
    this.halt = b(); this.dwell = f(); this.call = i(); const { nose } = KINDS[BUS]!;
    stops.forEach((q, stop) => {      // a stop too close to a junction for a bus to stand clear of it is left out
      const e = q.road >> 1; if (e >= net.roads || net.still[e] || q.road & 1 && net.oneway[e]) return; const line = net.length[e]! - net.stop[q.road]! - nose - 1, s = Math.min(q.s + BEYOND, line); if (s < net.start[q.road]! + 6 || s < q.s - 5) return;
      const l = this.halts.get(q.road); if (l) l.push({ stop, s }); else this.halts.set(q.road, [{ stop, s }]);
    });
    for (const l of this.halts.values()) l.sort((p, q) => p.s - q.s);
  }
  private random() { let t = this.seed = this.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  // --- geometry
  /** Lanes going this way, and how far left of the road's middle one of them runs. Lane 0 is the leftmost. */
  private ways(d: number) { const e = d >> 1, n = this.net.lanes[e]!; return this.net.oneway[e] ? n : Math.max(1, n >> 1); }
  private across(d: number, lane: number) { const e = d >> 1, n = this.net.lanes[e]!, h = this.net.half[e]!, w = h - (this.net.cls[e] === 2 && h > 4 ? .9 : .35); return w - (lane + .5) * 2 * w / n; }
  private p = new Float32Array(5);
  /** Point s metres along a directed road, `left` metres to the left: x, y, z and direction into this.p. */
  private at(d: number, s: number, left: number) {
    const n = this.net, e = d >> 1, back = d & 1, u = Math.min(n.length[e]!, Math.max(0, back ? n.length[e]! - s : s)); let a = n.first[e]!, b = n.first[e + 1]! - 1;
    while (b - a > 1) { const m = a + b >> 1; if (n.ps[m]! <= u) a = m; else b = m; }
    const w = n.ps[b]! - n.ps[a]!, t = (u - n.ps[a]!) / w, ax = n.px[a]!, ay = n.py[a]!, gx = n.px[b]! - ax, gy = n.py[b]! - ay, q = 1 - t, c0 = t * q * q * w, c1 = -t * t * q * w, c = t * t * (3 - 2 * t);
    const k = 6 * t * q / w, k0 = q * (1 - 3 * t), k1 = t * (3 * t - 2); let dx = gx * k + n.tx[a]! * k0 + n.tx[b]! * k1, dy = gy * k + n.ty[a]! * k0 + n.ty[b]! * k1; const l = (Math.hypot(dx, dy) || 1) * (back ? -1 : 1); dx /= l; dy /= l;
    const p = this.p; p[0] = ax + gx * c + n.tx[a]! * c0 + n.tx[b]! * c1 - dy * left; p[1] = ay + gy * c + n.ty[a]! * c0 + n.ty[b]! * c1 + dx * left; p[2] = n.pz[a]! + (n.pz[b]! - n.pz[a]!) * t; p[3] = dx; p[4] = dy;
  }
  /** How fast the bend that a vehicle comes to next along its road can be taken (m/s). */
  private bendy(d: number, s: number, v: number) {
    const p = this.p; let best = 99; for (const far of [0, 5 + v * v / 9]) {
      this.at(d, s + far, 0); const x = p[3]!, y = p[4]!; this.at(d, s + far + 8, 0); const a = Math.abs(Math.atan2(x * p[4]! - y * p[3]!, x * p[3]! + y * p[4]!)) / 8; if (a > .004) best = Math.min(best, Math.max(3, Math.sqrt(2.2 / a)));
    }
    return best;
  }
  /** Where vehicle i's front axle is. */
  private place(i: number) {
    const d = this.link[i]!, end = this.net.length[d >> 1]! - this.net.stop[d]!, over = this.s[i]! - end;
    if (over <= 0 || this.next[i]! < 0) { this.at(d, this.s[i]!, this.side[i]!); return; }
    let on = over, q = 0; const last = this.knots[i]! - 2; while (q < last && on > this.piece[i * 4 + q]!) on -= this.piece[i * 4 + q++]!; this.point(i * 25 + q * 5, Math.min(1, on / this.piece[i * 4 + q]!));
  }
  /** The point a part t of the way along the piece of curve whose two ends are at o in `bend`, into this.p. */
  private point(o: number, t: number) {
    const b = this.bend, u = 1 - t, p = this.p, h = b[o + 3]! * b[o + 8]! + b[o + 4]! * b[o + 9]!, bow = Math.acos(Math.max(-1, Math.min(1, h))), k = Math.max(.3, Math.hypot(b[o + 5]! - b[o]!, b[o + 6]! - b[o + 1]!) * (1 + bow * bow * .045)) * .36;
    const c0 = u * u * (u + 3 * t), c1 = 3 * u * u * t * k, c2 = 3 * u * t * t * k, c3 = t * t * (t + 3 * u);
    p[0] = c0 * b[o]! + c1 * b[o + 3]! + c3 * b[o + 5]! - c2 * b[o + 8]!; p[1] = c0 * b[o + 1]! + c1 * b[o + 4]! + c3 * b[o + 6]! - c2 * b[o + 9]!; p[2] = b[o + 2]! * u + b[o + 7]! * t;
  }

  // --- choosing a way
  private lat = 0;
  /** The lane of road d whose start lies nearest to a point there. How far left of the road's middle the point is goes to this.lat. */
  private beside(d: number, x: number, y: number) {
    this.at(d, 0, 0); const p = this.p, l = this.lat = (y - p[1]!) * p[3]! - (x - p[0]!) * p[4]!; let best = 0; for (let k = 1, w = this.ways(d); k < w; k++) if (Math.abs(this.across(d, k) - l) < Math.abs(this.across(d, best) - l)) best = k; return best;
  }
  private key(d: number, lane: number) { return d * 8 + lane; }
  /** Pick the road vehicle i takes after this one, its lane there, and the curve between them. Main roads and straight on are likelier. */
  private plan(i: number) {
    const n = this.net, d = this.link[i]!, node = n.to[d]!, a = n.outAt[node]!, b = n.outAt[node + 1]!; let sum = 0, pick = -1, angle = 0;
    this.at(d, n.length[d >> 1]!, this.across(d, this.lane[i]!)); const dx = this.p[3]!, dy = this.p[4]!, ex = this.p[0]!, ey = this.p[1]!, heavy = KINDS[this.kind[i]!]!.heavy, fast = n.cls[d >> 1] === 2, from = this.ways(d), l = this.lane[i]!, say = fast ? 0 : n.arrow[d]! >> 3 * l & 7;      // turns are made as the arrows in the lane say, or else from the lane on that side
    for (let k = a; k < b; k++) {
      const q = n.outs[k]!; if (q === (d ^ 1) && b - a > 1 || n.bans.has(d * 2 * n.roads + q)) continue; let miss = 0;
      this.at(q, 0, 0); const g = Math.atan2(dx * this.p[4]! - dy * this.p[3]!, dx * this.p[3]! + dy * this.p[4]!), c = n.cls[q >> 1]!; if (fast && Math.abs(g) < .5) miss = Math.abs(this.across(q, this.beside(q, ex, ey)) - this.lat);      // an exit is taken from its own lane
      const room = this.room(q) * (n.length[q >> 1]! < 80 ? this.beyond(q) : 1);      // drivers steer clear of crowded roads; a short one is no better than what it leads to
      const may = say ? say & (Math.abs(g) < .5 ? 2 | (g > .12 ? 1 : g < -.12 ? 4 : 0) : g > 0 ? 1 : 4) : Math.abs(g) < .5 || (g > 0 ? l === 0 : l === from - 1);
      const w = (Math.abs(g) > 2.2 ? .004 : (Math.abs(g) < .5 ? 4 : 1) * (may ? 1 : .03)) * [.35, 1.5, 3][c]! * (c === n.cls[d >> 1] ? 2 : 1) * (heavy && !c ? .1 : 1) * n.lanes[q >> 1]! * (miss < 1.5 ? 1 : miss < 3 ? .1 : .001) * room + 1e-4;
      sum += w; if (this.random() * sum < w) { pick = q; angle = g; }
    }
    this.next[i] = pick; if (pick < 0) { this.turn[i] = 1; this.slow[i] = 99; return; }
    const into = this.ways(pick), on = Math.abs(angle) < .5, own = on ? this.beside(pick, ex, ey) : 0, lat = this.lat;
    let lane = on ? own : Math.abs(angle) < .4 ? Math.min(into - 1, from === into ? l : Math.floor((l + this.random()) / from * into)) : angle > 0 ? say ? Math.min(l, into - 1) : 0 : say ? Math.max(0, into - from + l) : into - 1;      // two lanes that turn together stay beside each other
    if (into > 1 && Math.abs(angle) < .4 && isBus(this.kind[i]!) && !fast && n.cls[pick >> 1] !== 2) lane = Math.max(0, lane - 1);      // where the stops are
    else if (into > 1 && Math.abs(angle) < .4 && !(fast && b - a > 1) && n.length[pick >> 1]! > 40) {                         // heavy vehicles keep left; the rest move over to whichever lane beside theirs is clearest
      const held = KINDS[this.kind[i]!]!.top <= 70; let best = -1; const was = lane;
      for (let k = Math.max(0, was - 1); k <= Math.min(into - 1, was + 1); k++) {
        if (held && k > (into > 2 ? 1 : 0) && k >= was) continue; const q = this.tail.get(this.key(pick, k)), room = (q === undefined ? 400 : this.s[q]! + this.v[q]! * 12) + (k === was ? 15 : 0) + (!held && k ? 60 : 0) - (held ? k * 100 : 0); if (room > best) { best = room; lane = k; }
      }
    }
    this.nlane[i] = lane;
    const goal = this.across(pick, lane); this.nside[i] = on && Math.abs(lat - goal) > .3 ? lat : goal;      // a lane is changed on the way, not at the join
    this.onward[i] = +on; this.curve(i, this.across(d, l));
  }
  /** How much a road is worth choosing for the space left on it: 1 when empty, next to nothing when packed. */
  private room(d: number) { const free = Math.max(0, 1 - (this.load?.[d] ?? 0) * 14 / (this.net.length[d >> 1]! * this.ways(d) + 30)); return .001 + free ** 6; }
  /** The same for the emptiest way on from the end of a road, not counting back. */
  private beyond(d: number) { const n = this.net, node = n.to[d]!; let best = .01; for (let k = n.outAt[node]!; k < n.outAt[node + 1]!; k++) if (n.outs[k] !== (d ^ 1)) best = Math.max(best, this.room(n.outs[k]!)); return best; }
  /** Vehicle i starts on the curve ahead from where it is, which may not be the middle of its lane. Going straight on, it ends in line with that too, and moves over afterwards. */
  private align(i: number) {
    const n = this.net, d = this.link[i]!, len = n.length[d >> 1]!, nx = this.next[i]!, r = this.p;
    if (this.onward[i]) { this.at(d, len, this.side[i]!); this.beside(nx, r[0]!, r[1]!); const out = this.across(nx, 0) + .4, into = this.across(nx, this.ways(nx) - 1) - .4; this.nside[i] = Math.max(n.oneway[nx >> 1] ? into : Math.max(.6, into), Math.min(out, this.lat)); }
    this.curve(i, this.side[i]!);
  }
  /** Lay the curve ahead of vehicle i, from `side` metres left of the middle of its road, and work out how long it is and how fast its tightest part can be taken. */
  private curve(i: number, side: number) {
    const n = this.net, d = this.link[i]!, nx = this.next[i]!, o = i * 25, g = this.bend, p = this.p, v = n.via.get(d * 2 * n.roads + nx), m = v ? v.length / 7 : 0, to = this.nside[i]!;
    this.at(d, n.length[d >> 1]! - n.stop[d]!, side); for (let k = 0; k < 5; k++) g[o + k] = p[k]!;
    for (let q = 0; q < m; q++) { const a = q * 7, w = o + q * 5 + 5, off = Math.max(v![a + 5]!, Math.min(v![a + 6]!, side + (to - side) * (q + 1) / (m + 1))); g[w] = v![a]! - v![a + 4]! * off; g[w + 1] = v![a + 1]! + v![a + 3]! * off; g[w + 2] = v![a + 2]!; g[w + 3] = v![a + 3]!; g[w + 4] = v![a + 4]!; }
    this.at(nx, n.start[nx]!, to); for (let k = 0; k < 5; k++) g[o + m * 5 + 5 + k] = p[k]!; this.knots[i] = m + 2;
    let ox = g[o]!, oy = g[o + 1]!, hx = g[o + 3]!, hy = g[o + 4]!, all = 0, tight = 0, had = 0;
    for (let q = 0; q <= m; q++) {
      let long = 0; for (let k = 1; k <= 8; k++) { this.point(o + q * 5, k / 8); const w = Math.hypot(p[0]! - ox, p[1]! - oy) || 1e-3, ux = (p[0]! - ox) / w, uy = (p[1]! - oy) / w; tight = Math.max(tight, Math.abs(Math.atan2(hx * uy - hy * ux, hx * ux + hy * uy)) / Math.max((w + had) / 2, .5)); long += w; had = w; ox = p[0]!; oy = p[1]!; hx = ux; hy = uy; }
      this.piece[i * 4 + q] = Math.max(.3 / (m + 1), long); all += this.piece[i * 4 + q]!;
    }
    this.turn[i] = all; this.slow[i] = tight < .002 ? 99 : Math.max(2.5, Math.sqrt(2.2 / tight));
  }

  // --- coming and going
  private pickKind(cls: number) { let r = this.random(); const m = MIX[cls]!; for (let k = 0; k < m.length; k++) if ((r -= m[k]!) < 0) return k; return CAR; }
  private add(d: number, lane: number, s: number): boolean {
    const i = this.free.pop(); if (i === undefined) return false; const e = d >> 1, cls = this.net.cls[e]!; let k = this.pickKind(cls); if (lane) while (KINDS[k]!.top <= 70 && (lane > (this.ways(d) > 2 ? 1 : 0) || cls !== 2 && isBus(k))) k = this.pickKind(cls); const K = KINDS[k]!;
    this.link[i] = d; this.lane[i] = lane; this.s[i] = s; this.kind[i] = k; this.colour[i] = Math.floor(this.random() * K.colours); this.keen[i] = .82 + .2 * this.random(); this.side[i] = this.across(d, lane); this.still[i] = 0; this.dwell[i] = 0; this.bound(i);
    this.drift[i] = 0; this.v[i] = this.wish(i) * .9; this.join(i); this.plan(i); this.place(i);
    const p = this.p, o = i * 6; this.at(d, s, this.side[i]!); this.now[o] = p[0]!; this.now[o + 1] = p[1]!; this.now[o + 2] = p[2]!; this.now[o + 3] = p[0]! - p[3]! * K.base; this.now[o + 4] = p[1]! - p[4]! * K.base;
    this.at(d, s - K.base, this.side[i]!); this.now[o + 5] = p[2]!; this.state[i] = 2; this.count++; return true;
  }
  /** Which stop on its road bus i makes for next: the first it can still slow down for. */
  private bound(i: number) { const l = isBus(this.kind[i]!) && this.halts.get(this.link[i]!); this.halt[i] = 0; if (l) while (this.halt[i]! < l.length && l[this.halt[i]!]!.s < this.s[i]! + this.v[i]! ** 2 / 6) this.halt[i]!++; }
  private remove(i: number) {
    this.drop(i); this.state[i] = 0; this.link[i] = -1; this.free.push(i); this.count--;
  }
  private follows(i: number, a: number) { return this.mates(i, a) && this.s[a]! > this.s[i]!; }
  private mates(i: number, a: number) { return a >= 0 && this.state[a]! > 0 && this.link[a] === this.link[i] && this.lane[a] === this.lane[i]; }
  /** A lane's vehicles are chained from the rear one forwards, in order of place: one coming in may be ahead of some already there. */
  private join(i: number) {
    const key = this.key(this.link[i]!, this.lane[i]!); let b = -1, a = this.tail.get(key) ?? -1; while (this.mates(i, a) && this.s[a]! <= this.s[i]!) a = this.ahead[b = a]!;
    (this.load ??= new Int32Array(2 * this.net.roads))[this.link[i]!]!++; this.ahead[i] = a; if (b < 0) this.tail.set(key, i); else this.ahead[b] = i;
  }
  /** Take vehicle i out of its lane's chain, so that the one behind it follows the one ahead of it. */
  private drop(i: number) {
    const key = this.key(this.link[i]!, this.lane[i]!), a = this.ahead[i]!; let b = this.tail.get(key) ?? -1; this.load![this.link[i]!]!--;
    if (b === i) { if (this.mates(i, a)) this.tail.set(key, a); else this.tail.delete(key); return; }
    while (this.mates(i, b) && this.ahead[b] !== i) b = this.ahead[b]!; if (this.mates(i, b)) this.ahead[b] = a;
  }
  private first = new Map<number, number>();
  /** Whether someone on another road into this junction is about to cross the way from d to q, or to take the same road out. */
  private taken(node: number, d: number, q: number) {
    const n = this.net; for (let k = n.inAt[node]!; k < n.inAt[node + 1]!; k++) { const o = n.ins[k]!; if (o !== d && this.busy[o]! > this.time && this.meet(d, q, o, this.by[o]!)) return true; } return false;
  }
  private meet(d: number, q: number, o: number, r: number) {
    if (q === r) return true; const a = this.mouth(d, 1), b = this.mouth(q, 0), c = this.mouth(o, 1), e = this.mouth(r, 0), side = (p: number[], q: number[], x: number[]) => (q[0]! - p[0]!) * (x[1]! - p[1]!) - (q[1]! - p[1]!) * (x[0]! - p[0]!);
    return side(a, b, c) * side(a, b, e) < 0 && side(c, e, a) * side(c, e, b) < 0;
  }
  /** Whether the lane vehicle i is bound for has a queue back to its start, counting those already on their way into it from the same road. */
  private full(i: number, d: number, nx: number) {
    const b = this.tail.get(this.key(nx, this.nlane[i]!)); if (b === undefined || this.v[b]! > 3) return false; const n = this.net, line = n.length[d >> 1]! - n.stop[d]!; let room = this.s[b]! - n.start[nx]! - KINDS[this.kind[b]!]!.long - KINDS[this.kind[i]!]!.long - 2;
    for (let a = this.ahead[i]!, m = 0; a >= 0 && m < 12 && this.link[a] === d && this.s[a]! > line; a = this.ahead[a]!, m++) if (this.next[a] === nx && this.nlane[a] === this.nlane[i]) room -= KINDS[this.kind[a]!]!.long + 2;
    return room < 0 && this.s[b]! - n.start[nx]! < n.length[nx >> 1]! * .8;
  }
  /** About where traffic on a directed road stops for the junction at its end, or drives off from the one at its start. */
  private mouth(d: number, end: number) {
    const n = this.net, e = d >> 1, back = d & 1, k = (end ^ back) ? n.first[e + 1]! - 1 : n.first[e]!, g = back ? -1 : 1, x = n.tx[k]! * g, y = n.ty[k]! * g, off = end ? -n.stop[d]! : n.start[d]!, left = n.oneway[e] ? 0 : n.half[e]! / 2; return [n.px[k]! + x * off - y * left, n.py[k]! + y * off + x * left];
  }
  private wish(i: number) { return Math.min(this.net.kmh[this.link[i]! >> 1]! * this.keen[i]!, KINDS[this.kind[i]!]!.top) / 3.6; }
  /** Fill a road that has just come into range. */
  private fill(e: number) {
    const n = this.net, len = n.length[e]!; if (n.still[e]) return;
    for (let d = 2 * e; d < 2 * e + (n.oneway[e] ? 1 : 2); d++) {
      const a = n.start[d]! + 1, b = len - n.stop[d]! - 1; if (b <= a) continue;
      for (let lane = 0, w = this.ways(d); lane < w; lane++) {
        const want = len * CROWD[n.cls[e]!]!; let c = Math.floor(want + this.random()); c = Math.min(c, Math.floor((b - a) / 16) + (b - a > 8 ? 1 : 0)); const slot = (b - a) / c;
        for (let k = c; k--;) if (!this.add(d, lane, a + slot * k + this.random() * Math.max(0, slot - 15))) return;   // from the front, so that each has the one ahead to follow
      }
    }
  }

  /** Which roads have traffic: those near the eye and roughly in view, nearest first, until there are as many vehicles as allowed. */
  private look(eye: Eye) {
    const n = this.net, far = 4.5 * eye.px / 1.6, flat = Math.sqrt(Math.max(0, far * far - eye.z * eye.z)), near: [number, number][] = []; let load = 0, reach = eye.z < far ? far : 0;
    if (reach) for (let c = 0; c < n.cells.length; c++) {
      const q = n.cells[c]!, x = q.x + CELL / 2 - eye.x, y = q.y + CELL / 2 - eye.y, d = Math.hypot(x, y); if (d - 350 > flat) continue;
      const side = Math.abs(Math.atan2(eye.dx * y - eye.dy * x, eye.dx * x + eye.dy * y)), slack = Math.asin(Math.min(1, 380 / Math.max(d, 1)));
      if (d > 700 && side - slack > eye.wide + (this.cellOn[c] ? 1 : .5)) continue; near.push([Math.max(0, d - 350), c]);
    }
    near.sort((a, b) => a[0] - b[0]); const on = new Uint8Array(n.cells.length);
    for (const [d, c] of near) { load += n.cells[c]!.load; if (load > this.most * .9) { reach = Math.min(reach, Math.hypot(d, eye.z)); break; } on[c] = 1; }
    this.range = reach; let changed = false;
    for (let c = 0; c < on.length; c++) if (on[c] !== this.cellOn[c]) { changed = true; for (let e = n.cells[c]!.a; e < n.cells[c]!.b; e++) this.active[e] = on[c]!; }
    if (!changed) return;
    for (let i = 0; i < this.most; i++) if (this.state[i] && !this.active[this.link[i]! >> 1]) this.remove(i);
    for (const [, c] of near) if (on[c] && !this.cellOn[c]) for (let e = n.cells[c]!.a; e < n.cells[c]!.b; e++) this.fill(e);
    this.cellOn = on; this.entries = [];
    // traffic flows in wherever a road begins: out of a tunnel, or at the edge of what is simulated
    const fed = new Set<number>(); for (let c = 0; c < on.length; c++) if (on[c]) for (let e = n.cells[c]!.a; e < n.cells[c]!.b; e++) { fed.add(n.to[2 * e]!); if (!n.oneway[e]) fed.add(n.to[2 * e + 1]!); }
    for (let c = 0; c < on.length; c++) if (on[c]) for (let e = n.cells[c]!.a; e < n.cells[c]!.b; e++) if (n.cls[e] && n.oneway[e] && !n.still[e] && !fed.has(n.to[2 * e + 1]!)) this.entries.push(2 * e);
  }

  /** Move everything on by one step. */
  step(eye: Eye, dt = TICK, you?: You) {
    this.time += dt; const n = this.net, now = this.now, t = this.time; this.was.set(now); this.look(eye);
    if (you?.fresh) for (let i = 0; i < this.most; i++) if (this.state[i] && Math.hypot(now[i * 6]! - you.x, now[i * 6 + 1]! - you.y) < 14 + you.long) this.remove(i);
    for (let i = 0; i < this.most; i++) {
      if (!this.state[i]) continue; if (this.state[i] === 3) { this.remove(i); continue; }
      const K = KINDS[this.kind[i]!]!, d = this.link[i]!, len = n.length[d >> 1]!, line = len - n.stop[d]!, v = this.v[i]!, nx = this.next[i]!; let s = this.s[i]!, gap = 1e3, dv = 0;
      if (this.mates(i, this.ahead[i]!) && this.s[this.ahead[i]!]! < s) { this.drop(i); this.join(i); }      // it has pulled past the one it was following: now that one follows it
      const crossing = s > line, a = this.ahead[i]!; let held = false;
      if (a >= 0 && this.follows(i, a)) { gap = this.s[a]! - s - KINDS[this.kind[a]!]!.long; dv = v - this.v[a]!; }
      else if (nx >= 0) { const b = this.tail.get(this.key(nx, this.nlane[i]!)); if (b !== undefined && b !== i) { gap = line + this.turn[i]! - s + this.s[b]! - n.start[nx]! - KINDS[this.kind[b]!]!.long; dv = v - this.v[b]!; } }
      if (you) { const q = this.behind(i, you); if (q < gap) { gap = Math.max(q, .2); dv = v - this.along; } }
      let want = Math.min(this.wish(i), crossing ? 99 : this.bendy(d, s, v)); const left = line - s, brake = v * v / 5;
      if (crossing) want = Math.min(want, this.slow[i]!);
      else {
        if (left < 80) want = Math.min(want, Math.sqrt(this.slow[i]! ** 2 + 3.2 * Math.max(0, left - 1)));
        if (left < brake + 25 && nx >= 0) {
          const ph = n.phase[d]!, node = n.to[d]!; let hold = false;
          if (ph) hold = red(ph, n.light[node]!, t) && left > v * v / 11 - .5;
          else if (n.yields[d]) { if (this.taken(node, d, nx)) hold = left > v * v / 11 - .5; else if (left < 14) { this.busy[d] = t + Math.min(4, (left + this.turn[i]!) / Math.max(v, 3) + .6); this.by[d] = nx; } }
          else if (!n.light[node] && n.cls[d >> 1]! < 2 && left < v * 2.2) { this.busy[d] = t + 1.2; this.by[d] = nx; }
          if (!hold && n.inAt[node + 1]! - n.inAt[node]! > 1 && left < 30 && this.full(i, d, nx)) hold = left > v * v / 11 - .5;      // a junction is kept clear when there is no room beyond it
          if (hold && left - .3 < gap) { gap = Math.max(.2, left - .3 - K.nose); dv = v; }
          held = hold;
        }
      }
      const rest = line + this.turn[i]! - s, on = nx < 0 ? -1 : this.signs.lit[nx]!;
      if (on >= 0) {      // lights further on count too, for the road before them may be too short to stop in
        const far = rest + this.signs.run[nx]!; if (far < brake + 25 && far - .3 < gap && far > v * v / 11 - .5 && red(n.phase[on]!, n.light[n.to[on]!]!, t)) { gap = Math.max(.2, far - .3 - K.nose); dv = v; }
      }
      // where roads join, vehicles bound for the same lane go in turn: whoever is nearer goes first and the other falls in behind
      if (nx >= 0 && !held && rest < 15 + v * 4) {
        const k = this.key(nx, this.nlane[i]!), q = this.first.get(k), far = q === undefined || q === i || !this.state[q] || this.next[q] !== nx || this.nlane[q] !== this.nlane[i] ? -1 : n.length[this.link[q]! >> 1]! - n.stop[this.link[q]!]! + this.turn[q]! - this.s[q]!;
        if (far < 0 || far >= rest) this.first.set(k, i); else if ((this.link[q!] !== d || this.lane[q!] !== this.lane[i]) && rest - far - KINDS[this.kind[q!]!]!.long < gap) { gap = rest - far - KINDS[this.kind[q!]!]!.long; dv = v - this.v[q!]!; }
      }
      // a bus in the lane beside the pavement draws up at each stop, stands with its doors open, and goes on
      const list = !crossing && isBus(this.kind[i]!) && !this.lane[i] ? this.halts.get(d) : undefined, bay = list?.[this.halt[i]!];
      if (this.dwell[i]! > 0) { this.still[i] = 0; if ((this.dwell[i]! -= dt) <= 0) { this.dwell[i] = 0; this.halt[i]!++; } else { gap = .1; dv = v; } }
      else if (bay) {
        const far = bay.s - s; if (far < -2) this.halt[i]!++;
        else if (far < 1.2 && v < .6) { this.dwell[i] = 9 + 7 * this.random(); this.call[i] = ++this.called; gap = .1; }
        else if (far + 1.8 < gap && far < brake + 60) { gap = Math.max(.2, far + 1.8); dv = v; }
      }
      if (gap < 1e3) gap = Math.max(gap, .1);
      // one left standing at the front of its lane thinks again every 8 s: the way it chose may have filled up since
      if (nx >= 0 && !crossing && this.still[i]! % 8 >= 8 - dt && !(a >= 0 && this.follows(i, a))) { this.plan(i); this.align(i); }
      // queues have to get going briskly, or a green light passes too few of them: a stronger pull below 25 km/h
      const keep = 2 + Math.max(0, v * 1.2 + v * dv / (2 * Math.sqrt(K.pull * 2.4))), pull = K.pull * (v < 7 ? 1.4 : 1) * (1 - (v / Math.max(want, .5)) ** 4 - (keep / gap) ** 2), nv = Math.max(0, v + Math.max(-7, pull) * dt);
      s += (v + nv) / 2 * dt; this.v[i] = nv; this.still[i] = nv < .3 ? this.still[i]! + dt : 0;
      const to = this.across(d, this.lane[i]!), off = to - this.side[i]!; const most = Math.min(1.3, v * .1), aim = Math.max(-most, Math.min(most, off * .5)), was = this.drift[i]!, go = this.drift[i] = was + Math.max(-.8 * dt, Math.min(.8 * dt, aim - was)); this.side[i]! += go * dt;      // sideways speed builds up and dies down gently
      this.state[i] = 1; if (this.still[i]! > 90) this.state[i] = 3;      // never let a knot in the traffic last
      if (nx < 0) { if (s >= len - .5) { s = len - .5; this.state[i] = 3; } this.s[i] = s; }
      else if (s >= line + this.turn[i]!) {
        if (!this.active[nx >> 1]) this.state[i] = 3;
        else {
          const over = s - line - this.turn[i]!; this.drop(i);
          this.link[i] = nx; this.lane[i] = this.nlane[i]!; s = n.start[nx]! + over; this.side[i] = this.nside[i]!; this.s[i] = s; this.join(i); this.plan(i); this.bound(i);
        }
        if (this.state[i] === 3) this.s[i] = line + this.turn[i]!;
      } else this.s[i] = s;
      if (nx >= 0 && this.next[i]! >= 0) { const l = this.link[i]!, end = n.length[l >> 1]! - n.stop[l]!; if (this.s[i]! > end && (l !== d || !crossing)) this.align(i); }
      // the rear axle is towed by the front one, which gives long vehicles their swing in a bend
      this.place(i); const p = this.p, o = i * 6; now[o] = p[0]!; now[o + 1] = p[1]!; now[o + 2] = p[2]!;
      const x = p[0]! - now[o + 3]!, y = p[1]! - now[o + 4]!, r = Math.hypot(x, y) || 1, moved = Math.hypot(p[0]! - this.was[o]!, p[1]! - this.was[o + 1]!); now[o + 3] = p[0]! - x / r * K.base; now[o + 4] = p[1]! - y / r * K.base; now[o + 5]! += (p[2]! - now[o + 5]!) * Math.min(1, moved / K.base);
    }
    for (const d of this.entries) {
      const e = d >> 1, rate = CROWD[n.cls[e]!]! * n.kmh[e]! / 3.6 * 1.6 * dt;
      // no more are let in once nearly full: they came in faster than they could leave
      for (let l = 0, w = this.ways(d); l < w && this.count < this.most * .94; l++) { const q = this.tail.get(this.key(d, l)); if (this.random() < rate && (q === undefined || this.s[q]! > 22 + n.start[d]!)) this.add(d, l, n.start[d]!); }
    }
  }

  /** The buses standing at stops now. */
  calls(): Call[] {
    const r: Call[] = []; if (!this.called) return r;
    for (let i = 0; i < this.most; i++) if (this.state[i] && this.dwell[i]! > 0) {
      const bay = this.halts.get(this.link[i]!)?.[this.halt[i]!]; if (!bay) continue; const o = i * 6, w = this.now, K = KINDS[this.kind[i]!]!, dx = (w[o]! - w[o + 3]!) / K.base, dy = (w[o + 1]! - w[o + 4]!) / K.base, left = HALF + .35, [a, b] = DOORS;
      r.push({ stop: bay.stop, id: this.call[i]!, inX: w[o]! + dx * a - dy * left, inY: w[o + 1]! + dy * a + dx * left, outX: w[o]! + dx * b - dy * left, outY: w[o + 1]! + dy * b + dx * left, left: this.dwell[i]! });
    }
    return r;
  }

  /** Every vehicle on the road and where its front axle is. */
  each(f: (i: number, x: number, y: number, z: number) => void) { for (let i = 0; i < this.most; i++) if (this.state[i]) f(i, this.now[i * 6]!, this.now[i * 6 + 1]!, this.now[i * 6 + 2]!); }

  private along = 0;
  /** Clear road (m) between vehicle i and the hand-driven one, if that is in its path; `along` is then how fast it moves the same way. */
  private behind(i: number, y: You): number {
    const o = i * 6, w = this.now, fx = w[o]!, fy = w[o + 1]!; let rx = y.x - fx, ry = y.y - fy; if (Math.abs(rx) > 90 || Math.abs(ry) > 90 || Math.abs(y.z - w[o + 2]!) > 3) return 1e3;
    const K = KINDS[this.kind[i]!]!, dx = (fx - w[o + 3]!) / K.base, dy = (fy - w[o + 4]!) / K.base; rx = y.x - fx; ry = y.y - fy;
    const cos = Math.abs(dx * y.dx + dy * y.dy), sin = Math.abs(dx * y.dy - dy * y.dx), on = rx * dx + ry * dy, off = Math.abs(rx * -dy + ry * dx); if (on < 0 || off > 1.05 + y.wide * cos + y.long * sin) return 1e3;
    this.along = y.v * (dx * y.dx + dy * y.dy); return on - y.long * cos - y.wide * sin - K.nose;
  }

  /** Write what the GPU needs, farthest first; those within `close` metres of the eye come last. Returns how many in all, and how many are close. */
  write(out: Float32Array, eye: Eye, close: number): [number, number] {
    const bits = new Uint32Array(out.buffer, out.byteOffset, out.length), ids: number[] = [], far = new Float32Array(this.most); let near = 0;
    for (let i = 0; i < this.most; i++) if (this.state[i]) { const o = i * 6, d = Math.hypot(this.now[o]! - eye.x, this.now[o + 1]! - eye.y, this.now[o + 2]! - eye.z); far[i] = d; if (d < close) near++; ids.push(i); }
    ids.sort((a, b) => far[b]! - far[a]!); let w = 0;
    for (const i of ids) {
      const o = i * 6; for (let k = 0; k < 6; k++) { out[w + k] = this.state[i] === 2 ? this.now[o + k]! : this.was[o + k]!; out[w + 6 + k] = this.now[o + k]!; }
      bits[w + 12] = this.kind[i]! | this.colour[i]! << 4 | this.state[i]! << 8 | (this.v[i]! < this.wish(i) * .5 && this.v[i]! < 6 ? 1 << 10 : 0); w += WORDS;
    }
    return [ids.length, near];
  }
  /** For tests: road, lane, place along it, speed (km/h), kind and position of every vehicle. */
  list() { const r = []; for (let i = 0; i < this.most; i++) if (this.state[i]) r.push({ id: i, road: this.link[i]! >> 1, dir: this.link[i]! & 1, lane: this.lane[i]!, s: this.s[i]!, kmh: this.v[i]! * 3.6, kind: this.kind[i]!, x: this.now[i * 6]!, y: this.now[i * 6 + 1]!, z: this.now[i * 6 + 2]!, rx: this.now[i * 6 + 3]!, ry: this.now[i * 6 + 4]!, still: this.still[i]!, dwell: this.dwell[i]! }); return r; }
}
