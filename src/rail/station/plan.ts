/** The planner: from a station's platforms and ways out, where its halls, stairs, gate lines and passages go. Pure data, no drawing, so it
 * runs in a worker. Every floor is a convex polygon; what is not floor or flight is wall. */
import { along, GAP, local, place, SILL, STOREY, type Pt, type Station } from './site.ts';

export interface Floor { z: number; ceil: number; kind: 'platform' | 'concourse' | 'passage' | 'mall'; poly: Pt[] }
/** A stair or escalator climbing from the middle of its foot `a`, `len` along the unit vector `d`. `exit` is the way out it is, or -1. */
export interface Flight { z0: number; z1: number; a: Pt; d: Pt; len: number; w: number; kind: 'stair' | 'escalator'; exit: number }
/** A solid thing standing on a floor: middle, heading, length, width and height. */
export interface Block { z: number; c: Pt; h: number; l: number; w: number; tall: number; kind: 'column' | 'gate' | 'barrier' | 'booth' | 'machine' | 'seat' | 'lift' }
export interface Way { code: string; to: string; head: Pt; d: Pt; foot: Pt; g: number; mall: boolean }
export interface Plan {
  station: Station; concourse: number; floors: Floor[]; flights: Flight[]; blocks: Block[]; ways: Way[];
  /** Openings in a floor that are not flights. */
  voids: { z: number; poly: Pt[] }[];
  /** Where the planner could not keep to its rules. */
  fails: string[];
}

/** Metres of flight for each metre climbed; half width of a way out; half the room a train sweeps. */
export const RUN = 1.75, HALF = 2, SWEPT = 1.65;

export const rect = (g: { c: Pt; h: number }, u0: number, u1: number, v0: number, v1: number): Pt[] => [place(g, u0, v0), place(g, u1, v0), place(g, u1, v1), place(g, u0, v1)];
const disc = (c: Pt, r: number): Pt[] => Array.from({ length: 24 }, (_, i) => [c[0] + r * Math.cos(i * Math.PI / 12), c[1] + r * Math.sin(i * Math.PI / 12)]);
/** A strip `w` wide from a to b, running a little past both. */
function strip(a: Pt, b: Pt, w: number): Pt[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return rect({ c: a, h }, -w / 2, l + w / 2, -w / 2, w / 2);
}
export const inside = (poly: Pt[], x: number, y: number, slack = 0): boolean => poly.every((a, i) => {
  const b = poly[(i + 1) % poly.length]!, ex = b[0] - a[0], ey = b[1] - a[1];
  return ex * (y - a[1]) - ey * (x - a[0]) >= -slack * Math.hypot(ex, ey) - 1e-7;
});
/** The part of a flight's footprint that takes the floor at height z: all of it where it rises from (it is solid underneath), and the
 * stretch near its head where it comes up through a floor. Null if it does neither. */
export function opening(f: Flight, z: number, pad = 0): Pt[] | null {
  if (z < f.z0 - .1 || z > f.z1 + .1) return null;
  const from = z < f.z0 + .1 ? 0 : Math.max(0, f.len * (z - 3.2 - f.z0) / (f.z1 - f.z0));
  return footprint({ a: [f.a[0] + f.d[0] * from, f.a[1] + f.d[1] * from], d: f.d, len: f.len - from, w: f.w }, pad);
}
/** Whether two flights get in one another's way. */
const clash = (a: Flight, b: Flight, pad: number) => [a.z0, a.z1, b.z0, b.z1].some((z) => {
  const p = opening(a, z, pad), q = opening(b, z);
  return !!p && !!q && overlap(p, q);
});
/** Whether two convex polygons overlap. */
function overlap(p: Pt[], q: Pt[]): boolean {
  return [p, q].every((s) => s.every((a, i) => {
    const b = s[(i + 1) % s.length]!, nx = b[1] - a[1], ny = a[0] - b[0];
    const of = (r: Pt[]) => r.map((v) => v[0] * nx + v[1] * ny), P = of(p), Q = of(q);
    return Math.max(...P) > Math.min(...Q) + 1e-6 && Math.max(...Q) > Math.min(...P) + 1e-6;
  }));
}
/** A flight's footprint, grown by `pad`. */
export const footprint = (f: Pick<Flight, 'a' | 'd' | 'len' | 'w'>, pad = 0): Pt[] => rect({ c: f.a, h: Math.atan2(f.d[1], f.d[0]) }, -pad, f.len + pad, -f.w / 2 - pad, f.w / 2 + pad);

