// Ours, not sg-mrt's. Keeps the stairs to the street out of the roads and buildings of the city round the station: `blocked` in the station's data
// (pipeline/surroundings.py), outlines whose inside follows the even-odd rule. Stairs that would open on blocked ground go to the nearest clear spot.
import { place, unplace } from '../core/math.js';
import { inside, strip } from './geo.js';
const EDGE = .4, APRON = 2.5, FAR = 44, GRID = 4, add = (a, h, k) => [a[0]+h[0]*k, a[1]+h[1]*k];
const cross = (a, b, c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]), meet = (a, b, c, d) => cross(a, b, c)*cross(a, b, d) < 0 && cross(c, d, a)*cross(c, d, b) < 0;
// side steps of a stairwell from its usual spot, the shortest first
const STEPS = [], N = FAR/GRID; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) if (i*i+j*j <= N*N) STEPS.push([i*GRID, j*GRID]); STEPS.sort((a, b) => Math.hypot(...a)-Math.hypot(...b));

/** Whether a spot by a way in, so far out of it and so far aside, is off the roads and out of the buildings: for what stands beside it. */
export function openBy(plan, st, e) {
  const B = st?.blocked; if (!B?.length) return () => true; const { s, t, yaw } = e.top, c = Math.cos(yaw), n = Math.sin(yaw);
  return (x, z, r = .45) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => { const u = x+a, v = z+b, [X, Z] = place(plan.frame, s+c*u-n*v, t+n*u+c*v); let on = false; for (const q of B) for (let i = 0, j = q.length-2; i < q.length; j = i, i += 2) if ((q[i+1] > Z) != (q[j+1] > Z) && X < (q[j]-q[i])*(Z-q[i+1])/(q[j+1]-q[i+1])+q[i]) on = !on; return !on; });
}

export const mouthWays = {
  // a passage begins inside the hall it leaves: where its first point falls just short of the wall, it is run back through it
  rooted(pts, from, reach = 1.6) {
    const l = this.level(from), [p, q] = pts, d = Math.hypot(q?.[0]-p[0], q?.[1]-p[1]); if (!l || !(d > .1)) return; const h = [(p[0]-q[0])/d, (p[1]-q[1])/d], on = k => l.pieces.some(r => inside(r.ring, p[0]+h[0]*k, p[1]+h[1]*k));
    for (let k = 0; k < reach; k += .1) if (on(k)) { if (k) pts[0] = add(p, h, k+.3); return; } },
  city() { return this.around ||= (this.st.blocked || []).map(q => { const P = []; for (let i = 0; i < q.length; i += 2) P.push(unplace(this.frame, q[i], q[i+1])); const X = P.map(p => p[0]), Y = P.map(p => p[1]); return { P, x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }; }); },
  // is the ground clear where a flight meets the street? T: its end at the street, h: the way one walks out, back: how far its opening reaches behind that
  clearMouth(T, h, w, back) {
    const R = strip(add(T, h, -back), add(T, h, APRON), Math.max(1, w-2*EDGE)), c = add(T, h, (APRON-back)/2), X = R.map(p => p[0]), Y = R.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); let within = false;
    for (const { P, ...b } of this.city()) { if (b.y1 < y0 || b.y0 > y1 || b.x1 < x0 && b.x0 < x0 || b.x0 > x1) continue; const near = b.x1 >= x0; for (let i = 0, j = P.length-1; i < P.length; j = i++) { const p = P[i], q = P[j]; if ((p[1] > c[1]) != (q[1] > c[1]) && c[0] < (q[0]-p[0])*(c[1]-p[1])/(q[1]-p[1])+p[0]) within = !within; if (near) for (let k = 0; k < 4; k++) if (meet(p, q, R[k], R[(k+1)%4])) return false; } }
    return !within; },
  // the usual spot if it is clear, then the nearest clear one, then the usual one after all. go(steps): plans the exit, trying only these [across, along] if given
  spot(e, go) {
    if (!this.st.blocked?.length || this.st.fixed?.includes(e.id)) return go(); this.strict = true; if (go()) { this.strict = false; return true; }
    const own = this.o.exits, X = own?.[e.id]; this.o = { ...this.o, exits: { ...own, [e.id]: X?.set || X?.look || X?.from || X?.deep || X?.pass ? { set: X.set, look: X.look, from: X.from, deep: X.deep, pass: X.pass } : undefined } };
    const ok = go(STEPS); this.o = { ...this.o, exits: own }; this.strict = false; if (ok) { this.note.push(`exit ${e.id}: moved to clear ground`); return true; } this.note.push(`exit ${e.id}: no clear ground near`); return go(); } };
