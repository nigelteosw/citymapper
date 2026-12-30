/** The looks of a station, built from its plan as triangles in the station's own frame: colours and materials read off photographs, low in
 * detail. Position, normal, colour and way, atlas uv, and which way out it belongs to (-1: none). Colour alpha: up to 1 cover, 2 lit, 3 speckled stone. */
import { CELL, type Plan, type Ramp } from './plan.ts';
import { frameOf, levelZ, SILL, toWorld, type Rect, type Site } from './site.ts';
import { styleFor, type Style } from './styles.ts';
import { headingAt } from './frame.ts';

export const STRIDE = 13;
export type Col = [number, number, number, number];
const hex = (h: string, a = 1): Col => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255, a];
const stone = (h: string) => hex(h, 3), lamp = (h: string) => hex(h, 2);
const C = {
  terrazzo: stone('#bcbab3'), dark: stone('#51565a'), white: stone('#dddbd3'), granite: stone('#a8a6a0'), panel: hex('#c4c7c8'), joint: hex('#8f9394'), ceil: hex('#c9c9c5'), slab: hex('#8d8f8e'),
  steel: hex('#b4b9bc'), steelDark: hex('#777d81'), black: hex('#1c1e20'), frame: hex('#2b2a28'), glass: hex('#bcd8d4', .2), fin: hex('#76958a'), light: lamp('#fff6e2'), cove: hex('#e6e6e0'),
  red: hex('#c4303a'), green: lamp('#4fe08a'), track: hex('#3b3936'), rail: hex('#8c8580'), tunnel: hex('#25272a'), tactile: stone('#8f918d'), screen: lamp('#3e7fc4'), sea: hex('#2f62a8'),
};
/** Door middles along a stopped train of three cars. */
export const DOORS = [-23.2, 0, 23.2].flatMap((c) => [-8.45, -2.8, 2.8, 8.45].map((d) => c + d));
export interface Sign { kind: 'exit' | 'way' | 'name' | 'art'; key: string; text: string[] }

export class Mesh {
  a: number[] = []; exit = -1;
  private v(p: number[], n: number[], c: Col, uv: number[]) { this.a.push(p[0]!, p[1]!, p[2]!, n[0]!, n[1]!, n[2]!, c[0], c[1], c[2], c[3], uv[0]!, uv[1]!, this.exit); }
  quad(p: number[][], n: number[], c: Col, uv: number[][] = [[-1, 0], [-1, 0], [-1, 0], [-1, 0]]) { for (const i of [0, 1, 2, 0, 2, 3]) this.v(p[i]!, n, c, uv[i]!); }
  box(u0: number, u1: number, v0: number, v1: number, z0: number, z1: number, c: Col) {
    this.quad([[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], [0, 0, 1], c); this.quad([[u0, v0, z0], [u1, v0, z0], [u1, v1, z0], [u0, v1, z0]], [0, 0, -1], c);
    this.quad([[u0, v0, z0], [u1, v0, z0], [u1, v0, z1], [u0, v0, z1]], [0, -1, 0], c); this.quad([[u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1]], [0, 1, 0], c);
    this.quad([[u0, v0, z0], [u0, v1, z0], [u0, v1, z1], [u0, v0, z1]], [-1, 0, 0], c); this.quad([[u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1]], [1, 0, 0], c);
  }
  flat(r: Rect, z: number, c: Col, up = 1) { this.quad([[r[0], r[2], z], [r[1], r[2], z], [r[1], r[3], z], [r[0], r[3], z]], [0, 0, up], c); }
  tri(p: number[][], n: number[], c: Col) { for (const q of p) this.v(q, n, c, [-1, 0]); }
  /** A ring, or a disc, lying flat. */
  ring(u: number, v: number, r0: number, r1: number, z: number, c: Col, up = 1) {
    for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI, b = (k + 1) / 48 * 2 * Math.PI, P = (r: number, q: number) => [u + Math.cos(q) * r, v + Math.sin(q) * r, z]; this.quad([P(r0, a), P(r1, a), P(r1, b), P(r0, b)], [0, 0, up], c); }
  }
  /** An eight-sided column in ribs of two metals. */
  ribbed(u: number, v: number, r: number, z0: number, z1: number) {
    for (let z = z0, i = 0; z < z1; z += .18, i++) for (let k = 0; k < 8; k++) {
      const a = (k + .5) / 4 * Math.PI, b = (k + 1.5) / 4 * Math.PI, R = i % 2 ? r : r - .04, P = (q: number, h: number) => [u + Math.cos(q) * R, v + Math.sin(q) * R, h];
      this.quad([P(a, z), P(b, z), P(b, Math.min(z1, z + .18)), P(a, Math.min(z1, z + .18))], [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], i % 2 ? C.steel : C.steelDark);
    }
  }
}

export interface Built { glass: number[]; solid: number[]; signs: Sign[]; /** Vertex ranges of `solid` seen from the street, and of the sign boards there. */ street: [number, number][] }

