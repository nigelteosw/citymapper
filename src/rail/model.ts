/** Car meshes with cabins and sliding doors, built from the figures in fleet.ts.
 * Car frame: x forward, y left, z up from the rail top, origin at the middle of the car.
 * Unindexed triangles, 12 floats a vertex: position (xyz), part tag (0 fixed, 1-4 sliding door leaf),
 * normal (xyz), finish (0 paint, 1 inside the car, 2 glass and gloss), linear rgb, glow.
 * A glow below zero is no light but a seat: its colour comes with the car, see `SEAT`. The graphics card gets them packed: see `pack`. */
import { STOCK, doorCenters, doorWidth, halfAt, section, type Paint, type Stock } from './fleet.ts';

export type Kind = 'mid' | 'front' | 'back' | 'both';
/** Where a car's corners lie in the table. `turned`: it is the car at the front of the train seen from behind, so it stands the other way round. */
export interface Shape { first: number; count: number; turned?: true; far?: Shape }
export interface ShapeTable { shapes: Uint32Array<ArrayBuffer>; offsets: Map<string, Shape>; maxVerts: number; totalVerts: number }
export const KINDS: Kind[] = ['mid', 'front', 'back', 'both'];

/** Vertex part tags stored in `p.w` so the vertex shader slides door leaves without extra draw calls. */
export const TAG_FIXED = 0, TAG_DOOR_LF = 1, TAG_DOOR_LB = 2, TAG_DOOR_RF = 3, TAG_DOOR_RB = 4;
/** Finishes, and the glow that stands for the two colours a car brings along: common seats, and those by the doors. */
export const PAINT = 0, INSIDE = 1, GLOSS = 2, SEAT = -1, BYDOOR = -2, /** a head lamp, red on the last car */ LAMP = 2;

/** sRGB hex to linear light, near enough, by squaring each channel. */
export function lin(hex: string): [number, number, number] {
  let hit = known.get(hex); if (!hit) { const n = parseInt(hex.slice(1), 16), c = (v: number) => (v / 255) ** 2; known.set(hex, hit = [c((n >> 16) & 255), c((n >> 8) & 255), c(n & 255)]); }
  return [...hit];
}
const known = new Map<string, [number, number, number]>();

/** Space between neighbouring bodies; the published car length is over the couplers, so the gangway fills it. */
const GAP = .6;
type V = [number, number, number];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mixV = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

class Mesh {
  a: number[] = [];
  /** Finish of what is added next. */
  fin = PAINT;
  private put(p: V, n: V, c: readonly number[], glow: number, tag: number) { this.a.push(p[0], p[1], p[2], tag, n[0], n[1], n[2], this.fin, c[0]!, c[1]!, c[2]!, glow); }
  /** A triangle with a normal at each corner. */
  smooth(p: V, q: V, r: V, np: V, nq: V, nr: V, hex: string, glow = 0, tag = 0) {
    const n = cross(minus(q, p), minus(r, p)); if (Math.hypot(n[0], n[1], n[2]) < 1e-7) return;
    const c = lin(hex); this.put(p, np, c, glow, tag); this.put(q, nq, c, glow, tag); this.put(r, nr, c, glow, tag);
  }
  /** A flat triangle whose normal is turned to point away from `from`. */
  tri(p: V, q: V, r: V, hex: string, from: V, glow = 0, tag = 0) {
    let n = cross(minus(q, p), minus(r, p)); const l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-6) return;
    const k = (n[0] * ((p[0] + q[0] + r[0]) / 3 - from[0]) + n[1] * ((p[1] + q[1] + r[1]) / 3 - from[1]) + n[2] * ((p[2] + q[2] + r[2]) / 3 - from[2]) < 0 ? -1 : 1) / l;
    n = [n[0] * k, n[1] * k, n[2] * k]; const c = lin(hex); this.put(p, n, c, glow, tag); this.put(q, n, c, glow, tag); this.put(r, n, c, glow, tag);
  }
  quad(p: V, q: V, r: V, s: V, hex: string, from: V, glow = 0, tag = 0) {
    this.tri(p, q, r, hex, from, glow, tag);
    this.tri(p, r, s, hex, from, glow, tag);
  }
  /** A box centred on y = 0 without its underside, used for what is on the roof and under the floor. */
  box(x0: number, x1: number, half: number, z0: number, z1: number, hex: string) {
    this.block(x0, x1, -half, half, z0, z1, hex, false);
  }
  /** An arbitrary axis-aligned box. */
  block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hex: string, bottom = true, glow = 0, tag = 0) {
    if (x1 <= x0 + 1e-4 || y1 <= y0 + 1e-4 || z1 <= z0 + 1e-4) return;
    const c: V = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex, c, glow, tag);
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], hex, c, glow, tag);
    for (const y of [y0, y1]) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], hex, c, glow, tag);
    for (const x of [x0, x1]) this.quad([x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1], hex, c, glow, tag);
  }
  /** A round bar along a line of points. */
  tube(pts: V[], r: number, hex: string, n = 5) {
    let old: V[] | null = null, oldN: V[] = [];
    pts.forEach((p, i) => {
      const d = unit(minus(pts[Math.min(i + 1, pts.length - 1)]!, pts[Math.max(i - 1, 0)]!)), a = unit(cross(d, Math.abs(d[0]) < .8 ? [1, 0, 0] : [0, 1, 0])), b = cross(d, a);
      const N = Array.from({ length: n }, (_, k): V => { const t = k / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; }), P = N.map((q): V => [p[0] + q[0] * r, p[1] + q[1] * r, p[2] + q[2] * r]);
      if (old) for (let k = 0; k < n; k++) { const j = (k + 1) % n; this.smooth(old[k]!, old[j]!, P[j]!, oldN[k]!, oldN[j]!, N[j]!, hex); this.smooth(old[k]!, P[j]!, P[k]!, oldN[k]!, N[j]!, N[k]!, hex); }
      old = P; oldN = N;
    });
  }
  /** A wheel or the like: a disc across the car with a rim. */
  wheel(x: number, y: number, z: number, r: number, w: number, hex: string, face: string, n = 12) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((k) => k / n * Math.PI * 2) as [number, number], p = (t: number, s: number): V => [x + Math.cos(t) * r, y + s * w / 2, z + Math.sin(t) * r], c: V = [x, y, z];
      this.quad(p(a, -1), p(b, -1), p(b, 1), p(a, 1), hex, c); for (const s of [-1, 1]) this.tri([x, y + s * w / 2, z], p(a, s), p(b, s), face, c);
    }
  }
}

const stripeAt = (s: Stock, z: number) => { const h = z - section(s).floor; return s.look.stripes.find(([a, b]) => h > a && h < b)?.[2]; };
const glossy = (s: Stock, hex: string) => hex === s.look.glass || lin(hex).every((v) => v < .02);
/** Heights at which the paint on a side can change, from the bottom of the body to the top of the roof. */
function levels(s: Stock, lo: number, hi: number, extra: number[] = []): number[] {
  const t = section(s), all = [lo, hi, ...extra, ...s.look.stripes.flatMap(([a, b]) => [t.floor + a, t.floor + b])];
  return [...new Set(all.filter((z) => z >= lo - 1e-6 && z <= hi + 1e-6).map((z) => Math.round(z * 1000) / 1000))].sort((a, b) => a - b);
}
/** The curve of the roof from the shoulder to the top, as [half width, height, normal out, normal up]. */
function arch(s: Stock, far = false): [number, number, number, number][] {
  const t = section(s), c = t.roof - t.shoulder, z = levels(s, t.shoulder, t.roof, (far ? [.45, .85] : [.2, .4, .58, .74, .87, .955]).map((k) => t.shoulder + k * c));
  return z.map((q) => { const e = .01, a = halfAt(s, Math.max(t.shoulder, q - e)), b = halfAt(s, Math.min(t.roof - 1e-5, q + e)), l = Math.hypot(a - b, 2 * e) || 1, top = q > t.roof - .002; return [halfAt(s, q), q, top ? 0 : q < t.shoulder + .002 ? 1 : 2 * e / l, top ? 1 : q < t.shoulder + .002 ? 0 : (a - b) / l]; });
}

type Cut = { a: number; b: number; what: 'wall' | 'pane' | 'door' };

