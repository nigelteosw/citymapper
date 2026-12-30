/** Low-poly car meshes built from the figures in fleet.ts. Car frame: x forward, y left, z up from the rail top,
 * origin at the middle of the car. Unindexed triangles, 12 floats a vertex: position, 0, normal, 0, linear rgb, glow. */
import { STOCK, section, type Stock } from './fleet.ts';

export type Kind = 'mid' | 'front' | 'back' | 'both';
export interface Shape { first: number; count: number }
export interface ShapeTable { shapes: Float32Array; offsets: Map<string, Shape>; maxVerts: number; totalVerts: number }
export const KINDS: Kind[] = ['mid', 'front', 'back', 'both'];

/** sRGB hex to linear light, near enough, by squaring each channel. */
export function lin(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16), c = (v: number) => (v / 255) ** 2;
  return [c((n >> 16) & 255), c((n >> 8) & 255), c(n & 255)];
}

/** Space between neighbouring bodies; the published car length is over the couplers, so the gangway fills it. */
const GAP = .6;
type V = [number, number, number];

class Mesh {
  a: number[] = [];
  /** A flat triangle whose normal is turned to point away from `from`. */
  tri(p: V, q: V, r: V, hex: string, from: V, glow = 0) {
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return;
    const out = (p[0] + q[0] + r[0]) / 3 - from[0], side = (p[1] + q[1] + r[1]) / 3 - from[1], up = (p[2] + q[2] + r[2]) / 3 - from[2];
    const k = (nx * out + ny * side + nz * up < 0 ? -1 : 1) / l; nx *= k; ny *= k; nz *= k;
    const c = lin(hex);
    for (const v of [p, q, r]) this.a.push(v[0], v[1], v[2], 0, nx, ny, nz, 0, c[0], c[1], c[2], glow);
  }
  quad(p: V, q: V, r: V, s: V, hex: string, from: V, glow = 0) { this.tri(p, q, r, hex, from, glow); this.tri(p, r, s, hex, from, glow); }
  /** A box without its underside, which nothing looks up at. */
  box(x0: number, x1: number, half: number, z0: number, z1: number, hex: string) {
    const c: V = [(x0 + x1) / 2, 0, (z0 + z1) / 2];
    this.quad([x0, -half, z1], [x1, -half, z1], [x1, half, z1], [x0, half, z1], hex, c);
    for (const y of [-half, half]) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], hex, c);
    for (const x of [x0, x1]) this.quad([x, -half, z0], [x, half, z0], [x, half, z1], [x, -half, z1], hex, c);
  }
}

/** Sorted heights at which the paint on a side can change. */
function levels(s: Stock, extra: number[] = []): number[] {
  const t = section(s);
  const all = [t.bottom, t.shoulder, t.sill, t.head, ...extra, ...s.look.stripes.flatMap(([a, b]) => [t.floor + a, t.floor + b])];
  return [...new Set(all.map((z) => Math.round(Math.max(t.bottom, Math.min(t.shoulder, z)) * 1000) / 1000))].sort((a, b) => a - b);
}
const stripeAt = (s: Stock, z: number) => { const h = z - section(s).floor; return s.look.stripes.find(([a, b]) => h > a && h < b)?.[2]; };

