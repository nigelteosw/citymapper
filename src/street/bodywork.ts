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

const PAINT = 0, GLASS = 1, DARK = 2, WHEEL = 3, TRIM = 4, SIGN = 5, POD = 6, BOX = 9, COACH = 10, INSIDE = 11, DASH = 12, GRIP = 13, MIRROR = 14;
export const SHADOW = 20, BEAM = 21, GLOW = 22, REAR = 23;
/** Wheels turn about their own hubs; the front ones steer as well. */
const ROLLS = 32, STEERS = 64, HANDS = 128;
/** Numbers per corner: position; normal and role; hub. */
export const CORNER = 8;

/** A skin given by its outline from above, which may change with height, and a crowned lid. All shares `t` run from 0 at the foot to 1 at the edge of the lid. */
interface Hull {
  rise: number[]; foot(x: number): number; edge(x: number): number; front(t: number): number; rear(t: number): number; half(t: number): number;
  /** Radius of the front and rear corners, and how far the middle of each end stands out. */
  round: [number, number]; bow: [number, number];
  /** Places along the side that need a corner, front to rear, and how high the lid rises in the middle. */
  xs: number[]; crown: number;
}
/** Half width of a cabin at its foot and at the roof, as shares of the body's. */
const CABIN = KINDS.map((k): [number, number] => k.style === 'van' ? [.95, .86] : [.92, .76]);

