/** Fits sg-mrt's description of the network to this map: the same place on our grid, our street heights, and our viaducts. Its planner then lays the
 * station out between our street and our tracks, so stairs end at the pavement and platforms lie beside the trains. Pure, no drawing. */
import type { Facts, Net, NetPath, NetStation, P3, PlanPlatform, PlanTrack, StationPlan } from '../../../vendor/sg-mrt/index.js';
import type { RailData, Route } from '../rail.ts';
import type { RouteBinding } from '../schedule.ts';
import type { Mouth, TrackBox } from '../tunnels.ts';

/** sg-mrt counts metres east and south from 103.8198 E, 1.3521 N; this is that point in SVY21. */
export const EAST = 26495.5, NORTH = 37133.9;
export const toMap = (x: number, z: number): [number, number] => [EAST + x, NORTH - z];
/** Which of our lines runs on a path of theirs. */
export const LINE: Record<string, string> = { NS: 'NS', EW: 'EW', CG: 'EW', NE: 'NE', CC: 'CC', CE: 'CC', DT: 'DT', TE: 'TE', BP: 'BP', BPL: 'BP', SE: 'SK', SW: 'SK', PE: 'PG', PW: 'PG' };
/** The street's height at a station is taken from its ways in (`level`). Where that leaves a way in or a platform cut off, another way does better:
 * `middle` takes the ground at its middle; `exits` that too, with the ways in at sg-mrt's own heights relative to it; `all` hangs everything from our track.
 * pipeline/waysin.ts finds out which by walking them, and writes it into the station's data as `keep`. */
export type Keep = 'level' | 'middle' | 'exits' | 'all';
type Ground = (x: number, y: number) => number;

/** Our stations by the names sg-mrt uses. */
export const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export function slugs(net: Net): Map<string, string> { return new Map(Object.keys(net.stations).map((k) => [plain(k), k])); }

/** Height of the track our trains run on, above ground, nearest to a point; NaN if none passes within 12 m. */
export function deck(routes: Route[], line: string, x: number, y: number): number {
  let best = 12, z = NaN;
  for (const r of routes) if (r.line === line) for (const p of r.pts) { if (!p[3]) continue; const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; z = p[2]; } }
  return z;
}

/** The network with one station, and the tracks that pass it, at our heights. */
export function refit(net: Net, slug: string, routes: Route[], ground: Ground, keep: Keep = net.stations[slug]!.keep ?? 'level'): Net {
  const theirs = keep === 'exits' || keep === 'all';
  const st = net.stations[slug]!, at = (x: number, z: number) => ground(...toMap(x, z)), shift = new Map<string, number>();
  const lead = st.platforms[0]!, over = keep === 'all' && lead.y > lead.ground + 1 ? deck(routes, LINE[lead.path] ?? lead.line, ...toMap(lead.x, lead.z)) - lead.y : NaN, street = st.exits.map((e) => at(e.x, e.z)).sort((a, b) => a - b), here = !Number.isNaN(over) ? st.ground + over : keep === 'level' && street.length ? street[street.length >> 1]! : at(st.x, st.z);
  const platforms = st.platforms.map((p) => {
    // an open platform goes to our track, a covered one keeps its depth below the street
    const up = p.y > p.ground + 1, z = up ? deck(routes, LINE[p.path] ?? p.line, ...toMap(p.x, p.z)) : NaN, by = Number.isNaN(z) ? here - st.ground : z - p.y;
    if (!shift.has(p.path)) shift.set(p.path, by);
    return { ...p, y: p.y + shift.get(p.path)!, ground: theirs ? p.ground + here - st.ground : at(p.x, p.z) };
  });
  const own: NetStation = { ...st, ground: here, platforms, exits: st.exits.map((e) => ({ ...e, ground: theirs ? e.ground + here - st.ground : at(e.x, e.z) })) };
  const path = (p: NetPath): NetPath => {
    const by = shift.get(p.id) ?? here - st.ground;
    if (!p.tracks.some((t) => t.some((q) => Math.abs(q[0] - st.x) < 700 && Math.abs(q[1] - st.z) < 700))) return p;
    return { ...p, tracks: p.tracks.map((t) => t.map((q): P3 => Math.abs(q[0] - st.x) < 700 && Math.abs(q[1] - st.z) < 700 ? [q[0], q[1], q[2] + by] : q)) };
  };
  return { ...net, stations: { ...net.stations, [slug]: own }, lines: Object.fromEntries(Object.entries(net.lines).map(([k, l]) => [k, { ...l, paths: l.paths.map(path) }])) };
}