/** Compute wall, window pane and doorway stretches along [x0, x1] from the stock's true door pitches. */
function wallCuts(s: Stock, kind: Kind, x0: number, x1: number): { cuts: Cut[]; doors: number[]; hw: number } {
  const hw = doorWidth(s) / 2, doors = doorCenters(s, kind).filter((d) => d - hw > x0 + .15 && d + hw < x1 - .15), pillar = s.look.windows === 'panes' ? .42 : .34, cuts: Cut[] = [];
  let x = x0;
  const add = (b: number, what: Cut['what']) => { const hi = Math.min(b, x1); if (hi > x + .02) { cuts.push({ a: x, b: hi, what }); x = hi; } };
  // a window between two doors is one pane, or two with a post between them
  const pane = (b: number) => { if (b < x + .35) return; const m = (x + b) / 2; if (s.look.split === 2 && b - x > 1.9) { add(m - .07, 'pane'); add(m + .07, 'wall'); } add(b, 'pane'); };
  doors.forEach((d, i) => {
    if (!i && d - hw - pillar > x0 + .65) add(x0 + .30, 'wall');
    if (i || x > x0) pane(d - hw - pillar);
    add(d - hw, 'wall'); add(d + hw, 'door'); add(d + hw + pillar, 'wall');
  });
  pane(x1 - .30); add(x1, 'wall');
  return { cuts, doors, hw };
}

/** Merge contiguous same-colour rectangles on a 2D wall grid, skipping null (open) cells. */
function emitWall(m: Mesh, cuts: Cut[], z: number[], y: number, from: V, colour: (what: Cut['what'], h: number) => string | null, fin?: (hex: string) => number) {
  type Rect = { a: number; b: number; z0: number; z1: number; hex: string };
  const rects: Rect[] = [];
  for (let i = 0; i + 1 < z.length; i++) {
    const z0 = z[i]!, z1 = z[i + 1]!, h = (z0 + z1) / 2, row: Rect[] = [];
    for (const c of cuts) {
      const hex = colour(c.what, h);
      if (!hex) { row.push({ a: c.a, b: c.b, z0, z1, hex: '' }); continue; }
      const prev = row[row.length - 1];
      if (prev && prev.hex === hex) prev.b = c.b; else row.push({ a: c.a, b: c.b, z0, z1, hex });
    }
    for (const r of row) {
      if (!r.hex) continue;
      const under = rects.find((q) => q.z1 === r.z0 && q.a === r.a && q.b === r.b && q.hex === r.hex);
      if (under) under.z1 = r.z1; else rects.push(r);
    }
  }
  for (const r of rects) { if (fin) m.fin = fin(r.hex); m.quad([r.a, y, r.z0], [r.b, y, r.z0], [r.b, y, r.z1], [r.a, y, r.z1], r.hex, from); }
}

/** The rounded corners of a window: what is left of the wall in each. */
function corners(m: Mesh, a: number, b: number, z0: number, z1: number, y: number, r: number, hex: string, from: V, tag = 0) {
  for (const [x, dx] of [[a, 1], [b, -1]] as const) for (const [z, dz] of [[z0, 1], [z1, -1]] as const) {
    const P = [0, 1, 2].map((i): V => { const t = i / 2 * Math.PI / 2; return [x + dx * r * (1 - Math.sin(t)), y, z + dz * r * (1 - Math.cos(t))]; });
    for (let i = 0; i < 2; i++) m.tri([x, y, z], P[i]!, P[i + 1]!, hex, from, 0, tag);
  }
}

/** Exterior side walls with real doorway and window openings, plus wall-thickness reveals. */
function sides(m: Mesh, s: Stock, kind: Kind, x0: number, x1: number) {
  const t = section(s), l = s.look, { cuts, doors, hw } = wallCuts(s, kind, x0, x1), z = levels(s, t.bottom, t.shoulder, [t.floor, t.sill, t.head]), Wi = t.half - t.wall, mid = (x0 + x1) / 2, fin = (hex: string) => glossy(s, hex) ? GLOSS : PAINT;
  const paint = (what: Cut['what'], h: number) => what === 'door' && h > t.floor && h < t.head || what === 'pane' && h > t.sill && h < t.head ? null : stripeAt(s, h) ?? l.body;
  for (const k of [-1, 1]) {
    const yO = k * t.half, yI = k * Wi, from: V = [mid, 0, (t.bottom + t.shoulder) / 2];
    emitWall(m, cuts, z, yO, from, paint, fin);
    for (const c of cuts) {
      if (c.what === 'wall') continue; const door = c.what === 'door', lo = door ? t.floor : t.sill, hex = door ? '#4a4e52' : '#1a1c1f', fc: V = [(c.a + c.b) / 2, k * (Wi + t.wall / 2), (lo + t.head) / 2]; m.fin = PAINT;
      m.quad([c.a, yI, lo], [c.a, yO, lo], [c.a, yO, t.head], [c.a, yI, t.head], hex, [c.a - 1, fc[1], fc[2]]);
      m.quad([c.b, yI, lo], [c.b, yO, lo], [c.b, yO, t.head], [c.b, yI, t.head], hex, [c.b + 1, fc[1], fc[2]]);
      m.quad([c.a, yI, t.head], [c.b, yI, t.head], [c.b, yO, t.head], [c.a, yO, t.head], hex, [fc[0], fc[1], t.head + 1]);
      m.quad([c.a, yI, lo], [c.b, yI, lo], [c.b, yO, lo], [c.a, yO, lo], door ? '#a8acad' : hex, [fc[0], fc[1], lo - 1]);
      if (!door) { const rim = stripeAt(s, t.sill + .3) ?? '#1b2024'; m.fin = fin(rim); corners(m, c.a, c.b, t.sill, t.head, yO, .11, rim, from); }
    }
    if (l.hexes) hexes(m, s, cuts, k * (t.half + .0005));
  }
  doorLeaves(m, s, doors, hw);
}

/** Two-colour hexagons scattered low along the side, as on the newest Bukit Panjang cars. */
function hexes(m: Mesh, s: Stock, cuts: Cut[], y: number) {
  const t = section(s), r = .105, dx = r * 1.78, dz = r * 1.56, rnd = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5; return v - Math.floor(v); }; m.fin = PAINT;
  for (const c of cuts) if (c.what !== 'door') for (let j = 0; j < 4; j++) for (let i = Math.ceil((c.a + r) / dx); i * dx + (j & 1) * dx / 2 < c.b - r; i++) {
    const x = i * dx + (j & 1) * dx / 2, z = t.floor + .13 + j * dz, v = rnd(i, j), dense = .5 + .4 * Math.sin(x * 1.1); if (v > dense - j * .1) continue;
    const P = Array.from({ length: 6 }, (_, q): V => [x + Math.cos((q + .5) * Math.PI / 3) * r * .93, y, z + Math.sin((q + .5) * Math.PI / 3) * r * .93]); for (let q = 1; q < 5; q++) m.tri(P[0]!, P[q]!, P[q + 1]!, s.look.hexes![v * 7 % 1 < .62 ? 0 : 1]!, [x, 0, z]);
  }
}

/** Exterior side walls for a train far off: one flat face a side, with its windows and doors as dark glass and paint. */
function plainSides(m: Mesh, s: Stock, kind: Kind, x0: number, x1: number) {
  const t = section(s), l = s.look, { cuts } = wallCuts(s, kind, x0, x1), z = levels(s, t.bottom, t.shoulder, [t.sill, t.head]);
  for (const k of [-1, 1]) emitWall(m, cuts, z, k * t.half, [(x0 + x1) / 2, 0, (t.bottom + t.shoulder) / 2], (what, h) => h > t.sill && h < t.head && what !== 'wall' ? l.glass : stripeAt(s, h) ?? (what === 'door' && h > t.floor && h < t.head ? l.door : l.body), (hex) => glossy(s, hex) ? GLOSS : PAINT);
}

