/** The kit of parts a station is made of, each written once in a frame of its own (u forward, v left, z up, metres) and placed by build.ts.
 * Triangles of position, normal, colour, atlas uv and way out (-1: none). Colour alpha: up to 1 cover, 2 lit, 3 and up a pattern (the shader's). */
import type { Pt } from './site.ts';

export const STRIDE = 13;
export type Col = [number, number, number, number];
export const hex = (h: string, a = 1): Col => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255, a];
const lamp = (h: string) => hex(h, 2);
export const PATTERNS = ['granite', 'terrazzo', 'tile', 'mosaic', 'perforated', 'slats', 'steel', 'timber', 'tactile'] as const;
export const pat = (h: string, p: (typeof PATTERNS)[number]) => hex(h, 3 + PATTERNS.indexOf(p));
export const C = {
  terrazzo: pat('#bcbab3', 'terrazzo'), dark: pat('#51565a', 'granite'), white: pat('#dddbd3', 'granite'), granite: pat('#a8a6a0', 'granite'), panel: hex('#c4c7c8'), joint: hex('#8f9394'), ceil: hex('#c9c9c5'), slab: hex('#8d8f8e'),
  steel: pat('#b4b9bc', 'steel'), steelDark: pat('#777d81', 'steel'), black: hex('#1c1e20'), frame: hex('#2b2a28'), glass: hex('#bcd8d4', .2), fin: hex('#76958a'), light: lamp('#fff6e2'), cove: hex('#e6e6e0'),
  red: hex('#c4303a'), green: lamp('#4fe08a'), yellow: lamp('#d9b53a'), track: hex('#3b3936'), rail: hex('#8c8580'), tunnel: hex('#25272a'), tactile: pat('#8f918d', 'tactile'), screen: lamp('#3e7fc4'), timber: pat('#9a7350', 'timber'), shop: lamp('#f3dcae'),
};
/** A surface from the words a station's facts use for it: "white metal slats" is slats, painted white. */
export function material(text: string, fallback: Col): Col {
  const t = text.toLowerCase(), shade = /white/.test(t) ? '#d9d9d4' : /black|dark gr/.test(t) ? '#4d5256' : /pale/.test(t) ? '#c4c5c1' : /grey|gray/.test(t) ? '#a5a7a5' : /beige|cream|sand/.test(t) ? '#c9bda4' : /red/.test(t) ? '#a8524a' : /blue/.test(t) ? '#6d8cab' : /green/.test(t) ? '#7f9c86' : null;
  const p = /slat|strip(?! light)|louvre/.test(t) ? 'slats' : /perforat/.test(t) ? 'perforated' : /mosaic/.test(t) ? 'mosaic' : /tile/.test(t) ? 'tile' : /terrazzo/.test(t) ? 'terrazzo' : /granite|stone/.test(t) ? 'granite' : /timber|wood/.test(t) ? 'timber' : /steel|aluminium|brushed/.test(t) ? 'steel' : null;
  const base = shade ? hex(shade) : p === 'timber' ? C.timber : fallback;
  return p ? [base[0], base[1], base[2], 3 + PATTERNS.indexOf(p)] : [base[0], base[1], base[2], fallback[3]];
}
export interface Sign { kind: 'exit' | 'way' | 'name' | 'art' | 'shop'; key: string; text: string[] }

