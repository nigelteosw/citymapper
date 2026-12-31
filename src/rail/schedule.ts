/** Deterministic train timetable and arrival-board matching, following sg-mrt's sim.js.
 * Every train's position, door state, and platform arrival countdown come from the same cycle,
 * so trains arrive right when the platform billboards say they will. Pure, no GPU. */
import type { PlanPlatform, PlanTrack, StationPlan } from '../../vendor/sg-mrt/index.js';
import type { Route } from './rail.ts';
import { LINE, plain } from './station/refit.ts';

export interface RunSpec {
  /** Top speed (m/s). */
  v: number;
  /** Acceleration and braking (m/s²). */
  a: number;
  /** Dwell time at each stop (s). */
  dwell: number;
  /** Target seconds between consecutive trains. */
  headway: number;
  /** Turnaround time at the end of a non-loop route (s). */
  turn: number;
}

/** Line operating figures from sg-mrt's sim.js, plus Sentosa Express (SE). */
export const RUN: Record<string, RunSpec> = {
  NS: { v: 22, a: .95, dwell: 30, headway: 150, turn: 150 },
  EW: { v: 22, a: .95, dwell: 30, headway: 150, turn: 150 },
  CG: { v: 22, a: .95, dwell: 30, headway: 480, turn: 150 },
  NE: { v: 25, a: 1.0, dwell: 28, headway: 150, turn: 140 },
  CC: { v: 22, a: 1.0, dwell: 28, headway: 180, turn: 140 },
  CE: { v: 22, a: 1.0, dwell: 28, headway: 360, turn: 140 },
  DT: { v: 22, a: 1.0, dwell: 28, headway: 150, turn: 140 },
  TE: { v: 25, a: 1.0, dwell: 28, headway: 210, turn: 140 },
  BP: { v: 13, a: .9,  dwell: 24, headway: 200, turn: 30  },
  SK: { v: 15, a: .9,  dwell: 24, headway: 200, turn: 24  },
  PG: { v: 15, a: .9,  dwell: 24, headway: 200, turn: 24  },
  SE: { v: 9,  a: .8,  dwell: 20, headway: 240, turn: 30  },
};

export function runSpec(route: Pick<Route, 'line' | 'loop' | 'name' | 'from_' | 'to' | 'stops'>): RunSpec {
  if (route.line === 'EW' && (route.stops.length <= 4 || /changi/i.test(`${route.name} ${route.from_} ${route.to}`))) return RUN.CG!;
  if (route.line === 'CC' && !route.loop) return RUN.CE!;
  return RUN[route.line] ?? RUN.SK!;
}

export interface Leg {
  s: number;
  h: number;
  n: number;
  V: Float32Array;
  C: Float32Array;
  T: number;
}

export interface ScheduledStop {
  /** Index in `route.stops`. */
  index: number;
  /** Station index in `data.stations`. */
  station: number;
  /** Distance along the route (m). */
  d: number;
  /** Arrival time in the route cycle (s). */
  t0: number;
  /** Departure time in the route cycle (s). */
  t1: number;
  /** Leg to the next stop, or null after the terminus of a non-loop route. */
  leg: Leg | null;
}

export interface RouteSchedule {
  route: Route;
  spec: RunSpec;
  stops: ScheduledStop[];
  /** Active running duration before turnaround (s). */
  runT: number;
  /** Full cycle duration including turnaround on non-loop routes (s). */
  T: number;
  /** Phase offset (s) for each train on this route. */
  phases: number[];
}

export interface TrainState {
  /** Distance along the route (m). */
  s: number;
  /** Instantaneous speed (m/s). */
  v: number;
  /** Door openness (0..1) while dwelling at a stop. */
  doors: number;
  /** True while the train is off-route in a terminus turnback siding. */
  hide: boolean;
  /** Index in `route.stops` while dwelling, or -1 while running/hidden. */
  stopIdx: number;
}

export interface RouteBinding {
  route: Route;
  stopIdx: number;
  platform: PlanPlatform;
  track: PlanTrack;
}

