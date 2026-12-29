/** Builds one car model per stock type and end kind, from the simple profiles in stock.ts. Pure TypeScript: no WebGPU or DOM here. */
import { STOCK, type Stock } from './stock.ts';

export type Kind = 'mid' | 'front' | 'back' | 'both';
export interface Shape { first: number; count: number }

const linCache = new Map<string, [number, number, number]>();
/** sRGB hex to linear colour, in the same approximation the scene shader uses (x*x). */
export function lin(hex: string): [number, number, number] {
  let c = linCache.get(hex);
  if (!c) { const n = parseInt(hex.slice(1), 16); c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => v * v) as [number, number, number]; linCache.set(hex, c); }
  return c;
}

class Mesh {
  v: number[] = [];
  private vert(p: [number, number, number], n: [number, number, number], c: [number, number, number], glow = 0) { this.v.push(p[0], p[1], p[2], 0, n[0], n[1], n[2], 0, c[0], c[1], c[2], glow); }
  /** A flat quad, its normal turned away from the car's middle. */
  quad(a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number], col: [number, number, number], glow = 0, centre: [number, number, number] = [0, 0, 1.7], force?: [number, number, number]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n: [number, number, number] = force ?? [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    const l = Math.hypot(...n) || 1; n = [n[0]! / l, n[1]! / l, n[2]! / l];
    if (!force) {
      const mx = (a[0] + b[0] + c[0] + d[0]) / 4 - centre[0], my = (a[1] + b[1] + c[1] + d[1]) / 4 - centre[1], mz = (a[2] + b[2] + c[2] + d[2]) / 4 - centre[2];
      if (n[0]! * mx + n[1]! * my + n[2]! * mz < 0) n = [-n[0]!, -n[1]!, -n[2]!];
    }
    for (const p of [a, b, c, a, c, d]) this.vert(p, n, col, glow);
  }
  /** An axis-aligned box in the car's frame. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: [number, number, number], glow = 0) {
    const P = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
    this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), col, glow);
    this.quad(P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1), col, glow);
    this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0), col, glow);
    this.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y0, z1), P(x0, y0, z1), col, glow);
    this.quad(P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1), col, glow);
    this.quad(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), col, glow);
  }
  done(): Float32Array { return new Float32Array(this.v); }
}

function widthAt(s: Stock, y: number): number {
  const P = s.profile; if (y <= P[0]![1]) return P[0]![0];
  for (let i = 1; i < P.length; i++) if (y <= P[i]![1]) { const a = P[i - 1]!, b = P[i]!, t = (y - a[1]) / ((b[1] - a[1]) || 1); return a[0] + (b[0] - a[0]) * t; }
  return P[P.length - 1]![0];
}
function bandAt(s: Stock, y: number): string {
  for (const b of s.bands) if (y < b[1]) return b[2];
  return s.bands[s.bands.length - 1]![2];
}

/** One car of a stock, built around its middle: x forward, y to the left, z up from the rail. */
export function buildCar(s: Stock, kind: Kind): { data: Float32Array; count: number } {
  const m = new Mesh(), half = s.carLen / 2, front = kind === 'front' || kind === 'both', back = kind === 'back' || kind === 'both';
  const bx0 = -half + (back ? s.nose : 0), bx1 = half - (front ? s.nose : 0);
  const yb = s.profile[0]![1], top = s.profile[s.profile.length - 1]![1], sideTop = s.sideTop;
  const roof = lin(s.roof), edge = lin(s.edge), dark = lin('#202326'), black = lin('#121417'), glass = lin('#172027'), under = lin('#2a2d30');
  const winCol = lin('#141b20');

  // Body sides, in livery bands and windows.
  const doors = s.doorPitch;
  const bays: [number, number][] = [];
  for (let i = 0; i < doors.length - 1; i++) bays.push([doors[i]! + s.doorW / 2, doors[i + 1]! - s.doorW / 2]);
  const endBays: [number, number][] = [];
  if (doors.length) {
    const a = bx0 + .35, b = doors[0]! - s.doorW / 2 - .25; if (b - a > .5) endBays.push([a, b]);
    const c = doors[doors.length - 1]! + s.doorW / 2 + .25, d = bx1 - .35; if (d - c > .5) endBays.push([c, d]);
  }
  const allBays = [...endBays, ...bays];
  for (const sgn of [1, -1]) {
    // body bands, from bottom to the roof shoulder
    const ys = [...new Set([yb, ...s.bands.flatMap((b) => [b[0], b[1]]).filter((y) => y > yb && y < sideTop), sideTop])].sort((a, b) => a - b);
    for (let i = 0; i < ys.length - 1; i++) {
      const y0 = ys[i]!, y1 = ys[i + 1]!, col = lin(bandAt(s, (y0 + y1) / 2));
      m.quad([bx0, sgn * widthAt(s, y0), y0], [bx1, sgn * widthAt(s, y0), y0], [bx1, sgn * widthAt(s, y1), y1], [bx0, sgn * widthAt(s, y1), y1], col, 0, [0, 0, 1.7], [0, sgn, 0]);
    }
    // windows in every bay
    for (const [a, b] of allBays) {
      const n = Math.max(1, Math.round((b - a) / 2.6)), gap = .28, w = (b - a - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) {
        const x0 = a + i * (w + gap), x1 = x0 + w, y0 = s.windows.y0, y1 = s.windows.y1;
        m.quad([x0, sgn * (widthAt(s, y0) + .012), y0], [x1, sgn * (widthAt(s, y0) + .012), y0], [x1, sgn * (widthAt(s, y1) + .012), y1], [x0, sgn * (widthAt(s, y1) + .012), y1], winCol, 0, [0, 0, 1.7], [0, sgn, 0]);
      }
    }
    // doors: panel, window, edge strips
    for (const d of doors) {
      const x0 = d - s.doorW / 2 + .04, x1 = d + s.doorW / 2 - .04, y0 = yb + .04, y1 = s.doorTop, col = edge;
      const wy0 = s.windows.y0, wy1 = s.windows.y1;
      m.quad([x0, sgn * (widthAt(s, y0) + .01), y0], [x1, sgn * (widthAt(s, y0) + .01), y0], [x1, sgn * (widthAt(s, wy0) + .01), wy0], [x0, sgn * (widthAt(s, wy0) + .01), wy0], col, 0, [0, 0, 1.7], [0, sgn, 0]);
      m.quad([x0, sgn * (widthAt(s, wy1) + .01), wy1], [x1, sgn * (widthAt(s, wy1) + .01), wy1], [x1, sgn * (widthAt(s, y1) + .01), y1], [x0, sgn * (widthAt(s, y1) + .01), y1], col, 0, [0, 0, 1.7], [0, sgn, 0]);
      m.quad([x0 + .12, sgn * (widthAt(s, wy0) + .014), wy0], [x1 - .12, sgn * (widthAt(s, wy0) + .014), wy0], [x1 - .12, sgn * (widthAt(s, wy1) + .014), wy1], [x0 + .12, sgn * (widthAt(s, wy1) + .014), wy1], winCol, 0, [0, 0, 1.7], [0, sgn, 0]);
      for (const x of [d - .015, d + .015]) m.quad([x - .04, sgn * (widthAt(s, 2) + .016), y0], [x + .04, sgn * (widthAt(s, 2) + .016), y0], [x + .04, sgn * (widthAt(s, 2) + .016), y1], [x - .04, sgn * (widthAt(s, 2) + .016), y1], black, 0, [0, 0, 1.7], [0, sgn, 0]);
    }
  }
  // Roof, following the top of the profile.
  const roofPts = s.profile.filter((p) => p[1] >= sideTop - .25);
  if (roofPts.length < 2) roofPts.push([0, top]);
  for (let i = 0; i < roofPts.length - 1; i++) {
    const a = roofPts[i]!, b = roofPts[i + 1]!;
    for (const sgn of [1, -1]) m.quad([bx0, sgn * a[0], a[1]], [bx1, sgn * a[0], a[1]], [bx1, sgn * b[0], b[1]], [bx0, sgn * b[0], b[1]], roof, 0, [0, 0, 1.7]);
  }
  // bottom, end walls, bogies, roof boxes
  m.quad([bx0, -widthAt(s, yb), yb], [bx1, -widthAt(s, yb), yb], [bx1, widthAt(s, yb), yb], [bx0, widthAt(s, yb), yb], under, 0, [0, 0, 1.7], [0, 0, -1]);
  if (!back) m.quad([bx0, -widthAt(s, yb), yb], [bx0, widthAt(s, yb), yb], [bx0, widthAt(s, sideTop), sideTop], [bx0, -widthAt(s, sideTop), sideTop], dark, 0, [0, 0, 1.7], [-1, 0, 0]);
  if (!front) m.quad([bx1, -widthAt(s, yb), yb], [bx1, widthAt(s, yb), yb], [bx1, widthAt(s, sideTop), sideTop], [bx1, -widthAt(s, sideTop), sideTop], dark, 0, [0, 0, 1.7], [1, 0, 0]);
  const bog = s.lrt ? half * .55 : 7.7;
  for (const x of [-bog, bog]) { m.box(x - 1.2, x + 1.2, -.72, .72, .28, .62, black); for (const y of [-.95, .95]) m.box(x - 1.45, x + 1.45, y - .12, y + .12, .3, .45, under); }
  const ac: [number, number][] = s.lrt ? [[0, 3.1]] : [[-5.6, 3.5], [5.6, 3.5]];
  for (const [x, w] of ac) m.box(x - w / 2, x + w / 2, -.78, .78, top - .12, top + .12, roof);
  // Noses: a short lofted shell from the body's end profile to a narrower, rounded tip.
  const nose = (dir: number) => {
    const N = 4, x0 = dir > 0 ? bx1 : bx0, len = s.nose, prof = s.profile;
    const rings: [number, [number, number][]][] = [];
    for (let k = 0; k <= N; k++) {
      const u = k / N, wf = 1 - (1 - s.noseW) * Math.pow(u, 1.7), hf = 1 - (1 - s.noseH) * Math.pow(u, 2.2), x = x0 + dir * len * u;
      const ring: [number, number][] = [];
      for (const p of prof) ring.push([p[0] * wf, yb + (p[1] - yb) * hf]);
      for (let i = prof.length - 2; i >= 0; i--) { const p = prof[i]!; ring.push([-p[0] * wf, yb + (p[1] - yb) * hf]); }
      rings.push([x, ring]);
    }
    for (let k = 0; k < N; k++) {
      const [xa, ra] = rings[k]!, [xb, rb] = rings[k + 1]!, R = prof.length;
      for (let i = 0; i < ra.length; i++) {
        const j = (i + 1) % ra.length, ya = (ra[i]![1] + ra[j]![1]) / 2, yb2 = (rb[i]![1] + rb[j]![1]) / 2, ymid = (ya + yb2) / 2;
        const col = Math.abs(prof[i % R]![0] - prof[(i + 1) % R]![0]) < .25 && ymid > top - .4 ? roof : lin(bandAt(s, ymid));
        const edgeTop = i === R - 1 || i === R;        // the two points at the crown of the ring
        m.quad([xa, ra[i]![0], ra[i]![1]], [xa, ra[j]![0], ra[j]![1]], [xb, rb[j]![0], rb[j]![1]], [xb, rb[i]![0], rb[i]![1]], edgeTop ? roof : col, 0, [xa, 0, 1.7]);
      }
    }
    // Front face, windscreen and lamps at the tip.
    const [xt, ring] = rings[N]!, cx = 0, cz = yb + (top - yb) * s.noseH * .55;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!, b = ring[(i + 1) % ring.length]!, ym = (a[1] + b[1]) / 2, col = lin(bandAt(s, ym));
      m.quad([xt, cx, cz], [xt, a[0], a[1]], [xt, b[0], b[1]], [xt, b[0], b[1]], col, 0, [0, 0, 1.7], [dir, 0, 0]);
    }
    const tipW = widthAt(s, 2.3) * s.noseW, gx = xt + dir * .025, gy0 = s.windows.y0 * s.noseH, gy1 = s.windows.y1 * s.noseH;
    m.quad([gx, -tipW * .72, gy0], [gx, tipW * .72, gy0], [gx, tipW * .72, gy1], [gx, -tipW * .72, gy1], glass, 0, [0, 0, 1.7], [dir, 0, 0]);
    for (const sgn of [-1, 1]) {
      const lx0 = sgn > 0 ? tipW * .42 : -tipW * .85, lx1 = sgn > 0 ? tipW * .85 : -tipW * .42, y0 = 1.05, y1 = 1.35;
      m.quad([gx, lx0, y0], [gx, lx1, y0], [gx, lx1, y1], [gx, lx0, y1], lin(dir > 0 ? s.head : s.tail), dir > 0 ? 2.4 : 1.4, [0, 0, 1.7], [dir, 0, 0]);
    }
  };
  if (front) nose(1);
  if (back) nose(-1);
  const data = m.done();
  return { data, count: data.length / 12 };
}

