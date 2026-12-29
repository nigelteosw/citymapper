/**
 * Vehicles in close-up: rounded bodies, turning wheels, lamps, and the driver's view from inside. Used for the one you drive and for traffic
 * right beside you; vehicles.ts has the simpler shapes for everything farther off.
 *
 * Metres, x forward from midway between the axles, y left, z up. Seams, windows, grilles and spokes are painted per pixel in SHADE.
 */
import { DRAWN, LIGHT } from '../engine/shaders.ts';
import { BUS, DECKER, KINDS, LORRY, SUV, TAXI, TRUCK, VAN } from './traffic.ts';

const PAINT = 0, GLASS = 1, DARK = 2, TYRE = 3, RIM = 4, HEAD = 5, TAIL = 6, PLATE = 7, SIGN = 8, BOX = 9, COACH = 10, INSIDE = 11, DASH = 12, GRIP = 13, MIRROR = 14;
export const SHADOW = 20, BEAM = 21, GLOW = 22, REAR = 23, HIDE = 31;
/** Wheels turn about their own hubs; the front ones steer as well. */
const ROLLS = 32, STEERS = 64, HANDS = 128;
/** Numbers per corner: position; normal and role; hub. */
export const CORNER = 8;
type P3 = [number, number, number];

/** What the driver sees from: eye, foot and top of the windscreen, and half the width at the eye. */
export interface Seat { x: number; y: number; z: number; foot: P3; head: P3 }
interface Look { r: number; seat: Seat;
  /** For cars and vans, the line of the roof: foot of the rear window, roof from and to, foot of the windscreen; waist and roof heights; height of the bonnet's nose and of the tail. */
  line?: [number, number, number, number]; waist?: number; roof?: number; nose?: number; tail?: number }
/** Half width and height of each kind (m). */
export const HALF = [.9, .94, .9, .88, 1.02, 1.24, 1.25, 1.25], TALL = [1.45, 1.72, 1.5, 1.95, 2.9, 4, 3.1, 4.4];
const LOOKS: Look[] = KINDS.map((K, k) => {
  const x1 = K.base / 2 + K.nose, x0 = x1 - K.long, w = HALF[k]!, seat = (x: number, y: number, z: number, foot: P3, head: P3): Seat => ({ x, y, z, foot, head });
  if (k === SUV) return { r: .37, line: [x0 + .12, x0 + .5, x1 - 2.05, x1 - 1.2], waist: 1.08, roof: 1.72, nose: .9, tail: 1.05, seat: seat(-.05, -.38, 1.4, [x1 - 1.22, w * .86, 1.1], [x1 - 2, w * .68, 1.62]) };
  if (k < VAN) return { r: .33, line: [x0 + .3, x0 + 1.15, x1 - 2.1, x1 - 1.12], waist: .92, roof: TALL[k]! - .02, nose: .7, tail: .96, seat: seat(-.12, -.36, 1.17, [x1 - 1.15, w * .85, .95], [x1 - 2.05, w * .66, 1.39]) };
  if (k === VAN) return { r: .34, line: [x0 + .04, x0 + .16, x1 - 1.35, x1 - .5], waist: 1.12, roof: 1.93, nose: .86, tail: 1.1, seat: seat(.62, -.4, 1.5, [x1 - .52, w * .88, 1.14], [x1 - 1.3, w * .76, 1.84]) };
  const z = k === LORRY ? 1.75 : k === TRUCK ? 2.35 : k === BUS ? 2 : 1.85, up = k === LORRY ? 2.15 : k === TRUCK ? 2.85 : z + .62;
  return { r: k === LORRY ? .4 : .48, seat: seat(x1 - 1, -w * .55, z, [x1 - .08, w * .94, z - .62], [x1 - (k < BUS ? .3 : .16), w * .9, up]) };
});
export const seat = (kind: number): Seat => LOOKS[kind]!.seat;

