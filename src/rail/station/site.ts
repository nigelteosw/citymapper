/** What a station is, as data: its platforms and tracks in real metres, read off the rail data, and the facts written for it in facts/.
 * The planner (plan.ts) turns this into rooms and stairs. Plan coordinates are map metres east and north of the station's origin, heights as
 * in the map; each set of platforms has a frame of its own, u along the tracks and v to the left of u. Sources: facts/ and docs/rail.md. */
import type { RailData, Route } from '../rail.ts';
import CC from './facts/CC.json' with { type: 'json' };
import DT from './facts/DT.json' with { type: 'json' };
import EW from './facts/EW.json' with { type: 'json' };
import NE from './facts/NE.json' with { type: 'json' };
import NS from './facts/NS.json' with { type: 'json' };
import TE from './facts/TE.json' with { type: 'json' };

/** Rail top below a platform floor: the height of a metro car's floor. */
export const SILL = 1.1;
/** A track's centre from a platform edge, and the height between two floors one under the other. */
export const GAP = 1.7, STOREY = 7;

export type Pt = [number, number];
export type Rect = [u0: number, u1: number, v0: number, v1: number];
export interface Track { line: string; dir: 1 | -1; v: number; letter: string; to: string }
export interface Platform { z: number; ceil: number; half: number; v0: number; v1: number; tracks: Track[]; columns?: number[] }
/** Platforms whose tracks run side by side or one above another: one frame, `c` its middle and `h` the heading of u. */
export interface Group { c: Pt; h: number; platforms: Platform[] }
export interface Materials { floor: string; wall: string; ceiling: string; column?: string }
export interface Facts {
  ready?: boolean; names?: string[]; arrangement?: string | 'island' | 'side'; frame?: { origin: number[]; bearing: number };
  concourse?: { z: number; ceil: number; hall?: number[]; gates?: number[]; floors?: (number[] | { c: number[]; r: number })[]; voids?: number[][]; columns?: number[][] };
  platforms?: { z: number; ceil: number; half: number; width: number; columns?: number[]; tracks: { line: string; dir: number; side: number; letter: string; to: string }[] }[];
  flights?: { lo: number; hi: number; u: number[]; v: number[]; kind: string }[];
  exits?: Record<string, { climb?: number; to?: string }>;
  links?: { code: string; to: string; x: number; y: number; climb?: number; gallery?: { u: number[]; v: number[]; lobby: number[] } }[];
  materials?: Materials; extras?: string[]; artwork?: { name: string; description: string; u: number; v: number; width: number };
  sources?: string[]; confidence?: Record<string, string>;
}
interface LineFacts { line: string; colour: string; platform: { width: number; half: number }; materials: Materials; stations: Record<string, Facts> }
export const LINES = Object.fromEntries(([NS, EW, NE, CC, DT, TE] as unknown as LineFacts[]).map((f) => [f.line, f]));
export const factsFor = (name: string): Facts | undefined => Object.values(LINES).map((l) => l.stations[name]).find(Boolean);
/** The stations whose interiors are offered. */
export const READY: string[] = Object.values(LINES).flatMap((l) => Object.entries(l.stations).filter(([, f]) => f.ready).map(([n]) => n));

/** A way out: the LTA point in map metres and the street there. `climb` is the way along the first platforms' u that its stairs go up. */
export interface Door { code: string; to: string; x: number; y: number; g: number; climb?: number; mall?: boolean }
export interface Station {
  name: string; ready: boolean; codes: [code: string, line: string][]; names: string[]; origin: Pt; groups: Group[]; doors: Door[];
  colours: Record<string, string>; materials: Materials; facts: Facts;
}

export const along = (h: number, u: number, v: number): Pt => [u * Math.cos(h) - v * Math.sin(h), u * Math.sin(h) + v * Math.cos(h)];
export const place = (g: { c: Pt; h: number }, u: number, v: number): Pt => { const [x, y] = along(g.h, u, v); return [g.c[0] + x, g.c[1] + y]; };
export const local = (g: { c: Pt; h: number }, x: number, y: number): Pt => { const c = Math.cos(g.h), s = Math.sin(g.h), dx = x - g.c[0], dy = y - g.c[1]; return [dx * c + dy * s, dy * c - dx * s]; };

/** Where and how a route stands at its stop: position, heading, and whether it is under the ground there. */
function stopAt(r: Route, d: number) {
  const n = r.pts.length, f = d / (r.len / (n - 1)), i = Math.max(0, Math.min(n - 2, Math.floor(f))), k = f - i, a = r.pts[i]!, b = r.pts[i + 1]!;
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, z: a[2] + (b[2] - a[2]) * k, h: Math.atan2(b[1] - a[1], b[0] - a[0]), under: !a[3] && !b[3] };
}
interface Stop { line: string; to: string; x: number; y: number; z: number; h: number }
function stops(data: RailData, si: number): Stop[] {
  return data.routes.flatMap((r) => r.stops.filter((q) => q[1] === si).map((q) => ({ line: r.line, to: r.to, ...stopAt(r, q[0]) })))
    .filter((s) => s.under && LINES[s.line]);
}
/** Stations with platforms under the ground. */
export const underground = (data: RailData) => data.stations.map((s, i) => ({ s, i })).filter((q) => stops(data, q.i).length).map((q) => q.i);