function buildBayfront(plan: Plan): Built {
  const m = new Mesh(), g = new Mesh(), backs = new Mesh(), signs: Sign[] = [], site = plan.site, street: [number, number][] = [];
  const Z = (id: string) => levelZ(site, id), [b1, b2] = site.levels as [typeof site.levels[0], typeof site.levels[0], typeof site.levels[0]];
  /** A sign board facing both ways along u (or v), its words the right way round from each side. */
  const board = (s: Sign, u: number, v: number, z: number, w: number, h: number, alongU = true) => {
    let i = signs.findIndex((q) => q.key === s.key); if (i < 0) i = signs.push(s) - 1;
    for (const f of [1, -1]) {
      // the reader looks against the normal, so their right is the normal turned a quarter anticlockwise
      const n = alongU ? [f, 0, 0] : [0, f, 0], rx = alongU ? 0 : -f, ry = alongU ? f : 0, ou = u + n[0]! * .03, ov = v + n[1]! * .03;
      m.quad([[ou - rx * w / 2, ov - ry * w / 2, z], [ou + rx * w / 2, ov + ry * w / 2, z], [ou + rx * w / 2, ov + ry * w / 2, z + h], [ou - rx * w / 2, ov - ry * w / 2, z + h]], n, [1, 1, 1, 2], [[0, 1], [1, 1], [1, 0], [0, 0]].map((q) => [q[0]!, i + q[1]!]));
    }
  };
  const inRect = (r: Rect, u: number, v: number) => u > r[0] && u < r[1] && v > r[2] && v < r[3];
  const inRamp = (r: Ramp, u: number, v: number) => u > Math.min(r.from, r.to) && u < Math.max(r.from, r.to) && v > r.v0 && v < r.v1;

  site.levels.forEach((l, k) => {
    const platform = site.platform.levels.includes(l.id), above = site.levels[k - 1];
    for (const r of plan.rects(k)) m.flat(r, l.z, C.terrazzo);
    // the ceiling stops short of whatever opens upward
    for (const r of plan.rects(k, (u, v) => !(above && site.voids[above.id]?.some((q) => inRect(q, u, v))) && !plan.ramps.some((q) => q.z0 === l.z && q.exit < 0 && inRamp(q, u, v)))) {
      m.flat(r, l.z + l.ceil, C.ceil, -1);
      for (let v = Math.ceil(r[2] / 4.5) * 4.5; v < r[3] - .2; v += 4.5) for (let u = Math.ceil(r[0] / 4) * 4; u + 1.6 < r[1]; u += 4) m.flat([u, u + 1.6, v, v + .18], l.z + l.ceil - .02, C.light, -1);
    }
    // and goes on over the openings in this floor, so no sky shows through
    for (const q of site.voids[l.id] ?? []) if (!above) m.flat(q, l.z + l.ceil, C.ceil, -1);
    for (const q of plan.ramps) if (above && q.exit < 0 && q.z1 === l.z) m.flat([Math.min(q.from, q.to), Math.max(q.from, q.to), q.v0, q.v1], l.z + l.ceil, C.ceil, -1);
    for (const e of plan.edges(k)) {
      const inward = e.face * CELL / 2, mid = (e.a + e.b) / 2, pu = e.alongU ? mid : e.at - inward, pv = e.alongU ? e.at - inward : mid;
      if (platform && e.alongU && Math.abs(Math.abs(e.at) - site.platform.edge) < .1) continue;   // screen doors stand here
      const open = site.voids[l.id]?.some((r) => inRect(r, pu, pv)) || plan.ramps.some((r) => r.z1 === l.z && r.exit < 0 && inRamp(r, pu, pv));
      const P = (t: number, d: number, z: number) => e.alongU ? [t, e.at + d, z] : [e.at + d, t, z], n = e.alongU ? [0, e.face, 0] : [e.face, 0, 0];
      const slab = (z0: number, z1: number, c: Col, d = 0, into = m) => into.quad([P(e.a, d * e.face, z0), P(e.b, d * e.face, z0), P(e.b, d * e.face, z1), P(e.a, d * e.face, z1)], n, c);
      if (open) { slab(l.z, l.z + 1.1, C.glass, 0, g); slab(l.z + 1.1, l.z + 1.18, C.steel); slab(l.z - .6, l.z, C.slab); for (let t = e.a; t <= e.b; t += 1.5) m.quad([P(t, 0, l.z), P(t + .06, 0, l.z), P(t + .06, 0, l.z + 1.1), P(t, 0, l.z + 1.1)], n, C.steel); continue; }
      slab(l.z, l.z + l.ceil, C.panel); slab(l.z, l.z + .12, C.steelDark, .01); slab(l.z + 2.4, l.z + 2.43, C.joint, .01);
      for (let t = Math.ceil(e.a / 1.5) * 1.5; t < e.b; t += 1.5) m.quad([P(t, .01 * e.face, l.z), P(t + .025, .01 * e.face, l.z), P(t + .025, .01 * e.face, l.z + l.ceil), P(t, .01 * e.face, l.z + l.ceil)], n, C.joint);
    }
  });
  // glass fins round the upper gallery, looking down on the upper platforms, and the slab edge above them
  for (const side of [-1, 1]) {
    for (let u = -site.platform.half; u < site.platform.half; u += .45) m.box(u, u + .06, side * 6.75 - .1, side * 6.75 + .1, b2!.z + 4.3, b1!.z - .6, C.fin);
    m.flat([-site.platform.half, site.platform.half, Math.min(side * 6.5, side * 7), Math.max(side * 6.5, side * 7)], b1!.z - .6, C.slab, -1);
  }

  // platforms: screen doors, the track behind them, and the floor's markings
  const { edge, half, wall } = site.platform;
  for (const t of site.tracks) {
    const l = site.levels.find((q) => q.id === t.level)!, z = l.z, s = Math.sign(t.v), rz = z - SILL, V = (a: number, b: number): [number, number] => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    const bar = (u0: number, u1: number, z0: number, z1: number, c: Col, d = .12, into = m) => into.box(u0, u1, ...V(edge, edge + d), z + z0, z + z1, c);
    bar(-half, half, 2.35, 2.95, C.frame); bar(-half, half, 0, .08, C.steel);
    let from = -half;
    for (const d of [...DOORS, half + .8]) {
      // fixed glazing up to this door, then its two leaves
      const to = Math.min(half, d - .8); g.box(from, to, ...V(edge + .04, edge + .07), z + .08, z + 2.35, C.glass);
      for (let u = from; u <= to; u += Math.max(.5, (to - from) / Math.max(1, Math.round((to - from) / 1.6)))) bar(u - .04, u + .04, 0, 2.35, C.frame);
      if (d < half) { for (const u of [d - .8, d - .05, d, d + .75]) bar(u, u + .05, 0, 2.35, C.frame, .14); g.box(d - .75, d + .75, ...V(edge + .05, edge + .08), z + .08, z + 2.35, C.glass); bar(d - .75, d + .75, 1.05, 1.12, C.steel, .1); }
      from = d + .8;
      if (d < half) {
        m.flat([d - .8, d + .8, ...V(edge - 1.3, edge - .05)], z + .006, C.dark);
        for (const side of [-1, 1]) { m.flat([d + side * 1.05 - .05, d + side * 1.05 + .05, ...V(edge - 1.3, edge - .1)], z + .007, C.red); m.quad([[d + side * 1.0, s * (edge - 1.3), z + .007], [d + side * 1.1, s * (edge - 1.3), z + .007], [d + side * 1.6, s * (edge - 1.85), z + .007], [d + side * 1.5, s * (edge - 1.85), z + .007]], [0, 0, 1], C.red); }
      }
    }
    m.flat([-half, half, ...V(edge - 2.1, edge - 1.9)], z + .005, C.tactile);
    for (let u = -half + 4; u < half; u += 9.6) board({ kind: 'name', key: 'name' + t.line, text: [t.line] }, u, s * (edge - .01), z + 2.38, 6, .55, false);
    for (const u of [-28, -4, 17, 30]) board({ kind: 'way', key: 'to' + t.letter, text: [t.letter, t.line, t.to] }, u, s * (edge - 1.7), z + 3.05, 2.6, .48);
    // the angled white louvres over the doors, then plain wall
    m.quad([[-half, s * (edge + .1), z + 2.95], [half, s * (edge + .1), z + 2.95], [half, s * (edge + .65), z + 3.6], [-half, s * (edge + .65), z + 3.6]], [0, -s, -.6], C.cove);
    for (let u = -half; u < half; u += .7) m.quad([[u, s * (edge + .09), z + 2.95], [u + .08, s * (edge + .09), z + 2.95], [u + .08, s * (edge + .64), z + 3.6], [u, s * (edge + .64), z + 3.6]], [0, -s, -.6], C.joint);
    m.box(-half, half, ...V(edge + .65, edge + .75), z + 3.6, z + 4.3, C.panel);
    if (l.ceil < 5) m.box(-half, half, ...V(edge + .65, edge + .75), z + 4.3, z + l.ceil, C.panel);
    // trackway, and the tunnels on from each end
    m.flat([-half, half, ...V(edge, wall)], rz - .25, C.track);
    m.quad([[-half, s * edge, rz - .25], [half, s * edge, rz - .25], [half, s * edge, z], [-half, s * edge, z]], [0, s, 0], C.slab);
    for (const r of [-.72, .72]) m.box(-90, 90, t.v + r - .04, t.v + r + .04, rz - .12, rz, C.rail);
    m.box(-half, half, ...V(wall, wall + .2), rz - .25, z + l.ceil, C.slab);
    m.flat([-half, half, ...V(edge, wall)], z + l.ceil, C.tunnel, -1);
    for (const end of [-1, 1]) {
      const a = Math.min(end * half, end * 90), b = Math.max(end * half, end * 90), top = rz + 4.8;
      m.flat([a, b, ...V(edge, wall)], rz - .25, C.tunnel); m.flat([a, b, ...V(edge, wall)], top, C.tunnel, -1);
      for (const q of [edge, wall]) m.quad([[a, s * q, rz - .25], [b, s * q, rz - .25], [b, s * q, top], [a, s * q, top]], [0, -s, 0], C.tunnel);
      m.quad([[end * 90, s * edge, rz - .25], [end * 90, s * wall, rz - .25], [end * 90, s * wall, top], [end * 90, s * edge, top]], [-end, 0, 0], C.black);
      // headwall round the tunnel mouth, and the platform's end
      m.quad([[end * half, s * edge, top], [end * half, s * wall, top], [end * half, s * wall, z + l.ceil], [end * half, s * edge, z + l.ceil]], [-end, 0, 0], C.slab);
      m.quad([[end * half, s * edge, z], [end * half, s * wall, z], [end * half, s * wall, rz - .25], [end * half, s * edge, rz - .25]], [end, 0, 0], C.slab);
    }
  }

  // stairs and escalators between floors, and up to the street
  for (const r of plan.ramps) {
    const out = r.exit >= 0, e = out ? plan.exits[r.exit]! : null, rise = r.z1 - r.z0, n = Math.ceil(rise / .2), du = (r.to - r.from) / n, dir = Math.sign(du), esc = r.kind === 'escalator';
    const h = (u: number) => r.z0 + rise * (u - r.from) / (r.to - r.from);
    const begin = m.a.length / STRIDE; m.exit = r.exit;
    for (let i = 0; i < n; i++) {
      const a = r.from + du * i, top = r.z0 + rise * (i + .5) / n + .05, u0 = Math.min(a, a + du), u1 = Math.max(a, a + du);
      m.box(u0, u1, r.v0, r.v1, out ? top - .7 : r.z0, top, esc ? C.steelDark : C.granite);
      // the edge of each step; the steps at each end are marked yellow
      m.box(dir > 0 ? u0 : u1 - .05, dir > 0 ? u0 + .05 : u1, r.v0, r.v1, top, top + .006, esc && (i < 3 || i > n - 4) ? lamp('#d9b53a') : esc ? C.steel : C.dark);
    }
    const lanes = esc && r.v1 - r.v0 > 2.5 ? [r.v0 + .08, (r.v0 + r.v1) / 2, r.v1 - .08] : [r.v0 + .08, r.v1 - .08];
    for (const v of lanes) {
      const P = (u: number, z: number) => [u, v, h(u) + z], n3 = [0, 1, 0];
      if (esc) { m.quad([P(r.from, 0), P(r.to, 0), P(r.to, .85), P(r.from, .85)], n3, C.steel); m.quad([P(r.from, .85), P(r.to, .85), P(r.to, .98), P(r.from, .98)], n3, C.black); }
      else { g.quad([P(r.from, .1), P(r.to, .1), P(r.to, .95), P(r.from, .95)], n3, C.glass); m.quad([P(r.from, .95), P(r.to, .95), P(r.to, 1.03), P(r.from, 1.03)], n3, C.steel); }
    }
    if (e) {
      // the stairwell: tiled walls, a soffit while it is under the street, then parapets, a canopy and the station's name
      const steps = 24, top = e.g + .25;
      for (let i = 0; i < steps; i++) {
        const a = r.from + (r.to - r.from) * i / steps, b = r.from + (r.to - r.from) * (i + 1) / steps, za = Math.min(top, h(a) + 3.6), zb = Math.min(top, h(b) + 3.6);
        for (const [v, f] of [[r.v0, 1], [r.v1, -1]] as const) { m.quad([[a, v, h(a) - .7], [b, v, h(b) - .7], [b, v, zb], [a, v, za]], [0, f, 0], C.panel); m.quad([[a, v, h(a) + 2.4], [b, v, h(b) + 2.4], [b, v, h(b) + 2.44], [a, v, h(a) + 2.44]].map((p) => [p[0]!, p[1]! + f * .01, Math.min(top, p[2]!)]), [0, f, 0], C.joint); }
        if (zb < top) m.quad([[a, r.v0, za], [b, r.v0, zb], [b, r.v1, zb], [a, r.v1, za]], [0, 0, -1], C.ceil);
        else if (za < top) m.quad([[a, r.v0, za], [a, r.v1, za], [a, r.v1, top], [a, r.v0, top]], [-dir, 0, 0], C.panel);
      }
      const u0 = Math.min(e.foot, e.head + e.out * 2), u1 = Math.max(e.foot, e.head + e.out * 2), end = e.head + e.out * 2;
      m.flat([Math.min(e.head, end), Math.max(e.head, end), r.v0, r.v1], e.g, C.terrazzo);
      for (const [a, b] of [[r.v0 - .3, r.v0], [r.v1, r.v1 + .3]] as const) { m.box(u0, u1, a, b, e.g - .1, top, C.granite); g.box(u0, u1, (a + b) / 2, (a + b) / 2 + .03, top, e.g + 1.2, C.glass); }
      m.box(e.foot - .3, e.foot, r.v0 - .3, r.v1 + .3, e.g - .1, e.g + 1.2, C.granite);
      for (let u = u0 + .2; u < u1; u += 4) for (const v of [r.v0 - .2, r.v1 + .2]) m.box(u, u + .14, v - .07, v + .07, e.g, e.g + 3.1, C.steel);
      m.box(u0 - .2, u1 + .2, r.v0 - .6, r.v1 + .6, e.g + 3.1, e.g + 3.3, C.steel);
      board({ kind: 'exit', key: 'exit' + e.code, text: [e.code] }, end, e.v, e.g + 2.45, 3.4, .62);
      street.push([begin, m.a.length / STRIDE]);
      // beyond the foot, seen from the street only: inside, the passage goes on
      const back = r.from - dir * .1; backs.exit = r.exit; backs.quad([[back, r.v0, r.z0], [back, r.v1, r.z0], [back, r.v1, r.z0 + 3.6], [back, r.v0, r.z0 + 3.6]], [dir, 0, 0], C.slab);
    }
    m.exit = -1;
  }

  // fixed furniture
  for (const b of site.blocks) {
    const z = Z(b.level), [u0, u1, v0, v1] = b.rect, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    if (b.kind === 'column') {
      if (b.level === b1!.id) { m.box(u0, u1, v0, v1, z, z + b.h, C.granite); m.box(u0 - .02, u1 + .02, v0 - .02, v1 + .02, z, z + .15, C.steelDark); }
      else m.ribbed(mu, mv, (u1 - u0) / 2, z, z + b.h);
    } else if (b.kind === 'gate') {
      m.box(u0, u1, v0, v1, z, z + .98, C.steel); m.box(u0, u1, v0, v1, z + .98, z + b.h, C.black);
      // flaps drawn back, and the lamps at each end
      for (const side of [-1, 1]) { m.box(mu - .25, mu + .25, side < 0 ? v0 - .05 : v1, side < 0 ? v0 : v1 + .05, z + .55, z + 1, C.red); m.box(mu + side * .82 - .05, mu + side * .82 + .05, mv - .08, mv + .08, z + b.h, z + b.h + .03, C.green); }
    } else if (b.kind === 'barrier') { g.box(u0 + .08, u1 - .08, v0, v1, z + .1, z + 1.1, C.glass); m.box(u0, u1, v0, v1, z + 1.1, z + 1.18, C.steel); for (let v = v0; v < v1; v += 1.5) m.box(u0, u1, v, v + .08, z, z + 1.1, C.steel); }
    else if (b.kind === 'booth') {
      m.box(u0, u1, v0, v1, z, z + 1.05, C.panel); g.box(u0, u1, v0, v1, z + 1.05, z + 2.5, C.glass); m.box(u0, u1, v0, v1, z + 2.5, z + b.h, C.steel);
      for (let u = u0; u <= u1; u += (u1 - u0) / 4) m.box(u - .04, u + .04, v0 - .02, v0 + .04, z + 1.05, z + 2.5, C.steel);
      board({ kind: 'way', key: 'service', text: ['', '', 'Passenger Service'] }, mu, v0 - .05, z + 2.55, 2.8, .42, false);
    } else { m.box(u0, u1, v0, v1, z, z + b.h, C.steelDark); m.flat([u0 + .1, u1 - .1, v1, v1 + .01], z + 1.5, C.screen); m.quad([[u0 + .2, v1 + .01, z + 1.1], [u1 - .2, v1 + .01, z + 1.1], [u1 - .2, v1 + .01, z + 1.7], [u0 + .2, v1 + .01, z + 1.7]], [0, 1, 0], C.screen); }
  }

  // the concourse: rings in the floor and a round light over them, slats over the gates, the art wall and signs
  const z1 = b1!.z, rot = site.floors[b1!.id]!.find((f) => !Array.isArray(f)) as { c: [number, number]; r: number } | undefined;
  if (rot) {
    const [u, v] = rot.c;
    for (const [a, b, c] of [[0, 2, C.dark], [2, 3.6, C.white], [3.6, 5, C.dark], [7, 8, C.white], [8, 9.2, C.dark]] as const) m.ring(u, v, a, b, z1 + .006 + a * 1e-4, c);
    m.ring(u, v, 0, 5.6, z1 + b1!.ceil - .03, C.steelDark, -1); m.ring(u, v, 5.6, 6.4, z1 + b1!.ceil - .05, C.light, -1); m.ring(u, v, 6.4, 6.9, z1 + b1!.ceil - .06, C.steel, -1);
  }
  for (const u of [-28, 36]) for (let v = -12; v <= 12; v += .5) m.box(u - 3, u + 3, v, v + .06, z1 + b1!.ceil - .35, z1 + b1!.ceil - .05, C.fin);
  board({ kind: 'art', key: 'art', text: [] }, -63, 9.9, z1 + .7, 27, 1.9, false);
  const way = (text: string[], u: number, v: number, z: number, w = 3) => board({ kind: 'way', key: text.join('|'), text }, u, v, z, w, w * 3 / 16);
  way(['B', 'CC', '↓ Marina Bay'], 8, 2.6, z1 + 3); way(['A', 'DT', '↓ Sungei Bedok'], 8, -2.6, z1 + 3);
  way(['D', 'CC', '↓ Promenade'], 8, 6, z1 + 3); way(['C', 'DT', '↓ Bukit Panjang'], 8, -6, z1 + 3);
  way(['', '', '↑ Exit A  E'], -25, 0, z1 + 2.9); way(['', '', '↑ Exit B  C  D'], 33, 0, z1 + 2.9);
  for (const e of plan.exits) way([e.code, 'exit', e.to], e.foot - e.out * 2, e.v, z1 + 2.85, 3.2);
  for (const u of [-18.5, 18.5]) { way(['C', 'DT', '↓ Bukit Panjang'], u, 3.6, b2!.z + 3.4, 2.6); way(['D', 'CC', '↓ Promenade'], u, -3.6, b2!.z + 3.4, 2.6); }
  way(['', '', '↑ Exit'], -8, 0, b2!.z + 3.6, 2); way(['', '', '↑ Exit · Upper platforms'], -17, 0, Z('B3') + 3.2); way(['', '', '↑ Exit · Upper platforms'], 17, 0, Z('B3') + 3.2);

  if (backs.a.length) { const at = m.a.length / STRIDE; m.a = m.a.concat(backs.a); street.push([at, m.a.length / STRIDE]); }
  return { solid: m.a, glass: g.a, signs, street };
}
/* ----------------------------------------------------------------------------------------------------------------
 * Generic builder: every Site that is not Bayfront's hand-made one. Floors, ceilings and walls come from the
 * plan's half-metre grid; platforms, screen doors, stairs, gates, furniture and signs come from the site data
 * and its style. Vertices are emitted in the site frame and then placed on the map relative to the origin.
 * -------------------------------------------------------------------------------------------------------------- */

