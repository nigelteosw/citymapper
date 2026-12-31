/**
 * Vehicles in close-up: rounded bodies, turning wheels, lamps, and the driver's view from inside. Used for the one you drive and for traffic
 * right beside you; vehicles.ts has the simpler shapes for everything farther off.
 *
 * Metres, x forward from midway between the axles, y left, z up. Seams, windows, grilles and spokes are painted per pixel in SHADE.
 * Everything that differs between vehicles comes from vehicle-spec.ts: the builders below only know how to make a car, a van, a truck cab,
 * a bus body and so on. Add a kind to the catalogue and the shader arrays, close-up and distant shapes follow without new branches.
 */
import { DRAWN, LIGHT } from '../engine/shaders.ts';
import { HALF, KINDS, STYLE, TALL, type P3, type Seat, type VehicleBody, type VehicleSpec } from './vehicle-spec.ts';
export { HALF, TALL, type Seat };

const PAINT = 0, GLASS = 1, DARK = 2, TYRE = 3, RIM = 4, HEAD = 5, TAIL = 6, PLATE = 7, SIGN = 8, BOX = 9, COACH = 10, INSIDE = 11, DASH = 12, GRIP = 13, MIRROR = 14, TRIM = 15, AMBER = 16, POD = 17;
export const SHADOW = 20, BEAM = 21, GLOW = 22, REAR = 23, HIDE = 31;
/** Wheels turn about their own hubs; the front ones steer as well. */
const ROLLS = 32, STEERS = 64, HANDS = 128;
/** Numbers per corner: position; normal and role; hub. */
export const CORNER = 8;