/** Pair of sliding door leaves per doorway on both sides, tagged in `p.w` for GPU door animation. */
function doorLeaves(m: Mesh, s: Stock, doors: number[], hw: number) {
  const t = section(s), l = s.look, z0 = t.floor + .01, z1 = t.head - .01, wz0 = t.floor + (l.windows === 'panes' && s.family === 'metro' && !l.sill ? .92 : Math.max(.78, l.sill)), wz1 = t.head - .1;
  const zOut = [...new Set([z0, wz0, wz1, z1, ...l.stripes.flatMap(([a, b]) => [t.floor + a, t.floor + b]).filter((v) => v > z0 && v < z1)])].sort((a, b) => a - b), kick = t.floor + .16, zIn = [z0, kick, wz0, wz1, z1];
  for (const k of [-1, 1]) {
    const yO = k * (t.half - .025), yI = k * (t.half - .068);
    for (const d of doors) for (const e of [-1, 1]) {
      const tag = k > 0 ? (e > 0 ? TAG_DOOR_LF : TAG_DOOR_LB) : (e > 0 ? TAG_DOOR_RF : TAG_DOOR_RB), xa = e > 0 ? d : d - hw - .015, xb = e > 0 ? d + hw + .015 : d, wa = xa + .1, wb = xb - .1, mx = (xa + xb) / 2;
      const outFrom: V = [mx, 0, (z0 + z1) / 2], inFrom: V = [mx, k * (t.half + 2), (z0 + z1) / 2];
      const leaf = (z: number[], y: number, from: V, hex: (h: number) => string) => {
        for (let i = 0; i + 1 < z.length; i++) {
          const za = z[i]!, zb = z[i + 1]!, h = (za + zb) / 2, c = hex(h); if (y === yO) m.fin = glossy(s, c) ? GLOSS : PAINT;
          for (const [a, b] of h > wz0 && h < wz1 ? [[xa, wa], [wb, xb]] as const : [[xa, xb]] as const) m.quad([a, y, za], [b, y, za], [b, y, zb], [a, y, zb], c, from, 0, tag);
        }
        corners(m, wa, wb, wz0, wz1, y, .06, hex((wz0 + wz1) / 2), from, tag);
      };
      leaf(zOut, yO, outFrom, (h) => stripeAt(s, h) ?? l.door); m.fin = INSIDE; leaf(zIn, yI, inFrom, (h) => (h < kick ? '#9ea2a5' : '#dcdedd')); m.fin = PAINT;
      // the dark rubber where the leaves meet, and the frame of the window
      m.quad([d, yI, z0], [d, yO, z0], [d, yO, z1], [d, yI, z1], '#181a1c', [mx, (yI + yO) / 2, (z0 + z1) / 2], 0, tag);
      const wf = '#1a1c1f', c: V = [mx, (yI + yO) / 2, (wz0 + wz1) / 2];
      for (const [x, away] of [[wa, -1], [wb, 1]] as const) m.quad([x, yI, wz0], [x, yO, wz0], [x, yO, wz1], [x, yI, wz1], wf, [x + away, c[1], c[2]], 0, tag);
      for (const [z, away] of [[wz0, -1], [wz1, 1]] as const) m.quad([wa, yI, z], [wb, yI, z], [wb, yO, z], [wa, yO, z], wf, [c[0], c[1], z + away], 0, tag);
    }
  }
}

/** A row of seats against the wall at y = k * wall, from x = a to b: a moulded shell each, or one smooth bench. */
function bench(m: Mesh, s: Stock, a: number, b: number, k: number, wall: number, far: boolean) {
  const t = section(s), I = s.look.interior, n = Math.max(1, Math.round((b - a) / .46)), w = (b - a) / n, cols = I.bench === 'bucket' && !far ? 4 : 1;
  // the shell's edge from under its lip, back over the pan and up to the top of the back: distance from the wall, height above the floor
  const E: [number, number, number][] = [[.46, .37, 0], [.5, .41, .2], [.47, .445, .6], [.34, .43, 1], [.19, .415, 1], [.115, .45, .9], [.085, .6, 1], [.06, .8, .8], [.045, .885, .2], [.01, .9, 0]];
  const at = (x: number, u: number, [d, z, dip]: [number, number, number]): V => { const e = I.bench === 'bucket' ? (2 * Math.abs(u - .5)) ** 3 : 0; return [x, k * (wall - d - (z > .5 ? .022 * e * dip : 0)), t.floor + z + (z <= .5 ? .024 * e * dip - .012 * dip * (1 - e) : 0)]; };
  m.fin = INSIDE;
  for (let i = 0; i < n; i++) {
    const door = i < I.accent || i >= n - I.accent, slot = door ? BYDOOR : SEAT, g = I.bench === 'bucket' ? .008 : 0;
    const P = Array.from({ length: cols + 1 }, (_, c) => E.map((e) => at(a + i * w + g + (w - 2 * g) * c / cols, c / cols, e)));
    const N = P.map((col, c) => col.map((_, j): V => { const du = minus(P[Math.min(c + 1, cols)]![j]!, P[Math.max(c - 1, 0)]![j]!), dv = minus(col[Math.min(j + 1, E.length - 1)]!, col[Math.max(j - 1, 0)]!), q = unit(cross(du, dv)); return q[2] + -k * q[1] < 0 ? [-q[0], -q[1], -q[2]] : q; }));
    for (let c = 0; c < cols; c++) for (let j = 0; j + 1 < E.length; j++) { m.smooth(P[c]![j]!, P[c + 1]![j]!, P[c + 1]![j + 1]!, N[c]![j]!, N[c + 1]![j]!, N[c + 1]![j + 1]!, '#ffffff', slot); m.smooth(P[c]![j]!, P[c + 1]![j + 1]!, P[c]![j + 1]!, N[c]![j]!, N[c + 1]![j + 1]!, N[c]![j + 1]!, '#ffffff', slot); }
  }
  for (const [x, away] of [[a, 1], [b, -1]] as const) { const P = E.map((e) => at(x, .5, e)), c: V = [x, k * wall, t.floor + .37]; for (let j = 0; j + 1 < P.length; j++) m.tri(c, P[j]!, P[j + 1]!, '#ffffff', [x + away, 0, 0], I.accent ? BYDOOR : SEAT); }
  if (I.under) m.block(a + .03, b - .03, Math.min(k * wall, k * (wall - .4)), Math.max(k * wall, k * (wall - .4)), t.floor, t.floor + .375, I.under, false);
  else for (let x = a + .3; x < b; x += 1.1) m.block(x - .03, x + .03, Math.min(k * wall, k * (wall - .38)), Math.max(k * wall, k * (wall - .38)), t.floor + .28, t.floor + .37, '#54585b');
}

