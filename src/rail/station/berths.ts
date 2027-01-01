/** Where trains are for the people in them, now and one step on, and at which platform edge they stand. Pure: the timetable says it all. */
import type { Kind } from '../model.ts';
import type { Stock } from '../fleet.ts';
import type { Route } from '../rail.ts';
import { type RouteBinding, type RouteSchedule, trainState } from '../schedule.ts';
import { bogieHalf, type CarTrackPose, sampleCarPose } from '../track.ts';
import type { CarPose } from '../train-space.ts';
import type { Book } from './book.ts';
import { STEP, type TrainNow } from './passengers.ts';

export interface Running { route: Route; sched: RouteSchedule; phase: number; stock: Stock; layout: readonly { offset: number; kind: Kind }[]; hide: boolean }
/** Which of a book's tracks each route stops at. */
export function edges(book: Book, bindings: readonly RouteBinding[]): Map<Route, [stop: number, track: number]> {
  const m = new Map<Route, [number, number]>(); for (const b of bindings) { const i = book.tracks.findIndex((t) => t.p === b.platform.id && t.side === b.track.side); if (i >= 0) m.set(b.route, [b.stopIdx, i]); } return m;
}
const mod = (a: number, m: number) => (a % m + m) % m;
function poses(t: Running, s: number): CarPose[] {
  const b = bogieHalf(t.stock); return t.layout.map((c) => { const p: CarTrackPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0 }; sampleCarPose(t.route, s + c.offset, b, p); return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, kind: c.kind, offset: c.offset }; });
}
/** The trains within `reach` of a point at `time`. `mine` is the one the viewer rides, which comes wherever it is. */
export function trainsNear(trains: readonly Running[], time: number, at: readonly number[], reach: number, stops: Map<Route, [number, number]>, mine?: Running): TrainNow[] {
  const out: TrainNow[] = []; for (const t of trains) {
    const a = trainState(t.sched, t.phase, time), b = trainState(t.sched, t.phase, time + STEP); if (a.hide || b.hide) continue;
    const P = t.route.pts, i = Math.min(P.length - 1, Math.max(0, Math.round(a.s / t.route.len * (P.length - 1)))), q = P[i]!; if (t !== mine && Math.hypot(q[0] - at[0]!, q[1] - at[1]!) > reach) continue;
    const next = poses(t, b.s), now = a.s === b.s ? next : poses(t, a.s), edge = stops.get(t.route), here = edge && a.stopIdx === edge[0] ? edge[1] : -1, st = a.stopIdx >= 0 ? t.sched.stops[a.stopIdx]! : undefined;
    out.push({ id: t, stock: t.stock, kinds: t.layout.map((c) => c.kind), now, next, track: here, ends: !t.route.loop && a.stopIdx === t.route.stops.length - 1, open: a.doors, shuts: st ? t.sched.spec.dwell - 4.8 - (mod(time + t.phase, t.sched.T) - st.t0) : 0, quiet: !t.route.loop && (a.s > t.route.stops[t.route.stops.length - 2]![0] + 200 || a.s < t.route.stops[1]![0] - 200), mine: t === mine });
  } return out;
}