class Mesh {
  v: number[] = []; hub: P3 = [0, 0, 0];
  private corner(p: P3, n: P3, role: number) {
    const l = Math.hypot(...n) || 1, b = (k: number) => Math.round(n[k]! / l * 127) & 255;
    this.v.push(...p, new Float32Array(Uint32Array.of((b(0) | b(1) << 8 | b(2) << 16 | role << 24) >>> 0).buffer)[0]!, ...this.hub, 0);
  }
  quad(role: number, a: P3, b: P3, c: P3, d: P3) { const n = normal(a, b, c, d); if (Math.hypot(...n) < 1e-6) return; for (const p of [a, b, c, a, c, d]) this.corner(p, n, role); }
  tri(role: number, a: P3, b: P3, c: P3) { const n = normal(a, b, c, c); for (const p of [a, b, c]) this.corner(p, n, role); }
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
  /** A flat disc facing sideways: the dark inner wall of a wheel arch. */
  disc(role: number, x: number, side: number, y: number, r: number, z: number, seg = 14) {
    const at = (k: number): P3 => [x + r * Math.cos(k / seg * 2 * Math.PI), side * y, z + r * Math.sin(k / seg * 2 * Math.PI)], c: P3 = [x, side * y, z];
    for (let k = 0; k < seg; k++) { const a = at(k), b = at(k + 1); if (side > 0) this.tri(role, c, b, a); else this.tri(role, c, a, b); }
  }
  /** A box with rounded corners all round, optionally leaning and tapering inward toward the roof. */
  round(role: number, x0: number, x1: number, w: number, z0: number, z1: number, r: number, lean = 0, mid = 0, taper = 0) {
    const arc = [0, .3, .62, 1].map((t) => [Math.sin(t * Math.PI / 2), 1 - Math.cos(t * Math.PI / 2)] as const), rows: P3[][] = [];
    const ring = (x: number, s: number): P3[] => {   // half width w - s, from the foot on the right, over the top, to the foot on the left
      const a = w - s, top = z1 - s, pts: [number, number][] = [[a, z0], [a, (z0 + z1) / 2], ...arc.map(([u, v]): [number, number] => [a - r * v, top - r + r * u])];
      return [...pts.map(([y, z]): P3 => [x - lean * Math.max(0, z - z0) ** 2, mid - y * (1 - taper * Math.max(0, (z - z0) / (z1 - z0))), z]), ...pts.reverse().map(([y, z]): P3 => [x - lean * Math.max(0, z - z0) ** 2, mid + y * (1 - taper * Math.max(0, (z - z0) / (z1 - z0))), z])];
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
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));

/** Wheels and the dark wheel-well liners behind them. */
function runningGear(m: Mesh, spec: VehicleSpec, w: number) {
  const { r, w: wide, axles } = spec.wheel, y = w - .015;
  for (const x of axles) for (const side of [1, -1]) {
    m.disc(DARK, x, side, y - wide - .015, r * 1.22, r);
    m.wheel(x, side, y, r, wide, x > 0);
  }
}
function lamps(m: Mesh, b: VehicleBody, x0: number, x1: number, w: number) {
  for (const side of [1, -1]) {
    const [fy, fz, fw, fh] = b.lamps.front, [ry, rz, rw, rh] = b.lamps.rear;
    m.beam(TRIM, [x1 - .3, side * fy, fz], [x1 + .008, side * fy, fz], fw + .024, fh + .018);
    m.beam(HEAD, [x1 - .28, side * fy, fz], [x1 + .016, side * fy, fz], fw, fh);
    m.beam(AMBER, [x1 - .25, side * Math.min(w - .04, fy + fw + .05), fz], [x1 + .014, side * Math.min(w - .04, fy + fw + .05), fz], .036, fh * .72);
    m.beam(TRIM, [x0 - .008, side * ry, rz], [x0 + .26, side * ry, rz], rw + .02, rh + .016);
    m.beam(TAIL, [x0 - .024, side * ry, rz], [x0 + .24, side * ry, rz], rw, rh);
  }
  const [pz0, pz1] = b.plates;
  m.beam(PLATE, [x1 - .1, 0, pz0], [x1 + .016, 0, pz0], .26, .055);
  m.beam(PLATE, [x0 - .016, 0, pz1], [x0 + .1, 0, pz1], .26, .055);
}

/** Lower body, wheels, bumpers, lamps and mirrors of a car or van. These stay visible from inside the cabin, up to `open`. */
function carLower(m: Mesh, spec: VehicleSpec, x0: number, x1: number, w: number) {
  const b = spec.body, [a, , , d] = b.line!, belt = b.waist, tail = b.tailZ, nose = b.noseZ;
  const deck = (x: number) => x < a ? lerp(tail - .03, tail, (x - x0) / .3) : x > d ? lerp(belt - .02, nose, ((x - d) / (x1 - d)) ** 1.6) : lerp(tail, belt - .02, (x - a) / (d - a));
  const ends: [number, number, number, number][] = [[0, .86, .25, -.16], [.03, .91, .235, -.07], [.1, .955, .225, -.025], [.28, .985, .22, 0]], at: [number, number, number, number][] = [];
  for (const [q, k, f, top] of ends) at.push([x0 + q, w * k, f, deck(x0 + q) + top]);
  for (let x = x0 + .5; x < x1 - .4; x += .16) at.push([x, w, b.clearance, deck(x)]);
  for (const [q, k, f, top] of [...ends].reverse()) at.push([x1 - q, w * (k - (q < .2 ? .02 : 0)), f, deck(x1 - q) + top]);
  const rows = at.map(([x, y, f, s]): P3[] => { const h: [number, number][] = [[y * .93, f], [y * .985, f + .08], [y, (f + s) / 2 + .04], [y * .985, s - .1], [y * .95, s - .025], [y * .86, s + .012], [y * .45, s + .045], [0, s + .055]]; return [...h.map(([p, z]): P3 => [x, -p, z]), ...h.slice(0, -1).reverse().map(([p, z]): P3 => [x, p, z])]; });
  m.sheet(rows, (i, j) => j > 4 && j < 9 && at[i]![0] > a + .12 && at[i + 1]![0] < d - .1 ? -1 : PAINT);
  m.ends(rows, PAINT);
  m.beam(DARK, [x0 + .25, 0, .45], [x1 - .3, 0, .45], w * .66, .24);
  // bumpers, grille, lamps and mirrors
  m.beam(TRIM, [x1 - .18, 0, .29], [x1 + .012, 0, .29], w * .9, .045);
  m.beam(TRIM, [x0 - .012, 0, .33], [x0 + .18, 0, .33], w * .9, .05);
  m.beam(TRIM, [x1 - .07, 0, nose - .2], [x1 + .008, 0, nose - .2], w * .48, .105);
  m.beam(DARK, [x1 - .08, 0, nose - .2], [x1 + .017, 0, nose - .2], w * .44, .085);
  lamps(m, b, x0, x1, w);
  for (const side of [1, -1]) {
    const mx = d - .32, mz = belt + .06;
    m.beam(PAINT, [mx, side * (w + .1), mz], [mx + .1, side * (w + .09), mz - .005], .085, .05);
    m.beam(TRIM, [mx - .02, side * (w - .01), mz - .025], [mx + .08, side * (w - .01), mz - .03], .1, .012);
    m.pane([mx - .004, side * (w + .1), mz], .074, .04);
  }
  runningGear(m, spec, w);
}

/** Cabin glass, roof and taxi sign of a car or van. Hidden from the driver so the windscreen is clear. */
function carCabin(m: Mesh, spec: VehicleSpec, x0: number, x1: number, w: number) {
  const b = spec.body, [a, bTop, c, d] = b.line!, belt = b.waist, roof = b.roof;
  const deck = (x: number) => x < a ? lerp(b.tailZ - .03, b.tailZ, (x - x0) / .3) : x > d ? lerp(belt - .02, b.noseZ, ((x - d) / (x1 - d)) ** 1.6) : lerp(b.tailZ, belt - .02, (x - a) / (d - a));
  const panel = b.panel;
  const xs = [a, lerp(a, bTop, .33), lerp(a, bTop, .67), bTop, bTop + .15, lerp(bTop, c, .33), lerp(bTop, c, .67), c - .15, c, lerp(c, d, .33), lerp(c, d, .67), d];
  if (panel !== undefined && panel > a && panel < d && !xs.some((x) => Math.abs(x - panel) < .05)) xs.push(panel);
  xs.sort((p, q) => p - q);
  const top = (x: number) => x < bTop ? lerp(deck(a) + .01, roof - .035, (x - a) / (bTop - a)) : x > c ? lerp(roof - .025, deck(d) + .01, (x - c) / (d - c)) : roof - .03 * Math.abs((x - (bTop + c) / 2) / ((c - bTop) / 2)) ** 3;
  const wide = (z: number) => w * lerp(.94, spec.style === 'van' ? .84 : .74, (z - belt) / (roof - belt));
  const side = (s: number) => xs.map((x): P3[] => { const t = top(x), p: P3[] = [[x, s * wide(deck(x)), deck(x) - .03], [x, s * wide(t), Math.max(deck(x) - .02, t - .05)]]; return s < 0 ? p : p.reverse(); });
  const rail = (s: number) => xs.map((x): P3[] => { const t = top(x), p: P3[] = [[x, s * wide(t), Math.max(deck(x) - .02, t - .05)], [x, s * (wide(t) - .045), t - .012], [x, s * (wide(t) - .11), t]]; return s < 0 ? p : p.reverse(); });
  for (const s of [1, -1]) { m.sheet(side(s), (i) => panel !== undefined && (xs[i]! + xs[i + 1]!) / 2 < panel ? PAINT : GLASS); m.sheet(rail(s), () => PAINT); }
  m.sheet(xs.map((x): P3[] => { const t = top(x), y = wide(t) - .11; return [[x, -y, t], [x, -y / 2, t + .018], [x, 0, t + .024], [x, y / 2, t + .018], [x, y, t]]; }), (i) => (xs[i]! + xs[i + 1]!) / 2 < bTop - .02 || (xs[i]! + xs[i + 1]!) / 2 > c + .02 ? GLASS : PAINT);
  if (b.taxi) { const sx = (bTop + c) / 2 + .35; m.round(SIGN, sx - .1, sx + .1, .38, roof - .02, roof + .17, .05); }
}

/** Rounded bus or coach body, roof pod, bumpers and running gear. */
function busBody(m: Mesh, spec: VehicleSpec, x0: number, x1: number) {
  const b = spec.body, w = spec.half, sh = b.shell!, z = b.clearance;
  m.round(COACH, x0, x1, w, z, spec.tall, sh.r, sh.lean, 0, sh.taper ?? 0);
  m.beam(DARK, [x0 + .3, 0, z + .25], [x1 - .4, 0, z + .25], w * .7, .14);
  if (b.pod) m.round(POD, b.pod.x0, b.pod.x1, b.pod.w, b.pod.z0, b.pod.z1, .08);
  m.beam(TRIM, [x1 - .16, 0, z + .12], [x1 + .012, 0, z + .12], w * .92, .07);
  m.beam(TRIM, [x0 - .012, 0, z + .14], [x0 + .16, 0, z + .14], w * .92, .07);
  lamps(m, b, x0, x1, w);
  const [mx, , mz] = spec.seat.head;
  for (const side of [1, -1]) {
    m.beam(TRIM, [mx + .28, side * (w + .16), mz - .3], [mx + .36, side * (w + .16), mz - .3], .1, .2);
    m.pane([mx + .274, side * (w + .16), mz - .3], .085, .18);
    m.beam(TRIM, [mx + .1, side * (w + .02), mz - .08], [mx + .34, side * (w + .16), mz - .1], .03, .03);
  }
  runningGear(m, spec, w);
}

/** Cab, cargo box and chassis of a lorry or truck. */
function truckBody(m: Mesh, spec: VehicleSpec, x0: number, x1: number) {
  const b = spec.body, w = spec.half, cab = b.cab!, cargo = b.cargo!, z = b.clearance;
  m.round(COACH, cab.back, x1, w - .03, z, cab.top, cab.r, cab.lean, 0, cab.taper ?? 0);
  m.round(BOX, cargo.x0, cargo.x1, w, cargo.floor, cargo.top, cargo.r);
  m.beam(DARK, [cargo.x0 + .05, 0, cargo.floor - .2], [cab.back + .15, 0, cargo.floor - .2], w * .4, .15);
  m.beam(TRIM, [cargo.x0 - .005, 0, cargo.floor + .04], [cargo.x1, 0, cargo.floor + .04], w * 1.004, .035);
  m.beam(TRIM, [cargo.x0 - .04, 0, cargo.floor - .12], [cargo.x0 + .02, 0, cargo.floor - .12], w * .85, .06);
  for (const side of [1, -1]) {
    m.post(TRIM, [cargo.x0 + .02, side * (w + .004), cargo.floor], [cargo.x0 + .02, side * (w + .004), cargo.top], .034);
    m.post(TRIM, [cargo.x1 - .02, side * (w + .004), cargo.floor], [cargo.x1 - .02, side * (w + .004), cargo.top], .034);
    m.beam(TRIM, [cargo.x0, side * (w + .004), cargo.top], [cargo.x1, side * (w + .004), cargo.top], .032, .032);
    m.post(TRIM, [cargo.x0 - .026, side * w * .3, cargo.floor + .15], [cargo.x0 - .026, side * w * .3, cargo.top - .12], .016);
  }
  m.beam(TRIM, [x1 - .14, 0, z + .12], [x1 + .02, 0, z + .12], w * .86, .07);
  m.beam(TRIM, [x1 - .07, 0, z + .46], [x1 + .008, 0, z + .46], w * .52, .12);
  m.beam(DARK, [x1 - .08, 0, z + .46], [x1 + .018, 0, z + .46], w * .48, .1);
  lamps(m, b, x0, x1, w);
  const [mx, , mz] = spec.seat.head;
  for (const side of [1, -1]) {
    m.beam(TRIM, [mx + .28, side * (w + .16), mz - .3], [mx + .36, side * (w + .16), mz - .3], .1, .2);
    m.pane([mx + .274, side * (w + .16), mz - .3], .085, .18);
    m.beam(TRIM, [mx + .1, side * (w + .02), mz - .08], [mx + .34, side * (w + .16), mz - .1], .03, .03);
  }
  runningGear(m, spec, w);
}

/** Floor, dashboard, pillars, steering wheel and mirror of the driver's view, placed from the seat. */
function interior(m: Mesh, spec: VehicleSpec) {
  const S = spec.seat, [fx, fy, fz] = S.foot, [hx, hy, hz] = S.head, near = S.x + .62, lip = S.z - (spec.large ? .4 : .32), big = spec.large, half = fy - .02;
  m.sheet([[near + .04, lip - .42], [near - .02, lip - .1], [near + .02, lip - .015], [near + .12, lip], [Math.max(near + .2, fx - .02), fz - .02]].map(([x, z]): P3[] => [-half, -half / 3, half / 3, half].map((y): P3 => [x!, y, z!])), () => INSIDE);
  m.round(DASH, near - .06, near + .16, .2, lip - .16, lip + .055, .04, 0, S.y);
  for (const s of [1, -1]) {
    const y = s * (fy - .03), t = s * (hy - .03); m.post(INSIDE, [fx, y, fz - .05], [hx, t, hz], big ? .032 : .024); m.beam(INSIDE, [S.x - 1.2, s * (fy + .005), lip - .16], [near + .1, s * (fy + .005), lip - .16], .06, big ? .1 : .16);
    m.beam(INSIDE, [S.x - 1.2, t, hz + .01], [hx, t, hz + .01], .05, .035);
  }
  m.beam(INSIDE, [hx - .06, 0, hz + .015], [hx + .02, 0, hz + .015], hy, .03); m.beam(INSIDE, [S.x - 1.2, 0, hz + .06], [hx, 0, hz + .06], hy, .015); m.beam(INSIDE, [S.x - 1.2, 0, lip - .75], [near + .3, 0, lip - .75], half, .02);
  m.beam(big ? DASH : DARK, [hx - .03, 0, hz - .075], [hx, 0, hz - .075], .11, .032);
  if (!big) m.pane([hx - .034, 0, hz - .075], .1, .025);
  const c: P3 = [S.x + (big ? .4 : .44), S.y, S.z - (big ? .48 : .4)], R = big ? .23 : .18, tilt = big ? .75 : .42, N = 32, fwd: P3 = [Math.cos(tilt), 0, -Math.sin(tilt)], up: P3 = [Math.sin(tilt), 0, Math.cos(tilt)];
  const on = (a: number, r: number, out: number): P3 => [0, 1, 2].map((k) => c[k]! + (k === 1 ? Math.cos(a) * r : 0) + Math.sin(a) * r * up[k]! + out * fwd[k]!) as P3; m.hub = c;
  m.sheet(Array.from({ length: N + 1 }, (_, k) => Array.from({ length: 9 }, (_, j) => on(k / N * 2 * Math.PI, R + .016 * Math.cos(j / 8 * 2 * Math.PI), -.016 * Math.sin(-j / 8 * 2 * Math.PI)))), () => GRIP | HANDS);
  for (const a of [0, Math.PI, -Math.PI / 2]) { const side = a + Math.PI / 2, p = (r: number, s: number): P3 => { const q = on(a, r, .005), e = on(side, s * .022, 0); return [0, 1, 2].map((k) => q[k]! + e[k]! - c[k]!) as P3; }; m.quad(GRIP | HANDS, p(.04, 1), p(R, 1), p(R, -1), p(.04, -1)); m.quad(GRIP | HANDS, p(.04, -1), p(R, -1), p(R, 1), p(.04, 1)); }
  for (let k = 0; k < 16; k++) m.quad(GRIP | HANDS, on(0, 0, -.015), on((k + 1) / 16 * 2 * Math.PI, .06, -.005), on(k / 16 * 2 * Math.PI, .06, -.005), on(0, 0, -.015)); m.hub = [0, 0, 0];
}

/** Corners of one kind: what is always drawn (up to `open`), what would hide the driver's view (up to `shut`), and the inside. */
function build(kind: number): { v: number[]; open: number; shut: number } {
  const spec = KINDS[kind]!, m = new Mesh(), x1 = spec.base / 2 + spec.nose, x0 = x1 - spec.long, w = spec.half;
  let open = 0;
  if (spec.style === 'car' || spec.style === 'van') {
    carLower(m, spec, x0, x1, w); open = m.v.length / CORNER;
    carCabin(m, spec, x0, x1, w);
  } else if (spec.style === 'bus') busBody(m, spec, x0, x1);
  else truckBody(m, spec, x0, x1);
  const shut = m.v.length / CORNER;
  interior(m, spec);
  return { v: m.v, open, shut };
}
const made = new Map<number, ReturnType<typeof build>>();
export const model = (kind: number) => { let m = made.get(kind); if (!m) made.set(kind, m = build(kind)); return m; };
export const seat = (kind: number): Seat => KINDS[kind]!.seat;
/** The outsides of all kinds one after another, padded to one length, so that one draw call does for the lot. */
export function table(): [Float32Array<ArrayBuffer>, number] {
  const all = KINDS.map((_, k) => model(k)), n = Math.max(...all.map((m) => m.shut)), out = new Float32Array(n * CORNER * all.length), hide = new Float32Array(Uint32Array.of(HIDE << 24).buffer)[0]!;
  all.forEach((m, k) => { const o = k * n * CORNER; out.set(m.v.slice(0, m.shut * CORNER), o); for (let i = m.shut; i < n; i++) out[o + i * CORNER + 3] = hide; }); return [out, n];
}

const N = KINDS.length;
const f = (v: number) => v.toFixed(4);
const list = (v: number[]) => v.map(f).join(', ');
const vec4 = (v: number[]) => `vec4f(${list(v)})`;
const vec2 = (v: number[]) => `vec2f(${list(v)})`;
const f32s = (name: string, v: number[]) => `const ${name} = array<f32, ${N}>(${list(v)});`;
const v4s = (name: string, v: number[][]) => `const ${name} = array<vec4f, ${N}>(${v.map(vec4).join(', ')});`;
const v2s = (name: string, v: number[][]) => `const ${name} = array<vec2f, ${N}>(${v.map(vec2).join(', ')});`;
const padSeams = (b: VehicleBody) => { const s = [...(b.seams ?? [])]; while (s.length < 4) s.push(9999); return s.slice(0, 4); };
const padAxles = (spec: VehicleSpec) => { const s = [...spec.wheel.axles]; while (s.length < 4) s.push(9999); return s.slice(0, 4); };
const sideWin = (w?: [number, number, number, number]) => w ? [...w] : [0, 0, 0, 0];
const paneWin = (w?: [number, number, number]) => w ? [w[0], w[1], w[2], 0] : [0, 0, 0, 0];
const doorX = (cs: VehicleBody['coach']) => { const x = cs?.doors?.x ?? []; return [x[0]?.[0] ?? 0, x[0]?.[1] ?? 0, x[1]?.[0] ?? 0, x[1]?.[1] ?? 0]; };

/** Where a vehicle is, relative to the eye, and how it stands. `rig` in the shader that uses this must supply one. */
export const BODY = DRAWN + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
` + LIGHT + /* wgsl */`
struct Rig { front: vec3f, rear: vec3f, kind: u32, paint: u32, spin: f32, steer: f32, hands: f32, lean: f32, dip: f32, braking: f32, inside: f32, size: f32, fade: f32, nearer: f32 }
${f32s('HALF', HALF)} ${f32s('LONG', KINDS.map((k) => k.long))} ${f32s('TALL', TALL)} ${f32s('NOSE', KINDS.map((k) => k.base / 2 + k.nose))}
${f32s('ROUND', KINDS.map((k) => k.wheel.r))} ${f32s('WAIST', KINDS.map((k) => k.body.waist))} ${f32s('CLEAR', KINDS.map((k) => k.body.clearance))} ${f32s('SPOKES', KINDS.map((k) => k.wheel.spokes))} ${f32s('STYLE', STYLE)}
${v4s('SEAMS', KINDS.map((k) => padSeams(k.body)))} ${v4s('AXLES', KINDS.map(padAxles))}
${v4s('CARGO', KINDS.map((k) => { const c = k.body.cargo; return c ? [c.painted ? 1 : 0, c.rib, c.ribFreq, 0] : [0, 0, 0, 0]; }))}
${v4s('WIN1', KINDS.map((k) => sideWin(k.body.coach?.side1)))} ${v4s('WIN2', KINDS.map((k) => sideWin(k.body.coach?.side2)))}
${v4s('FRONT1', KINDS.map((k) => paneWin(k.body.coach?.front1)))} ${v4s('FRONT2', KINDS.map((k) => paneWin(k.body.coach?.front2)))}
${v4s('REAR1', KINDS.map((k) => paneWin(k.body.coach?.rear1)))} ${v4s('REAR2', KINDS.map((k) => paneWin(k.body.coach?.rear2)))}
${v4s('DOORS', KINDS.map((k) => doorX(k.body.coach)))} ${v2s('DOORZ', KINDS.map((k) => k.body.coach?.doors?.z ?? [0, 0]))}
${v4s('BOARD', KINDS.map((k) => { const b = k.body.coach?.board; return b ? [b[0], b[1], b[2], 0] : [0, 0, 0, 0]; }))}
${v2s('PANE', KINDS.map((k) => k.body.coach?.pane ?? [999, 0]))}
struct V { @builtin(position) pos: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) rel: vec3f, @location(3) lit: f32, @location(4) @interpolate(flat) role: u32, @location(5) @interpolate(flat) kind: u32, @location(6) @interpolate(flat) paint: u32, @location(7) @interpolate(flat) braking: f32, @location(8) @interpolate(flat) ahead: vec3f, @location(9) @interpolate(flat) fade: f32 }
fn nothing() -> V { var o: V; o.pos = vec4f(0.0, 0.0, -1.0, 1.0); return o; }
fn pick4(v: vec4f, i: u32) -> f32 { if (i == 0u) { return v.x; } if (i == 1u) { return v.y; } if (i == 2u) { return v.z; } return v.w; }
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
  let sy = abs(p.y); let r = ROUND[k];
  if (v.role == ${SHADOW}u) { let q = 1.0 - max(abs(p.x), abs(p.y)); return vec4f(0.0, 0.0, 0.0, smoothstep(0.0, 0.35, q) * mix(0.38, 0.6, v.lit) * (1.0 - 0.4 * night)); }
  if (v.role == ${BEAM}u) { let t = p.x * 0.5 + 0.5; let y = abs(p.y) * (1.6 + t * 9.0); let two = exp(-pow((y - 0.7) / (0.8 + t * 5.0), 2.0)); return vec4f(vec3f(0.62, 0.56, 0.44) * night * two * smoothstep(0.0, 0.1, t) * pow(1.0 - t, 1.6) * (1.0 - smoothstep(0.7, 1.0, abs(p.y))), 0.0); }
  if (v.role == ${GLOW}u || v.role == ${REAR}u) { let q = clamp(1.0 - dot(p.xy, p.xy), 0.0, 1.0); return vec4f(select(vec3f(0.9, 0.05, 0.03) * (0.4 + 0.6 * v.braking), vec3f(0.95, 0.9, 0.75), v.role == ${GLOW}u) * q * q * q * v.lit * night, 0.0); }
  let look = normalize(v.rel); var n = normalize(v.n); if (dot(n, look) > 0.0 && v.role >= ${INSIDE}u) { n = -n; }
  let paint = hex(v.paint); var c = paint; var shine = 0.05; var gloss = 1.0; var glow = vec3f(0.0); let flank = f32(abs(dot(n, normalize(cross(v.ahead, vec3f(0, 0, 1))))) > 0.7);
  let end = f32(abs(dot(n, v.ahead)) > 0.75); let front = end * f32(p.x > 0.0);
  let axles = AXLES[k]; var arch = 99.0; for (var i = 0u; i < 4u; i++) { let ax = pick4(axles, i); if (ax < 900.0) { arch = min(arch, length(vec2f(p.x - ax, p.z - r))); } }
  if ((v.role == ${PAINT}u || v.role == ${COACH}u) && sy > HALF[k] * 0.6 && arch < r * 1.17) { discard; }
  let seams = SEAMS[k];
  switch v.role {
    case ${PAINT}u: {
      if (p.z < WAIST[k] + 0.02) {
        var doors = 0.0; var grip = 0.0;
        for (var i = 0u; i < 4u; i++) { let s = pick4(seams, i); if (s < 900.0) { doors += line(p.x - s, 0.006); grip += within(p.x, s + 0.09, s + 0.25) * within(p.z, WAIST[k] - 0.17, WAIST[k] - 0.135); } }
        c = mix(c, c * 0.15, clamp(doors, 0.0, 1.0) * flank * step(0.3, p.z));
        c = mix(c, vec3f(0.45), clamp(grip, 0.0, 1.0) * flank * 0.8);
        c = mix(c, vec3f(0.02), (1.0 - smoothstep(0.3, 0.31, p.z)) * 0.92);                                     // sill
        let grille = within(p.z, 0.3, 0.52) * within(sy, -1.0, HALF[k] * 0.52) * front; c = mix(c, vec3f(0.012) + 0.02 * step(0.5, fract(p.z * 28.0)), grille);
        c = mix(c, c * 0.2, line(p.z - 0.56, 0.005) * end); c = mix(c, c * 0.3, line(sy - HALF[k] * 0.8, 0.004) * f32(n.z > 0.7) * step(NOSE[k] - 1.1, p.x));
      }
      if (flank > 0.5) { c = mix(c, c * 0.78, line(p.z - (WAIST[k] - .22), 0.004) * .35); }
      if (STYLE[k] == 1.0 && flank > 0.5 && p.z > WAIST[k]) { c = mix(c, c * 0.35, line(p.x - (SEAMS[k].x - 1.25), 0.006)); }
      if (STYLE[k] == 1.0 && end > 0.5 && p.x < 0.0) {
        let sw = max(fwidth(p.y), 0.002);
        let seam = 1.0 - smoothstep(0.012, 0.012 + sw, abs(p.y));
        let rail = within(p.z, WAIST[k] - 0.18, WAIST[k] - 0.13) * within(sy, HALF[k] * 0.35, HALF[k] * 0.62);
        c = mix(c, c * 0.25, clamp(seam + rail, 0.0, 1.0));
      }
    }
    case ${GLASS}u: {
      c = vec3f(0.012, 0.016, 0.018); shine = 0.1; if (flank > 0.0) {
        var post = 0.0; for (var i = 0u; i < 4u; i++) { let s = pick4(seams, i); if (s < 900.0) { post += line(p.x - s, select(0.03, 0.045, i == 0u)); } }
        c = mix(c, vec3f(0.008), clamp(post, 0.0, 1.0)); shine *= 1.0 - 0.8 * clamp(post, 0.0, 1.0);
      }
    }
    case ${DARK}u: { c = vec3f(0.014); shine = 0.02; gloss = 0.0; }
    case ${TRIM}u: { c = vec3f(0.045, 0.048, 0.052); shine = 0.08; gloss = 0.25; }
    case ${TYRE}u: { let q = length(p.xz) / r; c = vec3f(0.016) + 0.012 * line(q - 0.8, 0.02); shine = 0.02; gloss = 0.0; }
    case ${RIM}u: {
      let q = length(p.xz) / r; let a = atan2(p.z, p.x); let spokes = SPOKES[k]; let s = abs(fract(a / 6.2832 * spokes) - 0.5) * 6.2832 / spokes * q; let solid = max(max(1.0 - smoothstep(0.075, 0.1, s), smoothstep(0.555, 0.575, q)), 1.0 - smoothstep(0.14, 0.16, q));
      c = mix(vec3f(0.01), vec3f(0.42, 0.43, 0.45), solid); shine = 0.25 * solid;
    }
    case ${HEAD}u: { c = vec3f(0.75, 0.78, 0.8); shine = 0.12; glow = vec3f(2.2, 2.0, 1.6) * night * end; }
    case ${TAIL}u: { c = vec3f(0.32, 0.012, 0.01); shine = 0.1; glow = vec3f(1.0, 0.03, 0.02) * (night * 0.5 + v.braking * 1.6) * end; }
    case ${AMBER}u: { c = vec3f(0.7, 0.28, 0.04); shine = 0.08; glow = vec3f(1.2, 0.35, 0.04) * night * end; }
    case ${PLATE}u: { c = vec3f(0.012); shine = 0.03; }
    case ${SIGN}u: { c = vec3f(0.75, 0.74, 0.6); glow = vec3f(0.3, 0.55, 0.25) * night; }
    case ${POD}u: { let q = abs(fract(p.x / .55) - 0.5) * .55; let vent = 1.0 - smoothstep(.018, .034, q); c = vec3f(0.56, 0.58, 0.58) * (1.0 - 0.28 * vent); shine = 0.08; gloss = 0.3; }
    case ${BOX}u: {
      let cargo = CARGO[k]; c = mix(vec3f(0.73, 0.72, 0.68), paint * 0.9, cargo.x);
      if (cargo.y > 0.0) { c *= 1.0 - cargo.y * step(0.5, fract(p.x * cargo.z)) * flank; }
      let seam = line(p.y, 0.012) + line(abs(p.y) - HALF[k] * 0.35, 0.012);
      c = mix(c, c * 0.35, clamp(seam, 0.0, 1.0) * (1.0 - front) * end);
      gloss = 0.3;
    }
    case ${COACH}u: { let g = coach(k, p, flank, front, end); c = mix(paint, g.rgb, min(g.a, 1.0)); if (g.a > 0.5) { shine = 0.09; } if (g.a > 1.5) { glow = vec3f(1.2, 0.55, 0.05) * g.r; shine = 0.03; } glow += vec3f(0.5, 0.45, 0.33) * night * 0.4 * f32(g.a > 0.5 && g.a < 1.1 && STYLE[k] == 3.0) * flank; }
    case ${INSIDE}u: { c = vec3f(0.05, 0.051, 0.056) * (1.0 - 0.35 * line(p.y, 0.004)); shine = 0.0; gloss = 0.0; }
    case ${DASH}u: { c = vec3f(0.032); shine = 0.0; gloss = 0.0; glow = vec3f(0.03, 0.09, 0.12) * end * (1.0 - front) * (0.3 + night); }
    case ${GRIP}u: { c = vec3f(0.02); shine = 0.015; gloss = 0.0; }
    case ${MIRROR}u: { c = vec3f(0.01); shine = 0.65; gloss = 0.0; }
    default: {}
  }
  if ((v.role == ${PAINT}u || v.role == ${COACH}u) && sy > HALF[k] * 0.6 && arch < r * 1.27) {
    let lip = smoothstep(r * 1.16, r * 1.19, arch) * (1.0 - smoothstep(r * 1.22, r * 1.27, arch));
    c = mix(c, vec3f(0.032, 0.035, 0.038), lip * 0.85); shine = mix(shine, 0.04, lip); gloss = mix(gloss, 0.2, lip);
  }
  if (v.role == ${COACH}u && STYLE[k] > 1.5 && p.z < CLEAR[k] + .32) { c = mix(c, vec3f(0.035, 0.038, 0.042), 0.85); shine = 0.04; gloss = 0.2; }
  let sun = scene.sunCol.rgb * v.lit; let facing = max(dot(n, scene.sun.xyz), 0.0); var light = ambient(n) + sun * facing; if (v.role >= ${INSIDE}u) { light = ambient(n) * 0.75 + sun * facing * 0.35; }
  let refl = reflect(look, n); let fresnel = shine + (1.0 - shine) * pow(1.0 - clamp(-dot(look, n), 0.0, 1.0), 5.0) * min(1.0, shine * 13.0);
  let env = mix(scene.ground.rgb * 0.35, sky(vec3f(refl.xy, max(refl.z, 0.0))), smoothstep(-0.08, 0.12, refl.z)); let spark = pow(max(dot(refl, scene.sun.xyz), 0.0), 260.0) * 5.0 * gloss * v.lit;
  return finish(c * light + env * fresnel * mix(0.6, 1.0, v.lit) + scene.sunCol.rgb * spark * step(0.03, shine) + glow, v.rel);
}
fn sideGlass(p: vec3f, flank: f32, l: vec4f, div: f32) -> f32 { return flank * within(p.z, l.x, l.y) * within(p.x, l.z, l.w) * div; }
fn sideFrame(p: vec3f, flank: f32, l: vec4f) -> f32 { return flank * max(within(p.z, l.x - .05, l.y + .05) * within(p.x, l.z - .05, l.w + .05) - within(p.z, l.x, l.y) * within(p.x, l.z, l.w), 0.0); }
fn endGlass(p: vec3f, end: f32, l: vec4f, half: f32) -> f32 { return end * within(p.z, l.x, l.y) * within(abs(p.y), -1.0, half * l.z); }
fn endFrame(p: vec3f, end: f32, l: vec4f, half: f32) -> f32 { return end * max(within(p.z, l.x - .05, l.y + .05) * within(abs(p.y), -1.0, half * l.z + .05) - within(p.z, l.x, l.y) * within(abs(p.y), -1.0, half * l.z), 0.0); }
fn doorGlass(p: vec3f, side: f32, dz: vec2f, x0: f32, x1: f32) -> f32 {
  if (x1 <= x0) { return 0.0; }
  let lo = min(dz.y, dz.x + .55);
  return side * within(p.x, x0, x1) * within(p.z, lo, dz.y) * (1.0 - line(p.x - (x0 + x1) * .5, .025));
}
fn doorFrame(p: vec3f, side: f32, dz: vec2f, x0: f32, x1: f32) -> f32 {
  if (x1 <= x0) { return 0.0; }
  let lo = min(dz.y, dz.x + .55);
  let outer = within(p.x, x0 - .04, x1 + .04) * within(p.z, dz.x, dz.y);
  let inner = within(p.x, x0, x1) * within(p.z, lo, dz.y);
  let bar = line(p.x - (x0 + x1) * .5, .025) * within(p.x, x0, x1) * within(p.z, dz.x, dz.y);
  return side * max(max(outer - inner, 0.0), bar);
}
/** Windows, doors and the destination board of buses, and the cabs of lorries, all from the catalogue parameters. */
fn coach(k: u32, p: vec3f, flank: f32, front: f32, end: f32) -> vec4f {
  let glass = vec3f(0.018, 0.023, 0.028); let trim = vec3f(0.038, 0.041, 0.045); let x1 = NOSE[k]; let pane = PANE[k];
  let dPane = abs(fract((x1 - p.x) / pane.x) - 0.5) * pane.x;
  let div = select(1.0, smoothstep(pane.y - .012, pane.y + .012, dPane), pane.x < 100.0);
  var on = 0.0; var frame = 0.0;
  let w1 = WIN1[k]; if (w1.y > w1.x) { on = max(on, sideGlass(p, flank, w1, div)); frame = max(frame, sideFrame(p, flank, w1)); }
  let w2 = WIN2[k]; if (w2.y > w2.x) { on = max(on, sideGlass(p, flank, w2, div)); frame = max(frame, sideFrame(p, flank, w2)); }
  let f1 = FRONT1[k]; if (f1.y > f1.x) { on = max(on, endGlass(p, front, f1, HALF[k])); frame = max(frame, endFrame(p, front, f1, HALF[k])); }
  let f2 = FRONT2[k]; if (f2.y > f2.x) { on = max(on, endGlass(p, front, f2, HALF[k])); frame = max(frame, endFrame(p, front, f2, HALF[k])); }
  let r1 = REAR1[k]; if (r1.y > r1.x) { on = max(on, endGlass(p, end * (1.0 - front), r1, HALF[k])); frame = max(frame, endFrame(p, end * (1.0 - front), r1, HALF[k])); }
  let r2 = REAR2[k]; if (r2.y > r2.x) { on = max(on, endGlass(p, end * (1.0 - front), r2, HALF[k])); frame = max(frame, endFrame(p, end * (1.0 - front), r2, HALF[k])); }
  let dz = DOORZ[k]; let dx = DOORS[k]; let side = f32(p.y > 0.0) * flank;
  if (dz.y > dz.x) {
    on = max(on, max(doorGlass(p, side, dz, dx.x, dx.y), doorGlass(p, side, dz, dx.z, dx.w)));
    frame = max(frame, max(doorFrame(p, side, dz, dx.x, dx.y), doorFrame(p, side, dz, dx.z, dx.w)));
  }
  let bd = BOARD[k]; let board = front * within(p.z, bd.x, bd.x + bd.y) * within(abs(p.y), -1.0, HALF[k] * bd.z) * step(0.01, bd.y);
  if (board > 0.5) {
    let q = vec2f((p.y + HALF[k] * bd.z) / max(2.0 * HALF[k] * bd.z, .01), (p.z - bd.x) / max(bd.y, .01));
    let route = step(.06, q.x) * step(q.x, .22) * step(.22, q.y) * step(q.y, .78);
    let row = floor((q.y - .08) * 2.6); let cell = floor((q.x - .28) * 14.0);
    let steps = step(.28, q.x) * step(q.x, .94) * step(0.0, row) * step(row, 1.99) * step(.28, q.y) * step(q.y, .8);
    let lit = step(.22, fract(q.y * 3.3)) * step(fract(q.y * 3.3), .46) * step(.35, fract(cell * 0.37 + row * 0.61));
    let glow = max(route, steps * lit);
    let dark = vec3f(0.018, 0.02, 0.018); return vec4f(mix(dark, vec3f(0.98, 0.6, 0.08), glow), 2.0);
  }
  if (frame > on) { return vec4f(mix(trim, glass, clamp(on, 0.0, 1.0)), 1.25); }
  if (on > 0.5) { return vec4f(glass, 1.0); }
  return vec4f(glass, 0.0);
}
`;