class Mesh {
  v: number[] = []; hub: P3 = [0, 0, 0];
  private corner(p: P3, n: P3, role: number) {
    const l = Math.hypot(...n) || 1, b = (k: number) => Math.round(n[k]! / l * 127) & 255;
    this.v.push(...p, new Float32Array(Uint32Array.of((b(0) | b(1) << 8 | b(2) << 16 | role << 24) >>> 0).buffer)[0]!, ...this.hub, 0);
  }
  quad(role: number, a: P3, b: P3, c: P3, d: P3) { const n = normal(a, b, c, d); for (const p of [a, b, c, a, c, d]) this.corner(p, n, role); }
  /** A curved sheet through rows of points, with its corners smoothed. A piece whose role is below 0 is left open. */
  sheet(rows: P3[][], role: (row: number, col: number) => number) {
    const n = rows.map((r) => r.map((): P3 => [0, 0, 0]));
    const each = (f: (i: number, j: number, q: [P3, P3, P3, P3]) => void) => { for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i]!.length; j++) f(i, j, [rows[i]![j]!, rows[i + 1]![j]!, rows[i + 1]![j + 1]!, rows[i]![j + 1]!]); };
    each((i, j, q) => { const m = normal(...q); for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const) for (let k = 0; k < 3; k++) n[a]![b]![k]! += m[k]!; });
    each((i, j, q) => { const r = role(i, j); if (r < 0) return; const m = [n[i]![j]!, n[i + 1]![j]!, n[i + 1]![j + 1]!, n[i]![j + 1]!]; for (const k of [0, 1, 2, 0, 2, 3]) this.corner(q[k]!, m[k]!, r); });
  }
  /** A box from one end to the other, each given by its middle and half its width and height. */
  beam(role: number, a: P3, b: P3, w: number, h: number) {
    const q = (p: P3, s: number, t: number): P3 => [p[0], p[1] + s * w, p[2] + t * h];
    this.quad(role, q(a, -1, 1), q(b, -1, 1), q(b, 1, 1), q(a, 1, 1)); this.quad(role, q(a, 1, -1), q(b, 1, -1), q(b, -1, -1), q(a, -1, -1));
    this.quad(role, q(a, -1, -1), q(b, -1, -1), q(b, -1, 1), q(a, -1, 1)); this.quad(role, q(a, 1, 1), q(b, 1, 1), q(b, 1, -1), q(a, 1, -1));
    this.quad(role, q(a, 1, -1), q(a, -1, -1), q(a, -1, 1), q(a, 1, 1)); this.quad(role, q(b, -1, -1), q(b, 1, -1), q(b, 1, 1), q(b, -1, 1));
  }
  /** A mirror's glass, facing back. */
  pane(p: P3, w: number, h: number) { this.quad(MIRROR, [p[0], p[1] + w, p[2] - h], [p[0], p[1] - w, p[2] - h], [p[0], p[1] - w, p[2] + h], [p[0], p[1] + w, p[2] + h]); }
  /** A box with rounded corners all round. */
  round(role: number, x0: number, x1: number, w: number, z0: number, z1: number, r: number, lean = 0, mid = 0) {
    const arc = [0, .3, .62, 1].map((t) => [Math.sin(t * Math.PI / 2), 1 - Math.cos(t * Math.PI / 2)] as const), rows: P3[][] = [];
    const ring = (x: number, s: number): P3[] => {   // half width w - s, from the foot on the right, over the top, to the foot on the left
      const a = w - s, top = z1 - s, pts: [number, number][] = [[a, z0], [a, (z0 + z1) / 2], ...arc.map(([u, v]): [number, number] => [a - r * v, top - r + r * u])];
      return [...pts.map(([y, z]): P3 => [x - lean * Math.max(0, z - z0) ** 2, mid - y, z]), ...pts.reverse().map(([y, z]): P3 => [x - lean * Math.max(0, z - z0) ** 2, mid + y, z])];
    };
    for (const [u, v] of arc) rows.push(ring(x0 + r * (1 - u), r * v)); rows.reverse(); for (const [u, v] of arc) rows.push(ring(x1 - r * (1 - u), r * v));
    this.sheet(rows, () => role); this.ends(rows, role);
  }
  /** Close both ends of a sheet that runs from rear to front and whose rows mirror themselves. */
  ends(rows: P3[][], role: number) {
    for (const [row, rear] of [[rows[0]!, true], [rows.at(-1)!, false]] as const) for (let j = 0, m = row.length - 1; j < m / 2; j++) { const q: [P3, P3, P3, P3] = [row[j]!, row[j + 1]!, row[m - j - 1]!, row[m - j]!]; if (rear) this.quad(role, ...q); else this.quad(role, q[3], q[2], q[1], q[0]); }
  }
  /** A post that leans, seen from any side. */
  post(role: number, a: P3, b: P3, t: number) {
    const q = (p: P3, i: number): P3 => [p[0] + [t, t, -t, -t][i % 4]!, p[1] + [t, -t, -t, t][i % 4]!, p[2]];
    for (let i = 0; i < 4; i++) { this.quad(role, q(a, i), q(a, i + 1), q(b, i + 1), q(b, i)); this.quad(role, q(b, i), q(b, i + 1), q(a, i + 1), q(a, i)); }
  }
  wheel(x: number, side: number, y: number, r: number, wide: number, steers: boolean) {
    this.hub = [x, side * y, r]; const N = 28, R = r * .64, flag = ROLLS | (steers ? STEERS : 0), at = (k: number, q: number, out: number): P3 => [x + q * Math.cos(k / N * 2 * Math.PI), side * (y + out), r + q * Math.sin(k / N * 2 * Math.PI)];
    const profile: [number, number][] = [[R, -wide], [r * .95, -wide], [r, -wide + .03], [r, -.03], [r * .95, 0], [R, 0], [R * .97, -.035]], order = side > 0 ? -1 : 1;
    this.sheet(Array.from({ length: N + 1 }, (_, k) => profile.map(([q, o]) => at(k * order, q, o))), () => TYRE | flag);
    for (let k = 0; k < N; k++) this.quad(RIM | flag, [x, side * (y - .02), r], at(k * order, R * .97, -.035), at((k + 1) * order, R * .97, -.035), [x, side * (y - .02), r]); this.hub = [0, 0, 0];
  }
}
function normal(a: P3, b: P3, c: P3, d: P3): P3 { const u = [0, 1, 2].map((k) => c[k]! - a[k]!), w = [0, 1, 2].map((k) => d[k]! - b[k]!), n: P3 = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!], l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l, n[2] / l]; }