export interface ArrivalQuery {
  slug: string;
  line: string;
  path?: string;
  toward?: string;
  letter?: string;
}

const mod = (a: number, m: number) => ((a % m) + m) % m;

function tangent(r: Route, d: number): [number, number] {
  const P = r.pts, n = P.length;
  if (n < 2 || r.len <= 0) return [1, 0];
  const s = r.loop ? mod(d, r.len) : Math.max(0, Math.min(r.len, d));
  const step = r.len / (n - 1), i = Math.max(0, Math.min(n - 2, Math.floor(s / step)));
  const a = P[i]!, b = P[i + 1]!;
  return [b[0] - a[0], b[1] - a[1]];
}

/** A run between two stops: as fast as the line allows, slower through curves, pulling away and braking gently. */
export function buildLeg(r: Route, d0: number, s: number, vmax: number, acc: number): Leg {
  const n = Math.max(2, Math.ceil(s / 8)), h = s / n;
  const V = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const d = d0 + h * i;
    const [ax, ay] = tangent(r, d - 14), [bx, by] = tangent(r, d + 14);
    const l = Math.hypot(ax, ay) * Math.hypot(bx, by) || 1;
    const ang = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / l)));
    const R = 28 / Math.max(ang, 1e-4);
    V[i] = Math.min(vmax, Math.max(5, Math.sqrt(1.05 * R)));
  }
  V[0] = 0; V[n] = 0;
  for (let i = 1; i <= n; i++) V[i] = Math.min(V[i]!, Math.sqrt(V[i - 1]! ** 2 + 2 * acc * h));
  for (let i = n - 1; i >= 0; i--) V[i] = Math.min(V[i]!, Math.sqrt(V[i + 1]! ** 2 + 2 * acc * h));
  const C = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) C[i] = C[i - 1]! + 2 * h / Math.max(1e-4, V[i]! + V[i - 1]!);
  return { s, h, n, V, C, T: C[n]! };
}

export function evalLeg(leg: Leg, q: number): { dist: number; v: number } {
  if (q <= 0) return { dist: 0, v: 0 };
  if (q >= leg.T) return { dist: leg.s, v: 0 };
  const { C, V, h, n } = leg;
  let a = 0, b = n - 1;
  while (a < b) {
    const m = (a + b + 1) >> 1;
    if (C[m]! <= q) a = m; else b = m - 1;
  }
  const u = q - C[a]!, dt = C[a + 1]! - C[a]!, k = (V[a + 1]! - V[a]!) / (dt || 1);
  return { dist: a * h + V[a]! * u + .5 * k * u * u, v: Math.max(0, V[a]! + k * u) };
}