/** The side walls from x0 to x1: windows and doors painted as rectangles, joined wherever neighbours share a colour. */
function sides(m: Mesh, s: Stock, x0: number, x1: number) {
  const t = section(s), l = s.look, pitch = (x1 - x0) / s.doors, doorW = s.family === 'metro' ? 1.45 : 1.3;
  const doors = Array.from({ length: s.doors }, (_, i) => x0 + (i + .5) * pitch);
  // Stretches of wall along the car: what sits between two neighbouring x positions.
  const cuts: { a: number; b: number; what: 'wall' | 'pane' | 'door' | 'leaf' }[] = [];
  let x = x0;
  const add = (b: number, what: 'wall' | 'pane' | 'door' | 'leaf') => { if (b > x + .01) { cuts.push({ a: x, b, what }); x = b; } };
  const pillar = l.windows === 'panes' ? .42 : 0;
  for (const d of doors) {
    add(d - doorW / 2 - pillar, 'pane'); add(d - doorW / 2, 'wall');
    add(d - doorW / 2 + .16, 'door'); add(d + doorW / 2 - .16, 'leaf'); add(d + doorW / 2, 'door');
    add(d + doorW / 2 + pillar, 'wall');
  }
  add(x1, 'pane');
  // The first and last stretch of each car stop short of the corner, so the ends read as solid.
  const first = cuts[0]!, last = cuts[cuts.length - 1]!;
  if (first.what === 'pane' && first.b - first.a > .5) { cuts.splice(0, 1, { a: first.a, b: first.a + .3, what: 'wall' }, { a: first.a + .3, b: first.b, what: 'pane' }); }
  if (last.what === 'pane' && last.b - last.a > .5) { cuts.splice(-1, 1, { a: last.a, b: last.b - .3, what: 'pane' }, { a: last.b - .3, b: last.b, what: 'wall' }); }
  const z = levels(s);
  const colour = (what: string, h: number) => {
    const window = h > t.sill && h < t.head, door = what === 'door' || what === 'leaf';
    if (window && (what === 'leaf' || what === 'pane' || (l.windows === 'ribbon' && what === 'wall'))) return l.glass;
    return stripeAt(s, h) ?? (door && h < t.head && h > t.floor ? l.door : l.body);
  };
  type Rect = { a: number; b: number; z0: number; z1: number; hex: string };
  const rects: Rect[] = [];
  for (let i = 0; i + 1 < z.length; i++) {
    const row: Rect[] = [];
    for (const c of cuts) {
      const hex = colour(c.what, (z[i]! + z[i + 1]!) / 2), prev = row[row.length - 1];
      if (prev && prev.hex === hex) prev.b = c.b; else row.push({ a: c.a, b: c.b, z0: z[i]!, z1: z[i + 1]!, hex });
    }
    for (const r of row) {
      const under = rects.find((q) => q.z1 === r.z0 && q.a === r.a && q.b === r.b && q.hex === r.hex);
      if (under) under.z1 = r.z1; else rects.push(r);
    }
  }
  const from: V = [(x0 + x1) / 2, 0, (t.bottom + t.shoulder) / 2];
  for (const y of [-t.half, t.half]) for (const r of rects) m.quad([r.a, y, r.z0], [r.b, y, r.z0], [r.b, y, r.z1], [r.a, y, r.z1], r.hex, from);
}

/** Roof, floor, equipment boxes and bogies (or the monorail's skirts) for the saloon from x0 to x1. */
function shell(m: Mesh, s: Stock, x0: number, x1: number) {
  const t = section(s), w = t.half, r = w - t.inset, from: V = [(x0 + x1) / 2, 0, (t.bottom + t.roof) / 2], roof = s.look.roof;
  for (const k of [-1, 1]) m.quad([x0, k * w, t.shoulder], [x1, k * w, t.shoulder], [x1, k * r, t.roof], [x0, k * r, t.roof], roof, from);
  m.quad([x0, -r, t.roof], [x1, -r, t.roof], [x1, r, t.roof], [x0, r, t.roof], roof, from);
  m.quad([x0, -w, t.bottom], [x1, -w, t.bottom], [x1, w, t.bottom], [x0, w, t.bottom], '#2a2d30', from);
  const L = x1 - x0, mid = from[0];
  m.box(mid - L * .3, mid + L * .3, r * .7, t.roof, t.top, '#9da3a6');
  if (s.family === 'mono') {
    for (const k of [-1, 1]) { const y = k * (w - .08); m.quad([x0 + .6, y, -.7], [x1 - .6, y, -.7], [x1 - .3, y, t.bottom], [x0 + .3, y, t.bottom], '#2c3766', [mid, 0, -.2]); }
  } else {
    const at = L * (s.family === 'metro' ? .33 : .26), half = (s.family === 'metro' ? 3.2 : 2) / 2;
    for (const k of [-1, 1]) m.box(mid + k * at - half, mid + k * at + half, w * .82, s.family === 'metro' ? .15 : .1, t.bottom, '#232628');
  }
}