export class Mesh {
  a: number[] = []; exit = -1;
  private o: Pt = [0, 0]; private c = 1; private s = 0;
  /** Put what follows in a frame: its origin and the heading of its u. */
  frame(o: Pt, h: number): this { this.o = o; this.c = Math.cos(h); this.s = Math.sin(h); return this; }
  private vert(p: number[], n: number[], c: Col, uv: number[]) {
    this.a.push(this.o[0] + p[0]! * this.c - p[1]! * this.s, this.o[1] + p[0]! * this.s + p[1]! * this.c, p[2]!, n[0]! * this.c - n[1]! * this.s, n[0]! * this.s + n[1]! * this.c, n[2]!, c[0], c[1], c[2], c[3], uv[0]!, uv[1]!, this.exit);
  }
  quad(p: number[][], n: number[], c: Col, uv: number[][] = [[-1, 0], [-1, 0], [-1, 0], [-1, 0]]) { for (const i of [0, 1, 2, 0, 2, 3]) this.vert(p[i]!, n, c, uv[i]!); }
  box(u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, c: Col) {
    this.quad([[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], [0, 0, 1], c); this.quad([[u0, v0, z0], [u1, v0, z0], [u1, v1, z0], [u0, v1, z0]], [0, 0, -1], c);
    this.quad([[u0, v0, z0], [u1, v0, z0], [u1, v0, z1], [u0, v0, z1]], [0, -1, 0], c); this.quad([[u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1]], [0, 1, 0], c);
    this.quad([[u0, v0, z0], [u0, v1, z0], [u0, v1, z1], [u0, v0, z1]], [-1, 0, 0], c); this.quad([[u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1]], [1, 0, 0], c);
  }
  flat(u0: number, u1: number, v0: number, v1: number, z: number, c: Col, up = 1) { this.quad([[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]], [0, 0, up], c); }
  /** A flat convex polygon. */
  fan(poly: Pt[], z: number, c: Col, up = 1) { for (let i = 1; i + 1 < poly.length; i++) for (const p of [poly[0]!, poly[i]!, poly[i + 1]!]) this.vert([p[0], p[1], z], [0, 0, up], c, [-1, 0]); }
  /** A ring, or a disc, lying flat. */
  ring(u: number, v: number, r0: number, r1: number, z: number, c: Col, up = 1) {
    for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI, b = (k + 1) / 48 * 2 * Math.PI, P = (r: number, q: number) => [u + Math.cos(q) * r, v + Math.sin(q) * r, z]; this.quad([P(r0, a), P(r1, a), P(r1, b), P(r0, b)], [0, 0, up], c); }
  }
}

/** A sign board facing both ways along u (or v), its words the right way round from each side. */
export function board(m: Mesh, signs: Sign[], s: Sign, u: number, v: number, z: number, w: number, h: number, alongU = true) {
  let i = signs.findIndex((q) => q.key === s.key); if (i < 0) i = signs.push(s) - 1;
  for (const f of [1, -1]) {
    // the reader looks against the normal, so their right is the normal turned a quarter anticlockwise
    const n = alongU ? [f, 0, 0] : [0, f, 0], rx = alongU ? 0 : -f, ry = alongU ? f : 0, ou = u + n[0]! * .03, ov = v + n[1]! * .03;
    m.quad([[ou - rx * w / 2, ov - ry * w / 2, z], [ou + rx * w / 2, ov + ry * w / 2, z], [ou + rx * w / 2, ov + ry * w / 2, z + h], [ou - rx * w / 2, ov - ry * w / 2, z + h]], n, [1, 1, 1, 2], [[0, 1], [1, 1], [1, 0], [0, 0]].map((q) => [q[0]!, i + q[1]!]));
  }
}