/** Interior saloon: floor, inner wall lining, ceiling with its lights and displays, benches, poles and straps. */
function interior(m: Mesh, s: Stock, kind: Kind, x0: number, x1: number) {
  const t = section(s), I = s.look.interior, metro = s.family === 'metro', { cuts, doors, hw } = wallCuts(s, kind, x0, x1), Wi = t.half - t.wall, top = t.ceil, cove = Math.min(Wi - .26, halfAt(s, top + .1) - .08), mid = (x0 + x1) / 2, F = t.floor; m.fin = INSIDE;
  const flat = (a: number, b: number, y0: number, y1: number, z: number, hex: string, up = true, glow = 0) => m.quad([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z], hex, [(a + b) / 2, (y0 + y1) / 2, z + (up ? -1 : 1)], glow);
  /** On the slope between wall and ceiling: from share p to q of it, a little proud. */
  const slope = (a: number, b: number, k: number, p: number, q: number, hex: string, lift = .004, glow = 0) => { const P = (v: number, x: number): V => [x, k * (Wi + (cove - Wi) * v - lift), t.head + (top - t.head) * v - lift]; m.quad(P(p, a), P(p, b), P(q, b), P(q, a), hex, [(a + b) / 2, k * (t.half + 2), top + 1], glow); };
  const wallAt = (a: number, b: number, k: number, z0: number, z1: number, hex: string, lift = .004, glow = 0) => m.quad([a, k * (Wi - lift), F + z0], [b, k * (Wi - lift), F + z0], [b, k * (Wi - lift), F + z1], [a, k * (Wi - lift), F + z1], hex, [(a + b) / 2, k * (Wi + 2), F + z0], glow);

  // --- floor, in another colour across the doors on some trains, and a yellow edge at each doorway
  if (I.floor2) { let x = x0; for (const d of doors) { flat(x, d - hw - .35, -Wi, Wi, F, I.floor); flat(d - hw - .35, d + hw + .35, -Wi, Wi, F, I.floor2); x = d + hw + .35; } flat(x, x1, -Wi, Wi, F, I.floor); } else flat(x0, x1, -Wi, Wi, F, I.floor);
  for (const k of [-1, 1]) for (const d of doors) flat(d - hw, d + hw, Math.min(k * Wi, k * (Wi - .09)), Math.max(k * Wi, k * (Wi - .09)), F + .004, '#d9b92e');

  // --- walls
  const kick = F + .13, z = [F, kick, t.sill, t.head];
  for (const k of [-1, 1]) {
    emitWall(m, cuts, z, k * Wi, [mid, k * (t.half + 2), (F + t.head) / 2], (what, h) => what === 'door' && h < t.head || what === 'pane' && h > t.sill && h < t.head ? null : h < kick ? '#9a9ea1' : I.wall);
    slope(x0, x1, k, 0, 1, I.wall, 0);
    for (const c of cuts) if (c.what === 'pane') {   // a dark rubber frame with round corners
      const r = .05, a = c.a, b = c.b; wallAt(a, a + r, k, t.sill - F, t.head - F, '#1d2022'); wallAt(b - r, b, k, t.sill - F, t.head - F, '#1d2022'); wallAt(a + r, b - r, k, t.sill - F, t.sill - F + r, '#1d2022'); wallAt(a + r, b - r, k, t.head - F - r, t.head - F, '#1d2022');
      corners(m, a + r, b - r, t.sill + r, t.head - r, k * (Wi - .004), .1, '#1d2022', [mid, k * (Wi + 2), t.sill]);
    }
    for (const [i, d] of doors.entries()) {
      // over the doorway: a display with the route on it, and the lamps that flash as the doors close
      slope(d - .52, d + .4, k, .22, .74, '#15181b', .012); const n = 12; I.route.forEach((c, j) => { const v = .4 + j * .14; slope(d - .47, d + .35, k, v, v + .035, c, .014, .7); for (let q = 0; q < n; q++) { const x = d - .46 + q * .8 / (n - 1); slope(x - .011, x + .011, k, v - .025, v + .06, q === i * 3 + 2 ? '#ffd23a' : '#f3f4f4', .016, .7); } });
      slope(d + .44, d + .52, k, .25, .7, '#e8861c', .012, .15);
      // beside it: grab rails, notices, and on Alstom's trains the pod with the door release
      for (const e of [-1, 1]) { const x = d + e * (hw + .11); m.tube([[x, k * Wi, F + .72], [x, k * (Wi - .05), F + .76], [x, k * (Wi - .05), F + 1.42], [x, k * Wi, F + 1.46]], .014, I.pole, 5);
        if (e > 0 && !(I.alstom && k > 0)) { wallAt(x + .05, x + .19, k, 1.28, 1.5, '#1f4fa8'); wallAt(x + .07, x + .17, k, 1.33, 1.45, '#e9eef5', .006); } else if (e < 0) { wallAt(x - .2, x - .06, k, 1.22, 1.62, '#a02a6c'); wallAt(x - .18, x - .08, k, 1.5, 1.58, '#f0f0f0', .006); wallAt(x - .17, x - .09, k, 1.28, 1.42, '#e9c0d6', .006); } else m.block(x - .06, x + .13, Wi - .15, Wi, F + 1.2, F + 1.78, '#7f929c');
        wallAt(x - .04, x + .04, k, 1.62, 1.76, '#118a4c'); }
    }
    // the map of all lines over the windows
    for (let i = 0; i + 1 < doors.length; i++) { const a = doors[i]! + hw + .9, b = doors[i + 1]! - hw - .9; if (b - a < .6) continue; slope(a, b, k, .2, .8, '#f4f4f2', .008); I.route.forEach((c, j) => { const v = .38 + j * .2; slope(a + .08, b - .08, k, v, v + .05, c, .01); for (let q = 0; q < 9; q++) { const x = a + .1 + q * (b - a - .2) / 8; slope(x - .014, x + .014, k, v - .03, v + .08, '#33383b', .012); } }); }
  }

  // --- ceiling: a smooth middle, dark slots, lights in panels on either side, and grilles for the air
  flat(x0, x1, -cove, cove, top, I.ceiling, false);
  const ly = cove * .62; for (const k of [-1, 1]) {
    for (let x = x0 + .25; x < x1 - .7; x += 1.32) flat(x, Math.min(x + 1.2, x1 - .2), Math.min(k * (ly - .1), k * (ly + .1)), Math.max(k * (ly - .1), k * (ly + .1)), top - .008, '#fffaf0', false, .95);
    for (const y of [ly - .2, ly + .17]) flat(x0, x1, Math.min(k * y, k * (y + .035)), Math.max(k * y, k * (y + .035)), top - .006, '#50565a', false);
  }
  for (const d of doors) { flat(d - .4, d + .4, -.24, .24, top - .006, '#8a9094', false); for (let j = 0; j < 6; j++) flat(d - .36, d + .36, -.21 + j * .075, -.18 + j * .075, top - .009, '#33383b', false); }
  // displays that hang across the aisle, with words of light
  const hung = metro ? [x0 + (x1 - x0) * .25, x0 + (x1 - x0) * .75] : [mid]; for (const x of hung) { m.block(x - .05, x + .05, -.42, .42, top - .2, top - .03, '#d8dadb'); for (const e of [-1, 1]) { const X = x + e * .052, f: V = [x, 0, top]; m.quad([X, -.38, top - .17], [X, .38, top - .17], [X, .38, top - .06], [X, -.38, top - .06], '#0d0f10', f); let y = -.3; for (const w of [.05, .13, .03, .1, .07, .12]) { m.quad([X + e * .002, e * y, top - .14], [X + e * .002, e * (y + w), top - .14], [X + e * .002, e * (y + w), top - .095], [X + e * .002, e * y, top - .095], I.led, f, .9); y += w + .025; } } }

  // --- benches between the doors, with a rail and a screen at each end
  const seat = Wi - .5, bays: [number, number][] = []; if (doors.length) { const f = doors[0]! - hw - .3, l = doors[doors.length - 1]! + hw + .3; if (f - x0 > .5) bays.push([x0 + .1, f]); for (let i = 0; i + 1 < doors.length; i++) bays.push([doors[i]! + hw + .3, doors[i + 1]! - hw - .3]); if (x1 - l > .5) bays.push([l, x1 - .1]); }
  bays.forEach(([a, b], i) => { for (const k of [-1, 1]) {
    // one place in the middle of the train is left free for a wheelchair, with a rail to hold
    if (metro && kind === 'mid' && i === 1 && k > 0 && s.doors === 4) { m.tube([[a + .1, k * Wi, F + .95], [a + .1, k * (Wi - .07), F + .95], [b - .1, k * (Wi - .07), F + .95], [b - .1, k * Wi, F + .95]], .016, I.pole, 5); wallAt((a + b) / 2 - .14, (a + b) / 2 + .14, k, .45, .75, '#1f4fa8'); wallAt((a + b) / 2 - .06, (a + b) / 2 + .06, k, .52, .68, '#f2f4f7', .006); continue; }
    bench(m, s, a, b, k, Wi, false);
    for (const [x, e] of [[a - .05, 1], [b + .05, -1]] as const) { if (x < x0 + .12 || x > x1 - .12) continue;
      m.tube([[x, k * (Wi - .02), F + .3], [x, k * (seat + .02), F + .3], [x, k * (seat - .03), F + .4], [x, k * (seat - .03), F + 1.2], [x, k * (seat + .06), F + 1.62], [x, k * (seat + .22), t.head + .1]], .017, I.pole, 6);
      if (I.alstom) for (let j = 0; j < 6; j++) m.quad([x, k * Wi, F + .5 + j * .11], [x, k * (seat - .01), F + .47 + j * .11], [x, k * (seat - .01), F + .492 + j * .11], [x, k * Wi, F + .522 + j * .11], '#dfe6e6', [x + e, 0, F]);
      else m.quad([x, k * Wi, F + .32], [x, k * (seat - .02), F + .42], [x, k * (seat - .02), F + .72], [x, k * Wi, F + .94], '#c3c9cb', [x + e, 0, F]); }
  } });

  // --- bars to hold: in the middle, along the ceiling, and straps on them
  const rail = top - .3, stands = [...doors, ...metro ? [] : bays.filter(([a, b]) => b - a > 1.5).map(([a, b]) => (a + b) / 2)];
  stands.forEach((x, i) => {
    if (I.poles === 'one' && metro && i % 2) return;
    if (I.poles === 'one' || !metro && i >= doors.length) { m.tube([[x, 0, F], [x, 0, top]], .019, I.pole, 7); return; }
    m.tube([[x, 0, F], [x, 0, F + .62]], .02, I.pole, 7); m.tube([[x, 0, F + 1.78], [x, 0, top]], .02, I.pole, 7);
    for (let q = 0; q < 3; q++) { const a = q * Math.PI * 2 / 3 + .4; m.tube([[0, .62], [.55, .72], [.95, .95], [1, 1.2], [.95, 1.45], [.55, 1.68], [0, 1.78]].map(([r, h]): V => [x + Math.cos(a) * r! * .085, Math.sin(a) * r! * .085, F + h!]), .014, I.pole, 5); }
  });
  const ry = Wi * .46, a = x0 + .35, b = x1 - .35, strap = I.strap === 'seat' ? '#ffffff' : I.strap, slot = I.strap === 'seat' ? SEAT : 0;
  for (const k of metro ? [-1, 1] : [-1, 1]) {
    m.tube([[a, k * ry, top], [a, k * ry, rail + .06], [a + .06, k * ry, rail], [b - .06, k * ry, rail], [b, k * ry, rail + .06], [b, k * ry, top]], .016, I.pole, 6);
    for (let x = a + 2.6; x < b - 1; x += 2.85) m.tube([[x, k * ry, rail], [x, k * ry, top]], .013, I.pole, 5);
    const n = Math.round((b - a) / .62); for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + .5) / n, y = k * ry, c: V = [x, y, rail - .2];
      if (doors.some((d) => Math.abs(x - d) < .3)) continue;
      for (const [p, q] of [[[-.008, -.02], [.008, -.12]]] as const) m.block(x + p[0], x + q[0], y - .012, y + .012, rail + q[1], rail - .005, '#3a3e41', false);
      // a rounded triangle, thick enough to read as a grip
      const P = [[-.022, -.12], [.022, -.12], [.068, -.235], [.055, -.262], [-.055, -.262], [-.068, -.235]].map(([u, h]): V => [x + u!, y, rail + h!]), Q = P.map((p): V => mixV(p, [c[0], c[1], rail - .205], .3));
      for (let j = 0; j < 6; j++) { const e = (j + 1) % 6; for (const f of [-1, 1]) { const o = (v: V): V => [v[0], v[1] + f * .008, v[2]]; m.quad(o(P[j]!), o(P[e]!), o(Q[e]!), o(Q[j]!), strap, [x, y - f, rail - .2], slot); } const o = (v: V, f: number): V => [v[0], v[1] + f * .008, v[2]]; m.quad(o(P[j]!, -1), o(P[j]!, 1), o(P[e]!, 1), o(P[e]!, -1), strap, c, slot); }
    }
  }
  m.fin = PAINT;
}