export interface ShapeTable { shapes: Float32Array; offsets: Map<string, Shape>; maxVerts: number; totalVerts: number }
/** Every stock and end kind, packed one after another. `first` is a vertex index into the storage buffer of vec4f triples. */
export function buildShapes(): ShapeTable {
  const chunks: Float32Array[] = [], offsets = new Map<string, Shape>(); let first = 0, maxVerts = 0;
  for (const id of Object.keys(STOCK)) for (const kind of ['mid', 'front', 'back', 'both'] as Kind[]) {
    const { data, count } = buildCar(STOCK[id]!, kind); chunks.push(data); offsets.set(id + ':' + kind, { first, count }); first += count; maxVerts = Math.max(maxVerts, count);
  }
  // pad to maxVerts so one instanced draw can take every shape; extra vertices collapse in the shader
  const shapes = new Float32Array(first * 12); let at = 0;
  for (const c of chunks) { shapes.set(c, at * 12); at += c.length / 12; }
  return { shapes, offsets, maxVerts, totalVerts: first };
}

/** Car layout from the back to the front: offset from the train's centre, and whether each end carries a nose. */
export function carLayout(s: Stock, n = s.cars): { offset: number; kind: Kind }[] {
  return Array.from({ length: n }, (_, i) => {
    const front = i === n - 1, back = i === 0;
    const kind: Kind = n === 1 ? (s.lrt ? 'both' : 'both') : s.lrt ? 'both' : front ? 'front' : back ? 'back' : 'mid';
    return { offset: (i - (n - 1) / 2) * s.module, kind };
  });
}