/** An eight-sided column in ribs of two metals; a square one clad in stone. */
export function column(m: Mesh, u: number, v: number, w: number, z: number, tall: number, ribbed: boolean, clad = C.granite) {
  if (!ribbed) { m.box(u - w / 2, u + w / 2, v - w / 2, v + w / 2, z, z + tall, clad); m.box(u - w / 2 - .02, u + w / 2 + .02, v - w / 2 - .02, v + w / 2 + .02, z, z + .15, C.steelDark); return; }
  const r = w / 2, z1 = z + tall;
  for (let q = z, i = 0; q < z1; q += .18, i++) for (let k = 0; k < 8; k++) {
    const a = (k + .5) / 4 * Math.PI, b = (k + 1.5) / 4 * Math.PI, R = i % 2 ? r : r - .04, P = (t: number, h: number) => [u + Math.cos(t) * R, v + Math.sin(t) * R, h];
    m.quad([P(a, q), P(b, q), P(b, Math.min(z1, q + .18)), P(a, Math.min(z1, q + .18))], [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], i % 2 ? C.steel : C.steelDark);
  }
}
/** A fare gate cabinet along u, flaps drawn back, lamps at each end. */
export function gate(m: Mesh, l: number, w: number, z: number, tall: number) {
  m.box(-l / 2, l / 2, -w / 2, w / 2, z, z + tall - .07, C.steel); m.box(-l / 2, l / 2, -w / 2, w / 2, z + tall - .07, z + tall, C.black);
  for (const s of [-1, 1]) { m.box(-.25, .25, s < 0 ? -w / 2 - .05 : w / 2, s < 0 ? -w / 2 : w / 2 + .05, z + .55, z + 1, C.red); m.box(s * (l / 2 - .08) - .05, s * (l / 2 - .08) + .05, -.08, .08, z + tall, z + tall + .03, C.green); }
}
/** Glass with a steel rail and posts, along u, seen from either side. */
export function balustrade(m: Mesh, g: Mesh, a: number, b: number, v: number, z: number) {
  g.quad([[a, v, z + .1], [b, v, z + .1], [b, v, z + 1.1], [a, v, z + 1.1]], [0, 1, 0], C.glass);
  m.box(a, b, v - .04, v + .04, z + 1.1, z + 1.18, C.steel);
  for (let t = a; t <= b; t += 1.5) m.box(t, t + .06, v - .03, v + .03, z, z + 1.1, C.steel);
}
/** A lift: a glazed shaft with its doors facing forward. */
export function lift(m: Mesh, g: Mesh, l: number, z: number, tall: number) {
  const r = l / 2;
  for (const [u, v] of [[-r, -r], [-r, r], [r, -r], [r, r]] as const) m.box(u - .06, u + .06, v - .06, v + .06, z, z + tall, C.steel);
  for (const s of [-1, 1]) g.box(-r, r, s * r - .02, s * r + .02, z + .1, z + tall, C.glass);
  g.box(-r - .02, -r + .02, -r, r, z + .1, z + tall, C.glass);
  for (const s of [-1, 1]) m.box(r - .04, r + .04, s < 0 ? -.75 : .02, s < 0 ? -.02 : .75, z, z + 2.2, C.steelDark);
  m.box(-r, r, -r, r, z + 2.3, z + 2.5, C.steel); m.box(r + .04, r + .06, .85, 1, z + 1, z + 1.3, C.green);
}
export function seat(m: Mesh, l: number, w: number, z: number) {
  for (const u of [-l / 2 + .1, 0, l / 2 - .2]) m.box(u, u + .1, -w / 2 + .1, w / 2 - .1, z, z + .4, C.steelDark);
  m.box(-l / 2, l / 2, -w / 2, w / 2, z + .4, z + .47, C.steel);
}
/** A passenger service counter, glazed above. */
export function booth(m: Mesh, g: Mesh, signs: Sign[], l: number, w: number, z: number, tall: number) {
  const u = l / 2, v = w / 2;
  m.box(-u, u, -v, v, z, z + 1.05, C.panel); g.box(-u, u, -v, v, z + 1.05, z + 2.5, C.glass); m.box(-u, u, -v, v, z + 2.5, z + tall, C.steel);
  for (let q = -u; q <= u; q += l / 4) m.box(q - .04, q + .04, -v - .02, -v + .04, z + 1.05, z + 2.5, C.steel);
  board(m, signs, { kind: 'way', key: 'service', text: ['', '', 'Passenger Service'] }, 0, -v - .05, z + 2.55, 2.8, .42, false);
}
export function machine(m: Mesh, l: number, w: number, z: number, tall: number) {
  m.box(-l / 2, l / 2, -w / 2, w / 2, z, z + tall, C.steelDark);
  for (const s of [-1, 1]) m.quad([[-l / 2 + .2, s * (w / 2 + .01), z + 1.1], [l / 2 - .2, s * (w / 2 + .01), z + 1.1], [l / 2 - .2, s * (w / 2 + .01), z + 1.7], [-l / 2 + .2, s * (w / 2 + .01), z + 1.7]], [0, s, 0], C.screen);
}
/** A stair or escalator climbing `rise` over `len` along u from the origin. Under an open sky (`deep` given) the steps are a slab; else solid to the floor. */
export function flight(m: Mesh, g: Mesh, len: number, w: number, z0: number, rise: number, esc: boolean, open = false) {
  const n = Math.ceil(rise / .2), du = len / n, h = (u: number) => z0 + rise * u / len;
  for (let i = 0; i < n; i++) {
    const u = du * i, top = z0 + rise * (i + .5) / n + .05;
    m.box(u, u + du, -w / 2, w / 2, open ? top - .7 : z0, top, esc ? C.steelDark : C.granite);
    // the edge of each step; the steps at each end of an escalator are marked yellow
    m.box(u, u + .05, -w / 2, w / 2, top, top + .006, esc && (i < 3 || i > n - 4) ? C.yellow : esc ? C.steel : C.dark);
  }
  for (const v of esc && w > 3.5 ? [-w / 2 + .08, 0, w / 2 - .08] : [-w / 2 + .08, w / 2 - .08]) {
    const P = (u: number, z: number) => [u, v, h(u) + z], n3 = [0, 1, 0];
    if (esc) { m.quad([P(0, 0), P(len, 0), P(len, .85), P(0, .85)], n3, C.steel); m.quad([P(0, .85), P(len, .85), P(len, .98), P(0, .98)], n3, C.black); }
    else { g.quad([P(0, .1), P(len, .1), P(len, .95), P(0, .95)], n3, C.glass); m.quad([P(0, .95), P(len, .95), P(len, 1.03), P(0, 1.03)], n3, C.steel); }
  }
}
/** A way down from the street, `len` along u up to its head at the street `g`: tiled walls, a soffit while under the ground, then parapets and a canopy with the station's name. */
export function entrance(m: Mesh, g: Mesh, signs: Sign[], sign: Sign, len: number, w: number, z0: number, street: number) {
  const steps = 24, top = street + .25, h = (u: number) => z0 + (street - z0) * u / len, v = w / 2, end = len + 2;
  for (let i = 0; i < steps; i++) {
    const a = len * i / steps, b = len * (i + 1) / steps, za = Math.min(top, h(a) + 3.6), zb = Math.min(top, h(b) + 3.6);
    for (const [s, f] of [[-v, 1], [v, -1]] as const) { m.quad([[a, s, h(a) - .7], [b, s, h(b) - .7], [b, s, zb], [a, s, za]], [0, f, 0], C.panel); m.quad([[a, s, h(a) + 2.4], [b, s, h(b) + 2.4], [b, s, h(b) + 2.44], [a, s, h(a) + 2.44]].map((p) => [p[0]!, p[1]! + f * .01, Math.min(top, p[2]!)]), [0, f, 0], C.joint); }
    if (zb < top) m.quad([[a, -v, za], [b, -v, zb], [b, v, zb], [a, v, za]], [0, 0, -1], C.ceil);
    else if (za < top) m.quad([[a, -v, za], [a, v, za], [a, v, top], [a, -v, top]], [-1, 0, 0], C.panel);
  }
  m.flat(len, end, -v, v, street, C.terrazzo);
  for (const [a, b] of [[-v - .3, -v], [v, v + .3]] as const) { m.box(0, end, a, b, street - .1, top, C.granite); g.box(0, end, (a + b) / 2, (a + b) / 2 + .03, top, street + 1.2, C.glass); }
  m.box(-.3, 0, -v - .3, v + .3, street - .1, street + 1.2, C.granite);
  for (let u = .2; u < end; u += 4) for (const s of [-v - .2, v + .2]) m.box(u, u + .14, s - .07, s + .07, street, street + 3.1, C.steel);
  m.box(-.2, end + .2, -v - .6, v + .6, street + 3.1, street + 3.3, C.steel);
  board(m, signs, sign, end, 0, street + 2.45, 3.4, .62);
}
/** A lit shop front along u on the line v, seen from side `f`. */
export function shop(m: Mesh, g: Mesh, signs: Sign[], name: string, a: number, b: number, v: number, f: number, z: number) {
  const q = (z0: number, z1: number, d: number, c: Col, into = m) => into.quad([[a + .1, v + f * d, z + z0], [b - .1, v + f * d, z + z0], [b - .1, v + f * d, z + z1], [a + .1, v + f * d, z + z1]], [0, f, 0], c);
  q(0, 2.6, .02, C.shop); q(.02, 2.6, .12, C.glass, g); q(2.6, 3.2, .03, C.frame);
  for (let u = a + .1; u <= b - .1; u += (b - a - .2) / 3) m.box(u - .03, u + .03, v + f * .1 - .03, v + f * .1 + .03, z, z + 2.6, C.frame);
  board(m, signs, { kind: 'shop', key: 'shop' + name, text: [name] }, (a + b) / 2, v + f * .12, z + 2.65, Math.min(3, b - a - .4), .5, false);
}