/** Roof, underside, equipment and bogies (or the monorail's skirts) for the saloon from x0 to x1. */
function shell(m: Mesh, s: Stock, x0: number, x1: number, far = false, wire = false) {
  const t = section(s), l = s.look, w = t.half, A = arch(s, far), mid = (x0 + x1) / 2, L = x1 - x0; m.fin = PAINT;
  for (const k of [-1, 1]) for (let i = 0; i + 1 < A.length; i++) {
    const [y, z, ny, nz] = A[i]!, [Y, Z, NY, NZ] = A[i + 1]!, hex = stripeAt(s, (z + Z) / 2) ?? (i < 1 && l.windows === 'panes' ? l.body : l.roof); m.fin = glossy(s, hex) ? GLOSS : PAINT;
    const p = (x: number): V => [x, k * y, z], q = (x: number): V => [x, k * Y, Z], n: V = [0, k * ny, nz], N: V = [0, k * NY, NZ]; m.smooth(p(x0), p(x1), q(x1), n, n, N, hex); m.smooth(p(x0), q(x1), q(x0), n, N, N, hex);
  }
  m.fin = PAINT; m.quad([x0, -w, t.bottom], [x1, -w, t.bottom], [x1, w, t.bottom], [x0, w, t.bottom], '#2a2d30', [mid, 0, t.roof]);
  // what stands on the roof: its highest point is the car's published height
  const r = halfAt(s, t.roof - .06), base = t.roof - .1;
  const crate = (a: number, b: number, half: number, z: number, hex: string) => { m.box(a, b, half, base, z, hex); if (!far) for (let x = a + .18; x < b - .2; x += .32) m.block(x, x + .16, -half * .8, half * .8, z, z + .004, '#4b5154', false); };
  if (l.top === 'boxes') for (const k of [-1, 1]) crate(mid + k * L * .3 - 1.7, mid + k * L * .3 + 1.7, r * .95, t.top - .004 * +!far, l.roof);
  else if (l.top === 'humps') { for (const k of [-1, 1]) crate(mid + k * L * .28 - 1.1, mid + k * L * .28 + 1.1, r * .8, t.top - .004 * +!far, l.roof); }
  else { for (const k of [-1, 1]) crate(mid + k * L * .27 - 1.5, mid + k * L * .27 + 1.5, r * .7, t.roof + .03, '#5a6064'); m.box(mid - .22, mid + .22, .22, base, t.top, '#6b7175'); }
  if (wire && !far) {   // the pantograph, up against the wire
    const x = mid + 1, z = t.roof; m.box(x - .9, x + .9, .55, base, z + .08, '#7d8386'); for (const k of [-1, 1]) { m.tube([[x - .8, k * .4, z + .08], [x + .7, k * .3, z + .1]], .03, '#8a9094', 5); m.tube([[x + .7, k * .3, z + .1], [x - .2, k * .28, z + .15]], .025, '#8a9094', 5); } m.tube([[x - .2, -.55, z + .165], [x - .2, .55, z + .165]], .02, '#33383b', 6);
  }
  if (s.family === 'mono') { for (const k of [-1, 1]) { const y = k * (w - .08); m.quad([x0 + .6, y, -.7], [x1 - .6, y, -.7], [x1 - .3, y, t.bottom], [x0 + .3, y, t.bottom], '#2c3766', [mid, 0, -.2]); } return; }
  const metro = s.family === 'metro', at = L * (metro ? .345 : .27), half = metro ? 1.55 : .95, y = metro ? .7175 : .82, R = metro ? .41 : .43, z0 = metro ? .15 : .04, tyre = metro ? '#50565a' : '#1c1e20';
  // boxes between the bogies: power, air and brakes
  const gap: [number, number, number, number, string][] = metro ? [[-.42, -.24, .34, .92, '#3a3f42'], [-.2, .06, .4, .86, '#4a5053'], [.1, .24, .36, .9, '#33383b'], [.29, .42, .42, .84, '#474d50']] : [[-.4, .4, .3, .8, '#33383b']]; const span = 2 * (at - half - .3);
  for (const [a, b, z, k, hex] of gap) m.box(mid + a * span, mid + b * span, w * k, z, t.bottom, hex);
  for (const k of [-1, 1]) {
    const x = mid + k * at; if (far) { m.box(x - half, x + half, w * .72, .25, t.bottom, '#232628'); continue; }
    m.box(x - .3, x + .3, w * .6, .45, t.bottom, '#2b2f32'); for (const e of [-1, 1]) { m.block(x - half, x + half, e * (y + .2) - .07, e * (y + .2) + .07, metro ? .46 : .4, metro ? .68 : .6, '#34393c'); m.block(x - .32, x + .32, e * (y + .2) - .11, e * (y + .2) + .11, .5, t.bottom, '#24282a'); }
    for (const ax of [-1, 1]) for (const e of [-1, 1]) { const X = x + ax * (metro ? 1.05 : .6); m.wheel(X, e * y, z0 + R, R, metro ? .13 : .26, tyre, metro ? '#7a8185' : '#8c9296'); if (metro) m.block(X - .15, X + .15, e * (y + .2) - .09, e * (y + .2) + .09, .42, .72, '#1e2123'); }
    if (metro && !l.wire) for (const e of [-1, 1]) m.block(x - .16, x + .16, e * 1.2 - .13, e * 1.2 + .13, .2, .3, '#a5552e');   // the shoe that slides under the third rail
  }
}

