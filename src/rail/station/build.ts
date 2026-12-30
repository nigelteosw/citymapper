/** The looks of a station, built from its plan as triangles in the station's own frame: colours and materials read off photographs, low in
 * detail. Position, normal, colour and way, atlas uv, and which way out it belongs to (-1: none). Colour alpha: up to 1 cover, 2 lit, 3 speckled stone. */
import { CELL, type Plan, type Ramp } from './plan.ts';
import { levelZ, SILL, type Rect } from './site.ts';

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

export function build(plan: Plan): Built {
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