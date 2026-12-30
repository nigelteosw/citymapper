/** Walks a plan and places the parts: the looks of a station as triangles in plan coordinates. Pure data, so it runs in the worker. */
import { balustrade, board, booth, C, column, entrance, flight, gate, lift, machine, material, Mesh, seat, shop, STRIDE, type Col, type Sign } from './parts.ts';
import { footprint, inside, opening, type Floor, type Plan } from './plan.ts';
import { GAP, local, place, SILL, type Pt, type Track } from './site.ts';
import { carLayout } from '../model.ts';
import { LINE_STOCK, STOCK } from '../fleet.ts';

export interface Built { solid: Float32Array; glass: Float32Array; signs: Sign[]; /** Vertex ranges of `solid` seen from the street. */ street: [number, number][] }

/** Door middles along a line's stopped train. */
export function doors(line: string): number[] {
  const s = STOCK[LINE_STOCK[line]![0]!]!, pitch = (s.length - .3) / s.doors;
  return carLayout(s).flatMap((c) => Array.from({ length: s.doors }, (_, i) => c.offset + (i + .5 - s.doors / 2) * pitch)).sort((a, b) => a - b);
}

/** A convex polygon cut in two by the line through a and b: what lies to its left, and to its right. */
function cut(poly: Pt[], a: Pt, b: Pt): [Pt[], Pt[]] {
  const left: Pt[] = [], right: Pt[] = [], side = (p: Pt) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!, s = side(p), t = side(q);
    if (s >= 0) left.push(p); if (s <= 0) right.push(p);
    if (s * t < 0) { const k = s / (s - t), x: Pt = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; left.push(x); right.push(x); }
  });
  return [left, right];
}
/** What is left of a convex polygon with others taken out of it, in convex pieces. */
function without(poly: Pt[], holes: Pt[][]): Pt[][] {
  let pieces = [poly];
  for (const h of holes) pieces = pieces.flatMap((p) => {
    const out: Pt[][] = []; let rest = p;
    for (let i = 0; i < h.length && rest.length > 2; i++) { const [l, r] = cut(rest, h[i]!, h[(i + 1) % h.length]!); if (r.length > 2) out.push(r); rest = l; }
    return out;
  });
  return pieces;
}
/** The stretches of a polygon's edge a-b that lie outside all of `cover`, as ranges of 0 to 1, looking a little to the outside. */
function bare(a: Pt, b: Pt, cover: Pt[][]): [number, number][] {
  const ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey), nx = ey / l * .03, ny = -ex / l * .03;
  let out: [number, number][] = [[0, 1]];
  for (const q of cover) {
    let t0 = 0, t1 = 1;
    for (let i = 0; i < q.length && t0 < t1; i++) {
      const c = q[i]!, d = q[(i + 1) % q.length]!, fx = d[0] - c[0], fy = d[1] - c[1];
      const at = fx * (a[1] + ny - c[1]) - fy * (a[0] + nx - c[0]), per = fx * ey - fy * ex;
      if (Math.abs(per) < 1e-9) { if (at < 0) t1 = -1; } else if (per > 0) t0 = Math.max(t0, -at / per); else t1 = Math.min(t1, -at / per);
    }
    if (t0 < t1) out = out.flatMap(([s, e]): [number, number][] => [[s, Math.min(e, t0)], [Math.max(s, t1), e]]).filter(([s, e]) => e - s > 1e-3);
  }
  return out;
}