/** A car end with no cab: open walkthrough gangway on metro cars, closed bulkhead on LRT/monorail. `k` is +1 ahead, -1 behind. */
function gangway(m: Mesh, s: Stock, x: number, tip: number, k: number) {
  const t = section(s), Wi = t.half - t.wall, I = s.look.interior, out: V = [x - k, 0, 2], inn: V = [x + k, 0, 2], F = t.floor, hex = s.family === 'metro' ? '#3f4549' : s.look.body;
  if (s.family !== 'metro') {
    endWall(m, s, x, hex, out); m.fin = INSIDE; const xi = x - k * .02; m.quad([xi, -Wi, F], [xi, Wi, F], [xi, Wi, t.ceil], [xi, -Wi, t.ceil], I.wall, inn);
    m.quad([xi - k * .01, -.4, F + .02], [xi - k * .01, .4, F + .02], [xi - k * .01, .4, t.head], [xi - k * .01, -.4, t.head], '#cfd3d4', inn); for (const y of [-.2, .2]) m.quad([xi - k * .015, y - .07, F + 1], [xi - k * .015, y + .07, F + 1], [xi - k * .015, y + .07, t.head - .15], [xi - k * .015, y - .07, t.head - .15], '#20262a', inn);
    m.fin = PAINT; m.box(Math.min(x, tip), Math.max(x, tip), .5, Math.min(.5, F - .16), F, '#3a3f43'); return;
  }
  // --- open to the next car: an archway, folded bellows round it, plates on the floor
  const gw = .74, gh = t.head, ga = Math.min(x, tip), gb = Math.max(x, tip), xi = x - k * .02; endWall(m, s, x, hex, out, gw, gh); m.fin = INSIDE;
  m.quad([xi, -Wi, F], [xi, -gw, F], [xi, -gw, gh], [xi, -Wi, gh], I.wall, inn); m.quad([xi, gw, F], [xi, Wi, F], [xi, Wi, gh], [xi, gw, gh], I.wall, inn); m.quad([xi, -Wi, gh], [xi, Wi, gh], [xi, Wi, t.ceil], [xi, -Wi, t.ceil], I.wall, inn);
  for (const e of [-1, 1]) { m.block(Math.min(xi, xi - k * .05), Math.max(xi, xi - k * .05), Math.min(e * gw, e * (gw + .07)), Math.max(e * gw, e * (gw + .07)), F, gh, '#b7bcbf'); m.quad([xi - k * .006, e * 1.0, F + 1.15], [xi - k * .006, e * 1.32, F + 1.15], [xi - k * .006, e * 1.32, F + 1.45], [xi - k * .006, e * 1.0, F + 1.45], '#f0f1ef', inn); }
  m.quad([xi - k * .006, .84, F + .3], [xi - k * .006, 1.04, F + .3], [xi - k * .006, 1.04, F + .95], [xi - k * .006, .84, F + .95], '#a4282c', inn);
  m.fin = PAINT; const bw = .9, bh = gh + .14, n = 5; for (let i = 0; i < n; i++) { const a = ga + (gb - ga) * i / n, b = ga + (gb - ga) * (i + 1) / n, o = i % 2 ? .04 : 0, c: V = [(a + b) / 2, 0, F + 1]; for (const e of [-1, 1]) m.quad([a, e * (bw - o), F - .1], [b, e * (bw - o), F - .1], [b, e * (bw - o), bh - o], [a, e * (bw - o), bh - o], i % 2 ? '#1f2224' : '#363b3e', c); m.quad([a, -bw + o, bh - o], [b, -bw + o, bh - o], [b, bw - o, bh - o], [a, bw - o, bh - o], i % 2 ? '#1f2224' : '#363b3e', c); }
  m.fin = INSIDE; const c: V = [(ga + gb) / 2, 0, F + 1];
  m.quad([ga, -gw, F], [gb, -gw, F], [gb, gw, F], [ga, gw, F], '#555a5e', [c[0], 0, F - 1]); for (let i = 0; i < 3; i++) { const X = ga + .05 + i * (gb - ga) / 3; m.quad([X, -gw, F + .003], [X + .05, -gw, F + .003], [X + .05, gw, F + .003], [X, gw, F + .003], '#b9bdbf', [c[0], 0, F - 1]); }
  m.quad([ga, -gw, gh], [gb, -gw, gh], [gb, gw, gh], [ga, gw, gh], '#c9ccce', [c[0], 0, gh + 1]);
  for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const a = ga + (gb - ga) * i / 3, b = ga + (gb - ga) * (i + 1) / 3; m.quad([a, e * gw, F], [b, e * gw, F], [b, e * gw, gh], [a, e * gw, gh], i % 2 ? '#7f868a' : '#969ca0', [c[0], e * (gw + 2), c[2]]); }
  m.fin = PAINT;
}
/** The flat end of a body, with an archway in it if one is given. */
function endWall(m: Mesh, s: Stock, x: number, hex: string, from: V, gw = 0, gh = 0) {
  const t = section(s), A = arch(s); m.fin = PAINT;
  if (!gw) m.quad([x, -t.half, t.bottom], [x, t.half, t.bottom], [x, t.half, t.shoulder], [x, -t.half, t.shoulder], hex, from);
  else { m.quad([x, -t.half, t.bottom], [x, t.half, t.bottom], [x, t.half, t.floor], [x, -t.half, t.floor], hex, from); for (const k of [-1, 1]) m.quad([x, k * gw, t.floor], [x, k * t.half, t.floor], [x, k * t.half, gh], [x, k * gw, gh], hex, from); m.quad([x, -t.half, gh], [x, t.half, gh], [x, t.half, t.shoulder], [x, -t.half, t.shoulder], hex, from); }
  for (let i = 0; i + 1 < A.length; i++) m.quad([x, -A[i]![0], A[i]![1]], [x, A[i]![0], A[i]![1]], [x, A[i + 1]![0], A[i + 1]![1]], [x, -A[i + 1]![0], A[i + 1]![1]], hex, from);
}
/** The same end from a distance: its bulkhead, and the bellows as a plain box. */
function joint(m: Mesh, s: Stock, x: number, tip: number) {
  const t = section(s); endWall(m, s, x, s.family === 'metro' ? '#3f4549' : s.look.body, [x - Math.sign(x), 0, 2]); m.box(Math.min(x, tip), Math.max(x, tip), .88, t.floor, t.head + .12, '#2e3236');
}

// ---- the driving end: one curved face over [share of the half width, height], cut along the edges of its paint
type P2 = [number, number];
const turned = (p: P2[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]!; a += p[i]![0] * q[1] - q[0] * p[i]![1]; } return a < 0 ? p.slice().reverse() : p; };
/** The part of a convex shape on the inner (or outer) side of the line from a to b. */
function half(p: P2[], a: P2, b: P2, inner: boolean): P2[] {
  const side = (q: P2) => ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) * (inner ? 1 : -1), out: P2[] = [];
  for (let i = 0; i < p.length; i++) { const q = p[i]!, r = p[(i + 1) % p.length]!, s = side(q), t = side(r); if (s >= 0) out.push(q); if (s > 0 && t < 0 || s < 0 && t > 0) { const k = s / (s - t); out.push([q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k]); } }
  return out;
}
const size = (p: P2[]) => { let a = 0; for (let i = 1; i + 1 < p.length; i++) a += Math.abs((p[i]![0] - p[0]![0]) * (p[i + 1]![1] - p[0]![1]) - (p[i + 1]![0] - p[0]![0]) * (p[i]![1] - p[0]![1])); return a / 2; };
/** Everything painted on the driving end, topmost first. */
function coats(s: Stock): Paint[] {
  const f = s.look.face, out: Paint[] = []; for (const [a, b, hex] of s.look.stripes) if (f.wrap < 1) for (const k of [-1, 1]) out.push({ hex, at: [[k * f.wrap, a], [k * 1.001, a], [k * 1.001, b], [k * f.wrap, b]] });
  for (const p of f.paint) { out.push({ ...p, at: turned(p.at) }); if (p.both) out.push({ ...p, at: turned(p.at.map(([u, h]): P2 => [-u, h])) }); }
  return out.map((p) => ({ ...p, at: turned(p.at) })).reverse();
}