const colOf = (h: string, a = 1): Col => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255, a];

export function build(plan: Plan): Built {
  const site = plan.site;
  if (site.hand === 'bayfront') return place(site, buildBayfront(plan));
  return place(site, buildGeneric(plan));
}

/** Move every vertex from the site's own (u,v,z) frame to map coordinates relative to the station origin. */
function place(site: Site, raw: Built): Built {
  const move = (a: number[]) => {
    for (let i = 0; i < a.length; i += STRIDE) {
      const u = a[i]!, v = a[i + 1]!, z = a[i + 2]!, nx = a[i + 3]!, nv = a[i + 4]!, nz = a[i + 5]!;
      const [x, y] = toWorld(site, u, v), h = headingAt(frameOf(site), u), c = Math.cos(h), s2 = Math.sin(h);
      a[i] = x - site.origin[0]; a[i + 1] = y - site.origin[1]; a[i + 2] = z;
      a[i + 3] = nx * c - nv * s2; a[i + 4] = nx * s2 + nv * c; a[i + 5] = nz;
    }
  };
  move(raw.solid); move(raw.glass);
  return raw;
}

function buildGeneric(plan: Plan): Built {
  const site = plan.site, line = site.codes[0]?.[1] ?? 'NS', style: Style = styleFor(line, site.style);
  const m = new Mesh(), g = new Mesh(), backs = new Mesh(), signs: Sign[] = [], street: [number, number][] = [];
  const styleId = site.style ?? style.id, isEunos = styleId === 'eunos', isTampines = styleId === 'tampines';
  const hasEW = line === 'EW' || site.codes.some((c) => c[1] === 'EW') || site.tracks.some((t) => t.line === 'EW');
  const ewElevated = hasEW && site.tracks.some((t) => t.line === 'EW' && levelZ(site, t.level) > 4);
  const eunosLike = isEunos;
  const ewPlatformLevel = (level: string) => site.platform.levels.includes(level) && site.tracks.some((t) => t.line === 'EW' && t.level === level);
  const floorC = isTampines && style.id !== 'tampines' ? colOf('#a9a8a3', 3) : colOf(style.floor.color, style.floor.speckle ? 3 : 1);
  const ceilC = isTampines && style.id !== 'tampines' ? colOf('#e6e4de') : colOf(style.ceiling.color);
  const edgeC = colOf(style.platform.edge, 3), lightC = colOf(style.ceiling.light, 2);
  const wallC = colOf(style.walls.color), jointC = colOf(style.walls.joint ?? '#8f9394');
  const steelC = colOf('#b4b9bc'), steelDarkC = colOf('#777d81'), frameC = colOf(style.platform.frame), glassC = colOf(style.platform.glass, .2);
  const blackC = colOf('#1c1e20'), trackC = colOf('#3b3936'), railC = colOf('#8c8580'), tunnelC = colOf('#25272a');
  const redC = colOf('#c4303a'), greenC = colOf('#4fe08a', 2), screenC = colOf('#3e7fc4', 2), slabC = colOf('#8d8f8e');
  const colC = colOf(style.columns.color), colBand = colOf(style.columns.band ?? '#777d81'), lineC = colOf(style.trim);
  const navyC = colOf('#152a45'), navyDarkC = colOf('#0b1a2d'), timberC = colOf('#ad8555');
  const creamWallC = colOf('#ddd8ca'), creamCeilC = colOf('#e6dfcc'), tileJointC = colOf('#b6af9e');
  const terracottaC = colOf('#a4573a'), vaultRibC = colOf('#eeece6');
  /** Is a column or beam foot blocked by a flight or an existing platform column? */
  const blockedColumn = (u: number, v: number, z: number) => {
    if (plan.ramps.some((r) => {
      if (Math.abs(r.z0 - z) > .05 && Math.abs(r.z1 - z) > .05) return false;
      const dx = r.bx - r.ax, dy = r.by - r.ay, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((u - r.ax) * dx + (v - r.ay) * dy) / l2));
      return Math.hypot(u - (r.ax + dx * t), v - (r.ay + dy * t)) <= r.hw + .85;
    })) return true;
    return site.blocks.some((b) => b.kind === 'column' && Math.abs(levelZ(site, b.level) - z) < .1 && u > b.rect[0] - 1.2 && u < b.rect[1] + 1.2 && v > b.rect[2] - 1.2 && v < b.rect[3] + 1.2);
  };
  const signIndex = (s: Sign) => { let i = signs.findIndex((q) => q.key === s.key); if (i < 0) i = signs.push(s) - 1; return i; };
  /** A sign board at a point, with `right` the reader's right in the site's horizontal plane. */
  const boardDir = (s: Sign, p: [number, number], z: number, w: number, h: number, right: [number, number]) => {
    const i = signIndex(s), rl = Math.hypot(right[0], right[1]) || 1, rx = right[0] / rl, ry = right[1] / rl;
    for (const f of [1, -1]) {
      const nx = f * -ry, ny = f * rx, ou = p[0] + nx * .03, ov = p[1] + ny * .03;
      m.quad([[ou - rx * w / 2, ov - ry * w / 2, z], [ou + rx * w / 2, ov + ry * w / 2, z], [ou + rx * w / 2, ov + ry * w / 2, z + h], [ou - rx * w / 2, ov - ry * w / 2, z + h]], [nx, ny, 0], [1, 1, 1, 2], [[0, 1], [1, 1], [1, 0], [0, 0]].map((q) => [q[0]!, i + q[1]!]));
      // dark backing board
      m.quad([[ou - rx * (w / 2 + .08) + nx * -.015, ov - ry * (w / 2 + .08) + ny * -.015, z - .07], [ou + rx * (w / 2 + .08) + nx * -.015, ov + ry * (w / 2 + .08) + ny * -.015, z - .07], [ou + rx * (w / 2 + .08) + nx * -.015, ov + ry * (w / 2 + .08) + ny * -.015, z + h + .06], [ou - rx * (w / 2 + .08) + nx * -.015, ov - ry * (w / 2 + .08) + ny * -.015, z + h + .06]], [nx, ny, 0], frameC);
    }
  };
  const board = (s: Sign, u: number, v: number, z: number, w: number, h: number, alongU = true) => boardDir(s, [u, v], z, w, h, alongU ? [0, 1] : [1, 0]);
  const inRampFoot = (r: Ramp, u: number, v: number) => {
    const dx = r.bx - r.ax, dy = r.by - r.ay, l2 = dx * dx + dy * dy || 1, t = ((u - r.ax) * dx + (v - r.ay) * dy) / l2;
    if (t < 0 || t > 1) return false;
    return Math.abs((u - r.ax) * -dy + (v - r.ay) * dx) / Math.sqrt(l2) <= r.hw + .05;
  };

  // --- floors, ceilings, lamps and walls from the plan grid
  site.levels.forEach((l, k) => {
    const platform = site.platform.levels.includes(l.id), ewPlat = ewPlatformLevel(l.id);
    const eunosPlat = eunosLike && ewPlat, tampPlat = isTampines && ewPlat;
    const levelCeilC = eunosPlat ? creamCeilC : ceilC, levelWallC = eunosLike ? creamWallC : wallC;
    for (const r of plan.rects(k)) m.flat(r, l.z, floorC);
    const openAbove = (u: number, v: number) => {
      for (const q of plan.ramps) if (q.exit < 0 && Math.max(q.z0, q.z1) > l.z - .01 && inRampFoot(q, u, v)) return true;
      for (const q of site.voids[l.id] ?? []) if (u > q[0] && u < q[1] && v > q[2] && v < q[3]) return true;
      return false;
    };
    const rawCeil = plan.rects(k, (u, v) => !openAbove(u, v));
    // above-ground platforms are open to the street at the edges: carry the ceiling across the platform and out over the tracks
    let ceilRects = rawCeil;
    if (platform && l.z > 0 && rawCeil.length) {
      const u0 = Math.min(...rawCeil.map((r) => r[0])), u1 = Math.max(...rawCeil.map((r) => r[1]));
      const v0 = Math.min(...rawCeil.map((r) => r[2])), v1 = Math.max(...rawCeil.map((r) => r[3]));
      ceilRects = [[u0 - .8, u1 + .8, v0 - 2.2, v1 + 2.2]];
    }
    for (const r of ceilRects) m.flat(r, l.z + l.ceil, levelCeilC, -1);
    const sp = style.ceiling.spacing ?? 4.5;
    for (const r of ceilRects) {
      for (let v = Math.ceil(r[2] / sp) * sp + sp * .5; v < r[3] - .2; v += sp) for (let u = Math.ceil(r[0] / 3.8) * 3.8 + 1; u + 1.6 < r[1]; u += 3.8) {
        if (eunosPlat) m.flat([u, u + 1.6, v, v + .18], l.z + l.ceil - .5, lightC, -1);
        else if (style.ceiling.kind === 'flat' || style.ceiling.kind === 'coffer') m.flat([u, u + 1.6, v, v + .18], l.z + l.ceil - .02, lightC, -1);
        else if (style.ceiling.kind === 'slats') m.flat([u + .3, u + 1.3, v, v + .12], l.z + l.ceil - .12, lightC, -1);
        else m.flat([u + .35, u + 1.25, v, v + .14], l.z + l.ceil - .16, lightC, -1);
      }
    }
    if (tampPlat) {
      // Tampines: white barrel-vault ribs spanning the platform, at regular stations along its length
      for (const r of ceilRects) {
        const width = r[3] - r[2]; if (width < 1.2 || r[1] - r[0] < 1) continue;
        const segs = 10, sag = Math.min(.46, width * .048), step = 4.2, band = .12, zTop = l.z + l.ceil - .03;
        for (let u = Math.ceil((r[0] + .8) / step) * step; u < r[1] - .12; u += step) {
          const u0 = u - band, u1 = u + band;
          for (let j = 0; j < segs; j++) {
            const t0 = j / segs, t1 = (j + 1) / segs, v0 = r[2] + width * t0, v1 = r[2] + width * t1, z0 = zTop - sag * (2 * t0 - 1) ** 2, z1 = zTop - sag * (2 * t1 - 1) ** 2;
            m.quad([[u0, v0, z0], [u1, v0, z0], [u1, v1, z1], [u0, v1, z1]], [0, (t0 + t1 - 1) * .8, -1], vaultRibC);
            m.quad([[u0, v0, z0], [u0, v1, z1], [u0, v1, l.z + l.ceil], [u0, v0, l.z + l.ceil]], [-1, 0, 0], vaultRibC);
            m.quad([[u1, v0, z0], [u1, v1, z1], [u1, v1, l.z + l.ceil], [u1, v0, l.z + l.ceil]], [1, 0, 0], vaultRibC);
          }
        }
      }
    } else if (eunosPlat) {
      // Eunos / elevated EW: cream ceiling panels between brown timber baffles, under dark navy steel I-beams
      const z0 = l.z + l.ceil - .84, z1 = l.z + l.ceil - .38;
      for (const r of ceilRects) {
        for (let u = Math.ceil(r[0] / 2.8) * 2.8; u < r[1] - .05; u += 2.8) {
          m.box(u - .11, u + .11, r[2], r[3], l.z + l.ceil - .3, l.z + l.ceil - .04, timberC);
          m.box(u - .16, u + .16, r[2], r[3], l.z + l.ceil - .08, l.z + l.ceil - .02, colOf('#9a7548'));
        }
        const beamU = (u0: number, u1: number, v: number) => {
          m.box(u0, u1, v - .06, v + .06, z0 + .05, z1 - .05, navyC);
          m.box(u0, u1, v - .17, v + .17, z0, z0 + .05, navyDarkC);
          m.box(u0, u1, v - .17, v + .17, z1 - .05, z1, navyDarkC);
        };
        const beamV = (u: number, v0: number, v1: number) => {
          m.box(u - .06, u + .06, v0, v1, z0 + .05, z1 - .05, navyC);
          m.box(u - .17, u + .17, v0, v1, z0, z0 + .05, navyDarkC);
          m.box(u - .17, u + .17, v0, v1, z1 - .05, z1, navyDarkC);
        };
        const mid = (r[2] + r[3]) / 2, inset = Math.min(1.75, (r[3] - r[2]) / 4), vL = r[2] + inset, vR = r[3] - inset;
        beamU(r[0], r[1], mid);
        if (r[3] - r[2] > 2.4) { beamU(r[0], r[1], vL); beamU(r[0], r[1], vR); }
        for (let u = Math.ceil((r[0] + 9) / 14) * 14; u < r[1] - 8; u += 14) {
          beamV(u, r[2] + .2, r[3] - .2);
          for (const vc of r[3] - r[2] > 2.4 ? [vL, vR] : [mid]) if (!blockedColumn(u, vc, l.z)) {
            m.box(u - .19, u + .19, vc - .19, vc + .19, l.z, l.z + l.ceil, colOf('#efede6'));
            m.box(u - .23, u + .23, vc - .23, vc + .23, l.z, l.z + .62, navyC);
            m.box(u - .23, u + .23, vc - .23, vc + .23, l.z + l.ceil - .16, l.z + l.ceil, navyC);
          }
        }
      }
    } else if (style.ceiling.kind === 'slats') {
      for (const r of ceilRects) for (let v = Math.ceil(r[2] / .75) * .75; v < r[3] - .1; v += .75) {
        if (r[1] - r[0] < .4) continue;
        m.quad([[r[0], v, l.z + l.ceil - .16], [r[1], v, l.z + l.ceil - .16], [r[1], v, l.z + l.ceil - .05], [r[0], v, l.z + l.ceil - .05]], [0, -1, 0], levelCeilC);
      }
    } else if (style.ceiling.kind === 'coffer' || style.ceiling.kind === 'ribbed') {
      const stepV = style.ceiling.kind === 'coffer' ? 3.0 : 1.6;
      for (const r of ceilRects) for (let v = Math.ceil(r[2] / stepV) * stepV; v < r[3] - .1; v += stepV) m.box(r[0], r[1], v - .09, v + .09, l.z + l.ceil - .28, l.z + l.ceil - .02, levelCeilC);
    } else if (style.ceiling.kind === 'truss') {
      for (const r of ceilRects) for (let u = Math.ceil(r[0] / 6) * 6; u < r[1] - .1; u += 6) m.box(u - .1, u + .1, r[2], r[3], l.z + l.ceil - .35, l.z + l.ceil - .05, levelCeilC);
    }
    for (const e of plan.edges(k)) {
      const mid = (e.a + e.b) / 2, pu = e.alongU ? mid : e.at - e.face * CELL / 2, pv = e.alongU ? e.at - e.face * CELL / 2 : mid;
      if (platform && nearTrackEdge(site, l.id, pu, pv)) continue;
      const open = (site.voids[l.id] ?? []).some((r) => pu > r[0] && pu < r[1] && pv > r[2] && pv < r[3]) || plan.ramps.some((r) => r.exit < 0 && (Math.abs(r.z1 - l.z) < .05 || Math.abs(r.z0 - l.z) < .05) && inRampFoot(r, pu, pv));
      const P = (t: number, d: number, z: number) => e.alongU ? [t, e.at + d, z] : [e.at + d, t, z], n = e.alongU ? [0, e.face, 0] : [e.face, 0, 0];
      if (open) {
        const bq = (z0: number, z1: number, c2: Col, d = 0) => g.quad([P(e.a, d, z0), P(e.b, d, z0), P(e.b, d, z1), P(e.a, d, z1)], n, c2);
        bq(l.z, l.z + 1.05, glassC); bq(l.z + 1.05, l.z + 1.12, steelC);
        for (let t = e.a; t <= e.b; t += 1.5) m.quad([P(t, 0, l.z), P(t + .06, 0, l.z), P(t + .06, 0, l.z + 1.05), P(t, 0, l.z + 1.05)], n, steelC);
        continue;
      }
      const quad = (z0: number, z1: number, c2: Col, d = 0) => m.quad([P(e.a, d, z0), P(e.b, d, z0), P(e.b, d, z1), P(e.a, d, z1)], n, c2);
      quad(l.z, l.z + l.ceil, levelWallC);
      quad(l.z, l.z + .14, steelDarkC, .01);
      const bandZ = l.z + Math.min(l.ceil - .5, 2.6);
      if ((style.ceiling.kind !== 'truss' || eunosLike || isTampines) && l.ceil > 3.2) quad(bandZ, bandZ + .26, lineC, eunosLike ? .013 : .012);
      if (eunosLike) {
        // cream wall tiles: grout joints on a .75 m by .6 m grid
        for (let zz = l.z + .74; zz < l.z + l.ceil - .04; zz += .6) quad(zz, zz + .016, tileJointC, .011);
        for (let t = Math.ceil(e.a / .75) * .75; t < e.b; t += .75) m.quad([P(t, .011, l.z + .14), P(t + .025, .011, l.z + .14), P(t + .025, .011, l.z + l.ceil), P(t, .011, l.z + l.ceil)], n, tileJointC);
      } else {
        for (let t = Math.ceil(e.a / 1.5) * 1.5; t < e.b; t += 1.5) m.quad([P(t, .012, l.z + .14), P(t + .025, .012, l.z + .14), P(t + .025, .012, l.z + l.ceil), P(t, .012, l.z + l.ceil)], n, jointC);
      }
    }
  });

  // --- platforms: screen doors, trackways, tunnel mouths and markings
  for (const t of site.tracks) {
    const l = site.levels.find((q) => q.id === t.level); if (!l) continue;
    const z = l.z, rz = z - SILL, path = t.path ?? (t.a && t.b ? [t.a, t.b] : [[-40, t.v], [40, t.v]]);
    const edge = t.edge;
    const sideOf = (i: number): [number, number] => {
      if (!edge || edge.length < 2) return [0, 0];
      const p = path[Math.min(Math.floor(i / Math.max(1, edge.length - 1) * (path.length - 1)), path.length - 1)]!, e = edge[Math.min(i, edge.length - 1)]!;
      const dx = e[0] - p[0], dy = e[1] - p[1], dl = Math.hypot(dx, dy) || 1; return [dx / dl, dy / dl];
    };
    const ext = extendPath(path, 90);
    for (let i = 0; i + 1 < ext.length; i++) {
      const a = ext[i]!, b = ext[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl;
      const strip = (c0: number, c1: number, zz: number, c2: Col, up = 1, into = m) => {
        const q: number[][] = [[a[0] + nx * c0, a[1] + ny * c0, zz], [b[0] + nx * c0, b[1] + ny * c0, zz], [b[0] + nx * c1, b[1] + ny * c1, zz], [a[0] + nx * c1, a[1] + ny * c1, zz]];
        into.quad(up > 0 ? q : [q[3]!, q[2]!, q[1]!, q[0]!], [0, 0, up], c2);
      };
      strip(-1.85, 1.85, rz - .25, trackC);
      for (const r of [-.7175, .7175]) {
        const lq = (c: number, zz: number): [number, number, number] => [a[0] + nx * c, a[1] + ny * c, zz], rq = (c: number, zz: number): [number, number, number] => [b[0] + nx * c, b[1] + ny * c, zz];
        m.quad([lq(r - .045, rz - .1), rq(r - .045, rz - .1), rq(r + .045, rz - .1), lq(r + .045, rz - .1)], [0, 0, 1], railC);
        m.quad([lq(r - .045, rz - .1), lq(r - .045, rz), rq(r - .045, rz), rq(r - .045, rz - .1)], [nx, ny, 0], steelDarkC);
        m.quad([lq(r + .045, rz - .1), lq(r + .045, rz), rq(r + .045, rz), rq(r + .045, rz - .1)], [-nx, -ny, 0], steelDarkC);
      }
      if (i < 2 || i + 2 >= ext.length) {
        for (const side of [-1, 1]) m.quad([[a[0] - nx * side * 1.85, a[1] - ny * side * 1.85, rz - .25], [b[0] - nx * side * 1.85, b[1] - ny * side * 1.85, rz - .25], [b[0] - nx * side * 1.85, b[1] - ny * side * 1.85, z + l.ceil], [a[0] - nx * side * 1.85, a[1] - ny * side * 1.85, z + l.ceil]], [nx * side, ny * side, 0], tunnelC);
        m.quad([[a[0] - nx * 1.85, a[1] - ny * 1.85, z + l.ceil], [a[0] + nx * 1.85, a[1] + ny * 1.85, z + l.ceil], [b[0] + nx * 1.85, b[1] + ny * 1.85, z + l.ceil], [b[0] - nx * 1.85, b[1] - ny * 1.85, z + l.ceil]], [0, 0, -1], tunnelC);
      }
    }
    const lineEw = t.line === 'EW';
    const halfDoor = lineEw || (t.line === 'NS' && z > 4);
    const capC = t.line === 'NS' ? redC : lineC;
    const doorTop = z + (halfDoor ? 1.5 : 2.35), headH = z + 2.95, lowerTop = halfDoor ? .62 : .48;
    const lowerPanelC = isTampines && lineEw ? colOf('#565c61') : (lineEw || isEunos ? colOf('#b5b8ba') : colOf('#8a9094'));
    const doorFrameC = isTampines && lineEw ? colOf('#3b4045') : frameC;
    for (let i = 0; edge && i + 1 < edge.length; i++) {
      const a = edge[i]!, b = edge[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
      const toward = sideOf(i), sx = toward[0], sy = toward[1];
      const P = (q: [number, number], off: number, zz: number): [number, number, number] => [q[0] + sx * off, q[1] + sy * off, zz];
      for (const [off0, off1, c2] of [[.42, .58, colOf(style.platform.tactile, 3)], [.9, .98, colOf('#e2b52a')]] as [number, number, Col][]) {
        m.quad([P(a, off1, z + .008), P(a, off0, z + .008), P(b, off0, z + .008), P(b, off1, z + .008)], [0, 0, 1], c2);
      }
      m.quad([P(a, 0, z + .006), P(a, .42, z + .006), P(b, .42, z + .006), P(b, 0, z + .006)], [0, 0, 1], edgeC);
      for (let s = 0; s < dl;) {
        const seg = Math.min(1.5, dl - s), q0: [number, number] = [a[0] + ux * s, a[1] + uy * s], q1: [number, number] = [a[0] + ux * (s + seg), a[1] + uy * (s + seg)];
        const trim: [number, number] = [q0[0] - sx * .06, q0[1] - sy * .06], trim1: [number, number] = [q1[0] - sx * .06, q1[1] - sy * .06];
        g.quad([[trim[0] + ux * .04, trim[1] + uy * .04, z + .12], [trim1[0] - ux * .04, trim1[1] - uy * .04, z + .12], [trim1[0] - ux * .04, trim1[1] - uy * .04, doorTop], [trim[0] + ux * .04, trim[1] + uy * .04, doorTop]], [sx, sy, 0], glassC);
        m.quad([[trim[0] - ux * .04, trim[1] - uy * .04, z], [trim[0] + ux * .04, trim[1] + uy * .04, z], [trim[0] + ux * .04, trim[1] + uy * .04, doorTop], [trim[0] - ux * .04, trim[1] - uy * .04, doorTop]], [sx, sy, 0], doorFrameC);
        m.quad([[trim[0], trim[1], z + .1], [trim1[0], trim1[1], z + .1], [trim1[0], trim1[1], z + lowerTop], [trim[0], trim[1], z + lowerTop]], [sx, sy, 0], lowerPanelC);
        s += seg;
      }
      m.quad([P(a, -.12, doorTop), P(b, -.12, doorTop), P(b, .06, doorTop), P(a, .06, doorTop)], [0, 0, -1], doorFrameC);
      m.quad([P(a, -.14, doorTop), P(b, -.14, doorTop), P(b, .04, doorTop), P(a, .04, doorTop)], [0, 0, 1], doorFrameC);
      if (halfDoor) {
        // half-height screen doors: sloped green (red on NS) cap, open above to the platform roof
        const rz = doorTop + .22;
        m.quad([P(a, .06, doorTop + .01), P(b, .06, doorTop + .01), P(b, -.10, rz), P(a, -.10, rz)], [sx * .8, sy * .8, .6], capC);
        m.quad([P(a, -.10, rz), P(b, -.10, rz), P(b, -.10, doorTop + .01), P(a, -.10, doorTop + .01)], [-sx, -sy, 0], doorFrameC);
      } else {
        m.quad([P(a, .06, doorTop), P(b, .06, doorTop), P(b, .02, doorTop + .42), P(a, .02, doorTop + .42)], [sx, sy, 0], lineC);
        m.quad([P(a, -.12, doorTop + .42), P(b, -.12, doorTop + .42), P(b, -.12, headH), P(a, -.12, headH)], [sx, sy, 0], ceilC);
        m.quad([P(a, .02, doorTop + .42), P(b, .02, doorTop + .42), P(b, .02, headH), P(a, .02, headH)], [-sx, -sy, 0], ceilC);
        m.quad([P(a, .06, doorTop + .42), P(b, .06, doorTop + .42), P(b, .02, headH), P(a, .02, headH)], [sx, sy, 0], ceilC);
        m.quad([P(a, .02, headH), P(b, .02, headH), P(b, .02, z + l.ceil), P(a, .02, z + l.ceil)], [sx, sy, 0], wallC);
      }
      if (isTampines && lineEw) {
        // terracotta-brown fascia beam along the platform edge, over the screen doors
        const fz0 = z + l.ceil - 1.0, fz1 = z + l.ceil - .48, o0 = .04, o1 = .32;
        m.quad([P(a, o1, fz0), P(b, o1, fz0), P(b, o1, fz1), P(a, o1, fz1)], [sx, sy, 0], terracottaC);
        m.quad([P(a, o0, fz0), P(b, o0, fz0), P(b, o0, fz1), P(a, o0, fz1)], [-sx, -sy, 0], terracottaC);
        m.quad([P(a, o0, fz0), P(b, o0, fz0), P(b, o1, fz0), P(a, o1, fz0)], [0, 0, -1], terracottaC);
        m.quad([P(a, o0, fz1), P(b, o0, fz1), P(b, o1, fz1), P(a, o1, fz1)], [0, 0, 1], terracottaC);
      }
    }
    if ((isEunos || ewElevated || isTampines) && lineEw && edge && edge.length > 1) {
      // red boarding arrows on the platform floor in front of each train door
      for (let i = 0; i + 1 < edge.length; i++) {
        const a = edge[i]!, b = edge[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1];
        if (Math.abs(dx) < .05) continue;
        const dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, toward = sideOf(i), sx = toward[0], sy = toward[1];
        const lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]);
        for (const d of DOORS) {
          if (d < lo || d >= hi) continue;
          const tt = (d - a[0]) / dx, bx = a[0] + dx * tt, by = a[1] + dy * tt;
          const p = (t: number, off: number): [number, number, number] => [bx + ux * t + sx * off, by + uy * t + sy * off, z + .009];
          for (const side of [-1, 1]) {
            const t0 = side * 1.15;
            m.quad([p(t0 - .055, 1.98), p(t0 + .055, 1.98), p(t0 + .055, 1.48), p(t0 - .055, 1.48)], [0, 0, 1], redC);
            m.tri([p(t0 - .19, 1.48), p(t0 + .19, 1.48), p(t0, 1.12)], [0, 0, 1], redC);
          }
        }
      }
    }
  }

  // --- stairs and escalators between floors, and the stairwells up to the street
  for (const r of plan.ramps) {
    const out = r.exit >= 0, e = out ? plan.exits[r.exit]! : null, rise = r.z1 - r.z0, n = Math.max(3, Math.ceil(Math.abs(rise) / .2));
    const dx = r.bx - r.ax, dy = r.by - r.ay, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, lx = -uy, ly = ux;
    const P = (s: number, c: number, zz: number): [number, number, number] => [r.ax + ux * s + lx * c, r.ay + uy * s + ly * c, zz];
    const hAt = (s: number) => r.z0 + (r.z1 - r.z0) * (s / dl);
    const esc = r.kind === 'escalator';
    const begin = m.a.length / STRIDE; m.exit = r.exit;
    const flatQ = (p0: [number, number], p1: [number, number], c: Col, zz: number) => m.quad([[p0[0], p0[1], zz], [p1[0], p1[1], zz], [p1[0], p1[1], zz], [p0[0], p0[1], zz]], [0, 0, 1], c);
    void flatQ;
    if (esc) {
      for (let i = 0; i < n; i++) {
        const s0 = dl * i / n, s1 = dl * (i + 1) / n, zt = hAt(s1);
        const topC = i < 2 || i > n - 3 ? colOf('#d9b53a') : steelDarkC;
        m.quad([P(s0, -r.hw, zt), P(s1, -r.hw, zt), P(s1, r.hw, zt), P(s0, r.hw, zt)], [0, 0, 1], topC);
        m.quad([P(s0, -r.hw, zt - .18), P(s0, r.hw, zt - .18), P(s0, r.hw, zt), P(s0, -r.hw, zt)], [ux, uy, 0], steelDarkC);
      }
      for (const c of [-r.hw + .06, r.hw - .06]) {
        m.quad([P(0, c, r.z0), P(dl, c, r.z1), P(dl, c, r.z1 + .85), P(0, c, r.z0 + .85)], [lx, ly, 0], steelC);
        m.quad([P(0, c, r.z0 + .85), P(dl, c, r.z1 + .85), P(dl, c, r.z1 + .98), P(0, c, r.z0 + .98)], [lx, ly, 0], blackC);
      }
    } else {
      for (let i = 0; i < n; i++) {
        const s0 = dl * i / n, s1 = dl * (i + 1) / n, zt = hAt(s1) + .03;
        const stepC = i < 2 || i > n - 3 ? colOf('#8f918d', 3) : colOf('#b9b6ad', 3);
        m.quad([P(s0, -r.hw, zt), P(s1, -r.hw, zt), P(s1, r.hw, zt), P(s0, r.hw, zt)], [0, 0, 1], stepC);
        m.quad([P(s0, -r.hw, zt - .17), P(s0, r.hw, zt - .17), P(s0, r.hw, zt), P(s0, -r.hw, zt)], [ux, uy, 0], colOf('#4e4a46'));
        m.quad([P(s0, -r.hw, zt - .02), P(s0, r.hw, zt - .02), P(s0, r.hw, zt + .002), P(s0, -r.hw, zt + .002)], [ux, uy, 0], colOf('#d8b23a'));
      }
      for (const side of [-1, 1]) {
        const c = side * (r.hw + .05);
        m.quad([P(0, c, r.z0 + .1), P(dl, c, r.z1 + .1), P(dl, c, r.z1 + .92), P(0, c, r.z0 + .92)], [lx, ly, 0], glassC);
        m.quad([P(0, c, r.z0 + .92), P(dl, c, r.z1 + .92), P(dl, c, r.z1 + 1.0), P(0, c, r.z0 + 1.0)], [lx, ly, 0], steelC);
      }
    }
    if (e) {
      const steps = 24, top = e.g + .25;
      for (let i = 0; i < steps; i++) {
        const s0 = dl * i / steps, s1 = dl * (i + 1) / steps, za = Math.min(top, hAt(s0) + 3.6), zb = Math.min(top, hAt(s1) + 3.6);
        const A = P(s0, 0, 0), B = P(s1, 0, 0);
        for (const [c, f] of [[-r.hw, 1], [r.hw, -1]] as const) {
          const nn: [number, number, number] = [lx * f, ly * f, 0];
          m.quad([[A[0] + lx * c, A[1] + ly * c, hAt(s0) - .7], [B[0] + lx * c, B[1] + ly * c, hAt(s1) - .7], [B[0] + lx * c, B[1] + ly * c, zb], [A[0] + lx * c, A[1] + ly * c, za]], nn, wallC);
          const t0 = Math.min(top, hAt(s0) + 2.4), t1 = Math.min(top, hAt(s1) + 2.4);
          if (t1 - t0 > .05) m.quad([[A[0] + lx * c, A[1] + ly * c, t0], [B[0] + lx * c, B[1] + ly * c, t1], [B[0] + lx * c, B[1] + ly * c, t1 + .04], [A[0] + lx * c, A[1] + ly * c, t0 + .04]], nn, jointC);
        }
        if (zb < top) m.quad([[A[0] + lx * r.hw, A[1] + ly * r.hw, za], [B[0] + lx * r.hw, B[1] + ly * r.hw, zb], [B[0] - lx * r.hw, B[1] - ly * r.hw, zb], [A[0] - lx * r.hw, A[1] - ly * r.hw, za]], [0, 0, -1], ceilC);
        else if (za < top) m.quad([[A[0] + lx * r.hw, A[1] + ly * r.hw, za], [A[0] - lx * r.hw, A[1] - ly * r.hw, za], [A[0] - lx * r.hw, A[1] - ly * r.hw, top], [A[0] + lx * r.hw, A[1] + ly * r.hw, top]], [-ux, -uy, 0], wallC);
      }
      const endS = dl + 2;
      const land = (s0: number, s1: number, c0: number, c1: number, zz: number, c2: Col, up = 1) => {
        const q = [P(s0, c0, zz), P(s1, c0, zz), P(s1, c1, zz), P(s0, c1, zz)];
        m.quad(up > 0 ? q : [q[3]!, q[2]!, q[1]!, q[0]!], [0, 0, up], c2);
      };
      land(dl, endS, -r.hw, r.hw, e.g, floorC);
      for (const c of [-r.hw - .15, r.hw + .15]) {
        m.quad([P(0, c, e.g), P(endS, c, e.g), P(endS, c, e.g + 1.15), P(0, c, e.g + 1.15)], [lx * Math.sign(c), ly * Math.sign(c), 0], steelC);
        m.quad([P(0, c, e.g), P(endS, c, e.g), P(endS, c, e.g + .35), P(0, c, e.g + .35)], [lx * Math.sign(c), ly * Math.sign(c), 0], colOf('#8f918d', 3));
      }
      const cx = r.ax + ux * (dl + 1), cy = r.ay + uy * (dl + 1);
      m.box(cx - 2, cx + 2, cy - 2, cy + 2, e.g + 3.1, e.g + 3.3, steelC);
      for (const su of [-1, 1]) for (const sv of [-1, 1]) m.box(cx + su * 1.7 - .06, cx + su * 1.7 + .06, cy + sv * 1.7 - .06, cy + sv * 1.7 + .06, e.g, e.g + 3.1, steelC);
      boardDir({ kind: 'exit', key: 'exit' + e.code, text: [e.code] }, [r.bx, r.by], e.g + 2.4, 3.2, .6, [ux, uy]);
      street.push([begin, m.a.length / STRIDE]);
      backs.quad([[r.ax - ux * .1, r.ay - uy * .1, r.z0 - .6], [r.ax - ux * .1, r.ay - uy * .1, r.z0 + 3.4], [r.bx, r.by, r.z0 + 3.4], [r.bx, r.by, r.z0 - .6]], [ux, uy, 0], slabC);
    }
    m.exit = -1;
  }

  // --- fixed furniture
  for (const b of site.blocks) {
    const z = levelZ(site, b.level), [u0, u1, v0, v1] = b.rect, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    if (b.kind === 'column') {
      const navyCol = eunosLike && ewPlatformLevel(b.level);
      if (navyCol) {
        // Eunos: white square columns with navy skirts and caps
        m.box(u0, u1, v0, v1, z, z + b.h, colOf('#efede6'));
        m.box(u0 - .03, u1 + .03, v0 - .03, v1 + .03, z, z + .62, navyC);
        m.box(u0 - .03, u1 + .03, v0 - .03, v1 + .03, z + b.h - .16, z + b.h, navyC);
      } else if (style.columns.shape === 'ribbed') m.ribbed(mu, mv, Math.min(u1 - u0, v1 - v0) / 2, z, z + b.h);
      else if (style.columns.shape === 'round') {
        const rad = Math.min(u1 - u0, v1 - v0) / 2, nn = 12;
        for (let k = 0; k < nn; k++) {
          const a = k / nn * Math.PI * 2, c2 = (k + 1) / nn * Math.PI * 2, a0: [number, number, number] = [mu + Math.cos(a) * rad, mv + Math.sin(a) * rad, z], a1: [number, number, number] = [mu + Math.cos(a) * rad, mv + Math.sin(a) * rad, z + b.h], b0: [number, number, number] = [mu + Math.cos(c2) * rad, mv + Math.sin(c2) * rad, z], b1: [number, number, number] = [mu + Math.cos(c2) * rad, mv + Math.sin(c2) * rad, z + b.h];
          m.quad([a0, b0, b1, a1], [Math.cos((a + c2) / 2), Math.sin((a + c2) / 2), 0], colC);
        }
        m.box(mu - rad - .03, mu + rad + .03, mv - rad - .03, mv + rad + .03, z, z + .15, colBand);
      } else { m.box(u0, u1, v0, v1, z, z + b.h, colC); m.box(u0 - .02, u1 + .02, v0 - .02, v1 + .02, z, z + .15, colBand); }
    } else if (b.kind === 'gate') {
      m.box(u0, u1, v0, v1, z, z + .98, steelC); m.box(u0, u1, v0, v1, z + .98, z + b.h, blackC);
      for (const side of [-1, 1]) {
        m.box(mu - .25, mu + .25, side < 0 ? v0 - .05 : v1, side < 0 ? v0 : v1 + .05, z + .55, z + 1, redC);
        m.quad([[mu + side * .82 - .05, mv - .08, z + b.h], [mu + side * .82 + .05, mv - .08, z + b.h], [mu + side * .82 + .05, mv + .08, z + b.h], [mu + side * .82 - .05, mv + .08, z + b.h]], [0, 0, 1], greenC);
      }
    } else if (b.kind === 'barrier') {
      g.box(u0 + .08, u1 - .08, v0, v1, z + .1, z + 1.1, glassC); m.box(u0, u1, v0, v1, z + 1.1, z + 1.18, steelC);
      for (let v = v0; v < v1; v += 1.5) m.box(u0, u1, v, v + .08, z, z + 1.1, steelC);
    } else if (b.kind === 'booth') {
      m.box(u0, u1, v0, v1, z, z + 1.05, colOf('#c4c7c8')); g.box(u0, u1, v0, v1, z + 1.05, z + 2.5, glassC); m.box(u0, u1, v0, v1, z + 2.5, z + b.h, steelC);
      for (let u = u0; u <= u1; u += Math.max(.8, (u1 - u0) / 4)) m.box(u - .04, u + .04, v0 - .02, v0 + .04, z + 1.05, z + 2.5, steelC);
      board({ kind: 'way', key: 'service', text: ['', '', 'Passenger Service'] }, mu, v0 - .05, z + 2.55, 2.8, .42, false);
    } else {
      m.box(u0, u1, v0, v1, z, z + b.h, steelDarkC);
      m.flat([u0 + .1, u1 - .1, v1, v1 + .01], z + 1.5, screenC);
      m.quad([[u0 + .2, v1 + .01, z + 1.1], [u1 - .2, v1 + .01, z + 1.1], [u1 - .2, v1 + .01, z + 1.7], [u0 + .2, v1 + .01, z + 1.7]], [0, 1, 0], screenC);
    }
  }

  // --- signs from the plan
  const concId = site.levels[0]!.id, concZ = site.levels[0]!.z;
  const gateRow = site.blocks.filter((b) => b.kind === 'gate'); let gateU = 0, gateV = 0;
  if (gateRow.length) { gateU = gateRow.reduce((a, b) => a + (b.rect[0] + b.rect[1]) / 2, 0) / gateRow.length; gateV = (Math.min(...gateRow.map((b) => b.rect[2])) + Math.max(...gateRow.map((b) => b.rect[3]))) / 2; }
  const codes = site.codes.map((c) => c[0]).join(' ');
  board({ kind: 'way', key: 'gate-exits', text: ['', '', 'Exits ' + codes] }, gateU, gateV + 2, concZ + 2.9, 3.4, .64, false);
  board({ kind: 'way', key: 'gate-exits2', text: ['', '', 'Exits ' + codes] }, gateU, gateV - 2, concZ + 2.9, 3.4, .64, false);
  const seenLevels = new Set<string>();
  for (const f of site.flights) {
    const targetLevel = f.lo === concId ? f.hi : f.lo;
    if (seenLevels.has(targetLevel)) continue; seenLevels.add(targetLevel);
    const tr = site.tracks.find((t) => t.level === targetLevel); if (!tr) continue;
    const a = f.a ?? [f.from, (f.v[0] + f.v[1]) / 2], b = f.b ?? [f.to, (f.v[0] + f.v[1]) / 2];
    const head = f.hi === concId ? b : a, dirx = b[0] - a[0], diry = b[1] - a[1], dl = Math.hypot(dirx, diry) || 1;
    const hz = f.hi === concId ? concZ + 2.95 : levelZ(site, f.hi) + 2.95;
    boardDir({ kind: 'way', key: 'flight' + targetLevel, text: [tr.letter, tr.line, 'to ' + tr.to] }, head, hz, 2.8, .52, [dirx / dl, diry / dl]);
  }
  for (const t of site.tracks) {
    const edge = t.edge; if (!edge || edge.length < 2) continue;
    const z = levelZ(site, t.level);
    for (const frac of [.25, .75]) {
      const idx = Math.min(edge.length - 2, Math.floor((edge.length - 1) * frac));
      const a = edge[idx]!, b = edge[idx + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1;
      boardDir({ kind: 'name', key: 'name' + t.line, text: [t.line] }, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z + 2.75, 3.6, .7, [dx / dl, dy / dl]);
    }
  }
  for (const ram of plan.ramps) {
    if (ram.exit < 0) continue;
    const e = plan.exits[ram.exit]!;
    const dx = ram.bx - ram.ax, dy = ram.by - ram.ay, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
    if (dl > .1) {
      const p: [number, number] = [ram.ax + ux * 1.2, ram.ay + uy * 1.2];
      boardDir({ kind: 'way', key: 'passage' + e.code, text: [e.code, 'exit', 'Exit ' + e.code] }, p, concZ + 2.85, 3.0, .56, [-uy, ux]);
    }
  }
  if (site.art) boardDir({ kind: 'art', key: 'art', text: [] }, [-20, 0], concZ + .7, 8, 1.8, [1, 0]);

  if (backs.a.length) { const at = m.a.length / STRIDE; m.a = m.a.concat(backs.a); street.push([at, m.a.length / STRIDE]); }
  return { solid: m.a, glass: g.a, signs, street };
}

/** Is a grid-edge midpoint on a track's screen-door line? */
function nearTrackEdge(site: Site, level: string, u: number, v: number): boolean {
  for (const t of site.tracks) {
    if (t.level !== level || !t.edge) continue;
    for (let i = 0; i + 1 < t.edge.length; i++) {
      const a = t.edge[i]!, b = t.edge[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const tt = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / l2)), px = a[0] + dx * tt, py = a[1] + dy * tt;
      if (Math.hypot(u - px, v - py) < .62) return true;
    }
  }
  return false;
}
/** Extend a sampled centreline straight on at both ends. */
function extendPath(path: [number, number][], reach: number): [number, number][] {
  if (path.length < 2) return path;
  const a = path[0]!, b = path[1]!, e = path[path.length - 1]!, d = path[path.length - 2]!;
  const la = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, le = Math.hypot(e[0] - d[0], e[1] - d[1]) || 1, k = Math.min(reach, 40);
  return [[a[0] - (b[0] - a[0]) / la * k, a[1] - (b[1] - a[1]) / la * k], ...path, [e[0] + (e[0] - d[0]) / le * k, e[1] + (e[1] - d[1]) / le * k]];
}