/** A station's platforms, worked out from the tracks that stop there, or laid down by its facts. `ground` gives the street height. */
export function survey(data: RailData, si: number, ground?: (x: number, y: number) => number): Station {
  const st = data.stations[si]!, facts = factsFor(st.name) ?? {}, all = stops(data, si);
  const lines = [...new Set(all.map((s) => s.line))], codes = st.codes.map((c): [string, string] => [c, c.slice(0, 2) === 'CE' ? 'CC' : c.slice(0, 2)]);
  const origin: Pt = facts.frame ? [facts.frame.origin[0]!, facts.frame.origin[1]!] : [st.x, st.y], groups: Group[] = [];
  if (facts.platforms) groups.push({ c: [0, 0], h: facts.frame!.bearing * Math.PI / 180, platforms: facts.platforms.map((p) => ({ z: p.z, ceil: p.ceil, half: p.half, v0: -p.width / 2, v1: p.width / 2, columns: p.columns,
    tracks: p.tracks.map((t) => ({ line: t.line, dir: t.dir as 1 | -1, v: t.side * (p.width / 2 + GAP), letter: t.letter, to: t.to })) })) });
  else {
    // tracks that run nearly alongside one another share a frame
    const sets: Stop[][] = [];
    for (const s of all) {
      const set = sets.find((q) => { const a = q[0]!, [u, v] = local({ c: [a.x, a.y], h: a.h }, s.x, s.y); return Math.abs(Math.sin(s.h - a.h)) < .26 && Math.abs(v) < 30 && Math.abs(u) < 90; });
      set ? set.push(s) : sets.push([s]);
    }
    for (const set of sets) {
      const h = set[0]!.h, c: Pt = [set.reduce((a, s) => a + s.x, 0) / set.length - origin[0], set.reduce((a, s) => a + s.y, 0) / set.length - origin[1]];
      const at = set.map((s) => ({ s, v: local({ c, h }, s.x - origin[0], s.y - origin[1])[1], dir: (Math.cos(s.h - h) > 0 ? 1 : -1) as 1 | -1 })).sort((a, b) => b.s.z - a.s.z);
      // by height, then one of each way of each line
      const floors: (typeof at)[] = [];
      for (const q of at) { const f = floors.at(-1); f && f[0]!.s.z - q.s.z < 3 ? f.push(q) : floors.push([q]); }
      const platforms: Platform[] = [];
      for (const f of floors) {
        const own = f.filter((q, i) => f.findIndex((p) => p.s.line === q.s.line && p.dir === q.dir) === i).sort((a, b) => b.v - a.v || b.dir - a.dir).slice(0, 4);
        const line = LINES[own[0]!.s.line]!, W = line.platform.width, half = Math.max(...own.map((q) => LINES[q.s.line]!.platform.half)), z = own.reduce((a, q) => a + q.s.z, 0) / own.length + SILL;
        const track = (q: (typeof at)[0], v: number): Track => ({ line: q.s.line, dir: q.dir, v, letter: '', to: q.s.to });
        const slab = (v0: number, v1: number, tracks: Track[]) => platforms.push({ z, ceil: 4.4, half, v0, v1, tracks });
        const side = facts.arrangement === 'side';
        if (own.length === 1) slab(-W / 2, W / 2, [track(own[0]!, own[0]!.dir * (W / 2 + GAP))]);
        else if (side) { slab(1.9 + GAP, 1.9 + GAP + 5, [track(own[0]!, 1.9)]); slab(-1.9 - GAP - 5, -1.9 - GAP, [track(own[1]!, -1.9)]); }
        else if (own.length === 2) slab(-W / 2, W / 2, [track(own[0]!, W / 2 + GAP), track(own[1]!, -W / 2 - GAP)]);
        else {
          // two islands side by side, the inner tracks between them
          const lo = 1.9 + GAP, hi = lo + W;
          slab(lo, hi, [track(own[1]!, 1.9), track(own[0]!, hi + GAP)]);
          slab(-hi, -lo, own.length > 3 ? [track(own[2]!, -1.9), track(own[3]!, -hi - GAP)] : [track(own[2]!, -1.9)]);
        }
      }
      groups.push({ c, h, platforms });
    }
  }
  let letter = 0; for (const g of groups) for (const p of g.platforms) for (const t of p.tracks) t.letter ||= String.fromCharCode(65 + letter++);
  const doors: Door[] = st.exits.map(([code, x, y, z]) => ({ code, x, y, g: (ground ? ground(x, y) : z) + .05, to: facts.exits?.[code]?.to ?? st.name, climb: facts.exits?.[code]?.climb }));
  for (const l of facts.links ?? []) doors.push({ code: l.code, to: l.to, x: l.x, y: l.y, g: (ground ? ground(l.x, l.y) : Math.min(...st.exits.map((e) => e[3]))) + .05, climb: l.climb, mall: true });
  if (!facts.platforms) stack(groups, facts.concourse?.z ?? Math.floor(Math.min(...doors.map((d) => d.g), 30)) - STOREY);
  return { name: st.name, ready: !!facts.ready, codes, names: facts.names ?? [], origin, groups, doors, facts,
    colours: Object.fromEntries(Object.entries(data.lines).map(([k, v]) => [k, v.colour])), materials: facts.materials ?? LINES[lines[0]!]!.materials };
}