/** A driving end pointing +x, from the body's own cross-section at x = base to its tip at base + length. */
function nose(m: Mesh, s: Stock, base: number, far = false) {
  const t = section(s), f = s.look.face, I = s.look.interior, F = t.floor, L = f.length, top = t.roof - F, low = -f.lower, body = t.bottom - F, brow = t.shoulder - F, belly = .3;
  /** Where a point of the face lies: it bulges most a little above the floor, leans back above that, and curves round into sides and roof. */
  const at = (u: number, h: number, inset = 0): V => {
    const reach = L - f.rake * Math.max(0, (h - belly) / (top - belly)) ** 1.5 - .06 * Math.max(0, (belly - h) / 1) ** 2, round = (1 - Math.min(1, Math.abs(u)) ** f.square) ** (1 / 2.2), crown = h > brow ? Math.max(0, 1 - ((h - brow) / (top - brow)) ** 2.6) ** (1 / 2) : 1;
    return [base + Math.max(0, reach * round * crown - inset), u * (halfAt(s, F + h) - inset * .8), F + h];
  };
  const us = far ? [0, .5, .8, .95, 1] : [0, .2, .4, .55, .68, .78, .86, .92, .96, .985, 1], U = [...us.slice(1).reverse().map((u) => -u), ...us];
  const H = [...new Set([low, body, belly, ...(far ? [.9, brow] : [-.3, 0, .6, .9, 1.2, 1.5, brow]), ...arch(s, far).map((q) => q[1] - F)].filter((h) => h >= low - 1e-6).map((h) => Math.round(h * 1000) / 1000))].sort((a, b) => a - b).filter((h, i, A) => !i || h - A[i - 1]! > .02 || h === Math.round(top * 1000) / 1000 || h === Math.round(brow * 1000) / 1000);
  const normal = (u: number, h: number): V => { const e = .004, a = at(Math.min(.9995, u + e), h), b = at(Math.max(-.9995, u - e), h), c = at(Math.max(-.9995, Math.min(.9995, u)), Math.min(top - .001, h + e)), d = at(Math.max(-.9995, Math.min(.9995, u)), h - e), n = unit(cross(minus(a, b), minus(c, d))); return h > top - .002 ? [0, 0, 1] : Math.abs(u) > .999 ? unit([.05, Math.sign(u), h > brow ? (h - brow) / (top - brow) : 0]) : n[0] < 0 ? [-n[0], -n[1], -n[2]] : n; };
  const paint = coats(s), lit = (p: Paint): [string, number] => [p.hex!, p.glow === 1 ? LAMP : p.glow ?? 0];
  /** Each cell of the grid in turn, cut by every coat from the top one down. `only` keeps what is under a window, for the lining. */
  const cells = (each: (part: P2[], coat: Paint | null, P: (q: P2) => [V, V]) => void, inset = 0, from = low) => {
    for (let j = 0; j + 1 < H.length; j++) for (let i = 0; i + 1 < U.length; i++) {
      const [u0, u1, h0, h1] = [U[i]!, U[i + 1]!, H[j]!, H[j + 1]!]; if (h1 <= from + 1e-6) continue; const c = [at(u0, h0, inset), at(u1, h0, inset), at(u1, h1, inset), at(u0, h1, inset)] as const, n = [normal(u0, h0), normal(u1, h0), normal(u1, h1), normal(u0, h1)] as const;
      const P = (q: P2): [V, V] => { const a = (q[0] - u0) / (u1 - u0), b = (q[1] - h0) / (h1 - h0); return [mixV(mixV(c[0], c[1], a), mixV(c[3], c[2], a), b), unit(mixV(mixV(n[0], n[1], a), mixV(n[3], n[2], a), b))]; };
      let left: P2[][] = [[[u0, Math.max(h0, from)], [u1, Math.max(h0, from)], [u1, h1], [u0, h1]]];
      for (const coat of paint) {
        if (!coat.at.some((q) => q[0] > u0) || !coat.at.some((q) => q[0] < u1) || !coat.at.some((q) => q[1] > h0) || !coat.at.some((q) => q[1] < h1)) continue; const rest: P2[][] = [];
        for (let part of left) { for (let e = 0; e < coat.at.length && part.length > 2; e++) { const a = coat.at[e]!, b = coat.at[(e + 1) % coat.at.length]!, off = half(part, a, b, false); if (off.length > 2 && size(off) > 1e-6) rest.push(off); part = half(part, a, b, true); } if (part.length > 2 && size(part) > 1e-6) each(part, coat, P); }
        left = rest; if (!left.length) break;
      }
      for (const part of left) each(part, null, P);
    }
  };
  cells((part, coat, P) => {
    if (coat && coat.hex === null && !far) return; const [hex, glow] = coat ? coat.hex === null ? [s.look.glass, 0] as const : lit(coat) : [f.base, 0] as const; m.fin = glow ? PAINT : glossy(s, hex) ? GLOSS : PAINT;
    const q = part.map(P); for (let i = 1; i + 1 < q.length; i++) m.smooth(q[0]![0], q[i]![0], q[i + 1]![0], q[0]![1], q[i]![1], q[i + 1]![1], hex, glow);
  });
  m.fin = PAINT; const tuck = halfAt(s, F + low); m.quad([base, -tuck, F + low], [base, tuck, F + low], [base, t.half, t.bottom], [base, -t.half, t.bottom], '#1b1d1f', [base + 1, 0, F]); m.quad([base, -tuck, F + low + .02], [base + L * .5, -tuck * .9, F + low + .02], [base + L * .5, tuck * .9, F + low + .02], [base, tuck, F + low + .02], '#1b1d1f', [base, 0, F + 1]);
  if (far) return;
  // the coupler, under the face
  m.block(base + L - .5, base + L - .06, -.2, .2, F + low + .02, F + low + .34, '#4a5054'); m.block(base + L - .12, base + L - .02, -.15, .15, F + low + .06, F + low + .3, '#8a9195');

  // --- inside: the wall of the driver's cab, or a saloon that runs on to the windows
  const Wi = t.half - t.wall, inn: V = [base + 3, 0, F + 1]; m.fin = INSIDE;
  if (I.end === 'cab') {
    const x = base + .02; m.quad([x, -Wi, F], [x, Wi, F], [x, Wi, t.ceil], [x, -Wi, t.ceil], I.wall, inn); m.quad([x - .012, -.38, F + .02], [x - .012, .38, F + .02], [x - .012, .38, t.head], [x - .012, -.38, t.head], '#d9dcdd', inn);
    for (const y of [-.38, .38]) m.block(x - .02, x, y - .012, y + .012, F, t.head, '#8d9396'); m.quad([x - .016, -.16, F + 1.2], [x - .016, .16, F + 1.2], [x - .016, .16, F + 1.66], [x - .016, -.16, F + 1.66], '#138a4e', inn); m.block(x - .05, x - .012, .24, .29, F + .92, F + 1.1, '#9aa0a3');
    for (const y of [-1.02, 1.02]) { m.block(x - .32, x, y - .34, y + .34, F, F + 1.05, '#d2d5d5'); m.block(x - .325, x - .32, y - .26, y + .26, F + .15, F + .9, '#c3c7c8'); } m.fin = PAINT; return;
  }
  const lim = Math.min(1.36, Wi - .06), from = .82, tip = at(0, .1, .1)[0]; m.quad([base, -Wi, F], [tip, -Wi * .7, F], [tip, Wi * .7, F], [base, Wi, F], I.floor, [base, 0, F - 1]);
  // the lining, cut by the same windows, and a dark edge round each of them
  const holes = paint.filter((p) => p.hex === null); cells((part, coat, P) => { if (coat && coat.hex === null) return; const q = part.map((r) => P(r)[0]), lid = section(s).ceil; for (let i = 1; i + 1 < q.length; i++) { const T = [q[0]!, q[i]!, q[i + 1]!].map((v): V => [v[0], v[1], Math.min(v[2], lid)]) as [V, V, V]; m.tri(T[0], T[1], T[2], coat && coat.hex !== null && holes.some((h) => near(h.at, coat.at)) ? '#25292c' : I.wall, [base + 4, 0, 14]); } }, .09, from);
  const crown = at(0, t.ceil - F, .1)[0]; m.quad([base, -Wi + .1, t.ceil - .004], [crown, -.7, t.ceil - .004], [crown, .7, t.ceil - .004], [base, Wi - .1, t.ceil - .004], I.ceiling, [base, 0, t.ceil + 1]); m.quad([base + .1, -.5, t.ceil - .012], [base + .22, -.5, t.ceil - .012], [base + .22, .5, t.ceil - .012], [base + .1, .5, t.ceil - .012], '#fffaf0', [base, 0, t.ceil + 1], .95);
  // cabinets on either side of the way out, a rail over one, and the emergency door between them
  for (const k of [-1, 1]) { const y0 = Math.min(k * .5, k * 1.5), y1 = Math.max(k * .5, k * 1.5), P = [.52, .75, .95, .985].map((u) => at(u, .6, .12)); m.quad([base + .12, k * .5, F], [base + .12, k * Wi, F], [base + .12, k * Wi, F + .84], [base + .12, k * .5, F + .84], I.wall, inn); m.quad([base + .12, k * .5, F], [P[0]![0], k * .5, F], [P[0]![0], k * .5, F + .84], [base + .12, k * .5, F + .84], I.wall, [base, k * 3, F]); m.quad([base + .108, k * .62, F + .16], [base + .108, k * (lim - .06), F + .16], [base + .108, k * (lim - .06), F + .76], [base + .108, k * .62, F + .76], '#d5d9d9', inn);
    const lid: V[] = [[base + .12, k * .5, F + .84], ...P.map((p): V => [p[0], k * Math.abs(p[1]), F + .84]), [base + .12, k * Wi, F + .84]]; for (let i = 1; i + 1 < lid.length; i++) m.tri(lid[0]!, lid[i]!, lid[i + 1]!, k > 0 ? I.wall : '#a3a8aa', [base, 0, F]);
    m.tube([[base + .16, k * (y1 - y0 > 0 ? .6 : .6), F + .84], [base + .16, k * .6, F + .98], [base + .16, k * lim, F + .98], [base + .16, k * lim, F + .84]], .014, I.pole, 5); }
  const X = at(0, .3, .16)[0], pane = (z0: number, z1: number, w: number, hex: string, lift = 0) => m.quad([X - lift, -w, F + z0], [X - lift, w, F + z0], [X - lift, w, F + z1], [X - lift, -w, F + z1], hex, inn);
  pane(0, .84, .5, '#e2e4e3'); pane(.03, .42, .46, '#1c1f21', .004); pane(.03, .06, .46, '#d9b92e', .006); pane(.56, .7, .3, '#12934f', .02);
  if (I.end === 'door') { const Z = at(0, 1.3, .16)[0]; m.quad([Z, -.2, F + 1.2], [Z, .2, F + 1.2], [Z, .2, F + 1.55], [Z, -.2, F + 1.55], '#12934f', inn); }
  m.fin = PAINT;
}
/** Does one shape lie close round another? */
const near = (hole: P2[], coat: P2[]) => { const box = (p: P2[]) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; const a = box(hole), b = box(coat); return b.every((v, i) => Math.abs(v - a[i]!) < .22); };