/** Build a deterministic timetable for one directed route. */
export function buildSchedule(route: Route, prev?: RouteSchedule): RouteSchedule {
  const spec = runSpec(route), stops: ScheduledStop[] = [], m = route.stops.length;
  let t = 0;
  for (let i = 0; i < m; i++) {
    const [d, station] = route.stops[i]!;
    const t0 = t, t1 = t + spec.dwell;
    t = t1;
    let leg: Leg | null = null;
    if (i + 1 < m) {
      const len = Math.max(0, route.stops[i + 1]![0] - d);
      if (len > .5) { leg = buildLeg(route, d, len, spec.v, spec.a); t += leg.T; }
    } else if (route.loop && m > 0) {
      const len = mod(route.stops[0]![0] - d, route.len);
      if (len > .5) { leg = buildLeg(route, d, len, spec.v, spec.a); t += leg.T; }
    }
    stops.push({ index: i, station, d, t0, t1, leg });
  }
  const runT = m > 0 ? t : Math.max(10, route.len / spec.v);
  const T = m > 0 && !route.loop ? runT + spec.turn : runT;
  const count = prev ? prev.phases.length : Math.max(1, Math.round(T / spec.headway));
  let phases: number[];
  if (prev && prev.T > 0) {
    const scale = T / prev.T;
    phases = prev.phases.map((p) => mod(p * scale, T));
  } else {
    const seed = [...route.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
    const offset = (seed / 9973) * (T / count);
    phases = Array.from({ length: count }, (_, i) => mod(offset + T * i / count, T));
  }
  return { route, spec, stops, runT, T, phases };
}

/** Exact position, speed and door state of one train at `time` (seconds). */
export function trainState(sched: RouteSchedule, phase: number, time: number, out: TrainState = { s: 0, v: 0, doors: 0, hide: false, stopIdx: -1 }): TrainState {
  const { route, spec, stops, runT, T } = sched;
  const t = mod(time + phase, T);
  if (!stops.length) {
    out.s = (t / T) * route.len; out.v = spec.v; out.doors = 0; out.hide = false; out.stopIdx = -1;
    return out;
  }
  if (!route.loop && t > runT) {
    out.s = stops[stops.length - 1]!.d; out.v = 0; out.doors = 0; out.hide = true; out.stopIdx = -1;
    return out;
  }
  let a = 0, b = stops.length - 1;
  while (a < b) {
    const mid = (a + b + 1) >> 1;
    if (stops[mid]!.t0 <= t) a = mid; else b = mid - 1;
  }
  const st = stops[a]!;
  if (t <= st.t1 || !st.leg) {
    const q = t - st.t0;
    out.s = st.d; out.v = 0; out.hide = false; out.stopIdx = st.index;
    out.doors = Math.max(0, Math.min(1, Math.min(q - 2.5, spec.dwell - 3 - q) / 1.8));
    return out;
  }
  const { dist, v } = evalLeg(st.leg, t - st.t1);
  out.s = route.loop ? mod(st.d + dist, route.len) : Math.min(route.len, st.d + dist);
  out.v = v; out.doors = 0; out.hide = false; out.stopIdx = -1;
  return out;
}

/** Seconds until the next `n` trains reach `stopIdx` on `sched`. Returns 0 while a train is dwelling at the platform. */
export function arrivalsAt(sched: RouteSchedule, stopIdx: number, time: number, n = 3): number[] {
  const st = sched.stops[stopIdx];
  if (!st || !sched.phases.length) return [];
  const { T, spec } = sched;
  const out: number[] = [];
  const laps = Math.max(1, Math.ceil(n / sched.phases.length) + 1);
  for (const phase of sched.phases) {
    const w = mod(st.t0 - time - phase, T);
    if (w > T - spec.dwell) {
      out.push(0);
      for (let lap = 0; lap < laps - 1; lap++) out.push(w + lap * T);
    } else {
      for (let lap = 0; lap < laps; lap++) out.push(w + lap * T);
    }
  }
  out.sort((a, b) => a - b);
  return out.slice(0, n);
}

const letterOf = (p: PlanPlatform, t: PlanTrack) => p.letters?.[t.side] || p.letter || '';
const towardOf = (t: PlanTrack) => t.end || (t.line === 'CC' || t.line === 'CE' ? (t.list ?? 1) > 0 ? 'anticlockwise' : 'clockwise' : t.next) || '';

function nextStopName(r: Route, stopIdx: number): string | null {
  if (stopIdx + 1 < r.stops.length) return r.stops[stopIdx + 1]![2];
  if (r.loop && r.stops.length > 1) return r.stops[0]![2];
  return null;
}

/** Find the scheduled route(s) and stop index serving an sg-mrt arrival board query at the open station. */
export function matchBoardRoutes(
  query: ArrivalQuery,
  plan: StationPlan,
  stationIdx: number,
  schedules: Map<Route, RouteSchedule>,
  bindings: readonly RouteBinding[],
): { sched: RouteSchedule; stopIdx: number }[] {
  if (plain(query.slug) !== plain(plan.slug)) return [];
  const targetLine = LINE[query.path ?? query.line] ?? query.line;

  // 1. Identify the platform track in `plan` that this board belongs to.
  let bestTrack: { p: PlanPlatform; t: PlanTrack } | undefined, bestScore = -1;
  const qToward = query.toward ? plain(query.toward) : '';
  for (const p of plan.platforms) {
    const allTracks = p.also ? [...p.tracks, ...p.also] : p.tracks;
    for (const t of allTracks) {
      if (t.idle) continue;
      if (t.line !== query.line && LINE[t.path] !== targetLine) continue;
      let score = 0;
      if (query.path && t.path === query.path) score += 8;
      if (query.letter && letterOf(p, t) === query.letter) score += 4;
      if (qToward && plain(towardOf(t)) === qToward) score += 4;
      if (score > bestScore) { bestScore = score; bestTrack = { p, t }; }
    }
  }

  const toEntry = (route: Route, stopIdx: number) => {
    const sched = schedules.get(route);
    return sched ? { sched, stopIdx } : null;
  };
  const nextSlug = bestTrack?.t.next ? plain(bestTrack.t.next) : '';

  // 2. Prefer routes geometrically bound to this exact platform edge by settle().
  if (bestTrack) {
    const { p, t } = bestTrack;
    const onEdge = bindings.filter((b) => b.platform.id === p.id && b.track.side === t.side && b.route.line === targetLine);
    if (onEdge.length) {
      const byNext = nextSlug ? onEdge.filter((b) => plain(nextStopName(b.route, b.stopIdx) ?? '') === nextSlug) : [];
      const byPath = query.path ? onEdge.filter((b) => b.track.path === query.path) : [];
      const chosen = byNext.length ? byNext : byPath.length ? byPath : onEdge;
      const entries = chosen.map((b) => toEntry(b.route, b.stopIdx)).filter((x): x is { sched: RouteSchedule; stopIdx: number } => !!x);
      if (entries.length) return entries;
    }
  }

  // 3. Gather all routes on this line stopping at this station.
  const candidates: { sched: RouteSchedule; stopIdx: number }[] = [];
  for (const [route, sched] of schedules) {
    if (route.line !== targetLine) continue;
    const stopIdx = route.stops.findIndex((q) => q[1] === stationIdx);
    if (stopIdx >= 0) candidates.push({ sched, stopIdx });
  }
  if (!candidates.length) return [];

  // 4. Match by next station (unambiguous across mid-line stations, loops and branches).
  if (nextSlug) {
    const byNext = candidates.filter(({ sched, stopIdx }) => plain(nextStopName(sched.route, stopIdx) ?? '') === nextSlug);
    if (byNext.length) return byNext;
  }

  // 5. Match by destination or loop direction.
  if (qToward) {
    if (qToward === 'clockwise' || qToward === 'anticlockwise') {
      const anti = qToward === 'anticlockwise';
      const byLoop = candidates.filter(({ sched }) => {
        const nm = sched.route.name.toLowerCase();
        return anti ? nm.includes('anticlockwise') || nm.includes('counter') || nm.includes('↺') : (nm.includes('clockwise') && !nm.includes('anti')) || nm.includes('↻');
      });
      if (byLoop.length) return byLoop;
    } else {
      const byTo = candidates.filter(({ sched }) => {
        const r = sched.route, last = r.stops[r.stops.length - 1]?.[2] ?? '';
        return plain(r.to) === qToward || plain(last) === qToward;
      });
      const outbound = byTo.filter(({ sched, stopIdx }) => stopIdx + 1 < sched.route.stops.length);
      if (outbound.length) return outbound;
      if (byTo.length) return byTo;
    }
  }

  return candidates;
}

/** Next `n` arrival times in seconds for an sg-mrt arrival board query, or null if no matching route exists. */
export function arrivalsFor(
  query: ArrivalQuery,
  plan: StationPlan,
  stationIdx: number,
  schedules: Map<Route, RouteSchedule>,
  bindings: readonly RouteBinding[],
  time: number,
  n = 3,
): number[] | null {
  const matched = matchBoardRoutes(query, plan, stationIdx, schedules, bindings);
  if (!matched.length) return null;
  const all = matched.flatMap(({ sched, stopIdx }) => arrivalsAt(sched, stopIdx, time, n));
  if (!all.length) return null;
  all.sort((a, b) => a - b);
  return all.slice(0, n);
}