/** Corners of one kind: what is always drawn (up to `open`), what would hide the driver's view (up to `shut`), and the inside. */
function build(kind: number): { v: number[]; open: number; shut: number } {
  const m = new Mesh(), K = KINDS[kind]!, L = LOOKS[kind]!, ax = K.base / 2, x1 = ax + K.nose, x0 = x1 - K.long, w = HALF[kind]!, tall = TALL[kind]!, S = L.seat;
  const lamps = (y: number, z: number, h: number, wide: number, back = y, zb = z, hb = h) => { for (const s of [1, -1]) {
    m.beam(HEAD, [x1 - .3, s * y, z], [x1 + .012, s * y, z], wide, h); m.beam(TAIL, [x0 - .012, s * back, zb], [x0 + .25, s * back, zb], kind < VAN ? wide : .09, hb); } };
  let open = 0;
  if (L.line) {
    const [a, b, c, d] = L.line, belt = L.waist!, lerp = (p: number, q: number, t: number) => p + (q - p) * Math.min(1, Math.max(0, t));
    // lower body, station by station from the tail to the nose: place, half width, foot and shoulder
    const deck = (x: number) => x < a ? lerp(L.tail! - .03, L.tail!, (x - x0) / .3) : x > d ? lerp(belt - .02, L.nose!, ((x - d) / (x1 - d)) ** 1.6) : lerp(L.tail!, belt - .02, (x - a) / (d - a));
    const ends: [number, number, number, number][] = [[0, .86, .25, -.16], [.03, .91, .235, -.07], [.1, .955, .225, -.025], [.28, .985, .22, 0]], at: [number, number, number, number][] = [];
    for (const [q, k, f, s] of ends) at.push([x0 + q, w * k, f, deck(x0 + q) + s]);
    for (let x = x0 + .5; x < x1 - .4; x += .16) at.push([x, w, .2, deck(x)]);
    for (const [q, k, f, s] of [...ends].reverse()) at.push([x1 - q, w * (k - (q < .2 ? .02 : 0)), f, deck(x1 - q) + s]);
    const rows = at.map(([x, y, f, s]): P3[] => { const h: [number, number][] = [[y * .93, f], [y * .985, f + .08], [y, (f + s) / 2 + .04], [y * .985, s - .1], [y * .95, s - .025], [y * .86, s + .012], [y * .45, s + .045], [0, s + .055]]; return [...h.map(([p, z]): P3 => [x, -p, z]), ...h.slice(0, -1).reverse().map(([p, z]): P3 => [x, p, z])]; });
    m.sheet(rows, (i, j) => j > 4 && j < 9 && at[i]![0] > a + .12 && at[i + 1]![0] < d - .1 ? -1 : PAINT);
    m.ends(rows, PAINT);
    m.beam(DARK, [x0 + .25, 0, .45], [x1 - .3, 0, .45], w * .66, .24);
    lamps(w * .66, L.nose! - .215, .05, .17, w * .68, L.tail! - .245, .06); m.beam(PLATE, [x1 - .1, 0, .42], [x1 + .015, 0, .42], .26, .055); m.beam(PLATE, [x0 - .015, 0, kind === VAN ? .6 : .72], [x0 + .1, 0, kind === VAN ? .6 : .72], .26, .055);
    for (const s of [1, -1]) { m.beam(PAINT, [d - .32, s * (w + .1), belt + .06], [d - .22, s * (w + .09), belt + .055], .085, .05); m.beam(DARK, [d - .3, s * (w - .01), belt + .035], [d - .24, s * (w - .01), belt + .03], .1, .012); m.pane([d - .324, s * (w + .1), belt + .06], .074, .04); }
    for (const x of [-ax, ax]) for (const s of [1, -1]) m.wheel(x, s, w - .015, L.r, .2, x > 0);
    open = m.v.length / CORNER;
    // the cabin: sides, the painted rail over the doors, and the top, which is glass wherever it slopes
    const roof = L.roof!, xs = [a, lerp(a, b, .33), lerp(a, b, .67), b, b + .15, lerp(b, c, .33), lerp(b, c, .67), c - .15, c, lerp(c, d, .33), lerp(c, d, .67), d], top = (x: number) => x < b ? lerp(deck(a) + .01, roof - .035, (x - a) / (b - a)) : x > c ? lerp(roof - .025, deck(d) + .01, (x - c) / (d - c)) : roof - .03 * Math.abs((x - (b + c) / 2) / ((c - b) / 2)) ** 3;
    const wide = (z: number) => w * lerp(.94, kind === VAN ? .84 : .74, (z - belt) / (roof - belt));
    const side = (s: number) => xs.map((x): P3[] => { const t = top(x), p: P3[] = [[x, s * wide(deck(x)), deck(x) - .03], [x, s * wide(t), Math.max(deck(x) - .02, t - .05)]]; return s < 0 ? p : p.reverse(); });
    const rail = (s: number) => xs.map((x): P3[] => { const t = top(x), p: P3[] = [[x, s * wide(t), Math.max(deck(x) - .02, t - .05)], [x, s * (wide(t) - .045), t - .012], [x, s * (wide(t) - .11), t]]; return s < 0 ? p : p.reverse(); });
    for (const s of [1, -1]) { m.sheet(side(s), () => GLASS); m.sheet(rail(s), () => PAINT); }
    m.sheet(xs.map((x): P3[] => { const t = top(x), y = wide(t) - .11; return [[x, -y, t], [x, -y / 2, t + .018], [x, 0, t + .024], [x, y / 2, t + .018], [x, y, t]]; }), (i) => i < 3 || i > 7 ? GLASS : PAINT);
    if (kind === TAXI) m.round(SIGN, -.28, -.08, .4, roof, roof + .19, .05);
  } else {
    const z = kind < BUS ? .42 : .3;
    if (kind >= BUS) { m.round(COACH, x0, x1, w, z, tall, .16, kind === DECKER ? .006 : .012); m.beam(DARK, [x0 + .3, 0, .55], [x1 - .4, 0, .55], w * .7, .24); if (kind === BUS) m.round(BOX, x0 + 1, x0 + 4.4, w - .4, tall - .02, tall + .22, .08); }
    else {
      const cab = kind === TRUCK ? 2.3 : 1.7, top = kind === TRUCK ? 3.05 : 2.3, foot = kind === TRUCK ? 1.25 : .85, back = x1 - cab;
      m.round(COACH, back, x1, w - .03, z, top, .12, .035); m.beam(DARK, [x0 + .05, 0, foot - .2], [back + .2, 0, foot - .2], w * .4, .15); m.round(BOX, x0, back - .15, w, foot, tall, .03);
    }
    lamps(w * .74, .72, .08, .17, w * .84, kind < BUS ? .78 : 1.05, kind < BUS ? .07 : .2); m.beam(PLATE, [x1 - .1, 0, .5], [x1 + .015, 0, .5], .26, .055); m.beam(PLATE, [x0 - .015, 0, .62], [x0 + .1, 0, .62], .26, .055);
    for (const s of [1, -1]) { const [mx, , mz] = S.head; m.beam(DARK, [mx + .28, s * (w + .16), mz - .3], [mx + .36, s * (w + .16), mz - .3], .1, .2); m.pane([mx + .276, s * (w + .16), mz - .3], .085, .18); m.beam(DARK, [mx + .1, s * (w + .02), mz - .08], [mx + .34, s * (w + .16), mz - .1], .03, .03); }
    for (const x of kind === TRUCK ? [-ax - .65, -ax + .65, ax] : [-ax, ax]) for (const s of [1, -1]) m.wheel(x, s, w - .015, L.r, .28, x > 0);
  }
  const shut = m.v.length / CORNER;

  // --- inside: dashboard, wheel, pillars, door tops and mirror, all placed from the driver's eye
  const [fx, fy, fz] = S.foot, [hx, hy, hz] = S.head, near = S.x + .62, lip = S.z - (kind >= LORRY ? .4 : .32), big = kind >= LORRY, half = fy - .02;
  m.sheet([[near + .04, lip - .42], [near - .02, lip - .1], [near + .02, lip - .015], [near + .12, lip], [Math.max(near + .2, fx - .02), fz - .02]].map(([x, z]): P3[] => [-half, -half / 3, half / 3, half].map((y): P3 => [x!, y, z!])), () => INSIDE);
  m.round(DASH, near - .06, near + .16, .2, lip - .16, lip + .055, .04, 0, S.y);
  for (const s of [1, -1]) {
    const y = s * (fy - .03), t = s * (hy - .03); m.post(INSIDE, [fx, y, fz - .05], [hx, t, hz], big ? .032 : .024); m.beam(INSIDE, [S.x - 1.2, s * (fy + .005), lip - .16], [near + .1, s * (fy + .005), lip - .16], .06, big ? .1 : .16);
    m.beam(INSIDE, [S.x - 1.2, t, hz + .01], [hx, t, hz + .01], .05, .035);
  }
  m.beam(INSIDE, [hx - .06, 0, hz + .015], [hx + .02, 0, hz + .015], hy, .03); m.beam(INSIDE, [S.x - 1.2, 0, hz + .06], [hx, 0, hz + .06], hy, .015); m.beam(INSIDE, [S.x - 1.2, 0, lip - .75], [near + .3, 0, lip - .75], half, .02);
  if (!big) m.beam(DARK, [hx - .03, 0, hz - .075], [hx, 0, hz - .075], .11, .032), m.pane([hx - .034, 0, hz - .075], .1, .025);
  // steering wheel, about its own hub so that it can turn
  const c: P3 = [S.x + (big ? .4 : .44), S.y, S.z - (big ? .48 : .4)], R = big ? .23 : .18, tilt = big ? .75 : .42, N = 32, fwd: P3 = [Math.cos(tilt), 0, -Math.sin(tilt)], up: P3 = [Math.sin(tilt), 0, Math.cos(tilt)];
  const on = (a: number, r: number, out: number): P3 => [0, 1, 2].map((k) => c[k]! + (k === 1 ? Math.cos(a) * r : 0) + Math.sin(a) * r * up[k]! + out * fwd[k]!) as P3; m.hub = c;
  m.sheet(Array.from({ length: N + 1 }, (_, k) => Array.from({ length: 9 }, (_, j) => on(k / N * 2 * Math.PI, R + .016 * Math.cos(j / 8 * 2 * Math.PI), -.016 * Math.sin(-j / 8 * 2 * Math.PI)))), () => GRIP | HANDS);
  for (const a of [0, Math.PI, -Math.PI / 2]) { const side = a + Math.PI / 2, p = (r: number, s: number): P3 => { const q = on(a, r, .005), e = on(side, s * .022, 0); return [0, 1, 2].map((k) => q[k]! + e[k]! - c[k]!) as P3; }; m.quad(GRIP | HANDS, p(.04, 1), p(R, 1), p(R, -1), p(.04, -1)); m.quad(GRIP | HANDS, p(.04, -1), p(R, -1), p(R, 1), p(.04, 1)); }
  for (let k = 0; k < 16; k++) m.quad(GRIP | HANDS, on(0, 0, -.015), on((k + 1) / 16 * 2 * Math.PI, .06, -.005), on(k / 16 * 2 * Math.PI, .06, -.005), on(0, 0, -.015)); m.hub = [0, 0, 0];
  return { v: m.v, open, shut };
}
const made = new Map<number, ReturnType<typeof build>>();
export const model = (kind: number) => { let m = made.get(kind); if (!m) made.set(kind, m = build(kind)); return m; };
/** The outsides of all kinds one after another, padded to one length, so that one draw call does for the lot. */
export function table(): [Float32Array<ArrayBuffer>, number] {
  const all = KINDS.map((_, k) => model(k)), n = Math.max(...all.map((m) => m.shut)), out = new Float32Array(n * CORNER * all.length), hide = new Float32Array(Uint32Array.of(HIDE << 24).buffer)[0]!;
  all.forEach((m, k) => { const o = k * n * CORNER; out.set(m.v.slice(0, m.shut * CORNER), o); for (let i = m.shut; i < n; i++) out[o + i * CORNER + 3] = hide; }); return [out, n];
}

