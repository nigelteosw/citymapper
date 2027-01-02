/** The shapes of street and park furniture, near and far, built from a few primitives. Metres; x is the way a thing faces, y its left, z up.
 * Every kind has a plain far shape of a few faces besides its near one, and all share one list of colours (COLOURS), so hundreds of them are a handful of draws. */
import { DECOR } from './street.ts';

export const COLOURS = Object.keys(DECOR.city.furniture.colours) as Colour[];
export type Colour = keyof typeof DECOR.city.furniture.colours;
/** Colours that change from one piece to the next: an awning, a slide, a stool. They stand after the fixed ones, and the shader picks from VARIED. */
export const VARIED = DECOR.city.furniture.varied; const MIXED = Object.keys(VARIED) as (keyof typeof VARIED)[]; type Paint = Colour | keyof typeof VARIED;
const tint = (c: Paint) => { const i = COLOURS.indexOf(c as Colour); return i >= 0 ? i : 64 + MIXED.indexOf(c as keyof typeof VARIED); };
type V = [number, number, number];

/** Corners as x, y, z and a word: normal in three signed bytes, then colour (bits 0 to 6) with bit 7 for what moves out with the piece's own width. */
export class Shape {
  readonly at: number[] = []; readonly tag: number[] = [];
  /** Any flat convex outline, counterclockwise as seen from outside. */
  face(p: V[], c: Paint, wide = false): this {
    const [a, b, q] = [p[0]!, p[1]!, p[2]!], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [q[0] - a[0], q[1] - a[1], q[2] - a[2]];
    const n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!], l = Math.hypot(...n) || 1, s = n.map((e) => Math.round(e / l * 127) & 255);
    const tag = (s[0]! | s[1]! << 8 | s[2]! << 16 | (tint(c) | (wide ? 128 : 0)) << 24) >>> 0; for (let i = 1; i + 1 < p.length; i++) for (const e of [a, p[i]!, p[i + 1]!]) { this.at.push(...e); this.tag.push(tag); } return this;
  }
  /** A box round (x, y) from z0 to z1, `l` along x and `w` across, turned by `a`. Its underside is left out unless it hangs. */
  box(x: number, y: number, z0: number, z1: number, l: number, w: number, c: Paint, o: { a?: number; under?: boolean; wide?: boolean; lid?: Paint } = {}): this {
    const k = Math.cos(o.a ?? 0), s = Math.sin(o.a ?? 0), at = (i: number, j: number, z: number): V => [x + i * l / 2 * k - j * w / 2 * s, y + i * l / 2 * s + j * w / 2 * k, z];
    const ring: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; ring.forEach(([i, j], n) => { const [p, q] = ring[(n + 1) % 4]!; this.face([at(i, j, z0), at(p, q, z0), at(p, q, z1), at(i, j, z1)], c, o.wide); });
    this.face(ring.map(([i, j]) => at(i, j, z1)), o.lid ?? c, o.wide); if (o.under) this.face([...ring].reverse().map(([i, j]) => at(i, j, z0)), c, o.wide); return this;
  }
  /** A post, drum, cone or round table: `n` sides, radius r0 at the foot and r1 at the top. */
  drum(x: number, y: number, z0: number, z1: number, r0: number, r1: number, n: number, c: Paint, o: { lid?: Paint | false; under?: boolean; turn?: number } = {}): this {
    const ring = (r: number, z: number): V[] => Array.from({ length: n }, (_, i) => { const a = (i + (o.turn ?? .5)) / n * 2 * Math.PI; return [x + r * Math.cos(a), y + r * Math.sin(a), z]; }), a = ring(r0, z0), b = ring(r1, z1);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (r1 > .01) this.face(r0 > .01 ? [a[i]!, a[j]!, b[j]!, b[i]!] : [a[i]!, b[j]!, b[i]!], c); else this.face([a[i]!, a[j]!, b[i]!], c); }
    if (o.lid !== false && r1 > .01) this.face(b, o.lid ?? c); if (o.under) this.face([...a].reverse(), c); return this;
  }
  /** A bar from a to b, square in section. */
  bar(a: V, b: V, r: number, c: Paint, n = 4, wide = false): this {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, t = d.map((e) => e / l) as V, h: V = Math.abs(t[2]) > .9 ? [1, 0, 0] : [0, 0, 1];
    let u: V = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]]; const m = Math.hypot(...u); u = u.map((e) => e / m) as V; const w: V = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]];
    const at = (p: V, i: number): V => { const q = (i + .5) / n * 2 * Math.PI, e = Math.cos(q) * r, f = Math.sin(q) * r; return [p[0] + u[0] * e - w[0] * f, p[1] + u[1] * e - w[1] * f, p[2] + u[2] * e - w[2] * f]; };
    for (let i = 0; i < n; i++) this.face([at(a, i), at(a, i + 1), at(b, i + 1), at(b, i)], c, wide); return this;
  }
  /** A roof whose outline `ring` lies at z and that rises to a point or a ridge at `top`. */
  hip(ring: [number, number][], z: number, top: [number, number][], rise: number, c: Paint, under: Paint): this {
    const n = ring.length, near = (i: number) => { const [x, y] = ring[i]!; let k = 0; top.forEach(([a, b], j) => { if (Math.hypot(a - x, b - y) < Math.hypot(top[k]![0] - x, top[k]![1] - y) - 1e-6) k = j; }); return k; };
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = ring[i]!, b = ring[j]!, p = near(i), q = near(j); this.face(p === q ? [[...a, z], [...b, z], [...top[p]!, z + rise]] : [[...a, z], [...b, z], [...top[q]!, z + rise], [...top[p]!, z + rise]], c); }
    return this.face([...ring].reverse().map(([x, y]) => [x, y, z] as V), under);
  }
}
const turn = (n: number, r: number, off = 0): [number, number][] => Array.from({ length: n }, (_, i) => [r * Math.cos((i + off) / n * 2 * Math.PI), r * Math.sin((i + off) / n * 2 * Math.PI)]);
const S = () => new Shape();
/** All of a shape as the shader reads it: four words a corner. */
export function packed(s: Shape): Uint32Array { const n = s.tag.length, f = new Float32Array(n * 4), u = new Uint32Array(f.buffer); for (let i = 0; i < n; i++) { f.set(s.at.slice(i * 3, i * 3 + 3), i * 4); u[i * 4 + 3] = s.tag[i]!; } return u; }

const stools = (s: Shape, n: number, r: number, c: Paint, sides = 6) => { for (const [x, y] of turn(n, r, .5)) s.drum(x, y, 0, .44, .1, .15, sides, c); return s; };
const posts = (s: Shape, at: [number, number][], h: number, r: number, c: Paint, n = 6) => { for (const [x, y] of at) s.drum(x, y, 0, h, r, r, n, c, { lid: false }); return s; };
const rect = (l: number, w: number): [number, number][] => [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]];