/** A car end with no cab: a flat wall and the dark gangway that reaches to the coupling point. `k` is +1 ahead, -1 behind. */
function gangway(m: Mesh, s: Stock, x: number, tip: number, k: number) {
  const t = section(s), w = t.half, r = w - t.inset, from: V = [x - k, 0, 2];
  const ring: V[] = [[x, -w, t.bottom], [x, w, t.bottom], [x, w, t.shoulder], [x, r, t.roof], [x, -r, t.roof], [x, -w, t.shoulder]];
  for (let i = 1; i + 1 < ring.length; i++) m.tri(ring[0]!, ring[i]!, ring[i + 1]!, s.look.door, from);
  m.box(Math.min(x, tip), Math.max(x, tip), w * .55, t.floor, t.shoulder, '#3a3f43');
}

/** A driving end pointing +x, lofted from the body's own cross-section at x = base to a tip at x = base + length. */
function nose(m: Mesh, s: Stock, base: number, lamp: 'head' | 'tail') {
  const t = section(s), f = s.look.face, L = f.length, z = levels(s, [t.floor + f.maskFrom]);
  // Three stations: the body, a shoulder most of the way out, and the face. Height leans each one back in a straight line.
  const stations = [{ u: 0, w: 1, lean: 0, drop: 0 }, { u: .66, w: 1 - (1 - f.taper) * .35, lean: .4, drop: .3 }, { u: 1, w: f.taper, lean: 1, drop: 1 }];
  type St = typeof stations[number];
  const x = (st: St, h: number) => base + st.u * L - st.lean * f.rake * (h - t.bottom) / (t.roof - t.bottom);
  const side = (st: St, h: number, k: number): V => [x(st, h), k * t.half * st.w, h];
  const top = (st: St, k: number): V => { const h = t.roof - f.drop * st.drop; return [x(st, h), k * (t.half - t.inset) * st.w, h]; };
  const from: V = [base, 0, (t.bottom + t.roof) / 2];
  const dark = (h: number) => h > t.floor + f.maskFrom;
  // Runs of equal colour up the wall, so that the nose costs few triangles. The shoulder stays where the roof falls to it.
  const runs = (colour: (h: number) => string) => {
    const out: { z0: number; z1: number; hex: string }[] = [];
    for (let i = 0; i + 1 < z.length; i++) {
      const hex = colour((z[i]! + z[i + 1]!) / 2), prev = out[out.length - 1];
      if (prev && prev.hex === hex) prev.z1 = z[i + 1]!; else out.push({ z0: z[i]!, z1: z[i + 1]!, hex });
    }
    return out;
  };
  const flank = runs((h) => (h > t.sill && h < t.head ? s.look.glass : stripeAt(s, h) ?? s.look.body));
  for (const k of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const a = stations[i]!, b = stations[i + 1]!;
      for (const q of flank) m.quad(side(a, q.z0, k), side(b, q.z0, k), side(b, q.z1, k), side(a, q.z1, k), q.hex, from);
      m.quad(side(a, t.shoulder, k), side(b, t.shoulder, k), top(b, k), top(a, k), f.surround, from);
    }
  }
  for (let i = 0; i < 2; i++) {
    const a = stations[i]!, b = stations[i + 1]!;
    m.quad(top(a, -1), top(b, -1), top(b, 1), top(a, 1), f.surround, from);
    m.quad(side(a, t.bottom, -1), side(b, t.bottom, -1), side(b, t.bottom, 1), side(a, t.bottom, 1), f.chin, from);
  }
  // The face: the chin, then whatever stripes carry round below the glass, then dark glass framed by the surround.
  const tip = stations[2]!;
  const front = runs((h) => (h < t.floor ? (dark(h) ? f.black : f.chin) : dark(h) ? f.black : stripeAt(s, h) ?? f.surround));
  for (const q of front) {
    const at = (share: number, h: number): V => [x(tip, h), share * t.half * tip.w, h];
    const framed = q.hex === f.black, edges = framed ? [-1, -f.mask, f.mask, 1] : [-1, 1];
    for (let i = 0; i + 1 < edges.length; i++) m.quad(at(edges[i]!, q.z0), at(edges[i + 1]!, q.z0), at(edges[i + 1]!, q.z1), at(edges[i]!, q.z1), framed && i !== 1 ? f.surround : q.hex, from);
  }
  // Above the shoulder the glass carries on up to the roof edge.
  const crown = top(tip, 1);
  m.quad([x(tip, t.shoulder), -t.half * tip.w, t.shoulder], [x(tip, t.shoulder), t.half * tip.w, t.shoulder], crown, top(tip, -1), f.surround, from);
  m.quad([x(tip, t.head) + .02, -crown[1] * f.mask, t.head], [x(tip, t.head) + .02, crown[1] * f.mask, t.head], [x(tip, crown[2]) + .02, crown[1] * f.mask, crown[2] - .08], [x(tip, crown[2]) + .02, -crown[1] * f.mask, crown[2] - .08], f.black, from);
  // Lamps sit just proud of the face.
  const z0 = t.floor + .12, z1 = z0 + .2, hex = lamp === 'head' ? '#fff3d0' : '#ff2a1e';
  for (const k of [-1, 1]) {
    const a = k * t.half * tip.w * .52, b = k * t.half * tip.w * .84;
    m.quad([x(tip, z0) + .03, a, z0], [x(tip, z0) + .03, b, z0], [x(tip, z1) + .03, b, z1], [x(tip, z1) + .03, a, z1], hex, from, lamp === 'head' ? 1 : .7);
  }
}