/** One car of a type, with a cab at the end or ends that `kind` names; or, `far`, only what shows of it from a distance. */
export function buildCar(s: Stock, kind: Kind, far = false, wire = false): Float32Array {
  const m = new Mesh(), len = kind === 'mid' ? s.length : s.endLength, half = len / 2;
  const ahead = kind === 'front' || kind === 'both', behind = kind === 'back' || kind === 'both', nl = s.look.face.length;
  const x0 = behind ? -half + nl : -half + GAP / 2, x1 = ahead ? half - nl : half - GAP / 2;
  if (far) plainSides(m, s, kind, x0, x1); else { sides(m, s, kind, x0, x1); interior(m, s, kind, x0, x1); }
  shell(m, s, x0, x1, far, wire);
  if (ahead) nose(m, s, x1, far); else if (far) joint(m, s, x1, half); else gangway(m, s, x1, half, 1);
  if (behind) {
    // Built facing forwards like the other, then turned end for end.
    const start = m.a.length; nose(m, s, -x0, far);
    for (let i = start; i < m.a.length; i += 12) { m.a[i] = -m.a[i]!; m.a[i + 1] = -m.a[i + 1]!; m.a[i + 4] = -m.a[i + 4]!; m.a[i + 5] = -m.a[i + 5]!; }
  } else if (far) joint(m, s, x0, -half); else gangway(m, s, x0, -half, -1);
  return new Float32Array(m.a);
}

/** Corners for the graphics card: 16 bytes each. Millimetres in x and y; in z, with part tag, finish and what gives the colour; the normal folded onto a square; colour and glow. */
export function pack(mesh: Float32Array, out: Uint32Array, at: number) {
  const mm = (v: number) => Math.round(v * 1000) & 0xffff, half = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 32767) & 0xffff, byte = (v: number) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255);
  for (let i = 0; i < mesh.length; i += 12, at += 4) {
    const g = mesh[i + 11]!, from = g === SEAT ? 1 : g === BYDOOR ? 2 : g === LAMP ? 3 : 0, [x, y, z] = [mesh[i + 4]!, mesh[i + 5]!, mesh[i + 6]!], l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / l, v = y / l;
    if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
    out[at] = mm(mesh[i]!) | mm(mesh[i + 1]!) << 16; out[at + 1] = mm(mesh[i + 2]!) | mesh[i + 3]! << 16 | mesh[i + 7]! << 19 | from << 21;
    out[at + 2] = half(u) | half(v) << 16; out[at + 3] = byte(mesh[i + 8]!) | byte(mesh[i + 9]!) << 8 | byte(mesh[i + 10]!) << 16 | Math.round((from === 3 ? 1 : from ? 0 : g) * 255) << 24;
  }
}
/** How the shaders read a corner and place it. `car` is the instance: where it stands and its yaw; first corner, how many, and how far its left and right
 * doors are open; share of the picture, pitch, and the two seat colours, below zero for the last car, whose lamps are red. */
export const CAR_WGSL = /* wgsl */`
struct CarInst { at: vec4f, shape: vec4f, extra: vec4f }
struct Corner { w: vec3f, n: vec3f, c: vec3f, glow: f32, fin: u32 }
fn hue(v: f32) -> vec3f { let k = u32(abs(v)); let c = vec3f(f32(k >> 16u), f32((k >> 8u) & 255u), f32(k & 255u)) / 255.0; return c * c; }
fn cornerOf(car: CarInst, vi: u32) -> Corner {
  let q = shapes[u32(car.shape.x) + vi]; var p = vec3f(f32(i32(q.x << 16u) >> 16u), f32(i32(q.x) >> 16u), f32(i32(q.y << 16u) >> 16u)) * 0.001;
  let tag = (q.y >> 16u) & 7u; let dl = car.shape.z; let dr = car.shape.w; p.x += select(select(select(select(0.0, -dr, tag == 4u), dr, tag == 3u), -dl, tag == 2u), dl, tag == 1u);
  let e = unpack2x16snorm(q.z); var n = vec3f(e, 1.0 - abs(e.x) - abs(e.y)); let t = max(-n.z, 0.0); n = normalize(vec3f(n.x + select(t, -t, n.x >= 0.0), n.y + select(t, -t, n.y >= 0.0), n.z));
  let raw = unpack4x8unorm(q.w); let kind = (q.y >> 21u) & 3u; var o: Corner; o.fin = (q.y >> 19u) & 3u; o.glow = raw.a; o.c = raw.rgb * raw.rgb;
  if (kind == 1u) { o.c *= hue(car.extra.z); } else if (kind == 2u) { o.c *= hue(car.extra.w); } else if (kind == 3u && car.extra.z < 0.0) { o.c = vec3f(1.0, 0.03, 0.015); o.glow = 0.7; }
  let cp = cos(car.extra.y); let sp = sin(car.extra.y); let cy = cos(car.at.w); let sy = sin(car.at.w); let r = vec3f(cp * p.x - sp * p.z, p.y, sp * p.x + cp * p.z); let m = vec3f(cp * n.x - sp * n.z, n.y, sp * n.x + cp * n.z);
  o.w = car.at.xyz + vec3f(cy * r.x - sy * r.y, sy * r.x + cy * r.y, r.z); o.n = vec3f(cy * m.x - sy * m.y, sy * m.x + cy * m.y, m.z); return o;
}
/** Is the eye in the aisle of this train, looking through its cars, and not outside? */
fn aboard(car: CarInst, eye: vec3f) -> bool { let d = eye - car.at.xyz; return abs(-sin(car.at.w) * d.x + cos(car.at.w) * d.y) < 1.5 + 0.0008 * dot(d.xy, d.xy) && d.z > 0.8 && d.z < 3.6 && dot(d.xy, d.xy) < 26000.0; }
`;

/** Every type in every kind that its trains have, one after another, keyed `${id}:${kind}`; `first` and `count` are in vertices, and those of its look from a
 * distance are in `far`. Trains under an overhead wire also have `${id}:wire`, a car with the pantograph. With `plain` there is only the look from a distance. */
export function buildShapes(plain = false): ShapeTable {
  const offsets = new Map<string, Shape>(), parts: Float32Array[] = [], made = new Map<string, Shape>(), ids = new Map<unknown, number>(); let total = 0, maxVerts = 0;
  const add = (mesh: Float32Array) => { const q = { first: total, count: mesh.length / 12 }; parts.push(mesh); total += q.count; maxVerts = Math.max(maxVerts, q.count); return q; };
  for (const s of Object.values(STOCK)) for (const kind of [...new Set(carLayout(s).map((c) => c.kind)), ...s.look.wire ? ['wire' as const] : []]) {
    const k = kind === 'wire' ? 'mid' : kind === 'back' ? 'front' : kind; if (!ids.has(s.look)) ids.set(s.look, ids.size);
    const key = [ids.get(s.look), s.length, s.endLength, s.width, s.height, kind === 'wire' ? kind : k].join(); let shape = made.get(key);
    if (!shape) { const far = add(buildCar(s, k, true)); made.set(key, shape = plain ? { ...far, far } : { ...add(buildCar(s, k, false, kind === 'wire')), far }); }
    offsets.set(`${s.id}:${kind}`, kind === 'back' ? { ...shape, turned: true } : shape);
  }
  const shapes = new Uint32Array(total * 4); let at = 0; for (const p of parts) { pack(p, shapes, at); at += p.length / 3; }
  return { shapes, offsets, maxVerts, totalVerts: total };
}
/** The two seat colours of each car of a train, as whole numbers 0xRRGGBB. */
export function seatColours(s: Stock): [number, number][] {
  const set = s.look.interior.seats, n = s.cars; return Array.from({ length: n }, (_, i) => { const q = set[(n === 6 ? Math.min(i, n - 1 - i) : i) % set.length]!; return [parseInt(q[0].slice(1), 16), parseInt(q[1].slice(1), 16)]; });
}

/** Where each car's middle sits along the train, back to front, with the whole train centred on zero. */
export function carLayout(s: Stock): { offset: number; kind: Kind }[] {
  const kinds: Kind[] = Array.from({ length: s.cars }, (_, i) => (s.cars === 1 ? 'both' : i === 0 ? 'back' : i === s.cars - 1 ? 'front' : 'mid'));
  const lengths = kinds.map((k) => (k === 'mid' ? s.length : s.endLength));
  let at = -lengths.reduce((a, b) => a + b, 0) / 2;
  return kinds.map((kind, i) => { const offset = at + lengths[i]! / 2; at += lengths[i]!; return { offset, kind }; });
}