/** A flat disc or other regular outline that faces along x, as road signs do; `way` -1 for its back. */
const plate = (s: Shape, x: number, z: number, r: number, n: number, c: Paint, off = 0, way = 1) => { const p = turn(n, r, off).map(([a, b]): V => [x, a, z + b]); return s.face(way > 0 ? p : p.reverse(), c); };
/** Figures as on a speed limit, out of up to seven bars each, read from along x. */
const BARS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f], BAR = [[0, 1, .5, .13], [.42, .5, .13, .55], [.42, -.5, .13, .55], [0, -1, .5, .13], [-.42, -.5, .13, .55], [-.42, .5, .13, .55], [0, 0, .5, .13]] as const;
const figures = (s: Shape, text: string, x: number, z: number, size: number, c: Paint) => { [...text].forEach((d, i) => { const y = (i - (text.length - 1) / 2) * size * 1.35; BAR.forEach(([a, b, l, h], k) => { if (BARS[+d]! >> k & 1) s.face([[x, y + (a - l) * size, z + (b - h) * size], [x, y + (a + l) * size, z + (b - h) * size], [x, y + (a + l) * size, z + (b + h) * size], [x, y + (a - l) * size, z + (b + h) * size]], c); }); }); return s; };
/** A round sign on a post, of two rings of colour and a grey back. */
const sign = (rim: Paint, field: Paint, n = 16) => plate(plate(plate(S().drum(0, 0, 0, 2.62, .035, .035, 6, 'steel'), .05, 2.3, .33, n, rim), .056, 2.3, .262, n, field), .045, 2.3, .33, n, 'steel', 0, -1);
const limit = (text: string): Thing => ({ foot: [.06, .3], tall: 2.6, seen: 240, near: () => figures(sign('signred', 'signwhite'), text, .062, 2.3, .105, 'ink'), far: () => plate(plate(plate(S().drum(0, 0, 0, 2.3, .04, .04, 3, 'steel', { lid: false }), .05, 2.3, .33, 8, 'signred', .5), .056, 2.3, .25, 8, 'signwhite', .5), .045, 2.3, .33, 8, 'steel', .5, -1) });
/** Leaves: a lump of `n` sides in three rings, no two corners quite alike, in two greens. */
const lump = (s: Shape, x: number, y: number, r: number, h: number, n: number, seed: number, a: Paint, b: Paint) => {
  const rough = (i: number, k: number) => .86 + .28 * (Math.sin((i % n) * 12.9 + k * 78.2 + seed * 37.7) * 43758.5 % 1 + 1) % .28 / .28 * 1, ring = (k: number, q: number, z: number) => Array.from({ length: n }, (_, i): V => { const w = (i + k * .5) / n * 2 * Math.PI, e = q * r * rough(i, k); return [x + e * Math.cos(w), y + e * Math.sin(w), z * h * (.94 + .1 * rough(i + 3, k))]; });
  const R = [ring(0, .8, .02), ring(1, 1, .45), ring(2, .62, .86)], top: V = [x, y, h]; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = (i + k) % 2 ? a : b, A = R[k]!, B = R[k + 1]!; s.face([A[i]!, A[j]!, B[i]!], c).face([A[j]!, B[j]!, B[i]!], (i * 7 + k) % 3 ? c : a); }
  for (let i = 0; i < n; i++) s.face([R[2]![i]!, R[2]![(i + 1) % n]!, top], i % 2 ? b : a); return s;
};
/** A clipped hedge, 2 m of it and drawn out to length: `cut` is its outline across, from one foot over the top to the other. */
const hedge = (cut: [number, number][], stops: number[], ends: boolean) => {
  const s = S(), at = (k: number, i: number): V => { const [x, z] = cut[i]!, w = 1 + .07 * Math.sin(k * 5.1 + i * 2.3); return [x * w, stops[k]!, z * (i && i < cut.length - 1 ? 1 + .05 * Math.sin(k * 3.7 + i) : 1)]; };
  for (let k = 0; k + 1 < stops.length; k++) for (let i = 0; i + 1 < cut.length; i++) s.face([at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)], (k * 2 + i) % 3 ? 'hedge' : 'bush', true);
  if (ends) { s.face(cut.map((_, i) => at(0, i)).reverse(), 'hedge', true).face(cut.map((_, i) => at(stops.length - 1, i)), 'hedge', true); } return s;
};

/** What one kind of thing is: near and far shapes, the radius and length of its shadow on the ground, and from how far off it is seen at all. */
export interface Thing { near: () => Shape; far: () => Shape; foot: [number, number]; tall: number; seen: number }