/** Whether two platforms, with the tracks past their ends, cross in plan. */
function crosses(a: Group, p: Platform, b: Group, q: Platform): boolean {
  const lo = Math.min(p.v0, ...p.tracks.map((t) => t.v - 2)), hi = Math.max(p.v1, ...p.tracks.map((t) => t.v + 2));
  for (let u = -90; u <= 90; u += 3) for (let v = lo; v <= hi; v += 3) {
    const [s, t] = local(b, ...place(a, u, v));
    if (Math.abs(s) < 90 && t > Math.min(q.v0, ...q.tracks.map((k) => k.v - 2)) && t < Math.max(q.v1, ...q.tracks.map((k) => k.v + 2))) return true;
  }
  return false;
}
/** The mapped depths are guesses: keep platforms below the concourse, and a storey apart where one lies over another. */
function stack(groups: Group[], concourse: number) {
  const done: [Group, Platform][] = [];
  for (const [g, p] of groups.flatMap((g) => g.platforms.map((p): [Group, Platform] => [g, p])).sort((a, b) => b[1].z - a[1].z)) {
    p.z = Math.min(p.z, concourse - STOREY);
    for (const [h, q] of done) if (p.z > q.z - STOREY && (h !== g || Math.abs(p.z - q.z) > .1 || p.v0 < q.v1) && crosses(g, p, h, q)) p.z = h === g && Math.abs(p.z - q.z) < .1 && (p.v1 <= q.v0 || p.v0 >= q.v1) ? q.z : q.z - STOREY;
    p.z = Math.round(p.z * 2) / 2; done.push([g, p]);
  }
}

/** Bend the mapped tracks into each ready station's arrangement: exactly in place beside the platforms, easing back to the map over `OUT`
 * metres, with every train stopping at the middle. Changes `data` in place and returns the stations as surveyed beforehand. */
export function settle(data: RailData, names: readonly string[] = READY): Station[] {
  const IN = 70, OUT = 220, out: Station[] = [];
  for (const name of names) {
    const si = data.stations.findIndex((q) => q.name === name); if (si < 0) continue;
    const s = survey(data, si); out.push(s);
    for (const g of s.groups) {
      const f = { c: [s.origin[0] + g.c[0], s.origin[1] + g.c[1]] as Pt, h: g.h }, tracks = g.platforms.flatMap((p) => p.tracks.map((t) => ({ ...t, z: p.z - SILL })));
      const move = (p: number[], t: { v: number; z: number }) => {
        const [u, v] = local(f, p[0]!, p[1]!); if (Math.abs(u) >= OUT || Math.abs(v - t.v) > 20) return;
        const k = Math.min(1, (OUT - Math.abs(u)) / (OUT - IN)), w = k * k * (3 - 2 * k), [x, y] = place(f, u, v + (t.v - v) * w);
        p[0] = x; p[1] = y; p[2] = p[2]! + (t.z - p[2]!) * w;
      };
      for (const route of data.routes) {
        const stop = route.stops.find((q) => q[1] === si); if (!stop) continue;
        const at = stopAt(route, stop[0]), dir = Math.cos(at.h - g.h) > 0 ? 1 : -1, t = tracks.find((q) => q.line === route.line && q.dir === dir);
        if (!t || Math.abs(Math.sin(at.h - g.h)) > .5) continue;
        stop[0] -= local(f, at.x, at.y)[0] * dir;
        for (const p of route.pts) move(p, t);
      }
      // tunnel tubes have no direction of their own: each follows the track of its line nearest in height
      for (const tube of data.tunnels) {
        let near: number[] | undefined; for (const p of tube.pts) if (Math.hypot(p[0] - f.c[0], p[1] - f.c[1]) < (near ? Math.hypot(near[0]! - f.c[0], near[1]! - f.c[1]) : OUT)) near = p;
        if (!near) continue;
        const t = tracks.filter((q) => q.line === tube.line).sort((a, b) => Math.abs(a.z - near![2]!) - Math.abs(b.z - near![2]!))[0];
        if (t) for (const p of tube.pts) move(p, t);
      }
    }
  }
  return out;
}