/** A station planned at our heights. Where the drawing of a buried hall was fitted to its platform by hand (openings, railings, shops), the hall must keep
 * its height over the platform: it is taken from the plan at sg-mrt's own heights, and the ways up to the street take up the difference.
 * A way in often opens some way from the point it is mapped at, where the street is higher or lower: then all is planned again for the street where it opens. */
export function plan(kit: Pick<typeof import('../../../vendor/sg-mrt/index.js'), 'planStation'>, net: Net, facts: Facts, slug: string, routes: Route[], ground: Ground, keep: Keep = net.stations[slug]!.keep ?? 'level'): { net: Net; plan: StationPlan } {
  const own = kit.planStation(slug, net, facts), hold: Record<string, number> = {}, fit = refit(net, slug, routes, ground, keep);
  for (const b of own.bodies) if (!b.up && !b.street && b.plats.length) hold[b.id] = b.yc - Math.min(...own.platforms.filter((p) => b.plats.includes(p.id)).map((p) => p.y));
  const streets: Record<string, number> = {}; let made = kit.planStation(slug, fit, facts, { hold, streets });
  for (let turn = 0; turn < 3; turn++) {
    const m = mapOf(made); let off = false;
    for (const e of made.exits) {
      if (e.lost || e.style === 'door' || e.style === 'lift' || e.style === 'over') continue;
      const g = ground(...m.out(e.top.s + Math.cos(e.top.yaw) * 3, e.top.t + Math.sin(e.top.yaw) * 3)); if (Math.abs(g - (streets[e.id] ?? fit.stations[slug]!.exits.find((q) => q.code === e.code)?.ground ?? 1e9)) > .12) { streets[e.id] = g; off = true; }
    }
    if (!off) break; const next = kit.planStation(slug, fit, facts, { hold, streets });
    if (next.exits.some((e) => { const was = made.exits.find((q) => q.id === e.id); return was && (was.style !== e.style || !was.lost && e.lost); })) break;   // steep ground: a bridge would turn into a tunnel, or no way be found
    made = next;
  }
  // where the planner sank a platform to make room for the hall over it, its tracks go down with it
  for (const p of made.platforms) for (const t of p.tracks) { const q = t.edge[t.edge.length >> 1], off = q ? p.y - 1.1 - q[2] : 0; if (Math.abs(off) > .5) for (const e of t.edge) e[2] += off; }
  return { net: fit, plan: made };
}

/** Station frame (s along, t to the right, y up from the street at its middle) to the map, and back. */
export const mapOf = (plan: StationPlan) => {
  const f = plan.frame, c = Math.cos(f.yaw), n = Math.sin(f.yaw), [ox, oy] = toMap(f.x, f.z);
  return { origin: [ox, oy] as [number, number], ground: plan.ground,
    out: (s: number, t: number): [number, number] => [ox + c * s - n * t, oy - n * s - c * t],
    in: (x: number, y: number): [number, number] => [c * (x - ox) - n * (y - oy), -n * (x - ox) - c * (y - oy)] };
};

