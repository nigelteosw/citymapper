// Ours, not sg-mrt's. A station in the middle of a road, reached by a mapped underpass: escalators and stairs go down on both sides of the road along the
// ends of the mapped line, the rest of the line is one level corridor, and stairs lead from its middle up to the hall. Needs exits of kind 'underpass' and
// the line in the station's `subways` (pipeline/surroundings.py).
import { unplace } from '../core/math.js';
import { strip } from './geo.js';
import { wrap } from './base.js'; import { styleFor, entranceInfo } from '../parts/exit-info.js';
const W = 5, LEG = 20, NEAR = 14, AHEAD = 30, DOWN = 5.2; // the corridor's width, the shortest leg that stairs fit in, how far its end may lie from the mapped exit and how far the exit may lie on ahead of it, the corridor's depth
const add = (a, h, k) => [a[0]+h[0]*k, a[1]+h[1]*k], D = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]), dir = (a, b) => { const l = D(a, b) || 1; return [(b[0]-a[0])/l, (b[1]-a[1])/l]; };
// legs mapped within three degrees of the station's own directions are drawn straight along them, so that other passages can join
const square = P => { for (let i = 0; i+1 < P.length; i++) for (const k of [0, 1]) if (Math.abs(P[i+1][k]-P[i][k]) < .052*Math.abs(P[i+1][1-k]-P[i][1-k])) P[i][k] = P[i+1][k] = (P[i][k]+P[i+1][k])/2; return P; };

export const subwayWays = {
  // the corridor under a hall that the ways in lead to: { id, y, pts }, or null where the map shows no such underpass
  subway(b) {
    if (b.subway !== undefined) return b.subway; b.subway = null; const lines = (this.st.subways || []).map(P => square(P.map(([x, z]) => unplace(this.frame, x, z)))), ways = this.want.filter(e => this.kinds[e.id]?.kind == 'underpass');
    for (const P of lines) {
      const ends = [P, [...P].reverse()].map(Q => { if (Q.length < 2 || D(Q[0], Q[1]) < LEG) return null; const h = dir(Q[1], Q[0]), to = e => [(e.s-Q[0][0])*h[0]+(e.t-Q[0][1])*h[1], Math.abs((e.t-Q[0][1])*h[0]-(e.s-Q[0][0])*h[1])];
        const e = ways.filter(e => { const [u, v] = to(e); return Math.hypot(u, v) < NEAR || u > 0 && u < AHEAD && v < 4; }).sort((p, q) => D(Q[0], [p.s, p.t])-D(Q[0], [q.s, q.t]))[0]; if (!e) return null; const [u, v] = to(e); return { e, leg: [v < 4 && u > 0 ? add(Q[0], h, u) : Q[0], Q[1]] }; }); if (P.length < 3 || !ends.some(Boolean)) continue;
      const pts = P.slice(ends[0] ? 1 : 0, ends[1] ? -1 : undefined); if (pts.length < 2) continue;
      let at = 0, half = pts.slice(1).reduce((a, p, i) => a+D(pts[i], p), 0)/2; while (half > D(pts[at], pts[at+1])) { half -= D(pts[at], pts[at+1]); at++; } const m = add(pts[at], dir(pts[at], pts[at+1]), half);
      const y = Math.min(...ends.filter(Boolean).map(q => q.e.y))-DOWN, was = this.o.subAt; this.o = { ...this.o, subAt: was || m }; const sub = this.under(b, { y }); this.o = { ...this.o, subAt: was }; if (!sub) return null;
      // from the foot of the stairs to the corridor, by the shortest straight way out of the lobby
      const hall = this.level(sub.id).pieces[0].ring, c = [0, 1].map(i => hall.reduce((a, p) => a+p[i], 0)/hall.length); let foot = null; for (let i = 0; i+1 < pts.length; i++) { const h = dir(pts[i], pts[i+1]), l = D(pts[i], pts[i+1]), u = Math.max(W, Math.min(l-W, (c[0]-pts[i][0])*h[0]+(c[1]-pts[i][1])*h[1])), p = add(pts[i], h, u); if (!foot || D(p, c) < D(foot, c)) foot = p; }
      const out = (p, q) => add(p, dir(q, p), W/2), line = [out(pts[0], pts[1]), ...pts.slice(1, -1), out(pts.at(-1), pts.at(-2))], id = `subway-${b.id}`, main = this.addPass(sub, id, line, W, y, false); main.joins = [sub.id];
      if (D(c, foot) > 4.75+W/2) { const into = this.addPass(sub, id+'-in', [c, foot], W, y, false); into.joins = [sub.id]; main.joins = [into.id]; } // else the lobby lies in the corridor itself
      return b.subway = { id, y, sub, legs: new Map(ends.filter(Boolean).map(q => [q.e.id, q.leg])) }; }
    return null; },
  subwayOut(b, e) {
    const U = this.subway(b), leg = U?.legs.get(e.id); if (!leg) return false; const [T, C] = leg, h = dir(C, T), id = 'exit-'+e.id, y = U.y, look = this.o.exits?.[e.id]?.look || styleFor(this.slug, e.code, b.plats[0].line), room = D(C, T)-W/2-1.5;
    for (const set of [['E', 'S', 'E'], ['E', 'S']]) { const w0 = set.length > 2 ? 5.6 : 4.6, plinth = entranceInfo(look, { w: w0 }).plinth, k = this.bank(set, e.y+plinth-y); if (k.run > room) continue; const B = add(T, h, -k.run), a = Math.atan2(h[1], h[0]), w = k.width+.5, roof = 5.9, foot = k.run-Math.min(...k.items.map(i => i.run));
      const lv = this.addPass(U.sub, id, [C, B], W, y, false, 3, [strip(add(B, h, -(w+1)), add(B, h, foot+.4), w)]); lv.joins = [U.id];
      const f = this.flight({ T, B, h, a, k, w, run: k.run, y0: y, low: strip(add(B, h, -(w+2)), add(B, h, Math.min(k.run, roof*1.75+1.3)), w), high: strip(add(B, h, Math.min(k.run-1, roof*1.75-1)), add(T, h, 2.5), w) }, id, 'street', false, { plinth });
      this.cuts.push({ ring: f.hole, exit: e.id, y: e.y }); this.exits.push({ id: e.id, code: e.code, level: U.sub.id, zone: id, path: [C, B], width: w0, rise: k.rise, set, look, plinth, move: f.gid, top: { s: T[0], t: T[1], y: e.y+plinth, yaw: wrap(a) }, off: D(T, [e.s, e.t]), style: 'underground', body: b.id }); return true; } return false; } };