const list = (v: number[]) => v.map((x) => x.toFixed(3)).join(', ');
/** Where a vehicle is, relative to the eye, and how it stands. `rig` in the shader that uses this must supply one. */
export const BODY = DRAWN + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
` + LIGHT + /* wgsl */`
struct Rig { front: vec3f, rear: vec3f, kind: u32, paint: u32, spin: f32, steer: f32, hands: f32, lean: f32, dip: f32, braking: f32, inside: f32, size: f32, fade: f32, nearer: f32 }
const HALF = array<f32, 8>(${list(HALF)}); const LONG = array<f32, 8>(${list(KINDS.map((k) => k.long))}); const TALL = array<f32, 8>(${list(TALL)});
const AXLE = array<f32, 8>(${list(KINDS.map((k) => k.base / 2))}); const NOSE = array<f32, 8>(${list(KINDS.map((k) => k.base / 2 + k.nose))}); const ROUND = array<f32, 8>(${list(LOOKS.map((l) => l.r))});
const WAIST = array<f32, 8>(${list(LOOKS.map((l) => l.waist ?? 1))}); const DOOR = array<f32, 8>(${list(LOOKS.map((l, k) => !l.line ? 0 : k === VAN ? l.line[2] - .75 : (l.line[1] + l.line[2]) / 2 + .05))}); const REARS = array<f32, 8>(${list(LOOKS.map((l, k) => k === VAN ? l.line![2] - 1.9 : l.line ? l.line[1] - .1 : 0))});
struct V { @builtin(position) pos: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) rel: vec3f, @location(3) lit: f32, @location(4) @interpolate(flat) role: u32, @location(5) @interpolate(flat) kind: u32, @location(6) @interpolate(flat) paint: u32, @location(7) @interpolate(flat) braking: f32, @location(8) @interpolate(flat) ahead: vec3f, @location(9) @interpolate(flat) fade: f32 }
fn nothing() -> V { var o: V; o.pos = vec4f(0.0, 0.0, -1.0, 1.0); return o; }
fn placed(rel: vec3f) -> vec4f { var p = view.vp * vec4f(rel, 1.0); p.z *= 1.0021; return p; }   // as in simple.ts: the road is drawn nearer by a hair
fn about(v: vec3f, k: vec3f, a: f32) -> vec3f { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
fn body(r: Rig, at: vec3f, tag: u32, hub: vec3f) -> V {
  let flags = tag >> 24u; let role = flags & 31u; if (role == ${HIDE}u || r.size <= 0.0 || r.fade <= 0.0) { return nothing(); }
  let f = normalize(r.front - r.rear); let l = normalize(vec3f(-f.y, f.x, 0.0)); let up = cross(f, l); let mid = (r.front + r.rear) * 0.5;
  var p = at; var n = normalize(unpack4x8snorm(tag).xyz); var o: V; o.p = p; o.n = n;
  if ((flags & ${ROLLS}u) != 0u) {
    o.p = p - hub; o.p.y = select(-1.0, 1.0, hub.y > 0.0); let c = cos(r.spin); let s = sin(r.spin); let q = p - hub; p = hub + vec3f(q.x * c + q.z * s, q.y, q.z * c - q.x * s); n = vec3f(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
    if ((flags & ${STEERS}u) != 0u) { let a = cos(r.steer); let b = sin(r.steer); let e = p - hub; p = hub + vec3f(e.x * a + e.y * b, e.y * a - e.x * b, e.z); n = vec3f(n.x * a + n.y * b, n.y * a - n.x * b, n.z); }
  } else {
    if ((flags & ${HANDS}u) != 0u) { let k = normalize(vec3f(1.0, 0.0, -0.45)); p = hub + about(p - hub, k, r.hands); n = about(n, k, r.hands); }
    // the body leans and dips on its springs; the wheels do not
    p = vec3f(p.x + p.z * r.dip, p.y - p.z * r.lean, p.z - p.x * r.dip + p.y * r.lean);
  }
  o.rel = mid + (f * p.x + l * p.y + up * p.z) * r.size; o.n = f * n.x + l * n.y + up * n.z; o.pos = placed(o.rel); o.pos.z *= 1.0 + r.nearer; o.fade = r.fade; o.role = role; o.kind = r.kind; o.paint = r.paint; o.braking = r.braking; o.ahead = f;
  o.lit = sunlight(mid + up * 1.2 + f * p.x * 0.8, vec3f(0, 0, 1)) / max(scene.sun.z, 0.02); return o;
}
/** Shadow, headlight beam and the glow of lamps: flat cards, light and shade only. */
fn card(r: Rig, role: u32, c: vec2f, side: f32) -> V {
  let f = normalize(r.front - r.rear); let l = normalize(vec3f(-f.y, f.x, 0.0)); let mid = (r.front + r.rear) * 0.5; let x1 = NOSE[r.kind]; let x0 = x1 - LONG[r.kind]; let w = HALF[r.kind]; var o: V; o.role = role; o.p = vec3f(c, 0.0); o.kind = r.kind; o.braking = r.braking; o.ahead = f; o.fade = r.fade; if (r.size <= 0.0 || r.fade <= 0.0) { return nothing(); }
  if (role == ${SHADOW}u) {
    o.lit = sunlight(mid + vec3f(0, 0, 1), vec3f(0, 0, 1)) / max(scene.sun.z, 0.02); let lean = -scene.sun.xy / max(scene.sun.z, 0.35) * TALL[r.kind] * 0.4 * o.lit;
    o.rel = mid + f * ((x0 + x1) * 0.5 + c.x * (LONG[r.kind] * 0.5 + 0.25)) + l * c.y * (w + 0.25) + vec3f(lean, 0.03);
  } else {
    if (scene.night <= 0.0) { return nothing(); }
    if (role == ${BEAM}u) { let t = c.x * 0.5 + 0.5; o.rel = mid + f * (x1 + t * 42.0) + l * c.y * (1.6 + t * 9.0) + vec3f(0, 0, 0.05); }
    else {
      let back = role == ${REAR}u; if (r.inside > 0.0) { return nothing(); } let at = mid + f * select(x1 + 0.06, x0 - 0.06, back) + l * side * w * 0.7 + vec3f(0, 0, select(0.62, 0.8, back)); let seen = dot(f, at) / length(at) * select(-1.0, 1.0, back); if (seen <= 0.03) { return nothing(); }
      o.lit = smoothstep(0.03, 0.4, seen); o.rel = at + (normalize(scene.inv0.xyz) * c.x + normalize(scene.inv1.xyz) * c.y) * select(0.8, 0.45 + 0.2 * r.braking, back);
    }
  }
  o.pos = placed(o.rel); return o;
}
/** The cards of one vehicle, six corners each: shadow, beam, two headlights, two tail lights. */
fn shade(r: Rig, vi: u32) -> V {
  let at = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1))[vi % 6u]; let q = vi / 6u;
  return card(r, array<u32, 6>(${SHADOW}u, ${BEAM}u, ${GLOW}u, ${GLOW}u, ${REAR}u, ${REAR}u)[q], at, select(-1.0, 1.0, q % 2u == 0u));
}
fn line(d: f32, w: f32) -> f32 { let e = fwidth(d); return 1.0 - smoothstep(w, w + max(e, 0.002), abs(d)); }
fn within(v: f32, a: f32, b: f32) -> f32 { let e = max(fwidth(v), 0.002); return smoothstep(a - e, a + e, v) * (1.0 - smoothstep(b - e, b + e, v)); }
@fragment fn fs(v: V) -> @location(0) vec4f { return looks(v) * v.fade; }
fn looks(v: V) -> vec4f {
  let k = v.kind; let p = v.p; let night = scene.night;
  let sy = abs(p.y); let mirror = vec2f(abs(abs(p.x) - AXLE[k]), p.z - ROUND[k]);
  if (v.role == ${SHADOW}u) { let q = 1.0 - max(abs(p.x), abs(p.y)); return vec4f(0.0, 0.0, 0.0, smoothstep(0.0, 0.35, q) * mix(0.38, 0.6, v.lit) * (1.0 - 0.4 * night)); }
  if (v.role == ${BEAM}u) { let t = p.x * 0.5 + 0.5; let y = abs(p.y) * (1.6 + t * 9.0); let two = exp(-pow((y - 0.7) / (0.8 + t * 5.0), 2.0)); return vec4f(vec3f(0.62, 0.56, 0.44) * night * two * smoothstep(0.0, 0.1, t) * pow(1.0 - t, 1.6) * (1.0 - smoothstep(0.7, 1.0, abs(p.y))), 0.0); }
  if (v.role == ${GLOW}u || v.role == ${REAR}u) { let r = clamp(1.0 - dot(p.xy, p.xy), 0.0, 1.0); return vec4f(select(vec3f(0.9, 0.05, 0.03) * (0.4 + 0.6 * v.braking), vec3f(0.95, 0.9, 0.75), v.role == ${GLOW}u) * r * r * r * v.lit * night, 0.0); }
  let look = normalize(v.rel); var n = normalize(v.n); if (dot(n, look) > 0.0 && v.role >= ${INSIDE}u) { n = -n; }
  let paint = hex(v.paint); var c = paint; var shine = 0.05; var gloss = 1.0; var glow = vec3f(0.0); let flank = f32(abs(dot(n, normalize(cross(v.ahead, vec3f(0, 0, 1))))) > 0.7);
  let end = f32(abs(dot(n, v.ahead)) > 0.75); let front = end * f32(p.x > 0.0);
  let slot = min(length(mirror), select(99.0, length(vec2f(abs(p.x + AXLE[k]) - 0.65, mirror.y)), k == ${TRUCK}u)); if ((v.role == ${PAINT}u || v.role == ${COACH}u) && sy > HALF[k] * 0.6 && slot < ROUND[k] * 1.17) { discard; }
  switch v.role {
    case ${PAINT}u: {
      if (k < ${LORRY}u && p.z < WAIST[k] + 0.02) {
        let doors = line(p.x - DOOR[k], 0.006) + line(p.x - DOOR[k] - 1.02, 0.006) * step(p.z, WAIST[k]) + line(p.x - REARS[k], 0.006); c = mix(c, c * 0.15, clamp(doors, 0.0, 1.0) * flank * step(0.3, p.z));
        let grip = within(p.z, WAIST[k] - 0.17, WAIST[k] - 0.135) * (within(p.x, DOOR[k] + 0.08, DOOR[k] + 0.25) + within(p.x, REARS[k] + 0.1, REARS[k] + 0.27)); c = mix(c, vec3f(0.45), clamp(grip, 0.0, 1.0) * flank * 0.8);
        c = mix(c, vec3f(0.02), (1.0 - smoothstep(0.3, 0.31, p.z)) * 0.92);                                     // sill
        let grille = within(p.z, 0.3, 0.52) * within(sy, -1.0, HALF[k] * 0.52) * front; c = mix(c, vec3f(0.012) + 0.02 * step(0.5, fract(p.z * 28.0)), grille);
        c = mix(c, c * 0.2, line(p.z - 0.56, 0.005) * end); c = mix(c, c * 0.3, line(sy - HALF[k] * 0.8, 0.004) * f32(n.z > 0.7) * step(NOSE[k] - 1.1, p.x));
      }
    }
    case ${GLASS}u: {
      c = vec3f(0.012, 0.016, 0.018); shine = 0.1; if (flank > 0.0) {
        let post = line(p.x - DOOR[k], 0.045) + line(p.x - REARS[k], 0.03) * f32(k != ${VAN}u); c = mix(c, vec3f(0.008), clamp(post, 0.0, 1.0)); shine *= 1.0 - 0.8 * clamp(post, 0.0, 1.0);
        if (k == ${VAN}u && p.x < DOOR[k] - 0.05) { c = paint; shine = 0.05; }
      }
    }
    case ${DARK}u: { c = vec3f(0.014); shine = 0.02; gloss = 0.0; }
    case ${TYRE}u: { let r = length(p.xz) / ROUND[k]; c = vec3f(0.016) + 0.012 * line(r - 0.8, 0.02); shine = 0.02; gloss = 0.0; }
    case ${RIM}u: {
      let r = length(p.xz) / ROUND[k]; let a = atan2(p.z, p.x); let spokes = select(5.0, 10.0, k >= ${LORRY}u); let s = abs(fract(a / 6.2832 * spokes) - 0.5) * 6.2832 / spokes * r; let solid = max(max(1.0 - smoothstep(0.075, 0.1, s), smoothstep(0.555, 0.575, r)), 1.0 - smoothstep(0.14, 0.16, r));
      c = mix(vec3f(0.01), vec3f(0.42, 0.43, 0.45), solid); shine = 0.25 * solid;
    }
    case ${HEAD}u: { c = vec3f(0.75, 0.78, 0.8); shine = 0.12; glow = vec3f(2.2, 2.0, 1.6) * night * end; }
    case ${TAIL}u: { c = vec3f(0.32, 0.012, 0.01); shine = 0.1; glow = vec3f(1.0, 0.03, 0.02) * (night * 0.5 + v.braking * 1.6) * end; }
    case ${PLATE}u: { c = vec3f(0.012); shine = 0.03; }
    case ${SIGN}u: { c = vec3f(0.75, 0.74, 0.6); glow = vec3f(0.3, 0.55, 0.25) * night; }
    case ${BOX}u: { c = select(vec3f(0.72, 0.71, 0.68), paint * 0.9, k == ${TRUCK}u); if (k < ${BUS}u) { c *= 1.0 - 0.18 * step(0.5, fract(p.x * 3.4)) * flank * f32(k == ${TRUCK}u); } gloss = 0.3; }
    case ${COACH}u: { let g = coach(k, p, flank, front, end); c = mix(paint, g.rgb, min(g.a, 1.0)); if (g.a > 0.5) { shine = 0.09; } if (g.a > 1.5) { glow = vec3f(1.2, 0.55, 0.05) * g.r; shine = 0.03; } glow += vec3f(0.5, 0.45, 0.33) * night * 0.4 * f32(g.a > 0.5 && g.a < 1.5 && k >= ${BUS}u) * flank; }
    case ${INSIDE}u: { c = vec3f(0.05, 0.051, 0.056) * (1.0 - 0.35 * line(p.y, 0.004)); shine = 0.0; gloss = 0.0; }
    case ${DASH}u: { c = vec3f(0.032); shine = 0.0; gloss = 0.0; glow = vec3f(0.03, 0.09, 0.12) * end * (1.0 - front) * (0.3 + night); }
    case ${GRIP}u: { c = vec3f(0.02); shine = 0.015; gloss = 0.0; }
    case ${MIRROR}u: { c = vec3f(0.01); shine = 0.65; gloss = 0.0; }
    default: {}
  }
  let sun = scene.sunCol.rgb * v.lit; let facing = max(dot(n, scene.sun.xyz), 0.0); var light = ambient(n) + sun * facing; if (v.role >= ${INSIDE}u) { light = ambient(n) * 0.75 + sun * facing * 0.35; }
  let r = reflect(look, n); let fresnel = shine + (1.0 - shine) * pow(1.0 - clamp(-dot(look, n), 0.0, 1.0), 5.0) * min(1.0, shine * 12.0);
  let env = mix(scene.ground.rgb * 0.35, sky(vec3f(r.xy, max(r.z, 0.0))), smoothstep(-0.08, 0.12, r.z)); let spark = pow(max(dot(r, scene.sun.xyz), 0.0), 260.0) * 5.0 * gloss * v.lit;
  return finish(c * light + env * fresnel * mix(0.6, 1.0, v.lit) + scene.sunCol.rgb * spark * step(0.03, shine) + glow, v.rel);
}
/** Windows, doors and the destination board of buses, and the cabs of lorries. a: 0 body, 1 glass or black, 2 lit board. */
fn coach(k: u32, p: vec3f, flank: f32, front: f32, end: f32) -> vec4f {
  let glass = vec4f(0.014, 0.018, 0.02, 1.0); let x1 = NOSE[k]; var on = 0.0;
  if (k < ${BUS}u) { let lo = select(1.25, 1.75, k == ${TRUCK}u); let hi = lo + select(0.8, 1.0, k == ${TRUCK}u); on = front * within(p.z, lo, hi) * within(abs(p.y), -1.0, HALF[k] * 0.88) + flank * within(p.z, lo + 0.03, hi - 0.05) * within(p.x, x1 - select(1.25, 1.5, k == ${TRUCK}u), x1 - 0.3); on = max(on, front * within(p.z, 0.5, 0.95) * within(abs(p.y), -1.0, HALF[k] * 0.5)); return vec4f(glass.rgb, on); }
  let upper = k == ${DECKER}u; let lowTop = select(2.45, 2.0, upper); let pane = 1.0 - line(fract((x1 - p.x) / 1.42) * 1.42 - 0.71, 0.035);
  on = flank * within(p.z, 1.0, lowTop) * within(p.x, x1 - LONG[k] + 0.5, x1 - 0.45) * pane; if (upper) { on = max(on, flank * within(p.z, 2.75, 3.75) * within(p.x, x1 - LONG[k] + 0.4, x1 - 0.35) * pane); on = max(on, front * within(p.z, 2.8, 3.95) * within(abs(p.y), -1.0, HALF[k] * 0.9)); }
  on = max(on, front * within(p.z, 0.95, select(2.42, 2.02, upper)) * within(abs(p.y), -1.0, HALF[k] * 0.9)); on = max(on, end * (1.0 - front) * within(p.z, select(1.7, 2.8, upper), select(2.5, 3.7, upper)) * within(abs(p.y), -1.0, HALF[k] * 0.72));
  let door = f32(p.y > 0.0) * flank * within(p.z, 0.36, select(2.45, 2.0, upper)) * (within(p.x, x1 - 1.75, x1 - 0.55) * (1.0 - line(p.x - x1 + 1.15, 0.02)) + within(p.x, x1 - 6.9, x1 - 5.5) * (1.0 - line(p.x - x1 + 6.2, 0.02))); on = max(on, door);
  let z0 = select(2.5, 2.1, upper); let board = front * within(p.z, z0, z0 + 0.38) * within(abs(p.y), -1.0, HALF[k] * 0.78);
  if (board > 0.5) { let q = vec2f(p.y * 9.0, (p.z - z0) * 9.0); let text = step(0.35, fract(q.x)) * step(0.7, q.y) * step(q.y, 2.7) * step(0.3, fract(sin(floor(q.x) * 12.9 + floor(q.y * 1.5) * 7.1) * 437.5)); return vec4f(text, 0.0, 0.0, 2.0); }
  return vec4f(glass.rgb, on);
}
`;