/** The troughs of the tracks at the buried platforms, as the kit draws them (`track` in its build.js): 6 m longer than the platform at both ends. */
export function troughs(plan: StationPlan): TrackBox[] {
  const m = mapOf(plan), out: TrackBox[] = [];
  for (const p of plan.platforms) {
    if (p.up) continue; const c = Math.cos(p.yaw), k = Math.sin(p.yaw), top = Math.min(p.h + 1.1, 4.6);
    for (const t of p.spare && !p.spare.middle ? [...p.tracks, p.spare] : p.tracks) {
      const at = (u: number): Vec => { const e = t.edge; let i = 1; while (i < e.length - 1 && e[i]![0] < u) i++; const a = e[i - 1]!, b = e[i]!, f = (u - a[0]) / (b[0] - a[0] || 1); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
      const world = (u: number, v: number) => m.out(p.s + c * u - k * v, p.t + k * u + c * v), h = p.length / 2 + 6;
      const end = (way: number): Mouth => { const [v, y] = at(way * h), [x, yy] = world(way * h, v), [bx, by] = world(way * h + way, v), ox = bx - x, oy = by - yy, side = (d: number) => { const [px, py] = world(way * h, v + d); return -oy * (px - x) + ox * (py - yy); }, l = [side(t.side * 2.25), side(-t.side * p.edge)].sort((a, b) => a - b); return { x, y: yy, z: y + m.ground, ox, oy, left: l[1]!, right: -l[0]!, top }; };
      out.push({ line: LINE[t.path] ?? p.line, ends: [end(-1), end(1)] });
    }
  }
  return out;
}
type Vec = [number, number];

/** Bends our tracks onto the platforms of a planned station, eases them back over a distance that keeps the added slope under 4%, and moves the
 * stops to the platforms' stopping points. Changes `data` in place. */
export function settle(data: RailData, station: number, plan: StationPlan): RouteBinding[] {
  const m = mapOf(plan), smooth = (q: number) => { const k = Math.min(1, Math.max(0, q)); return k * k * (3 - 2 * k); }, bindings: RouteBinding[] = [];
  for (const r of data.routes) {
    const stopIdx = r.stops.findIndex((q) => q[1] === station); if (stopIdx < 0) continue;
    const stop = r.stops[stopIdx]!;
    const n = r.pts.length, step = r.len / (n - 1), wrap = (i: number) => r.loop ? (i % (n - 1) + n - 1) % (n - 1) : i, mid = Math.round(stop[0] / step), P = r.pts[Math.min(n - 1, wrap(mid))]!, height = P[2] - m.ground;
    // the platform track this route stops at: beside the stop, on the right line, nearest across and in height
    let best = 9e9, pick: { p: PlanPlatform; track: PlanTrack; edge: P3[]; stop: number } | undefined;
    const local = (p: PlanPlatform, x: number, y: number): [number, number] => { const [s, t] = m.in(x, y), a = s - p.s, b = t - p.t, c = Math.cos(p.yaw), k = Math.sin(p.yaw); return [c * a + k * b, -k * a + c * b]; };
    const across = (edge: P3[], u: number): [number, number] => { let i = 1; while (i < edge.length - 1 && edge[i]![0] < u) i++; const a = edge[i - 1]!, b = edge[i]!, k = Math.min(1.5, Math.max(-.5, (u - a[0]) / (b[0] - a[0] || 1))); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
    const nextStop = stopIdx + 1 < r.stops.length ? r.stops[stopIdx + 1]![2] : r.loop && r.stops.length > 1 ? r.stops[0]![2] : '';
    const nextPlain = nextStop ? plain(nextStop) : '';
    for (const p of plan.platforms) {
      const tracks = p.also ? [...p.tracks, ...p.also] : p.tracks;
      for (const t of tracks) {
        if (LINE[t.path] !== r.line || !t.edge?.length) continue;
        const [u, v] = local(p, P[0], P[1]), [off, y] = across(t.edge, u);
        // prefer a track whose next stop matches this route's next stop when two tracks are close; where they lie one above the other only that tells which is which
        const dirPenalty = nextPlain && t.next ? (plain(t.next) === nextPlain ? 0 : plan.platforms.some((o) => o !== p && o.line === p.line && Math.abs(o.y - p.y) > 4) ? 45 : 12) : 0;
        const score = Math.abs(v - off) * 4 + Math.abs(y - height) + Math.abs(u) * .1 + dirPenalty;
        if (score < best) { best = score; pick = { p, track: t, edge: t.edge, stop: t.stop }; }
      }
    }
    if (!pick || best > 90) continue;
    bindings.push({ route: r, stopIdx, platform: pick.p, track: pick.track });
    const { p, edge } = pick, flat = p.length / 2 + 15, c = Math.cos(p.yaw), k = Math.sin(p.yaw), done = new Set<number>();
    // how far the track must rise at each end of the platform, on from which it is eased back
    const end = (way: number) => { for (let j = 0; ; j += way) { const i = wrap(mid + j), q = r.pts[i]; if (!q || Math.abs(j) > 60) return across(edge, 0)[1] + m.ground - P[2]; const u = local(p, q[0], q[1])[0]; if (Math.abs(u) >= flat) return across(edge, Math.sign(u) * p.length / 2)[1] + m.ground - q[2]; } };
    const back = end(-1), on = end(1), easing = (lift: number) => Math.max(220, 45 * Math.abs(lift)), span = Math.min(n - 1, Math.ceil((flat + Math.max(easing(back), easing(on))) / step) + 3), first = local(p, r.pts[Math.min(n - 1, wrap(mid - 2 < 0 && !r.loop ? 0 : mid - 2))]![0], r.pts[Math.min(n - 1, wrap(mid - 2 < 0 && !r.loop ? 0 : mid - 2))]![1])[0], last = local(p, r.pts[Math.min(n - 1, wrap(mid + 2))]![0], r.pts[Math.min(n - 1, wrap(mid + 2))]![1])[0];
    const at = local(p, P[0], P[1])[0], dir = last > first ? 1 : -1;
    // past the platform a track keeps its own line, moved by what was amiss in place and heading at the platform's end; so a settled track stays as it is
    const amiss = (way: number): [number, number] => { const near = (u0: number) => { let d = 9e9, at: [number, number] = [0, 0]; for (let j = -60; j <= 60; j++) { const i = wrap(mid + j), q = r.pts[i], o = r.pts[wrap(mid + j + 1)]; if (!q || !o) continue; const [ua, va] = local(p, q[0], q[1]), [ub, vb] = local(p, o[0], o[1]); if (Math.abs(ub - ua) < 1e-6 || Math.abs(va) > 60) continue; const k = (u0 - ua) / (ub - ua), e = k < 0 ? -k : k > 1 ? k - 1 : 0; if (e < d) { d = e; const f = Math.max(-1, Math.min(2, k)); at = [va + (vb - va) * f, e]; } } return at[1] > 1.01 ? NaN : at[0]; }; const a = near(way * (flat - 24)), b = near(way * flat), oa = across(edge, way * (p.length / 2))[0], ob = across(edge, way * (p.length / 2 + 15))[0], dv = across(edge, way * flat)[0] - b, m = (ob - oa) / 15 - (b - a) / 24; return Number.isNaN(b) ? [0, 0] : [dv, Number.isNaN(a) ? 0 : m]; };
    const ends = [amiss(-1), amiss(1)] as const;
    for (let j = -span; j <= span; j++) {
      const i = wrap(mid + j); if (i < 0 || i >= n || done.has(i)) continue; done.add(i); const q = r.pts[i]!, [u, v] = local(p, q[0], q[1]), far = Math.abs(j * step + dir * at);
      const past = Math.abs(u) - flat, w = smooth((160 - past) / 160) * (far < flat + 200 ? 1 : 0), lift = j < 0 ? back : on, ease = easing(lift), wz = smooth((flat + ease - far) / ease), [off, y] = across(edge, Math.max(-p.length / 2 - 40, Math.min(p.length / 2 + 40, u))), [dv, dm] = ends[u < 0 ? 0 : 1];
      if (w > 0 && Math.abs(v - off) < (past > 0 ? 60 : 12)) { const nv = past <= 0 ? off : v + (dv + dm * past) * w, s = p.s + c * u - k * nv, t = p.t + k * u + c * nv; [q[0], q[1]] = m.out(s, t); }
      q[2] += (Math.abs(u) < flat ? y + m.ground - q[2] : lift) * wz;
    }
    if (r.loop && r.pts[0] && r.pts[n - 1]) { const a = r.pts[0]!, b = r.pts[n - 1]!; if (done.has(0)) { b[0] = a[0]; b[1] = a[1]; b[2] = a[2]; } }
    stop[0] += dir * (pick.stop - at) + (mid * step - stop[0]);
    if (!r.loop) stop[0] = Math.max(0, Math.min(r.len, stop[0]));
  }
  return bindings;
}