export const THINGS = {
  /** Green railing between pavement and road: a 2 m length, drawn out to the gap it fills. */
  rail: { foot: [.1, 2], tall: 1, seen: 260,
    near: () => { const s = S(); for (const y of [-1, 1]) s.bar([0, y, 0], [0, y, 1.02], .035, 'railing', 4, true); for (const z of [.18, .95]) s.bar([0, -1, z], [0, 1, z], .028, 'railing', 4, true); for (let i = 0; i < 9; i++) s.bar([0, -.8 + i * .2, .18], [0, -.8 + i * .2, .95], .012, 'railing', 3); return s; },
    far: () => S().face([[0, -1, .9], [0, 1, .9], [0, 1, 1.02], [0, -1, 1.02]], 'railing', true).face([[0, 1, .9], [0, -1, .9], [0, -1, 1.02], [0, 1, 1.02]], 'railing', true).face([[0, -1, .1], [0, 1, .1], [0, 1, .2], [0, -1, .2]], 'railing', true).face([[0, 1, .1], [0, -1, .1], [0, -1, .2], [0, 1, .2]], 'railing', true) },
  /** Road pricing gantry: two posts and a beam over the lanes, drawn out to the width of the road, with its readers and a lit panel. */
  toll: { foot: [.5, 1], tall: 6.5, seen: 1100,
    near: () => { const s = S(); for (const y of [-1, 1]) s.box(0, y, 0, 6.6, .42, .42, 'steel', { wide: true }).box(0, y, 0, .7, .8, .8, 'concrete', { wide: true }); s.box(0, 0, 5.7, 6.5, .5, 2, 'silver', { under: true, wide: true }).box(-.28, 0, 5.95, 6.25, .03, 2, 'blue', { wide: true }); for (const y of [-.9, 0, .9]) s.box(-.45, y, 5.35, 5.7, .5, .3, 'dark', { under: true }); return s.box(-.36, 0, 6.5, 7.35, .12, 1.7, 'dark', { under: true }).box(-.43, 0, 6.72, 6.84, .02, 1.3, 'amber').box(-.43, 0, 6.98, 7.1, .02, .9, 'amber'); },
    far: () => S().box(0, -1, 0, 6.5, .4, .4, 'steel', { wide: true }).box(0, 1, 0, 6.5, .4, .4, 'steel', { wide: true }).box(0, 0, 5.7, 6.5, .5, 2, 'silver', { under: true, wide: true }) },
  /** Taxi stand: a roof on posts at the kerb, a bench, a rail that keeps the queue, and its sign. */
  taxi: { foot: [1.1, 3.4], tall: 2.7, seen: 420,
    near: () => { const s = posts(S(), [[-.7, -2.7], [-.7, 0], [-.7, 2.7]], 2.6, .05, 'steel'); s.box(0, 0, 2.6, 2.72, 2.2, 6.4, 'roof', { under: true }).box(1.05, 0, 2.5, 2.78, .06, 6.4, 'yellow', { under: true }).box(-.45, -1.35, .42, .48, .38, 2.2, 'wood', { under: true }); for (const y of [-2.2, -.5]) s.box(-.45, y, 0, .42, .3, .06, 'steel');
      for (const z of [.5, 1]) s.bar([.55, .4, z], [.55, 2.9, z], .025, 'steel'); for (const y of [.4, 1.65, 2.9]) s.bar([.55, y, 0], [.55, y, 1], .025, 'steel'); return s.drum(.8, -3.6, 0, 2.9, .04, .04, 6, 'steel').box(.8, -3.6, 2.25, 2.95, .05, .62, 'yellow', { under: true }).box(.8, -3.6, 2.42, 2.6, .07, .44, 'dark').box(.8, -3.6, 2.6, 2.7, .07, .2, 'dark'); },
    far: () => S().box(0, 0, 2.58, 2.76, 2.2, 6.4, 'roof', { under: true }).box(-.7, -2.7, 0, 2.6, .1, .1, 'steel').box(-.7, 2.7, 0, 2.6, .1, .1, 'steel').box(.8, -3.6, 0, 2.9, .06, .3, 'yellow') },
  /** Pillar box, white over red, without anyone's mark on it. */
  post: { foot: [.35, .35], tall: 1.4, seen: 160,
    near: () => S().box(0, 0, 0, .12, .5, .5, 'concrete').box(0, 0, .12, 1.05, .46, .46, 'white').box(0, 0, 1.05, 1.36, .5, .5, 'red').box(.256, 0, 1.17, 1.22, .01, .34, 'dark').box(.236, 0, .5, .85, .01, .28, 'silver'),
    far: () => S().box(0, 0, 0, 1.05, .46, .46, 'white').box(0, 0, 1.05, 1.36, .5, .5, 'red') },
  /** Kopi table: a round top on a foot, with plastic stools round it, and cups on some. */
  table: { foot: [1.1, 1.1], tall: .76, seen: 190,
    near: () => stools(S().drum(0, 0, 0, .04, .28, .24, 8, 'dark').drum(0, 0, .04, .7, .04, .04, 6, 'steel', { lid: false }).drum(0, 0, .7, .745, .45, .45, 12, 'top', { under: true }), 4, .78, 'stool').drum(.14, .12, .745, .83, .035, .045, 6, 'white', { lid: 'kopi' }).drum(-.16, -.05, .745, .83, .035, .045, 6, 'white', { lid: 'kopi' }).drum(.02, -.2, .745, .76, .1, .11, 8, 'white'),
    far: () => stools(S().drum(0, 0, .68, .745, .45, .45, 6, 'top').drum(0, 0, 0, .68, .05, .05, 3, 'dark', { lid: false }), 4, .78, 'stool', 3) },
  /** Food stall: a counter under a lit signboard, with a hood, pots and a menu of plain dishes. */
  stall: { foot: [1.3, 1.5], tall: 2.7, seen: 260,
    near: () => { const s = S().box(-.9, 0, 0, 2.75, .08, 2.7, 'tile').box(0, -1.35, 0, 2.75, 1.9, .07, 'tile').box(0, 1.35, 0, 2.75, 1.9, .07, 'tile').box(.72, 0, 0, .95, .5, 2.6, 'silver', { lid: 'top' }).box(.7, .1, .95, 1.4, .36, 1.7, 'glass').box(.9, 0, 2.05, 2.62, .14, 2.7, 'board', { under: true }).box(.98, 0, 2.2, 2.46, .02, 1.5, 'white').box(0, 0, 2.7, 2.78, 2, 2.8, 'roof', { under: true });
      for (const [y, c] of [[-.45, 'sauce'], [0, 'kopi'], [.45, 'sauce']] as const) s.drum(.7, y, .95, 1.12, .13, .15, 8, 'silver', { lid: c }); for (let i = 0; i < 4; i++) s.box(-.85, -.9 + i * .6, 1.5, 1.95, .02, .42, i % 2 ? 'sauce' : 'yellow'); return s; },
    far: () => S().box(0, 0, 0, 2.75, 1.9, 2.7, 'tile', { lid: 'roof' }).box(.97, 0, 2.05, 2.62, .05, 2.7, 'board').box(.96, 0, .95, 2.05, .04, 2.5, 'dark') },
  /** Market umbrella over a table outside. */
  brolly: { foot: [1.4, 1.4], tall: 2.6, seen: 260,
    near: () => S().drum(0, 0, 0, .1, .3, .3, 8, 'concrete').drum(0, 0, .1, 2.35, .03, .03, 6, 'steel', { lid: false }).hip(turn(8, 1.4, .5), 2.12, [[0, 0]], .5, 'awning', 'awning'),
    far: () => S().drum(0, 0, 0, 2.2, .04, .04, 3, 'steel', { lid: false }).hip(turn(6, 1.4, .5), 2.12, [[0, 0]], .5, 'awning', 'awning') },

  /** Park bench of slats, with a back. */
  bench: { foot: [.35, .95], tall: .85, seen: 170,
    near: () => { const s = S(); for (const y of [-.7, .7]) s.box(0, y, 0, .4, .42, .07, 'dark').bar([-.2, y, .4], [-.3, y, .86], .03, 'dark'); for (const x of [-.14, .02, .18]) s.box(x, 0, .4, .445, .13, 1.8, 'wood', { under: true }); for (const z of [.55, .74]) s.box(-.25 - (z - .55) * .22, 0, z, z + .12, .035, 1.8, 'wood', { under: true }); return s; },
    far: () => S().box(0, 0, .3, .45, .48, 1.8, 'wood', { under: true }).box(-.27, 0, .5, .86, .05, 1.8, 'wood', { under: true }) },
  /** Stone table with four stools, as under the flats and the trees. */
  chess: { foot: [1.1, 1.1], tall: .75, seen: 170,
    near: () => { const s = S().drum(0, 0, 0, .66, .17, .14, 8, 'concrete', { lid: false }).drum(0, 0, .66, .75, .5, .5, 12, 'concrete', { under: true }); for (let i = 0; i < 16; i++) { const x = (i % 4 - 1.5) * .11, y = ((i >> 2) - 1.5) * .11; if ((i + (i >> 2)) % 2) s.face([[x - .055, y - .055, .752], [x + .055, y - .055, .752], [x + .055, y + .055, .752], [x - .055, y + .055, .752]], 'dark'); } for (const [x, y] of turn(4, .88)) s.drum(x, y, 0, .43, .15, .19, 8, 'concrete'); return s; },
    far: () => { const s = S().drum(0, 0, 0, .75, .3, .5, 6, 'concrete'); for (const [x, y] of turn(4, .88)) s.drum(x, y, 0, .43, .17, .17, 4, 'concrete'); return s; } },
  /** Round shelter on six posts. */
  hut: { foot: [2.6, 2.6], tall: 3.4, seen: 620,
    near: () => { const s = posts(S().drum(0, 0, 0, .12, 2.7, 2.7, 12, 'paving'), turn(6, 2.1, .5), 2.5, .08, 'timber'); s.hip(turn(6, 2.9, .5), 2.5, [[0, 0]], 1.25, 'rooftile', 'timber').drum(0, 0, 3.66, 3.95, .12, .03, 6, 'dark'); for (let i = 0; i < 6; i++) if (i !== 2 && i !== 5) { const [a, b] = [turn(6, 1.85, .5)[i]!, turn(6, 1.85, .5)[(i + 1) % 6]!]; s.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .42, .5, .4, 1.6, 'wood', { a: (i + 1) / 6 * 2 * Math.PI, under: true }); } return s; },
    far: () => posts(S(), turn(6, 2.1, .5), 2.5, .09, 'timber', 3).hip(turn(6, 2.9, .5), 2.5, [[0, 0]], 1.25, 'rooftile', 'timber') },
  /** Long shelter with a ridge, tables inside. */
  pavilion: { foot: [3.9, 2.7], tall: 3.9, seen: 620,
    near: () => { const s = posts(S().box(0, 0, 0, .12, 8, 5.6, 'paving'), [[-3.5, -2.3], [0, -2.3], [3.5, -2.3], [-3.5, 2.3], [0, 2.3], [3.5, 2.3]], 2.7, .1, 'white'); s.hip(rect(9, 6.6), 2.7, [[-2.3, 0], [2.3, 0]], 1.4, 'rooftile', 'timber'); for (const x of [-1.9, 1.9]) { s.box(x, 0, .72, .8, 1.9, .8, 'wood', { under: true }).box(x, 0, 0, .72, .9, .12, 'concrete'); for (const y of [-.75, .75]) s.box(x, y, .4, .46, 1.9, .32, 'wood', { under: true }).box(x, y, 0, .4, .9, .1, 'concrete'); } return s; },
    far: () => posts(S(), [[-3.5, -2.3], [3.5, -2.3], [-3.5, 2.3], [3.5, 2.3]], 2.7, .11, 'white', 3).hip(rect(9, 6.6), 2.7, [[-2.3, 0], [2.3, 0]], 1.4, 'rooftile', 'timber') },
  /** Barbecue pit: a brick box with a grill, and a slab to work on. */
  pit: { foot: [.7, 1.1], tall: .95, seen: 170,
    near: () => S().box(0, -.35, 0, .8, .8, 1.1, 'brick').box(0, -.35, .8, .84, .62, .9, 'ash', { lid: 'ash' }).box(-.44, -.35, 0, 1.15, .1, 1.1, 'brick').box(0, .65, .74, .82, .8, .8, 'concrete', { under: true }).box(0, .65, 0, .74, .5, .12, 'brick').bar([-.3, -.8, .87], [-.3, .1, .87], .01, 'dark').bar([0, -.8, .87], [0, .1, .87], .01, 'dark').bar([.3, -.8, .87], [.3, .1, .87], .01, 'dark'),
    far: () => S().box(0, -.35, 0, .84, .8, 1.1, 'brick', { lid: 'ash' }).box(0, .65, .5, .82, .8, .8, 'concrete') },
  bin: { foot: [.3, .3], tall: 1, seen: 130,
    near: () => S().drum(0, 0, 0, .86, .24, .27, 10, 'railing').drum(0, 0, .86, .98, .28, .22, 10, 'dark').box(.25, 0, .6, .75, .06, .26, 'dark'),
    far: () => S().drum(0, 0, 0, .95, .25, .26, 5, 'railing') },
  /** Board at a park's gate: a map in greens, without words that could be read. */
  board: { foot: [.15, .8], tall: 1.9, seen: 190,
    near: () => S().box(0, -.62, 0, 1.95, .09, .09, 'timber').box(0, .62, 0, 1.95, .09, .09, 'timber').box(0, 0, .8, 1.8, .06, 1.2, 'board', { under: true }).box(.035, 0, .9, 1.7, .01, 1.08, 'cream').box(.045, -.1, 1, 1.5, .008, .7, 'lawn').box(.05, .2, 1.05, 1.2, .008, .3, 'water').box(.05, 0, 1.56, 1.64, .008, .8, 'dark'),
    far: () => S().box(0, 0, .8, 1.8, .07, 1.25, 'board', { under: true }).box(.04, 0, .9, 1.7, .01, 1.08, 'cream').box(0, -.62, 0, .8, .08, .08, 'timber').box(0, .62, 0, .8, .08, .08, 'timber') },
  /** Play tower: two decks under roofs, a slide, a ladder and a net. */
  tower: { foot: [2.6, 1.6], tall: 3.9, seen: 420,
    near: () => { const s = S(); for (const [x, h, c] of [[-1.1, 1.3, 'play'], [1, 1.7, 'play2']] as const) { posts(s, [[x - .6, -.6], [x + .6, -.6], [x + .6, .6], [x - .6, .6]], h + 1.5, .05, c); s.box(x, 0, h - .08, h, 1.3, 1.3, 'deck', { under: true }).hip(rect(1.7, 1.7).map(([a, b]) => [a + x, b]), h + 1.5, [[x, 0]], .7, c === 'play' ? 'play2' : 'play', 'cream'); for (const y of [-.62, .62]) s.box(x, y, h + .05, h + .65, 1.15, .04, 'play3', { under: true }); }
      s.bar([-.5, 0, 1.3], [.4, 0, 1.7], .3, 'deck', 4); const run: [number, number][] = [[1.6, 1.7], [2.3, 1.25], [3, .65], [3.5, .32], [4, .26]]; for (let i = 0; i + 1 < run.length; i++) { const [a, z] = run[i]!, [b, w] = run[i + 1]!; s.face([[a, -.28, z], [b, -.28, w], [b, .28, w], [a, .28, z]], 'play3').face([[a, .28, z], [b, .28, w], [b, -.28, w], [a, -.28, z]], 'play3'); for (const y of [-.28, .28]) s.bar([a, y, z + .1], [b, y, w + .1], .06, 'play3'); }
      for (let i = 0; i < 4; i++) s.bar([-2.1 + i * .1, -.35, .25 + i * .3], [-2.1 + i * .1, .35, .25 + i * .3], .03, 'steel'); for (const y of [-.35, .35]) s.bar([-2.2, y, 0], [-1.7, y, 1.4], .03, 'steel'); return s; },
    far: () => { const s = S(); for (const [x, h, c, d] of [[-1.1, 1.3, 'play', 'play2'], [1, 1.7, 'play2', 'play']] as const) posts(s, [[x - .6, -.6], [x + .6, -.6], [x + .6, .6], [x - .6, .6]], h + 1.5, .06, c, 3).box(x, 0, h, h + .6, 1.2, 1.2, 'play3', { under: true }).hip(rect(1.7, 1.7).map(([a, b]) => [a + x, b]), h + 1.5, [[x, 0]], .7, d, 'cream'); return s.face([[1.6, -.3, 1.7], [3.6, -.3, .3], [3.6, .3, .3], [1.6, .3, 1.7]], 'play3').face([[1.6, .3, 1.7], [3.6, .3, .3], [3.6, -.3, .3], [1.6, -.3, 1.7]], 'play3'); } },
  swing: { foot: [.9, 1.9], tall: 2.3, seen: 300,
    near: () => { const s = S().bar([0, -1.8, 2.2], [0, 1.8, 2.2], .05, 'play', 6); for (const y of [-1.8, 1.8]) for (const x of [-.8, .8]) s.bar([x, y, 0], [0, y, 2.2], .045, 'play', 5); for (const y of [-.8, .8]) { s.box(.1, y, .45, .5, .18, .45, 'dark', { under: true }); for (const e of [-.2, .2]) s.bar([.1, y + e, .5], [0, y + e, 2.2], .01, 'steel', 3); } return s; },
    far: () => { const s = S().bar([0, -1.8, 2.2], [0, 1.8, 2.2], .06, 'play', 3); for (const y of [-1.8, 1.8]) for (const x of [-.8, .8]) s.bar([x, y, 0], [0, y, 2.2], .05, 'play', 3); return s; } },
  seesaw: { foot: [1.5, .4], tall: .9, seen: 190,
    near: () => S().bar([-1.5, 0, .35], [1.5, 0, .75], .06, 'play3', 4).drum(0, 0, 0, .5, .18, .08, 6, 'play').box(-1.3, 0, .42, .48, .32, .26, 'play2').box(1.3, 0, .76, .82, .32, .26, 'play2').bar([-1, -.18, .75], [-1, .18, .75], .02, 'steel').bar([1, -.18, 1.02], [1, .18, 1.02], .02, 'steel').bar([-1, 0, .42], [-1, 0, .75], .02, 'steel').bar([1, 0, .7], [1, 0, 1.02], .02, 'steel'),
    far: () => S().bar([-1.5, 0, .35], [1.5, 0, .75], .08, 'play3', 3).drum(0, 0, 0, .5, .18, .08, 4, 'play') },
  dome: { foot: [1.7, 1.7], tall: 1.6, seen: 260,
    near: () => { const s = S(), ring = [[1.7, .02], [1.45, .85], [.8, 1.45], [0, 1.65]] as const; for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) { const a = i / 8 * 2 * Math.PI, b = (i + 1) / 8 * 2 * Math.PI, [r, z] = ring[k]!, [q, w] = ring[k + 1]!; s.bar([r * Math.cos(a), r * Math.sin(a), z], [q * Math.cos(a), q * Math.sin(a), w], .025, 'play2', 4); if (k) s.bar([r * Math.cos(a), r * Math.sin(a), z], [r * Math.cos(b), r * Math.sin(b), z], .022, 'play', 3); } return s; },
    far: () => { const s = S(); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI, x = Math.cos(a), y = Math.sin(a); s.bar([1.7 * x, 1.7 * y, 0], [.9 * x, .9 * y, 1.4], .04, 'play2', 3).bar([.9 * x, .9 * y, 1.4], [-.9 * x, -.9 * y, 1.4], .04, 'play', 3).bar([-.9 * x, -.9 * y, 1.4], [-1.7 * x, -1.7 * y, 0], .04, 'play2', 3); } return s; } },
  /** Springy animal, in the plainest of outlines. */
  rider: { foot: [.45, .25], tall: .9, seen: 130,
    near: () => S().drum(0, 0, 0, .35, .1, .07, 8, 'dark').box(0, 0, .35, .62, .8, .22, 'play', { under: true }).box(.38, 0, .55, .95, .2, .18, 'play', { under: true }).box(-.12, 0, .62, .67, .3, .3, 'play2').bar([.3, -.22, .8], [.3, .22, .8], .018, 'steel'),
    far: () => S().box(0, 0, .2, .62, .8, .22, 'play').box(.38, 0, .55, .95, .2, .18, 'play') },
  /** Fitness corner: pull-up bars of two heights. */
  bars: { foot: [.3, 1.9], tall: 2.3, seen: 230,
    near: () => { const s = S(); for (const [y, h] of [[-1.9, 1.9], [0, 2.3], [1.9, 2.3]] as const) s.drum(0, y, 0, h + .05, .05, .05, 8, 'fit'); return s.bar([0, -1.9, 1.85], [0, 0, 1.85], .022, 'steel', 6).bar([0, 0, 2.25], [0, 1.9, 2.25], .022, 'steel', 6); },
    far: () => { const s = S(); for (const [y, h] of [[-1.9, 1.9], [0, 2.3], [1.9, 2.3]] as const) s.drum(0, y, 0, h, .06, .06, 3, 'fit'); return s.bar([0, -1.9, 1.85], [0, 0, 1.85], .03, 'steel', 3).bar([0, 0, 2.25], [0, 1.9, 2.25], .03, 'steel', 3); } },
  /** Fitness corner: the walker with swinging treads and two grips. */
  strider: { foot: [.6, .5], tall: 1.6, seen: 170,
    near: () => S().box(0, 0, 0, .05, 1, .6, 'dark').drum(0, 0, .05, 1.25, .06, .06, 8, 'fit').bar([0, -.28, 1.2], [0, .28, 1.2], .035, 'fit', 6).bar([0, -.24, 1.2], [.28, -.24, .28], .025, 'steel').bar([0, .24, 1.2], [-.28, .24, .28], .025, 'steel').box(.3, -.24, .22, .28, .36, .15, 'yellow', { under: true }).box(-.3, .24, .22, .28, .36, .15, 'yellow', { under: true }).bar([.22, -.18, 1.45], [.22, .18, 1.45], .02, 'steel').bar([0, 0, 1.2], [.22, 0, 1.45], .025, 'fit'),
    far: () => S().drum(0, 0, 0, 1.25, .07, .07, 3, 'fit').box(0, 0, .2, .3, .9, .55, 'dark').bar([0, 0, 1.2], [.22, 0, 1.45], .04, 'fit', 3) },
  /** Fitness corner: a sloping bench for sit-ups. */
  incline: { foot: [.9, .35], tall: .8, seen: 130,
    near: () => S().face([[-.9, -.22, .35], [.8, -.22, .72], [.8, .22, .72], [-.9, .22, .35]], 'blue').face([[-.9, .22, .3], [.8, .22, .67], [.8, -.22, .67], [-.9, -.22, .3]], 'dark').bar([-.8, 0, 0], [-.8, 0, .33], .05, 'fit').bar([.7, 0, 0], [.7, 0, .67], .05, 'fit').bar([.92, -.25, .9], [.92, .25, .9], .035, 'dark', 6).bar([.8, 0, .7], [.92, 0, .9], .025, 'fit'),
    far: () => S().face([[-.9, -.22, .35], [.8, -.22, .72], [.8, .22, .72], [-.9, .22, .35]], 'blue').bar([-.8, 0, 0], [-.8, 0, .33], .06, 'fit', 3).bar([.7, 0, 0], [.7, 0, .67], .06, 'fit', 3) },
  /** Stand for five bicycles, some of them there. */
  cycles: { foot: [.9, 1.5], tall: 1, seen: 190,
    near: () => { const s = S(); for (let i = 0; i < 5; i++) { const y = -1.3 + i * .65; s.bar([-.3, y, 0], [-.3, y, .8], .025, 'steel').bar([-.3, y, .8], [.3, y, .8], .025, 'steel').bar([.3, y, .8], [.3, y, 0], .025, 'steel'); } for (const [y, c] of [[-1.14, 'play'], [.16, 'play2'], [.81, 'dark']] as const) { for (const x of [-.52, .52]) for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * Math.PI, b = (k + 1) / 8 * 2 * Math.PI; s.bar([x + .32 * Math.cos(a), y, .34 + .32 * Math.sin(a)], [x + .32 * Math.cos(b), y, .34 + .32 * Math.sin(b)], .018, 'dark', 3); } s.bar([-.52, y, .34], [-.15, y, .78], .018, c, 3).bar([-.15, y, .78], [.4, y, .78], .018, c, 3).bar([.4, y, .78], [0, y, .32], .018, c, 3).bar([0, y, .32], [-.15, y, .78], .018, c, 3).bar([-.52, y, .34], [0, y, .32], .015, c, 3).bar([.52, y, .34], [.38, y, .98], .018, c, 3).bar([.38, y - .24, .98], [.38, y + .24, .98], .015, 'dark', 3).box(-.17, y, .86, .91, .24, .12, 'dark'); } return s; },
    far: () => { const s = S(); for (const y of [-1.3, 0, 1.3]) s.box(0, y, .1, .8, .9, .05, 'steel'); return s; } },
  /** Drinking fountain at a path. */
  tap: { foot: [.25, .25], tall: .95, seen: 110, near: () => S().drum(0, 0, 0, .8, .14, .17, 8, 'tile').drum(0, 0, .8, .92, .18, .26, 10, 'silver', { lid: 'water' }).bar([-.14, 0, .92], [-.05, 0, 1.06], .014, 'steel'), far: () => S().drum(0, 0, 0, .92, .15, .2, 4, 'tile') },
  /** Round bed of flowers in a low wall. */
  bed: { foot: [1.2, 1.2], tall: .7, seen: 300,
    near: () => { const s = S().drum(0, 0, 0, .42, 1.15, 1.15, 12, 'concrete', { lid: 'soil' }); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = .17 * Math.sqrt(i) * 1.45; s.drum(r * Math.cos(a), r * Math.sin(a), .4, .66 + (i % 3) * .05, .17, .1, 5, i % 2 ? 'leaf' : 'bloom'); } return s; },
    far: () => S().drum(0, 0, 0, .42, 1.15, 1.15, 7, 'concrete').drum(0, 0, .42, .68, .95, .6, 6, 'bloom') },
  /** Fountain in a round basin. */
  fountain: { foot: [3.1, 3.1], tall: 2.4, seen: 500,
    near: () => { const s = S().drum(0, 0, 0, .5, 3, 3, 20, 'concrete', { lid: 'water' }).drum(0, 0, .5, 1.1, .35, .25, 10, 'concrete').drum(0, 0, 1.1, 1.3, .3, .95, 14, 'concrete', { lid: 'water' }).drum(0, 0, 1.3, 2.4, .1, .02, 6, 'spray'); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * Math.PI, c = Math.cos(a), d = Math.sin(a); s.bar([2.3 * c, 2.3 * d, .5], [1.7 * c, 1.7 * d, 1.4], .035, 'spray', 3).bar([1.7 * c, 1.7 * d, 1.4], [1.15 * c, 1.15 * d, .9], .035, 'spray', 3); } return s; },
    far: () => S().drum(0, 0, 0, .5, 3, 3, 8, 'concrete', { lid: 'water' }).drum(0, 0, .5, 1.3, .3, .8, 6, 'concrete').drum(0, 0, 1.3, 2.4, .12, .03, 3, 'spray') },
  /** A low hoop rail along a boardwalk or a pond: 2 m, drawn out to length. */
  hoop: { foot: [.1, 2], tall: 1.1, seen: 260,
    near: () => { const s = S(); for (const y of [-1, 1]) s.box(0, y, 0, 1.1, .09, .09, 'timber', { wide: true }); for (const z of [.4, .72, 1.05]) s.box(0, 0, z, z + .07, .05, 2, 'timber', { under: true, wide: true }); return s; },
    far: () => S().box(0, 0, 1, 1.1, .05, 2, 'timber', { under: true, wide: true }).box(0, 0, .5, .58, .05, 2, 'timber', { under: true, wide: true }) },

  /** Crash rail between carriageways and along slopes: a folded steel beam on posts, 2 m of it and drawn out to length. */
  guard: { foot: [.15, 1], tall: .8, seen: 420,
    near: () => { const s = S(); for (const y of [-.9, .9]) s.box(0, y, 0, .74, .1, .08, 'steel'); for (const d of [1, -1]) s.box(d * .1, 0, .46, .58, .07, 2, 'silver', { under: true, wide: true }).box(d * .1, 0, .64, .76, .07, 2, 'silver', { under: true, wide: true }).box(d * .075, 0, .56, .66, .03, 2, 'steel', { wide: true }); return s; },
    far: () => S().box(0, 0, .46, .76, .2, 2, 'silver', { under: true, wide: true }) },
  /** Concrete crash barrier, 2 m of it: broad at the foot, narrow at the top. */
  barrier: { foot: [.3, 1], tall: .85, seen: 420,
    near: () => { const s = S(), cut = [[-.3, 0], [-.3, .08], [-.17, .3], [-.1, .85], [.1, .85], [.17, .3], [.3, .08], [.3, 0]] as const; for (let i = 0; i + 1 < cut.length; i++) { const [a, z] = cut[i]!, [b, w] = cut[i + 1]!; s.face([[a, -1, z], [b, -1, w], [b, 1, w], [a, 1, z]], 'concrete', true); } for (const y of [-1, 1]) { const p = cut.map(([x, z]): V => [x, y, z]); s.face(y < 0 ? p.reverse() : p, 'concrete', true); } return s; },
    far: () => S().box(0, 0, 0, .85, .34, 2, 'concrete', { wide: true }) },
  /** Railing down the middle of a town road, so that nobody runs across: pale posts and bars, 2 m of it. */
  fence: { foot: [.1, 1], tall: 1.15, seen: 300,
    near: () => { const s = S().box(0, 0, 0, .16, .3, 2, 'concrete', { wide: true }); for (const y of [-1, 1]) s.box(0, y, .16, 1.18, .07, .07, 'white', { wide: true }); for (const z of [.3, 1.1]) s.box(0, 0, z, z + .05, .04, 2, 'white', { under: true, wide: true }); for (let i = 0; i < 9; i++) s.bar([0, -.8 + i * .2, .33], [0, -.8 + i * .2, 1.1], .012, 'white', 3); return s; },
    far: () => S().box(0, 0, 0, .16, .3, 2, 'concrete', { wide: true }).box(0, 0, 1.06, 1.16, .05, 2, 'white', { under: true, wide: true }).box(0, 0, .3, .38, .04, 2, 'white', { under: true, wide: true }) },
  /** Clipped hedge, 2 m of it. */
  hedge: { foot: [.4, 1], tall: .85, seen: 260, near: () => hedge([[-.34, 0], [-.42, .4], [-.33, .76], [-.1, .88], [.14, .87], [.34, .74], [.42, .36], [.34, 0]], [-1, -.72, -.3, .06, .41, .74, 1], true), far: () => hedge([[-.4, 0], [-.34, .84], [.34, .84], [.4, 0]], [-1, 1], true) },
  /** Shrubs grown together, waist high. */
  shrub: { foot: [.8, .8], tall: 1, seen: 220, near: () => lump(lump(lump(S(), 0, .1, .62, 1.05, 7, 1, 'bush', 'hedge'), .5, -.45, .48, .72, 6, 2, 'hedge', 'bush'), -.5, -.3, .5, .8, 6, 3, 'bush', 'leaf'), far: () => lump(S(), 0, -.1, .85, .95, 5, 4, 'bush', 'hedge') },
  /** The same in flower, as bougainvillea and ixora are along the roads. */
  flowers: { foot: [.7, .7], tall: .9, seen: 220,
    near: () => { const s = lump(lump(S(), 0, 0, .6, .84, 7, 5, 'hedge', 'bush'), .45, .4, .42, .6, 6, 6, 'bush', 'hedge'); for (let i = 0; i < 20; i++) { const b = i % 3 === 2, a = i * 2.4, q = Math.sqrt((i + .5) / 20), r = q * (b ? .36 : .52), z = b ? .6 - .26 * q * q : .84 - .42 * q * q; s.drum(r * Math.cos(a) + (b ? .45 : 0), r * Math.sin(a) + (b ? .4 : 0), z - .05, z + .05, .085, .03, 4, 'bloom', { lid: 'bloom' }); } return s; },
    far: () => { const s = lump(S(), .1, .1, .74, .8, 5, 7, 'hedge', 'bush'); for (const [x, y, z] of [[.05, .1, .68], [.45, .3, .5], [-.3, -.1, .52], [.1, -.35, .5]] as const) s.drum(x, y, z, z + .14, .2, .06, 3, 'bloom', { lid: 'bloom' }); return s; } },
  /** Broad low leaves by a path: ferns and the like, ankle to knee high. */
  ferns: { foot: [.9, .9], tall: .5, seen: 170, near: () => { const s = S(); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .62 + .22 * (i % 3), x = Math.cos(a), y = Math.sin(a), h = .3 + .16 * (i % 4), w = .12; for (const d of [1, -1]) s.face(d > 0 ? [[x * .08 - y * w * .4, y * .08 + x * w * .4, .04], [x * .08 + y * w * .4, y * .08 - x * w * .4, .04], [x * r * .6 + y * w, y * r * .6 - x * w, h], [x * r * .6 - y * w, y * r * .6 + x * w, h]] : [[x * r * .6 - y * w, y * r * .6 + x * w, h], [x * r * .6 + y * w, y * r * .6 - x * w, h], [x * .08 + y * w * .4, y * .08 - x * w * .4, .04], [x * .08 - y * w * .4, y * .08 + x * w * .4, .04]], i % 2 ? 'leaf' : 'bush').face(d > 0 ? [[x * r * .6 - y * w, y * r * .6 + x * w, h], [x * r * .6 + y * w, y * r * .6 - x * w, h], [x * r, y * r, h * .6]] : [[x * r, y * r, h * .6], [x * r * .6 + y * w, y * r * .6 - x * w, h], [x * r * .6 - y * w, y * r * .6 + x * w, h]], i % 2 ? 'leaf' : 'bush'); } return s; }, far: () => lump(S(), 0, 0, .8, .42, 5, 8, 'leaf', 'bush') },

  /** Keep left: a white arrow on blue, low on a yellow and black post at the nose of a divider. */
  keep: { foot: [.12, .25], tall: 1.5, seen: 240,
    near: () => { const s = S().box(0, 0, 0, .12, .4, .5, 'concrete'); for (let i = 0; i < 4; i++) s.drum(0, 0, .12 + i * .2, .32 + i * .2, .07, .07, 8, i % 2 ? 'ink' : 'yellow', { lid: false }); plate(plate(plate(s, .08, 1.2, .3, 16, 'signwhite'), .086, 1.2, .275, 16, 'signblue'), .07, 1.2, .3, 16, 'steel', 0, -1);
      const arrow: [number, number][] = [[.13, .17], [.17, .13], [-.05, -.09], [.04, -.17], [-.16, -.16], [-.17, .04], [-.09, -.05]]; const at = (k: number): V => [.092, arrow[k]![0], 1.2 + arrow[k]![1]]; return s.face([at(6), at(2), at(1), at(0)], 'signwhite').face([at(5), at(4), at(3)], 'signwhite'); },
    far: () => plate(plate(S().drum(0, 0, 0, 1, .08, .08, 4, 'yellow', { lid: false }), .08, 1.2, .3, 8, 'signblue', .5), .07, 1.2, .3, 8, 'steel', .5, -1) },
  limit40: limit('40'), limit50: limit('50'), limit60: limit('60'), limit70: limit('70'), limit80: limit('80'), limit90: limit('90'),
  /** No entry: a white bar on red, where a one-way road comes out. */
  noentry: { foot: [.06, .3], tall: 2.6, seen: 240, near: () => sign('signwhite', 'signred', 18).box(.062, 0, 2.25, 2.35, .008, .4, 'signwhite'), far: () => plate(plate(S().drum(0, 0, 0, 2.3, .04, .04, 3, 'steel', { lid: false }), .05, 2.3, .33, 8, 'signred', .5), .045, 2.3, .33, 8, 'steel', .5, -1).box(.06, 0, 2.24, 2.36, .01, .4, 'signwhite') },
  /** Give way, where a side road meets a bigger one without lights. */
  giveway: { foot: [.06, .3], tall: 2.6, seen: 220, near: () => plate(plate(plate(S().drum(0, 0, 0, 2.5, .035, .035, 6, 'steel'), .05, 2.3, .42, 3, 'signred', -.25), .056, 2.3, .26, 3, 'signwhite', -.25), .045, 2.3, .42, 3, 'steel', -.25, -1), far: () => plate(plate(S().drum(0, 0, 0, 2.3, .04, .04, 3, 'steel', { lid: false }), .05, 2.3, .42, 3, 'signred', -.25), .045, 2.3, .42, 3, 'steel', -.25, -1) },
  /** Car park ahead: a white P on blue. */
  parking: { foot: [.06, .35], tall: 2.7, seen: 260, near: () => { const s = S().drum(0, 0, 0, 2.7, .035, .035, 6, 'steel').box(.03, 0, 2.05, 2.7, .03, .62, 'signblue', { under: true }); for (const [y0, y1, z0, z1] of [[-.16, -.06, 2.14, 2.6], [-.06, .12, 2.51, 2.6], [-.06, .12, 2.31, 2.4], [.1, .19, 2.34, 2.57]] as const) s.face([[.05, y0, z0], [.05, y1, z0], [.05, y1, z1], [.05, y0, z1]], 'signwhite'); return s; }, far: () => S().drum(0, 0, 0, 2.1, .04, .04, 3, 'steel', { lid: false }).box(.03, 0, 2.05, 2.7, .03, .62, 'signblue', { under: true }) },
  /** Beacon at a zebra crossing: a banded post with an amber globe. */
  beacon: { foot: [.12, .12], tall: 2.9, seen: 300, near: () => { const s = S(); for (let i = 0; i < 6; i++) s.drum(0, 0, i * .42, (i + 1) * .42, .05, .05, 8, i % 2 ? 'signwhite' : 'ink', { lid: false }); return s.drum(0, 0, 2.52, 2.62, .05, .14, 10, 'amber').drum(0, 0, 2.62, 2.76, .14, .14, 10, 'amber').drum(0, 0, 2.76, 2.88, .14, .05, 10, 'amber'); }, far: () => S().drum(0, 0, 0, 2.52, .05, .05, 3, 'signwhite', { lid: false }).drum(0, 0, 2.52, 2.86, .13, .13, 5, 'amber') },
  /** Switch box for power or lights, at the back of the pavement. */
  cabinet: { foot: [.3, .6], tall: 1.3, seen: 190, near: () => S().box(0, 0, 0, .14, .5, 1.15, 'concrete').box(0, 0, .14, 1.28, .42, 1.06, 'silver', { lid: 'steel' }).box(.215, 0, .2, 1.22, .01, .02, 'dark').box(.216, -.26, .95, 1.1, .01, .16, 'yellow').box(.222, .08, .66, .78, .03, .04, 'dark'), far: () => S().box(0, 0, 0, 1.28, .45, 1.08, 'silver') },
  /** Fire hydrant: a red pillar with a yellow cap and an outlet on either side. */
  hydrant: { foot: [.18, .18], tall: .9, seen: 150, near: () => S().drum(0, 0, 0, .08, .17, .17, 10, 'concrete').drum(0, 0, .08, .7, .11, .1, 10, 'red', { lid: false }).drum(0, 0, .7, .78, .14, .13, 10, 'red').drum(0, 0, .78, .9, .09, .04, 8, 'yellow').bar([0, -.2, .52], [0, .2, .52], .055, 'yellow', 6), far: () => S().drum(0, 0, 0, .86, .12, .08, 4, 'red') },
  /** Steel bollard that keeps cars off a path. */
  bollard: { foot: [.1, .1], tall: .95, seen: 140, near: () => S().drum(0, 0, 0, .9, .06, .06, 8, 'steel', { lid: 'silver' }).drum(0, 0, .7, .78, .064, .064, 8, 'yellow', { lid: false }), far: () => S().drum(0, 0, 0, .9, .07, .07, 3, 'steel') },
} satisfies Record<string, Thing>;
export type Kind = keyof typeof THINGS;
/** By number, as in furniture.bin: pipeline/furniture.ts writes them. Only ever add to the end. */
export const KINDS: Kind[] = ['rail', 'toll', 'taxi', 'post', 'table', 'stall', 'brolly', 'bench', 'chess', 'hut', 'pavilion', 'pit', 'bin', 'board', 'tower', 'swing', 'seesaw', 'dome', 'rider', 'bars', 'strider', 'incline', 'cycles', 'tap', 'bed', 'fountain', 'hoop',
  'guard', 'barrier', 'fence', 'hedge', 'shrub', 'flowers', 'ferns', 'keep', 'limit40', 'limit50', 'limit60', 'limit70', 'limit80', 'limit90', 'noentry', 'giveway', 'parking', 'beacon', 'cabinet', 'hydrant', 'bollard'];