class Mesh {
  v: number[] = []; hub: P3 = [0, 0, 0]; readonly fine: boolean;
  /** Fine for the nearest vehicles; otherwise the same shapes from fewer corners. */
  constructor(fine: boolean) { this.fine = fine; }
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
  hull(role: number, h: Hull, lid: (x: number) => number) {
    const n = this.fine ? 4 : 2, [rf, rr] = h.round, [bf, br] = h.bow;
    const half = (t: number) => {   // the left half, from the middle of the front to the middle of the rear
      const w = h.half(t), xf = h.front(t), xr = h.rear(t), out: [number, number][] = [], at = (x: number, y: number, bow: number) => out.push([x + bow * (y / w) ** 2, y]);
      for (const q of [0, .55, 1]) at(xf, q * (w - rf), -bf);
      for (let i = 1; i <= n; i++) { const a = i / n * Math.PI / 2; at(xf - rf * (1 - Math.cos(a)), w - rf + rf * Math.sin(a), -bf); }
      for (const x of h.xs) out.push([Math.min(xf - rf - bf, Math.max(xr + rr + br, x)), w]);
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; at(xr + rr * (1 - Math.sin(a)), w - rr + rr * Math.cos(a), br); }
      for (const q of [.55, 0]) at(xr, q * (w - rr), br); return out;
    };
    const z = (x: number, t: number) => h.foot(x) + (h.edge(x) - h.foot(x)) * t;
    this.sheet(h.rise.map((t) => { const p = half(t); return [...p.map(([x, y]): P3 => [x, -y, z(x, t)]), ...p.slice(0, -1).reverse().map(([x, y]): P3 => [x, y, z(x, t)])]; }), () => role);
    const top = half(1), across = this.fine ? [1, .6, 0, -.6, -1] : [1, 0, -1], wide = h.half(1);
    this.sheet(top.map(([x, y]) => across.map((q): P3 => [x, q * y, h.edge(x) + h.crown * (1 - q * q) * Math.min(1, y / wide)])), (i) => lid((top[i]![0] + top[i + 1]![0]) / 2));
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
  disc(role: number, x: number, side: number, y: number, r: number, z: number, seg = this.fine ? 14 : 8) {
    const at = (k: number): P3 => [x + r * Math.cos(k / seg * 2 * Math.PI), side * y, z + r * Math.sin(k / seg * 2 * Math.PI)], c: P3 = [x, side * y, z];
    for (let k = 0; k < seg; k++) { const a = at(k), b = at(k + 1); if (side > 0) this.tri(role, c, b, a); else this.tri(role, c, a, b); }
  }
  /** A box with rounded corners all round, optionally leaning and tapering inward toward the roof. */
  round(role: number, x0: number, x1: number, w: number, z0: number, z1: number, r: number, lean = 0, mid = 0, taper = 0) {
    const arc = (this.fine ? [0, .3, .62, 1] : [0, 1]).map((t) => [Math.sin(t * Math.PI / 2), 1 - Math.cos(t * Math.PI / 2)] as const), rows: P3[][] = [];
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
  /** Tyre and rim are told apart by the shader, so the plain wheel is only a tread and a face. */
  wheel(x: number, side: number, y: number, r: number, wide: number, steers: boolean) {
    this.hub = [x, side * y, r]; const N = this.fine ? 28 : 12, R = r * .64, role = WHEEL | ROLLS | (steers ? STEERS : 0), at = (k: number, q: number, out: number): P3 => [x + q * Math.cos(k / N * 2 * Math.PI), side * (y + out), r + q * Math.sin(k / N * 2 * Math.PI)], order = side > 0 ? -1 : 1;
    const profile: [number, number][] = this.fine ? [[R, -wide], [r * .95, -wide], [r, -wide + .03], [r, -.03], [r * .95, 0], [R, 0], [R * .97, -.035]] : [[r, -wide], [r, -.01]], hub: P3 = [x, side * (y - .02), r], [face, back] = profile.at(-1)!;
    this.sheet(Array.from({ length: N + 1 }, (_, k) => profile.map(([q, o]) => at(k * order, q, o))), () => role);
    for (let k = 0; k < N; k++) this.tri(role, hub, at(k * order, face, back), at((k + 1) * order, face, back)); this.hub = [0, 0, 0];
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
/** A value along a line of points. */
const along = (p: readonly (readonly [number, number])[]) => (t: number) => { let i = 1; while (i < p.length - 1 && t > p[i]![0]) i++; const [a, u] = p[i - 1]!, [b, v] = p[i]!; return lerp(u, v, (t - a) / (b - a)); };
/** The roof edge of a tall body, rounded to radius r: shares of its height, and how far each is drawn in. */
function shoulder(m: Mesh, tall: number, r: number): [number[], (t: number) => number] {
  const turns = (m.fine ? [0, .3, .62, 1] : [0, .5, 1]).map((q) => q * Math.PI / 2), from = 1 - r / tall;
  return [[0, .12, ...turns.map((a) => from + r / tall * Math.sin(a))], (t) => t <= from ? 0 : r * (1 - Math.sqrt(Math.max(0, 1 - ((t - from) * tall / r) ** 2)))];
}
const deckOf = ({ body: b }: VehicleSpec, x0: number, x1: number) => { const [a, , , d] = b.line!; return (x: number) => x < a ? lerp(b.tailZ - .03, b.tailZ, (x - x0) / .3) : x > d ? lerp(b.waist - .01, b.noseZ, ((x - d) / (x1 - d)) ** 1.8) : lerp(b.tailZ, b.waist - .01, (x - a) / (d - a)); };

/** Lower body, wheels and mirrors of a car or van. These stay visible from inside the cabin, up to `open`. Lamps, grille, bumpers and plates are painted on. */
function carLower(m: Mesh, spec: VehicleSpec, x0: number, x1: number, w: number) {
  const b = spec.body, [a, , , d] = b.line!, deck = deckOf(spec, x0, x1), front = along([[0, .15], [.1, .05], [.24, 0], [.5, .012], [.74, .05], [.9, .12], [1, .25]]), rear = along([[0, .13], [.12, .03], [.3, 0], [.55, .015], [.8, .045], [.93, .075], [1, .13]]), half = along([[0, .92], [.12, .97], [.4, 1], [.68, .99], [.88, .965], [1, .9]]);
  m.hull(PAINT, {
    rise: m.fine ? [0, .05, .12, .24, .4, .56, .72, .84, .93, 1] : [0, .12, .4, .74, .92, 1], foot: () => b.clearance, edge: deck,
    front: (t) => x1 - front(t), rear: (t) => x0 + rear(t), half: (t) => w * half(t), round: [.24, .2], bow: [.13, .07], crown: .035,
    xs: m.fine ? [.15, .4, .7, 1].map((q) => lerp(x1 - .5, d - .1, q)).concat([lerp(d, a, .35), lerp(d, a, .7), a + .05, a - .2]) : [lerp(x1 - .5, d, .4), d - .1, a + .05],
  }, (x) => x > a + .18 && x < d - .2 ? -1 : PAINT);
  m.beam(DARK, [x0 + .25, 0, .45], [x1 - .4, 0, .45], w * .66, .22);
  for (const side of [1, -1]) {
    const mx = d - .36, mz = b.waist + .075;
    if (m.fine) m.round(PAINT, mx, mx + .13, .09, mz - .058, mz + .058, .022, 0, side * (w + .09)); else m.beam(PAINT, [mx, side * (w + .085), mz], [mx + .11, side * (w + .085), mz], .085, .05);
    if (m.fine) { m.beam(TRIM, [mx - .02, side * (w - .02), mz - .05], [mx + .08, side * (w - .02), mz - .055], .1, .012); m.pane([mx - .004, side * (w + .09), mz], .074, .044); }
  }
  runningGear(m, spec, w);
}

/** Cabin and roof of a car or van: one skin, whose glass and pillars are painted on, and the taxi sign. Hidden from the driver so the windscreen is clear. */
function carCabin(m: Mesh, spec: VehicleSpec, x0: number, x1: number, w: number) {
  const b = spec.body, [a, bTop, c, d] = b.line!, deck = deckOf(spec, x0, x1), lid = .05, [foot, head] = CABIN[KINDS.indexOf(spec)]!, steep = spec.style === 'van' ? .02 : .05;
  m.hull(GLASS, {
    rise: m.fine ? [0, .25, .5, .75, .9, 1] : [0, .5, .9, 1], foot: (x) => deck(x) - .03, edge: () => b.roof - lid,
    front: (t) => lerp(d, c, t) + steep * Math.sin(Math.PI * t), rear: (t) => lerp(a, bTop, t) - steep * Math.sin(Math.PI * t), half: (t) => w * lerp(foot, head, t) - (t > .95 ? .03 : 0),
    round: [.13, .11], bow: [.16, .07], crown: lid, xs: m.fine ? [.25, .5, .75].map((q) => lerp(c, bTop, q)) : [(bTop + c) / 2],
  }, () => PAINT);
  if (b.taxi) { const sx = (bTop + c) / 2 + .25; m.round(SIGN, sx - .09, sx + .09, .34, b.roof - .02, b.roof + .15, .04); }
}
/** Mirrors on arms beside the cab of anything large. */
function arms(m: Mesh, spec: VehicleSpec, w: number) {
  const [mx, , mz] = spec.seat.head;
  for (const side of [1, -1]) {
    m.beam(TRIM, [mx + .28, side * (w + .16), mz - .3], [mx + .36, side * (w + .16), mz - .3], .1, .2); if (!m.fine) continue;
    m.pane([mx + .274, side * (w + .16), mz - .3], .085, .18);
    m.beam(TRIM, [mx + .1, side * (w + .02), mz - .08], [mx + .34, side * (w + .16), mz - .1], .03, .03);
  }
}

/** Rounded bus or coach body, roof pod and running gear. */
function busBody(m: Mesh, spec: VehicleSpec, x0: number, x1: number) {
  const b = spec.body, w = spec.half, sh = b.shell!, z = b.clearance, tall = spec.tall - .06 - z, [rise, drawn] = shoulder(m, tall, sh.r), tuck = along([[0, .05], [.1, 0], [1, 0]]);
  m.hull(COACH, { rise, foot: () => z, edge: () => z + tall, front: (t) => x1 - tuck(t) - sh.lean * (t * tall) ** 2 - drawn(t), rear: (t) => x0 + tuck(t) + drawn(t), half: (t) => w * (1 - (sh.taper ?? 0) * t * .5) - drawn(t), round: [.3, .14], bow: [.12, .03], crown: .06, xs: [] }, () => COACH);
  m.beam(DARK, [x0 + .3, 0, z + .25], [x1 - .5, 0, z + .25], w * .7, .14);
  if (b.pod) m.round(POD, b.pod.x0, b.pod.x1, b.pod.w, b.pod.z0 - .05, b.pod.z1, .08);
  arms(m, spec, w); runningGear(m, spec, w);
}

/** Cab, cargo box and chassis of a lorry or truck. */
function truckBody(m: Mesh, spec: VehicleSpec, x0: number, x1: number) {
  const b = spec.body, w = spec.half, cab = b.cab!, cargo = b.cargo!, z = b.clearance, tall = cab.top - .05 - z, [rise, drawn] = shoulder(m, tall, cab.r), glass = (b.coach!.front1![0] - z) / tall;
  m.hull(COACH, { rise: [...rise, glass].sort((p, q) => p - q), foot: () => z, edge: () => z + tall, front: (t) => x1 - Math.max(0, t - glass) * tall * cab.lean - drawn(t), rear: (t) => cab.back + drawn(t), half: (t) => (w - .03) * (1 - (cab.taper ?? 0) * Math.max(0, t - glass)) - drawn(t), round: [.16, .05], bow: [.07, 0], crown: .05, xs: [] }, () => COACH);
  m.beam(BOX, [cargo.x0, 0, (cargo.floor + cargo.top) / 2], [cargo.x1, 0, (cargo.floor + cargo.top) / 2], w, (cargo.top - cargo.floor) / 2);
  m.beam(DARK, [cargo.x0 + .05, 0, cargo.floor - .2], [cab.back + .15, 0, cargo.floor - .2], w * .4, .15);
  m.beam(TRIM, [cargo.x0 - .04, 0, cargo.floor - .12], [cargo.x0 + .02, 0, cargo.floor - .12], w * .85, .06);
  arms(m, spec, w); runningGear(m, spec, w);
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
function build(kind: number, fine: boolean): { v: number[]; open: number; shut: number } {
  const spec = KINDS[kind]!, m = new Mesh(fine), x1 = spec.base / 2 + spec.nose, x0 = x1 - spec.long, w = spec.half;
  let open = 0;
  if (spec.style === 'car' || spec.style === 'van') {
    carLower(m, spec, x0, x1, w); open = m.v.length / CORNER;
    carCabin(m, spec, x0, x1, w);
  } else if (spec.style === 'bus') busBody(m, spec, x0, x1);
  else truckBody(m, spec, x0, x1);
  const shut = m.v.length / CORNER;
  if (fine) interior(m, spec);
  return { v: m.v, open, shut };
}
const made = new Map<number, ReturnType<typeof build>>();
export const model = (kind: number, fine = true) => { const key = kind * 2 + +fine; let m = made.get(key); if (!m) made.set(key, m = build(kind, fine)); return m; };
export const seat = (kind: number): Seat => KINDS[kind]!.seat;
/** The outsides of all kinds one after another, the plain ones and then the fine ones, with the first corner of each and how many it has. */
export function table(): { data: Float32Array<ArrayBuffer>; runs: [first: number, count: number][] } {
  const runs: [number, number][] = [], all = [false, true].flatMap((fine) => KINDS.map((_, k) => model(k, fine))); let at = 0; for (const m of all) { runs.push([at, m.shut]); at += m.shut; }
  const data = new Float32Array(at * CORNER); all.forEach((m, i) => data.set(m.v.slice(0, m.shut * CORNER), runs[i]![0] * CORNER)); return { data, runs };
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

/** Light on paint, glass and metal: day and sun on the colour, the sky in the finish. Shared with the distant shapes, so that they look the same. `open` is 0 inside a cabin. */
export const LUSTRE = /* wgsl */`
fn lustre(c: vec3f, n: vec3f, look: vec3f, lit: f32, shine: f32, gloss: f32, open: f32) -> vec3f {
  let light = ambient(n) * mix(0.75, 1.0, open) + scene.sunCol.rgb * lit * max(dot(n, scene.sun.xyz), 0.0) * mix(0.35, 1.0, open);
  let refl = reflect(look, n); let fresnel = shine + (1.0 - shine) * pow(1.0 - clamp(-dot(look, n), 0.0, 1.0), 5.0) * min(1.0, shine * 13.0);
  let env = mix(scene.ground.rgb * 0.35, sky(vec3f(refl.xy, max(refl.z, 0.0))), smoothstep(-0.08, 0.12, refl.z)); let spark = pow(max(dot(refl, scene.sun.xyz), 0.0), 260.0) * 5.0 * gloss * lit;
  return c * light + env * fresnel * mix(0.6, 1.0, lit) + scene.sunCol.rgb * spark * step(0.03, shine);
}
`;
/** Where a vehicle is, relative to the eye, and how it stands. `rig` in the shader that uses this must supply one. */
export const BODY = DRAWN + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
` + LIGHT + LUSTRE + /* wgsl */`
struct Rig { front: vec3f, rear: vec3f, kind: u32, paint: u32, spin: f32, steer: f32, hands: f32, lean: f32, dip: f32, braking: f32, inside: f32, size: f32, fade: f32, nearer: f32, /** 1 with its lights off */ off: f32 }
${f32s('HALF', HALF)} ${f32s('LONG', KINDS.map((k) => k.long))} ${f32s('TALL', TALL)} ${f32s('NOSE', KINDS.map((k) => k.base / 2 + k.nose))}
${f32s('ROUND', KINDS.map((k) => k.wheel.r))} ${f32s('WAIST', KINDS.map((k) => k.body.waist))} ${f32s('CLEAR', KINDS.map((k) => k.body.clearance))} ${f32s('SPOKES', KINDS.map((k) => k.wheel.spokes))} ${f32s('STYLE', STYLE)}
${v4s('SEAMS', KINDS.map((k) => padSeams(k.body)))} ${v4s('AXLES', KINDS.map(padAxles))}
${v4s('CARGO', KINDS.map((k) => { const c = k.body.cargo; return c ? [c.painted ? 1 : 0, c.rib, c.ribFreq, 0] : [0, 0, 0, 0]; }))}
${v4s('WIN1', KINDS.map((k) => sideWin(k.body.coach?.side1)))} ${v4s('WIN2', KINDS.map((k) => sideWin(k.body.coach?.side2)))}
${v4s('FRONT1', KINDS.map((k) => paneWin(k.body.coach?.front1)))} ${v4s('FRONT2', KINDS.map((k) => paneWin(k.body.coach?.front2)))}
${v4s('REAR1', KINDS.map((k) => paneWin(k.body.coach?.rear1)))} ${v4s('REAR2', KINDS.map((k) => paneWin(k.body.coach?.rear2)))}
${v4s('DOORS', KINDS.map((k) => doorX(k.body.coach)))} ${v2s('DOORZ', KINDS.map((k) => k.body.coach?.doors?.z ?? [0, 0]))}
${v4s('BOARD', KINDS.map((k) => { const b = k.body.coach?.board; return b ? [b[0], b[1], b[2], 0] : [0, 0, 0, 0]; }))}
${v4s('BOXED', KINDS.map((k) => { const c = k.body.cargo; return c ? [c.floor, c.top, c.x0, c.x1] : [0, 0, 0, 0]; }))} ${v4s('LINE', KINDS.map((k) => k.body.line ?? [0, 0, 0, 0]))} ${v4s('CABIN', KINDS.map((k, i) => [...CABIN[i]!, k.body.roof, k.body.panel ?? -999]))}
${v4s('LAMPF', KINDS.map((k) => k.body.lamps.front))} ${v4s('LAMPR', KINDS.map((k) => k.body.lamps.rear))} ${v2s('PLATES', KINDS.map((k) => k.body.plates))} ${f32s('SILL', KINDS.map((k) => k.body.sill ?? .27))}
${v2s('PANE', KINDS.map((k) => k.body.coach?.pane ?? [999, 0]))}
struct V { @builtin(position) pos: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) rel: vec3f, @location(3) lit: f32, @location(4) @interpolate(flat) role: u32, @location(5) @interpolate(flat) kind: u32, @location(6) @interpolate(flat) paint: u32, @location(7) @interpolate(flat) braking: f32, @location(8) @interpolate(flat) ahead: vec3f, @location(9) @interpolate(flat) fade: f32, @location(10) @interpolate(flat) on: f32 }
fn nothing() -> V { var o: V; o.pos = vec4f(0.0, 0.0, -1.0, 1.0); return o; }
fn pick4(v: vec4f, i: u32) -> f32 { if (i == 0u) { return v.x; } if (i == 1u) { return v.y; } if (i == 2u) { return v.z; } return v.w; }
fn placed(rel: vec3f) -> vec4f { var p = view.vp * vec4f(rel, 1.0); p.z *= 1.0021; return p; }   // as in simple.ts: the road is drawn nearer by a hair
fn about(v: vec3f, k: vec3f, a: f32) -> vec3f { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
fn body(r: Rig, at: vec3f, tag: u32, hub: vec3f) -> V {
  let flags = tag >> 24u; let role = flags & 31u; if (r.size <= 0.0 || r.fade <= 0.0) { return nothing(); }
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
  o.rel = mid + (f * p.x + l * p.y + up * p.z) * r.size; o.n = f * n.x + l * n.y + up * n.z; o.pos = placed(o.rel); o.pos.z *= 1.0 + r.nearer; o.fade = r.fade; o.role = role; o.kind = r.kind; o.paint = r.paint; o.braking = r.braking; o.ahead = f; o.on = 1.0 - r.off;
  o.lit = sunlight(mid + up * 1.2 + f * p.x * 0.8, vec3f(0, 0, 1)) / max(scene.sun.z, 0.02); return o;
}
/** Shadow, headlight beam and the glow of lamps: flat cards, light and shade only. */
fn card(r: Rig, role: u32, c: vec2f, side: f32) -> V {
  let f = normalize(r.front - r.rear); let l = normalize(vec3f(-f.y, f.x, 0.0)); let mid = (r.front + r.rear) * 0.5; let x1 = NOSE[r.kind]; let x0 = x1 - LONG[r.kind]; let w = HALF[r.kind]; var o: V; o.role = role; o.p = vec3f(c, 0.0); o.kind = r.kind; o.braking = r.braking; o.ahead = f; o.fade = r.fade; if (r.size <= 0.0 || r.fade <= 0.0) { return nothing(); }
  if (role == ${SHADOW}u) {
    o.lit = sunlight(mid + vec3f(0, 0, 1), vec3f(0, 0, 1)) / max(scene.sun.z, 0.02); let lean = -scene.sun.xy / max(scene.sun.z, 0.35) * TALL[r.kind] * 0.4 * o.lit;
    o.rel = mid + f * ((x0 + x1) * 0.5 + c.x * (LONG[r.kind] * 0.5 + 0.25)) + l * c.y * (w + 0.25) + vec3f(lean, 0.03);
  } else {
    if (scene.night <= 0.0 || r.off > 0.0) { return nothing(); }
    if (role == ${BEAM}u) { let t = c.x * 0.5 + 0.5; o.rel = mid + f * (x1 + t * 42.0) + l * c.y * (1.6 + t * 9.0) + vec3f(0, 0, 0.05); }
    else {
      let back = role == ${REAR}u; if (r.inside > 0.0) { return nothing(); } let lamp = select(LAMPF[r.kind], LAMPR[r.kind], back); let at = mid + f * select(x1 + 0.06, x0 - 0.06, back) + l * side * lamp.x + vec3f(0, 0, lamp.y); let d = length(at); let seen = dot(f, at) / d * select(-1.0, 1.0, back); if (seen <= 0.05) { return nothing(); }
      let far = smoothstep(20.0, 90.0, d); o.p.z = mix(3.0, 2.0, far);   // a tight glow beside you, the round one of the simple shapes far off
      o.lit = smoothstep(0.05, 0.4, seen); o.rel = at + (normalize(scene.inv0.xyz) * c.x + normalize(scene.inv1.xyz) * c.y) * max(select(0.72, 0.42 + 0.14 * r.braking, back), 1.4 * d / view.px);
    }
  }
  o.pos = placed(o.rel); return o;
}
/** The cards of one vehicle, six corners each: shadow and beam, drawn before the body, then two headlights and two tail lights, drawn after it. */
fn shade(r: Rig, vi: u32) -> V {
  let at = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1))[vi % 6u]; let q = vi / 6u;
  return card(r, array<u32, 6>(${SHADOW}u, ${BEAM}u, ${GLOW}u, ${GLOW}u, ${REAR}u, ${REAR}u)[q], at, select(-1.0, 1.0, q % 2u == 0u));
}
/** A painted line: thinner than a pixel, it fades instead of staying a pixel wide. */
fn line(d: f32, w: f32) -> f32 { let e = max(fwidth(d), 0.002); return (1.0 - smoothstep(w, w + e, abs(d))) * min(1.0, 2.5 * w / e); }
/** Stripes, of which a share is filled: once too fine to draw, only their average is left. */
fn slats(v: f32, duty: f32) -> f32 { return mix(step(1.0 - duty, fract(v)), duty, smoothstep(0.2, 0.7, fwidth(v))); }
fn spot(d: vec2f, r: f32) -> f32 { let q = length(d); let e = max(fwidth(q), 0.002); return 1.0 - smoothstep(r - e, r + e, q); }
fn within(v: f32, a: f32, b: f32) -> f32 { let e = max(fwidth(v), 0.002); return smoothstep(a - e, a + e, v) * (1.0 - smoothstep(b - e, b + e, v)); }
@fragment fn fs(v: V) -> @location(0) vec4f { return looks(v) * v.fade; }
fn looks(v: V) -> vec4f {
  let k = v.kind; let p = v.p; let night = scene.night * select(1.0, v.on, v.role < ${SHADOW}u);
  let sy = abs(p.y); let r = ROUND[k];
  if (v.role == ${SHADOW}u) { let q = 1.0 - max(abs(p.x), abs(p.y)); return vec4f(0.0, 0.0, 0.0, smoothstep(0.0, 0.35, q) * mix(0.38, 0.6, v.lit) * (1.0 - 0.4 * night)); }
  if (v.role == ${BEAM}u) { let t = p.x * 0.5 + 0.5; let y = abs(p.y) * (1.6 + t * 9.0); let two = exp(-pow((y - 0.7) / (0.8 + t * 5.0), 2.0)); return vec4f(vec3f(0.62, 0.56, 0.44) * night * two * smoothstep(0.0, 0.1, t) * pow(1.0 - t, 1.6) * (1.0 - smoothstep(0.7, 1.0, abs(p.y))), 0.0); }
  if (v.role == ${GLOW}u || v.role == ${REAR}u) { let q = clamp(1.0 - dot(p.xy, p.xy), 0.0, 1.0); return vec4f(select(vec3f(0.85, 0.07, 0.04) * (0.6 + 0.5 * v.braking), vec3f(0.95, 0.9, 0.75), v.role == ${GLOW}u) * pow(q, p.z) * v.lit * night, 0.0); }
  let look = normalize(v.rel); var n = normalize(v.n); if (dot(n, look) > 0.0 && v.role >= ${INSIDE}u) { n = -n; }
  let paint = hex(v.paint); var c = paint; var shine = 0.05; var gloss = 1.0; var glow = vec3f(0.0); let flank = f32(abs(dot(n, normalize(cross(v.ahead, vec3f(0, 0, 1))))) > 0.7);
  let end = f32(abs(dot(n, v.ahead)) > 0.75); let front = end * f32(p.x > 0.0);
  let axles = AXLES[k]; var arch = 99.0; for (var i = 0u; i < 4u; i++) { let ax = pick4(axles, i); if (ax < 900.0) { arch = min(arch, length(vec2f(p.x - ax, p.z - r))); } }
  if ((v.role == ${PAINT}u || v.role == ${COACH}u) && sy > HALF[k] * 0.6 && arch < r * 1.17) { discard; }
  let seams = SEAMS[k];
  switch v.role {
    case ${PAINT}u: {
      let x1 = NOSE[k]; let x0 = x1 - LONG[k]; let w = HALF[k]; let fore = p.x > 0.0;
      if (p.z < WAIST[k] + 0.02) {
        var doors = 0.0; var grip = 0.0;
        for (var i = 0u; i < 4u; i++) { let s = pick4(seams, i); if (s < 900.0) { doors += line(p.x - s, 0.006); grip += within(p.x, s + 0.09, s + 0.26) * within(p.z, WAIST[k] - 0.165, WAIST[k] - 0.135); } }
        c = mix(c, c * 0.15, clamp(doors, 0.0, 1.0) * flank * step(0.3, p.z));
        c = mix(c, c * 0.55 + 0.05, clamp(grip, 0.0, 1.0) * flank);
        c *= 1.0 - 0.16 * line(p.z - (WAIST[k] - 0.24), 0.012) * flank;                                         // the crease along the doors
        // the bonnet's edges, and the lid behind
        let flat_ = f32(n.z > 0.72); c = mix(c, c * 0.3, line(sy - w * 0.74, 0.004) * flat_ * f32(p.x > LINE[k].w - 0.1 && p.x < x1 - 0.2));
      }
      if (STYLE[k] == 1.0 && flank > 0.5 && p.z > WAIST[k]) { c = mix(c, c * 0.35, line(p.x - (SEAMS[k].x - 1.25), 0.006)); }
      let black = vec3f(0.014, 0.015, 0.017);
      if (fore && p.x > x1 - 0.5) {
        let l = LAMPF[k]; let inner = l.x - l.z; let s = clamp((sy - inner) / (w - inner), 0.0, 1.0); let lo = l.y - l.w + 0.045 * s; let hi = l.y + l.w + 0.03 * s;
        // a slim grille between the lamps, a wide mouth below, and the plate between them
        let bars = black + 0.022 * slats(p.z * 38.0, 0.45); let mouth = within(p.z, SILL[k] - 0.02, l.y - l.w - 0.115) * within(sy, -1.0, w * 0.66 - 0.35 * (p.z - SILL[k]));
        let upper = within(p.z, lo - 0.01, hi - 0.012) * within(sy, -1.0, inner + 0.01); let dark = max(mouth, upper);
        c = mix(c, bars, dark); shine = mix(shine, 0.07, dark); gloss = mix(gloss, 0.3, dark);
        let tip = within(p.x, x1 - 0.42 + 0.5 * (hi - p.z), 99.0); let lamp = within(p.z, lo, hi) * within(sy, inner, 9.0) * tip;
        let eyes = max(spot(vec2f(sy - mix(inner, w, 0.28), p.z - mix(lo, hi, 0.52)), l.w * 0.72), spot(vec2f(sy - mix(inner, w, 0.62), p.z - mix(lo, hi, 0.56)), l.w * 0.66)); let strip = within(p.z, lo, lo + 0.016);
        c = mix(c, mix(vec3f(0.1, 0.11, 0.12), vec3f(0.78, 0.8, 0.82), max(eyes, strip)), lamp); shine = mix(shine, 0.12, lamp); glow = vec3f(2.4, 2.2, 1.8) * night * lamp * max(eyes, strip * 0.5);
        let tag = plate(p.y, p.z - PLATES[k].x, front); c = mix(c, tag.rgb, tag.a); gloss *= 1.0 - tag.a;
      } else if (!fore && p.x < x0 + 0.42) {
        let l = LAMPR[k]; let inner = l.x - l.z; let s = clamp((sy - inner) / (w - inner), 0.0, 1.0); let lo = l.y - l.w - 0.02 * s; let hi = l.y + l.w + 0.02 * s; let back = end * (1.0 - front);
        c = mix(c, c * 0.25, line(sy - w * 0.8, 0.005) * back * step(hi, p.z)); c = mix(c, c * 0.25, line(p.z - (PLATES[k].y - 0.14), 0.005) * back);
        if (STYLE[k] == 1.0) { c = mix(c, c * 0.25, line(p.y, 0.008) * back); }
        let lamp = within(p.z, lo, hi) * within(sy, inner, 9.0) * within(p.x, -99.0, x0 + 0.3 - 0.6 * (hi - p.z)); let bar = within(p.z, l.y - 0.018, l.y + 0.018);
        c = mix(c, mix(vec3f(0.2, 0.006, 0.006), vec3f(0.5, 0.02, 0.015), bar), lamp); shine = mix(shine, 0.1, lamp); glow = vec3f(1.1, 0.03, 0.02) * (night * (0.25 + 0.5 * bar) + v.braking * (0.7 + bar)) * lamp;
        let tag = plate(p.y, p.z - PLATES[k].y, back); c = mix(c, tag.rgb, tag.a); gloss *= 1.0 - tag.a;
      }
      let sill = 1.0 - within(p.z, SILL[k] + 0.06 * f32(!fore) * end, 99.0); c = mix(c, black * 1.6, sill); shine = mix(shine, 0.03, sill); gloss = mix(gloss, 0.1, sill);
    }
    case ${GLASS}u: {
      // one skin from the belt to the roof: how far up it a point is says where the pillars stand
      let line4 = LINE[k]; let cab = CABIN[k]; let u = (p.z - WAIST[k]) / (cab.z - 0.05 - WAIST[k]); let w = HALF[k] * mix(cab.x, cab.y, u); let xr = mix(line4.x, line4.y, u); let xf = mix(line4.w, line4.z, u);
      let high = within(u, 0.05, 0.93); let side = flank * high * within(p.x, max(xr + 0.16, cab.w), xf - 0.17); let ends = high * within(sy, -1.0, w - 0.1) * f32(p.x > xf - 0.3 || p.x < xr + 0.22) * (1.0 - flank);
      let rim_ = flank * within(u, 0.0, 0.97) * within(p.x, max(xr + 0.11, cab.w - 0.05), xf - 0.12); let glass = max(side, ends); var post = 0.0;
      for (var i = 0u; i < 4u; i++) { let s = pick4(seams, i); if (s < 900.0) { post += line(p.x - s, select(0.03, 0.045, i == 0u)); } }
      let black = vec3f(0.01, 0.011, 0.013); c = mix(c, black, rim_); c = mix(c, vec3f(0.012, 0.016, 0.018), glass); shine = mix(shine, 0.1, max(glass, rim_ * 0.6));
      c = mix(c, black, clamp(post, 0.0, 1.0) * side); shine *= 1.0 - 0.7 * clamp(post, 0.0, 1.0) * side;
    }
    case ${DARK}u: { c = vec3f(0.014); shine = 0.02; gloss = 0.0; }
    case ${TRIM}u: { c = vec3f(0.045, 0.048, 0.052); shine = 0.08; gloss = 0.25; }
    case ${WHEEL}u: {
      let q = length(p.xz) / r; let a = atan2(p.z, p.x); let spokes = SPOKES[k]; let s = abs(fract(a / 6.2832 * spokes) - 0.5) * 6.2832 / spokes * q; let e = max(fwidth(q), 0.004);
      let solid = mix(max(max(1.0 - smoothstep(0.085, 0.085 + e, s), smoothstep(0.545, 0.545 + e, q)), 1.0 - smoothstep(0.14, 0.14 + e, q)), 0.6, smoothstep(0.1, 0.35, e)); let tyre = smoothstep(0.62 - e * 0.5, 0.62 + e * 0.5, q);
      c = mix(mix(vec3f(0.012), vec3f(0.4, 0.41, 0.43), solid), vec3f(0.016) + 0.01 * line(q - 0.8, 0.02), tyre); shine = mix(0.2 * solid, 0.02, tyre); gloss = 1.0 - tyre;
    }
    case ${SIGN}u: { c = vec3f(0.75, 0.74, 0.6); glow = vec3f(0.3, 0.55, 0.25) * night; }
    case ${POD}u: { let q = abs(fract(p.x / .55) - 0.5) * .55; let vent = line(q, .026); c = vec3f(0.56, 0.58, 0.58) * (1.0 - 0.28 * vent); shine = 0.08; gloss = 0.3; }
    case ${BOX}u: {
      let cargo = CARGO[k]; c = mix(vec3f(0.73, 0.72, 0.68), paint * 0.9, cargo.x);
      if (cargo.y > 0.0) { c *= 1.0 - cargo.y * slats(p.x * cargo.z, 0.5) * flank; }
      let rear = (1.0 - front) * end; let seam = line(p.y, 0.012) * rear; c = mix(c, c * 0.35, clamp(seam, 0.0, 1.0));
      let hold = BOXED[k]; let frame = clamp(1.0 - within(p.z, hold.x + 0.07, hold.y - 0.05) * mix(within(p.x, hold.z + 0.05, hold.w - 0.05), within(sy, -1.0, HALF[k] - 0.05), end), 0.0, 1.0) * max(flank, end);
      c = mix(c, vec3f(0.045, 0.048, 0.052), max(frame, line(sy - HALF[k] * 0.3, 0.016) * rear * within(p.z, hold.x + 0.12, hold.y - 0.1)));
      gloss = 0.3;
    }
    case ${COACH}u: {
      let g = coach(k, p, flank, front, end); c = mix(paint, g.rgb, min(g.a, 1.0)); if (g.a > 0.5) { shine = 0.09; } if (g.a > 1.5) { glow = vec3f(1.2, 0.55, 0.05) * g.r; shine = 0.03; }
      glow += vec3f(0.5, 0.45, 0.33) * night * 0.4 * f32(g.a > 0.5 && g.a < 1.1 && STYLE[k] == 3.0) * flank;
      let low = CLEAR[k]; if (STYLE[k] == 2.0) { let grille = front * within(p.z, low + 0.36, low + 0.58) * within(sy, -1.0, HALF[k] * 0.5); c = mix(c, vec3f(0.014) + 0.03 * slats(p.z * 18.0, 0.4), grille); shine = mix(shine, 0.05, grille); }
      let skirt = 1.0 - within(p.z, low + 0.3, 99.0); c = mix(c, vec3f(0.03, 0.032, 0.036), skirt); shine = mix(shine, 0.04, skirt); gloss = mix(gloss, 0.2, skirt);
      let a = LAMPF[k]; let b = LAMPR[k]; let back = end * (1.0 - front);
      let eye = front * within(sy, a.x - a.z, a.x + a.z) * within(p.z, a.y - a.w, a.y + a.w); let bulb = max(spot(vec2f(sy - a.x + a.z * 0.45, p.z - a.y), a.w * 0.8), spot(vec2f(sy - a.x - a.z * 0.45, p.z - a.y), a.w * 0.8));
      c = mix(c, mix(vec3f(0.07), vec3f(0.78, 0.8, 0.82), bulb), eye); shine = mix(shine, 0.12, eye); glow += vec3f(2.4, 2.2, 1.8) * night * eye * bulb;
      let tail = back * within(sy, b.x - b.z, b.x + b.z) * within(p.z, b.y - b.w, b.y + b.w); let amber = step(b.y + b.w * 0.5, p.z) * step(0.1, b.w);
      c = mix(c, mix(vec3f(0.34, 0.012, 0.01), vec3f(0.55, 0.2, 0.02), amber), tail); glow += vec3f(1.1, 0.03, 0.02) * (night * 0.5 + v.braking * 1.5) * tail * (1.0 - amber);
      let tag = plate(p.y, p.z - select(PLATES[k].y, PLATES[k].x, p.x > 0.0), end); c = mix(c, tag.rgb, tag.a); gloss *= 1.0 - tag.a;
    }
    case ${INSIDE}u: { c = vec3f(0.05, 0.051, 0.056) * (1.0 - 0.35 * line(p.y, 0.004)); shine = 0.0; gloss = 0.0; }
    case ${DASH}u: { c = vec3f(0.032); shine = 0.0; gloss = 0.0; glow = vec3f(0.03, 0.09, 0.12) * end * (1.0 - front) * (0.3 + night); }
    case ${GRIP}u: { c = vec3f(0.02); shine = 0.015; gloss = 0.0; }
    case ${MIRROR}u: { c = vec3f(0.01); shine = 0.65; gloss = 0.0; }
    default: {}
  }
  if ((v.role == ${PAINT}u || v.role == ${COACH}u) && sy > HALF[k] * 0.6 && arch < r * 1.27) {
    let lip = smoothstep(r * 1.16, r * 1.19, arch) * (1.0 - smoothstep(r * 1.22, r * 1.27, arch));
    c = mix(c, mix(c * 0.45, vec3f(0.032, 0.035, 0.038), f32(SILL[k] > 0.3)), lip * 0.85); shine = mix(shine, 0.04, lip); gloss = mix(gloss, 0.2, lip);
  }
  return finish(lustre(c, n, look, v.lit, shine, gloss, select(1.0, 0.0, v.role >= ${INSIDE}u && v.role <= ${MIRROR}u)) + glow, v.rel);
}
/** A number plate: white on black, its letters a pattern of their own that stands for no one's. */
fn plate(y: f32, z: f32, on: f32) -> vec4f {
  let q = vec2f(y / 0.5 + 0.5, z / 0.11 + 0.5); let all = within(q.x, 0.0, 1.0) * within(q.y, 0.0, 1.0) * on; if (all <= 0.0) { return vec4f(0.0); }
  let at = (q.x - 0.06) / 0.88 * 8.0; let cell = floor(at); let g = floor(vec2f((fract(at) - 0.14) / 0.72 * 3.0, (q.y - 0.2) / 0.6 * 5.0)); let box = f32(g.x >= 0.0 && g.x < 3.0 && g.y >= 0.0 && g.y < 5.0 && cell >= 0.0 && cell < 8.0);
  let ink = box * f32(g.x == 0.0 || fract(sin(dot(vec3f(g, cell), vec3f(12.9, 78.2, 37.7))) * 437.5) > 0.5); return vec4f(vec3f(0.012) + 0.6 * mix(ink, 0.32, smoothstep(0.1, 0.5, fwidth(at))), all);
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
  let div = select(1.0, 1.0 - line(abs(fract((x1 - p.x) / pane.x) - 0.5) * pane.x, pane.y), pane.x < 100.0);
  var on = 0.0; var frame = 0.0;
  let w1 = WIN1[k]; if (w1.y > w1.x) { on = max(on, sideGlass(p, flank, w1, div)); frame = max(frame, max(sideFrame(p, flank, w1), sideGlass(p, flank, w1, 1.0 - div))); }
  let w2 = WIN2[k]; if (w2.y > w2.x) { on = max(on, sideGlass(p, flank, w2, div)); frame = max(frame, max(sideFrame(p, flank, w2), sideGlass(p, flank, w2, 1.0 - div))); }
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
    let row = floor((q.y - .08) * 2.6); let cell = floor((q.x - .28) * 14.0); let fade = smoothstep(.1, .5, fwidth(q.y * 3.3));
    let steps = step(.28, q.x) * step(q.x, .94) * step(0.0, row) * step(row, 1.99) * step(.28, q.y) * step(q.y, .8);
    let lit = step(.22, fract(q.y * 3.3)) * step(fract(q.y * 3.3), .46) * step(.35, fract(cell * 0.37 + row * 0.61));
    let glow = mix(max(route, steps * lit), .22, fade);
    let dark = vec3f(0.018, 0.02, 0.018); return vec4f(mix(dark, vec3f(0.98, 0.6, 0.08), glow), 2.0);
  }
  if (STYLE[k] == 3.0) { let mask = front * within(p.z, FRONT1[k].x - .07, bd.x + bd.y + .05) * within(abs(p.y), -1.0, HALF[k] * .97); if (mask > on) { return vec4f(vec3f(.02, .022, .026), min(mask * 1.25, 1.25)); } }
  if (frame > on) { return vec4f(mix(trim, glass, clamp(on, 0.0, 1.0)), 1.25); }
  if (on > 0.5) { return vec4f(glass, 1.0); }
  return vec4f(glass, 0.0);
}
`;