/** One car of a type, with a cab at the end or ends that `kind` names. */
export function buildCar(s: Stock, kind: Kind): Float32Array {
  const m = new Mesh(), len = kind === 'mid' ? s.length : s.endLength, half = len / 2;
  const ahead = kind === 'front' || kind === 'both', behind = kind === 'back' || kind === 'both', nl = s.look.face.length;
  const x0 = behind ? -half + nl : -half + GAP / 2, x1 = ahead ? half - nl : half - GAP / 2;
  sides(m, s, x0, x1); shell(m, s, x0, x1);
  if (ahead) nose(m, s, x1, 'head'); else gangway(m, s, x1, half, 1);
  if (behind) {
    // Built facing forwards like the other, then turned end for end.
    const start = m.a.length; nose(m, s, -x0, 'tail');
    for (let i = start; i < m.a.length; i += 12) { m.a[i] = -m.a[i]!; m.a[i + 4] = -m.a[i + 4]!; }
  } else gangway(m, s, x0, -half, -1);
  return new Float32Array(m.a);
}

/** Every type in every kind, one after another, keyed `${id}:${kind}`; `first` and `count` are in vertices. */
export function buildShapes(): ShapeTable {
  const offsets = new Map<string, Shape>(), parts: Float32Array[] = [];
  let total = 0, maxVerts = 0;
  for (const s of Object.values(STOCK)) for (const kind of KINDS) {
    const mesh = buildCar(s, kind), count = mesh.length / 12;
    offsets.set(`${s.id}:${kind}`, { first: total, count }); parts.push(mesh); total += count; maxVerts = Math.max(maxVerts, count);
  }
  const shapes = new Float32Array(total * 12);
  let at = 0; for (const p of parts) { shapes.set(p, at); at += p.length; }
  return { shapes, offsets, maxVerts, totalVerts: total };
}

/** Where each car's middle sits along the train, back to front, with the whole train centred on zero. */
export function carLayout(s: Stock): { offset: number; kind: Kind }[] {
  const kinds: Kind[] = Array.from({ length: s.cars }, (_, i) => (s.cars === 1 ? 'both' : i === 0 ? 'back' : i === s.cars - 1 ? 'front' : 'mid'));
  const lengths = kinds.map((k) => (k === 'mid' ? s.length : s.endLength));
  let at = -lengths.reduce((a, b) => a + b, 0) / 2;
  return kinds.map((kind, i) => { const offset = at + lengths[i]! / 2; at += lengths[i]!; return { offset, kind }; });
}