export function plan(station: Station): Plan {
  const S = station, facts = S.facts, fails: string[] = [], floors: Floor[] = [], flights: Flight[] = [], blocks: Block[] = [], ways: Way[] = [], voids: Plan['voids'] = [];
  const C = facts.concourse, b1 = C?.z ?? Math.floor(Math.min(...S.doors.map((d) => d.g), 30)) - STOREY, ceil = C?.ceil ?? 4.2, main = S.groups[0]!;
  const floor = (z: number, ceil: number, kind: Floor['kind'], poly: Pt[]) => floors.push({ z, ceil, kind, poly });
  const block = (z: number, g: { c: Pt; h: number }, u: number, v: number, l: number, w: number, tall: number, kind: Block['kind']) => blocks.push({ z, c: place(g, u, v), h: g.h, l, w, tall, kind });
  /** The room a train sweeps: does anything from z0 to z1 at this spot stand in it? */
  const swept = (x: number, y: number, z0: number, z1: number) => S.groups.some((g) => {
    const [u, v] = local(g, x, y);
    return Math.abs(u) < 92 && g.platforms.some((p) => p.tracks.some((t) => Math.abs(v - t.v) < SWEPT && z1 > p.z - SILL + .1 && z0 < p.z - SILL + 3.9));
  });
  const hits = (f: Flight) => {
    for (let s = 0; s <= f.len; s += 1) for (const t of [-f.w / 2, 0, f.w / 2]) {
      const h = f.z0 + (f.z1 - f.z0) * s / f.len;
      if (swept(f.a[0] + f.d[0] * s - f.d[1] * t, f.a[1] + f.d[1] * s + f.d[0] * t, f.exit < 0 ? f.z0 : h - .7, h + 2)) return true;
    }
    return false;
  };
  const clear = (f: Flight, pad: number) => !flights.some((q) => clash(f, q, pad)) && !hits(f);

  for (const g of S.groups) for (const p of g.platforms) floor(p.z, p.ceil, 'platform', rect(g, -p.half, p.half, p.v0, p.v1));
  // a hall over each set of platforms, joined where they stand apart
  const halls = S.groups.map((g, i) => {
    const h = i === 0 && C?.hall ? C.hall : [-Math.max(...g.platforms.map((p) => Math.min(p.half + 6, 52))), Math.max(...g.platforms.map((p) => Math.min(p.half + 6, 52))), Math.max(14, ...g.platforms.map((p) => Math.max(-p.v0, p.v1) + 6))];
    const poly = rect(g, h[0]!, h[1]!, -h[2]!, h[2]!);
    floor(b1, ceil, 'concourse', poly); return { g, u0: h[0]!, u1: h[1]!, half: h[2]!, poly };
  });
  for (let i = 1; i < halls.length; i++) if (!halls.slice(0, i).some((q) => overlap(q.poly, halls[i]!.poly))) {
    const near = halls.slice(0, i).sort((a, b) => dist(a.g.c, halls[i]!.g.c) - dist(b.g.c, halls[i]!.g.c))[0]!;
    floor(b1, ceil, 'passage', strip(near.g.c, halls[i]!.g.c, 10));
  }
  for (const f of C?.floors ?? []) floor(b1, ceil, 'concourse', Array.isArray(f) ? rect(main, f[0]!, f[1]!, f[2]!, f[3]!) : disc(place(main, f.c[0]!, f.c[1]!), f.r));
  for (const v of C?.voids ?? []) voids.push({ z: b1, poly: rect(main, v[0]!, v[1]!, v[2]!, v[3]!) });

  // stairs and escalators from the platforms up
  const flight = (z0: number, z1: number, g: { c: Pt; h: number }, from: number, to: number, v: number, w: number, kind: Flight['kind']): Flight => {
    const s = Math.sign(to - from); return { z0, z1, a: place(g, from, v), d: along(g.h, s, 0), len: Math.abs(to - from), w, kind, exit: -1 };
  };
  const add = (f: Flight) => { flights.push(f); };
  if (facts.flights) {
    const Z = [b1, ...main.platforms.map((p) => p.z)];
    for (const f of facts.flights) add(flight(Z[f.lo]!, Z[f.hi]!, main, f.u[0]!, f.u[1]!, (f.v[0]! + f.v[1]!) / 2, f.v[1]! - f.v[0]!, f.kind as Flight['kind']));
  } else for (const g of S.groups) g.platforms.forEach((p, k) => {
    // to the platform of the same set next above, if it lies over this one; else to the concourse
    const up = g.platforms.slice(0, k).reverse().find((q) => q.z > p.z + 1 && Math.min(p.v1, q.v1) - Math.max(p.v0, q.v0) > 3);
    const W = p.v1 - p.v0, mid = (p.v0 + p.v1) / 2, outer = Math.abs(mid) > 0 && W < 6 ? mid + Math.sign(mid) * (W / 2 - 1.25) : mid;
    const lanes: [number, number, Flight['kind']][] = W >= 9 ? [[mid + 1.8, 2.8, 'escalator'], [mid - 1.8, 2.8, 'stair']] : [[outer, W >= 6 ? 2.6 : 2.2, 'escalator']];
    let built = 0;
    for (const end of [1, -1]) {
      // one bank toward each end of the platform, wherever one fits
      const bank = () => {
        for (const z1 of up ? [up.z, b1] : [b1]) {
          const run = (z1 - p.z) * RUN, top = Math.min(p.half + 4, z1 === b1 ? 56 : up!.half - 2);
          for (const at of [.4, .2, .55, .05, .7, -.2]) for (const dir of [1, -1]) {
            const from = end * at * p.half - dir * run / 2, to = from + dir * run;
            if (Math.abs(from) > p.half - 3 || Math.abs(to) > top) continue;
            const set = lanes.map(([v, w, kind]) => flight(p.z, z1, g, from, to, v, w, kind));
            if (set.every((f) => clear(f, 1.3))) { set.forEach(add); return true; }
          }
        }
        return false;
      };
      if (bank()) built++;
    }
    if (!built) fails.push(`no room for stairs up from the platform at ${p.z} m`);
  });

  // the ways out: stairs down from the street, then a passage to the nearest hall
  const routes: Pt[][] = [];
  const near = (x: number, y: number): Pt[] => halls.flatMap(({ g, u0, u1, half }) => {
    const [u, v] = local(g, x, y), cl = (q: number, a: number, b: number) => Math.max(a, Math.min(b, q));
    return [place(g, cl(u, u0 + 4, u1 - 4), cl(v, -half + 4, half - 4)), place(g, cl(u, u0 + 4, u1 - 4), 0), place(g, 0, 0)];
  }).sort((a, b) => dist(a, [x, y]) - dist(b, [x, y]));
  const cutsFlight = (pts: Pt[], f: Flight) => { const q = opening(f, b1, -.1); return !!q && pts.slice(1).some((b, i) => overlap(strip(pts[i]!, b, 1.6), q)); };
  const order = [...S.doors].sort((a, b) => Number(b.climb ?? 0) - Number(a.climb ?? 0));
  for (const door of order) {
    const head: Pt = [door.x - S.origin[0], door.y - S.origin[1]], same = ways.find((w) => dist(w.head, head) < 6);
    if (same) continue;                 // two LTA points at one stairwell
    const targets = near(...head), base = door.climb ? main.h + (door.climb > 0 ? 0 : Math.PI) : Math.atan2(head[1] - targets[0]![1], head[0] - targets[0]![0]);
    const run = Math.max(3, (door.g - b1) * RUN);
    let best: { f: Flight; route: Pt[]; bad: number } | undefined;
    for (const turn of door.climb ? [0] : [0, 45, -45, 90, -90, 135, -135, 180, 20, -20, 65, -65, 110, -110, 155, -155]) {
      const h = base + turn * Math.PI / 180, d: Pt = [Math.cos(h), Math.sin(h)], foot: Pt = [head[0] - d[0] * run, head[1] - d[1] * run], out: Pt = [foot[0] - d[0] * 3, foot[1] - d[1] * 3];
      const f: Flight = { z0: b1, z1: door.g, a: foot, d, len: run, w: HALF * 2, kind: 'escalator', exit: ways.length };
      const stuck = !clear(f, .6) || routes.some((r) => cutsFlight(r, f));
      for (const t of targets.slice(0, 12)) {
        // across from the foot, by a corner if the straight way runs into stairs
        for (const route of [[foot, out, t], [foot, out, [t[0], out[1]] as Pt, t], [foot, out, [out[0], t[1]] as Pt, t]]) {
          const bad = Number(stuck) * 10 + flights.filter((q) => cutsFlight(route, q)).length + Number(cutsFlight(route.slice(1), f));
          if (!best || bad < best.bad) best = { f, route, bad };
          if (!bad) break;
        }
        if (best!.bad === 0) break;
      }
      if (best!.bad === 0) break;
    }
    const { f, route, bad } = best!;
    if (bad >= 10 && !door.climb) fails.push(`exit ${door.code}: its stairs cross another flight or a tunnel`);
    add(f); routes.push(route);
    ways.push({ code: door.code, to: door.to, head, d: f.d, foot: f.a, g: door.g, mall: !!door.mall });
    floor(b1, ceil, 'passage', rect({ c: f.a, h: Math.atan2(f.d[1], f.d[0]) }, -4, 0, -HALF, HALF));
    for (let i = 1; i < route.length; i++) floor(b1, ceil, 'passage', strip(route[i - 1]!, route[i]!, HALF * 2));
  }

  // the underground link into a mall: a gallery off the hall to a lobby of shop fronts
  for (const l of facts.links ?? []) if (l.gallery) {
    const { u, v, lobby } = l.gallery;
    floor(b1, 4, 'mall', rect(main, u[0]!, u[1]!, v[0]! - .5, v[1]! + .5)); floor(b1, 5, 'mall', rect(main, lobby[0]!, lobby[1]!, lobby[2]!, lobby[3]!));
  }

  // fare gates across each hall, columns, a service counter and machines, lifts and seats
  const free = (z: number, g: { c: Pt; h: number }, u: number, v: number, l: number, w: number) => !flights.some((f) => { const q = opening(f, z); return !!q && overlap(rect(g, u - l / 2 - .9, u + l / 2 + .9, v - w / 2 - .9, v + w / 2 + .9), q); })
    && !blocks.some((b) => Math.abs(b.z - z) < 1 && dist(b.c, place(g, u, v)) < (Math.max(l, w) + Math.max(b.l, b.w)) / 2 + .7);
  halls.forEach(({ g, u0, u1, half }, i) => {
    for (const at of (i === 0 && C?.gates) || [u0 + 14, u1 - 14]) {
      let u = at; for (const s of [0, 3, -3, 6, -6, 9, -9]) if (free(b1, g, at + s, 0, 2.4, 12)) { u = at + s; break; }
      const lanes = Math.min(8.25, half - 3);
      for (let v = -lanes; v <= lanes + .01; v += 1.5) if (free(b1, g, u, v, 1.8, .3) || facts.concourse) block(b1, g, u, v, 1.8, .3, 1.05, 'gate');
      // glass out to the walls, broken where a flight or another hall's way through stands
      for (const s of [-1, 1]) for (let v = lanes + .15; v < half - .1; v += 1.5) {
        const w = Math.min(1.5, half - v);
        if (free(b1, g, u, s * (v + w / 2), .2, w - .2) || facts.concourse) if (!routes.some((r) => r.slice(1).some((b, k) => overlap(strip(r[k]!, b, 3), rect(g, u - .1, u + .1, s * (v + w / 2) - w / 2, s * (v + w / 2) + w / 2))))) block(b1, g, u, s * (v + w / 2), .2, w, 1.2, 'barrier');
      }
    }
  });
  const hall = halls[0]!;
  for (const [u, v] of C?.columns ?? halls.flatMap((q, i) => i ? [] : [-.6, -.25, .25, .6].flatMap((f) => [-1, 1].map((s) => [f * q.u1, s * (q.half - 5)])))) if (C || free(b1, hall.g, u!, v!, 1.2, 1.2)) block(b1, hall.g, u!, v!, 1.2, 1.2, ceil, 'column');
  if (!facts.extras || facts.extras.includes('service')) {
    const u = hall.u1 - 4.75, v = hall.half - 4.25;
    if (C || free(b1, hall.g, u, v, 5.5, 4.5)) block(b1, hall.g, u, v, 5.5, 4.5, 3, 'booth');
    for (let q = u; q < u + 6; q += 1.4) if (C || free(b1, hall.g, q, -hall.half + .5, 1, .8)) block(b1, hall.g, q, -hall.half + .4, 1, .8, 2, 'machine');
  }
  for (const g of S.groups) for (const p of g.platforms) {
    const W = p.v1 - p.v0, mid = (p.v0 + p.v1) / 2;
    for (const u of p.columns ?? [-.85, -.6, 0, .6, .85].map((f) => f * p.half)) if (p.columns || W >= 6 && free(p.z, g, u, mid, 1.5, 1.5)) block(p.z, g, u, mid, 1.5, 1.5, p.ceil, 'column');
    if (W >= 9) {
      // a lift up from the middle of the platform, and benches
      const u = [-.15, .15, -.75, .75, -.3, .3].map((f) => f * p.half).find((u) => free(p.z, g, u, mid, 2.6, 2.6) && free(b1, g, u, mid, 2.6, 2.6));
      if (u !== undefined) block(p.z, g, u, mid, 2.4, 2.4, Math.min(p.ceil, 4.4), 'lift');
      if (u !== undefined && !g.platforms.some((q) => q.z > p.z + 1)) block(b1, g, u, mid, 2.4, 2.4, 3, 'lift');
      for (const f of [-.7, -.45, .45, .7]) if (free(p.z, g, f * p.half, mid, 2.4, .6)) block(p.z, g, f * p.half, mid, 2.4, .6, .45, 'seat');
    }
  }
  return { station: S, concourse: b1, floors, flights, blocks, ways, voids, fails };
}
const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);
/** The platform edge beside a track, and a point to stand on it. */
export const edge = (v: number) => v - Math.sign(v) * GAP;