export function build(plan: Plan): Built {
  const m = new Mesh(), g = new Mesh(), backs = new Mesh(), signs: Sign[] = [], S = plan.station, b1 = plan.concourse, street: [number, number][] = [];
  const main = S.groups[0]!, extras = S.facts.extras ?? [], mats = S.materials;
  const floorCol = material(mats.floor, C.terrazzo), wallCol = material(mats.wall, C.panel), ceilCol = material(mats.ceiling, C.ceil);
  const way = (text: string[], u: number, v: number, z: number, w = 3, alongU = true) => board(m, signs, { kind: 'way', key: text.join('|'), text }, u, v, z, w, w * 3 / 16, alongU);
  const nearTrack = (p: Pt, z: number) => S.groups.some((q) => { const [u, v] = local(q, p[0], p[1]); return q.platforms.some((f) => Math.abs(f.z - z) < .2 && Math.abs(u) < f.half + .1 && f.tracks.some((t) => Math.abs(v - t.v) < GAP + .15)); });

  // floors, ceilings and walls
  const levels = [...new Set(plan.floors.map((f) => f.z))];
  for (const z of levels) {
    const floors = plan.floors.filter((f) => f.z === z), openings = plan.flights.flatMap((f) => { const q = opening(f, z); return q ? [q] : []; });
    const holes = [...openings, ...plan.voids.filter((v) => v.z === z).map((v) => v.poly)];
    // where a flight goes up through this level's ceiling
    const up = (f: Floor) => plan.flights.flatMap((q) => {
      if (Math.abs(q.z0 - z) > .1 && !(q.z0 < z && q.z1 > z + f.ceil)) return [];
      const from = Math.max(0, q.len * (z + f.ceil - 2.6 - q.z0) / (q.z1 - q.z0)), to = q.exit >= 0 ? q.len : Math.min(q.len, q.len * (z + f.ceil + 1 - q.z0) / (q.z1 - q.z0));
      return to > from ? [footprint({ a: [q.a[0] + q.d[0] * from, q.a[1] + q.d[1] * from], d: q.d, len: to - from, w: q.w })] : [];
    });
    for (const f of floors) {
      m.frame([0, 0], 0);
      for (const p of without(f.poly, holes)) m.fan(p, z + (f.kind === 'mall' ? .004 : 0), f.kind === 'mall' ? C.timber : floorCol);
      // the ceiling also stops short of the openings in the floor above
      const above = plan.voids.filter((v) => Math.abs(v.z - z - 7) < 1).map((v) => v.poly);
      for (const p of without(f.poly, [...up(f), ...above])) m.fan(p, z + f.ceil, f.kind === 'mall' ? C.cove : ceilCol, -1);
      // strip lights, in rows along the first platforms
      const local_ = f.poly.map((p) => local(main, p[0], p[1])), us = local_.map((p) => p[0]), vs = local_.map((p) => p[1]);
      m.frame(main.c, main.h);
      for (let v = Math.ceil(Math.min(...vs) / 4.5) * 4.5; v < Math.max(...vs) - .2; v += 4.5) for (let u = Math.ceil(Math.min(...us) / 4) * 4; u + 1.6 < Math.max(...us); u += 4) {
        const corners = [place(main, u, v), place(main, u + 1.6, v), place(main, u + 1.6, v + .18), place(main, u, v + .18)];
        if (corners.every((p) => inside(f.poly, p[0], p[1])) && !up(f).some((h) => corners.some((p) => inside(h, p[0], p[1])))) m.flat(u, u + 1.6, v, v + .18, z + f.ceil - .02, C.light, -1);
      }
    }
    // walls: the edges of floor that no other floor or stair takes up
    for (const f of floors) f.poly.forEach((a, i) => {
      const b = f.poly[(i + 1) % f.poly.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (const [s, e] of bare(a, b, [...floors.filter((q) => q !== f).map((q) => q.poly), ...openings])) {
        const t0 = s * l, t1 = e * l, mid: Pt = [a[0] + (b[0] - a[0]) * (s + e) / 2, a[1] + (b[1] - a[1]) * (s + e) / 2];
        if (nearTrack(mid, z)) continue;   // screen doors stand here
        m.frame(a, h);
        // in the frame of the edge the floor lies to the left (+v). Darker toward the floor, as light from above leaves it.
        const slab = (z0: number, z1: number, c: Col, d = 0) => m.quad([[t0, d, z0], [t1, d, z0], [t1, d, z1], [t0, d, z1]], [0, 1, 0], c);
        const dim: Col = [wallCol[0] * .86, wallCol[1] * .86, wallCol[2] * .86, wallCol[3]];
        slab(z, z + .9, dim); slab(z + .9, z + f.ceil, wallCol); slab(z, z + .12, C.steelDark, .01); slab(z + 2.4, z + 2.43, C.joint, .012);
        for (let t = Math.ceil(t0 / 1.5) * 1.5; t < t1; t += 1.5) m.quad([[t, .014, z], [t + .025, .014, z], [t + .025, .014, z + f.ceil], [t, .014, z + f.ceil]], [0, 1, 0], C.joint);
        if (f.kind === 'mall') for (let t = t0 + .3, n = 0; t + 3.4 <= t1; t += 3.8, n++) shop(m, g, signs, SHOPS[(n + i) % SHOPS.length]!, t, t + 3.4, 0, 1, z);
      }
    });
    // glass round the openings: the long sides and the far end of a stair well, and every side of a gallery
    m.frame([0, 0], 0); g.frame([0, 0], 0);
    const rails = (poly: Pt[], sides: number[]) => { for (const i of sides) { const a = poly[i]!, b = poly[(i + 1) % poly.length]!; const at = Math.atan2(b[1] - a[1], b[0] - a[0]); m.frame(a, at); g.frame(a, at); balustrade(m, g, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), 0, z); } };
    for (const f of plan.flights) if (f.exit < 0 && Math.abs(f.z1 - z) < .1) rails(opening(f, z)!, [0, 2, 3]);
    for (const v of plan.voids) if (v.z === z) rails(v.poly, [0, 1, 2, 3]);
  }

  // platforms: screen doors, the track behind them, and the floor's markings
  for (const group of S.groups) for (const p of group.platforms) for (const t of p.tracks) {
    const z = p.z, half = p.half, mid = (p.v0 + p.v1) / 2, s = Math.sign(t.v - mid), edge = t.v - s * GAP, rz = z - SILL;
    m.frame(group.c, group.h); g.frame(group.c, group.h);
    /** v at a distance from the platform edge toward the track, and a span between two. */
    const at = (d: number) => edge + s * d, V = (a: number, b: number): [number, number] => [Math.min(at(a), at(b)), Math.max(at(a), at(b))];
    const bar = (u0: number, u1: number, z0: number, z1: number, c: Col, d = .12) => m.box(u0, u1, ...V(0, d), z + z0, z + z1, c);
    bar(-half, half, 2.35, 2.95, C.frame); bar(-half, half, 0, .08, C.steel);
    let from = -half; const list = doors(t.line).filter((d) => Math.abs(d) < half - .7);
    for (const d of [...list, half + .8]) {
      // fixed glazing up to this door, then its two leaves
      const to = Math.min(half, d - .8);
      if (to > from) { g.box(from, to, ...V(.04, .07), z + .08, z + 2.35, C.glass); for (let u = from; u <= to; u += Math.max(.5, (to - from) / Math.max(1, Math.round((to - from) / 1.6)))) bar(u - .04, u + .04, 0, 2.35, C.frame); }
      from = d + .8;
      if (d > half) continue;
      for (const u of [d - .8, d - .05, d, d + .75]) bar(u, u + .05, 0, 2.35, C.frame, .14); g.box(d - .75, d + .75, ...V(.05, .08), z + .08, z + 2.35, C.glass); bar(d - .75, d + .75, 1.05, 1.12, C.steel, .1);
      m.flat(d - .8, d + .8, ...V(-1.3, -.05), z + .006, C.dark);
      for (const side of [-1, 1]) { m.flat(d + side * 1.05 - .05, d + side * 1.05 + .05, ...V(-1.3, -.1), z + .007, C.red); m.quad([[d + side * 1.0, at(-1.3), z + .007], [d + side * 1.1, at(-1.3), z + .007], [d + side * 1.6, at(-1.85), z + .007], [d + side * 1.5, at(-1.85), z + .007]], [0, 0, 1], C.red); }
    }
    m.flat(-half, half, ...V(-2.1, -1.9), z + .005, C.tactile);
    for (let u = -half + 4; u < half; u += 9.6) board(m, signs, { kind: 'name', key: 'name' + t.line, text: [t.line] }, u, at(-.01), z + 2.38, Math.min(6, half / 2), .55, false);
    for (const u of [-.7, -.1, .42, .75].map((q) => q * half)) way([t.letter, t.line, t.to], u, at(-1.7), z + 3.05, 2.6);
    // the angled white louvres over the doors, then plain wall
    m.quad([[-half, at(.1), z + 2.95], [half, at(.1), z + 2.95], [half, at(.65), z + 3.6], [-half, at(.65), z + 3.6]], [0, -s, -.6], C.cove);
    for (let u = -half; u < half; u += .7) m.quad([[u, at(.09), z + 2.95], [u + .08, at(.09), z + 2.95], [u + .08, at(.64), z + 3.6], [u, at(.64), z + 3.6]], [0, -s, -.6], C.joint);
    m.box(-half, half, ...V(.65, .75), z + 3.6, z + Math.max(p.ceil, 4.3), C.panel);
    // trackway, and the tunnels on from each end; a wall behind, unless another track lies there
    const open = group.platforms.some((q) => Math.abs(q.z - p.z) < 1 && q.tracks.some((o) => o !== t && (o.v - t.v) * s > 0 && Math.abs(o.v - t.v) < 6));
    const wide = open ? GAP + Math.abs(group.platforms.flatMap((q) => q.tracks).find((o) => o !== t && (o.v - t.v) * s > 0 && Math.abs(o.v - t.v) < 6)!.v - t.v) / 2 : GAP + 2.3;
    m.flat(-half, half, ...V(0, wide), rz - .25, C.track);
    m.quad([[-half, edge, rz - .25], [half, edge, rz - .25], [half, edge, z], [-half, edge, z]], [0, s, 0], C.slab);
    for (const r of [-.72, .72]) m.box(-90, 90, t.v + r - .04, t.v + r + .04, rz - .12, rz, C.rail);
    if (!open) m.box(-half, half, ...V(wide, wide + .2), rz - .25, z + p.ceil, C.slab);
    m.flat(-half, half, ...V(0, wide), z + p.ceil, C.tunnel, -1);
    for (const end of [-1, 1]) {
      const a = Math.min(end * half, end * 90), b = Math.max(end * half, end * 90), top = rz + 4.8;
      m.flat(a, b, ...V(0, wide), rz - .25, C.tunnel); m.flat(a, b, ...V(0, wide), top, C.tunnel, -1);
      for (const q of open ? [0] : [0, wide]) m.quad([[a, at(q), rz - .25], [b, at(q), rz - .25], [b, at(q), top], [a, at(q), top]], [0, -s, 0], C.tunnel);
      m.quad([[end * 90, edge, rz - .25], [end * 90, at(wide), rz - .25], [end * 90, at(wide), top], [end * 90, edge, top]], [-end, 0, 0], C.black);
      // headwall round the tunnel mouth, and the platform's end
      if (z + p.ceil > top) m.quad([[end * half, edge, top], [end * half, at(wide), top], [end * half, at(wide), z + p.ceil], [end * half, edge, z + p.ceil]], [-end, 0, 0], C.slab);
      m.quad([[end * half, edge, z], [end * half, at(wide), z], [end * half, at(wide), rz - .25], [end * half, edge, rz - .25]], [end, 0, 0], C.slab);
    }
  }

  // stairs and escalators between floors, and up to the street
  for (const f of plan.flights) {
    const h = Math.atan2(f.d[1], f.d[0]), rise = f.z1 - f.z0, out = f.exit >= 0;
    m.frame(f.a, h); g.frame(f.a, h);
    const begin = m.a.length / STRIDE; m.exit = g.exit = f.exit;
    flight(m, g, f.len, f.w, f.z0, rise, f.kind === 'escalator', out);
    if (out) {
      const w = plan.ways[f.exit]!;
      entrance(m, g, signs, { kind: 'exit', key: 'exit' + w.code, text: [w.code, w.mall ? w.to : ''] }, f.len, f.w, f.z0, f.z1);
      street.push([begin, m.a.length / STRIDE]);
      // beyond the foot, seen from the street only: inside, the passage goes on
      backs.frame(f.a, h); backs.exit = f.exit; backs.quad([[-.1, -f.w / 2, f.z0], [-.1, f.w / 2, f.z0], [-.1, f.w / 2, f.z0 + 3.6], [-.1, -f.w / 2, f.z0 + 3.6]], [1, 0, 0], C.slab);
      // over the passage at the foot, where it leads
      m.exit = -1;
      way([w.code, 'exit', w.to], -2, 0, f.z0 + 2.85, 3.2);
    }
    m.exit = g.exit = -1;
  }

  // fixed furniture
  for (const b of plan.blocks) {
    m.frame(b.c, b.h); g.frame(b.c, b.h);
    if (b.kind === 'column') column(m, 0, 0, b.l, b.z, b.tall, b.z < b1 - 1 || !extras.length);
    else if (b.kind === 'gate') gate(m, b.l, b.w, b.z, b.tall);
    else if (b.kind === 'barrier') { m.frame(b.c, b.h + Math.PI / 2); g.frame(b.c, b.h + Math.PI / 2); balustrade(m, g, -b.w / 2, b.w / 2, 0, b.z); }
    else if (b.kind === 'lift') lift(m, g, b.l, b.z, b.tall);
    else if (b.kind === 'seat') seat(m, b.l, b.w, b.z);
    else if (b.kind === 'booth') booth(m, g, signs, b.l, b.w, b.z, b.tall);
    else machine(m, b.l, b.w, b.z, b.tall);
  }

  // signs at the stairs: down to each platform from the concourse, and up from each platform
  for (const f of plan.flights) {
    if (f.exit >= 0) continue;
    const h = Math.atan2(f.d[1], f.d[0]); m.frame(f.a, h);
    way(['', '', f.z1 >= b1 - .1 ? '↑ Exit' : '↑ Exit · Upper platforms'], -1.2, 0, f.z0 + 3, 2.2);
    if (f.kind !== 'escalator' && plan.flights.some((q) => q !== f && q.kind === 'escalator' && q.z0 === f.z0 && Math.hypot(q.a[0] - f.a[0], q.a[1] - f.a[1]) < 6)) continue;
    const group = S.groups.find((q) => q.platforms.some((p) => Math.abs(p.z - f.z0) < .1 && Math.abs(local(q, ...f.a)[0]) < p.half + 1)) ?? main;
    const below = group.platforms.filter((p) => Math.abs(p.z - f.z0) < .1).flatMap((p) => p.tracks);
    const text = (t: Track) => [t.letter, t.line, '↓ ' + t.to];
    below.slice(0, 2).forEach((t, i) => way(text(t), f.len + 1.6, (i ? -1 : 1) * 1.7, f.z1 + 3, 3));
  }
  m.frame(main.c, main.h); g.frame(main.c, main.h);

  // what makes a station itself
  const C1 = S.facts.concourse;
  const disc = C1?.floors?.find((f) => !Array.isArray(f)) as { c: number[]; r: number } | undefined;
  if (disc && extras.includes('rotunda')) {
    const [u, v] = disc.c as [number, number], top = b1 + C1!.ceil;
    for (const [a, b, c] of [[0, 2, C.dark], [2, 3.6, C.white], [3.6, 5, C.dark], [7, 8, C.white], [8, 9.2, C.dark]] as const) m.ring(u, v, a, b, b1 + .006 + a * 1e-4, c);
    m.ring(u, v, 0, 5.6, top - .03, C.steelDark, -1); m.ring(u, v, 5.6, 6.4, top - .05, C.light, -1); m.ring(u, v, 6.4, 6.9, top - .06, C.steel, -1);
  }
  if (extras.includes('fins')) {
    // glass fins round the upper gallery, looking down on the upper platforms, the slab edge above them, and slats over the gates
    const p = main.platforms[0]!, e = Math.max(p.v1, -p.v0);
    for (const side of [-1, 1]) {
      for (let u = -p.half; u < p.half; u += .45) m.box(u, u + .06, side * (e + .25) - .1, side * (e + .25) + .1, p.z + 4.3, b1 - .6, C.fin);
      m.flat(-p.half, p.half, Math.min(side * e, side * (e + .5)), Math.max(side * e, side * (e + .5)), b1 - .6, C.slab, -1);
    }
    for (const u of C1?.gates ?? []) for (let v = -12; v <= 12; v += .5) m.box(u - 3, u + 3, v, v + .06, b1 + C1!.ceil - .35, b1 + C1!.ceil - .05, C.fin);
    way(['', '', '↑ Exit A  E'], -25, 0, b1 + 2.9); way(['', '', '↑ Exit B  C  D'], 33, 0, b1 + 2.9);
  }
  const art = S.facts.artwork;
  if (art) board(m, signs, { kind: 'art', key: 'art', text: [art.description] }, art.u, art.v, b1 + .7, art.width, 1.9, false);
  for (const l of S.facts.links ?? []) if (l.gallery) {
    const [u0, u1] = l.gallery.u as [number, number];
    way(['', '', '↑ The Shoppes at Marina Bay Sands'], (u0 + u1) / 2, l.gallery.v[0]! + 3, b1 + 2.85, 4.4, false);
    way(['', '', '↑ MRT · Bayfront'], (u0 + u1) / 2, l.gallery.lobby[2]! - 2, b1 + 2.85, 3.6, false);
  }

  if (backs.a.length) { const at = m.a.length / STRIDE; m.a = m.a.concat(backs.a); street.push([at, m.a.length / STRIDE]); }
  return { solid: new Float32Array(m.a), glass: new Float32Array(g.a), signs, street };
}
/** Made-up shop names for a mall's fronts. */
const SHOPS = ['Café', 'Books', 'Gifts', 'Bakery', 'Fashion', 'Pharmacy', 'Tea', 'Florist'];
