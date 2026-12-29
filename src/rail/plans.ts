/**
 * Turns the generated station layouts from pipeline/station_plans.py into simple 3D cutaway geometry:
 * floors, walls, platforms, fare gates, columns, stairs, escalators, lifts and service rooms. No WebGPU or DOM here.
 */
import { lin } from './model.ts';

export interface PlanLevel { id: string; kind: string; y: number; h: number; floors: number[][][]; pieces: number[][][] }
export interface PlanMove { kind: string; from: [number, number, number]; yaw: number; rise: number; run: number; width: number; box?: number; dir?: string; lvl0: string; lvl1: string }
export interface PlanGate { level: string; s: number; t: number; yaw: number; count: number; wide?: number; w?: number }
export interface PlanRoom { level: string; s: number; t: number; yaw: number; w: number; d: number; kind?: string }
export interface PlanColumn { level: string; s: number; t: number; r: number }
export interface PlanPlatform { id: string; line: string; level: string; y: number; s: number; t: number; yaw: number; length: number; width: number; layout: string; edge: number; up: boolean; tracks: { side: number; off: number; edge?: number[][] }[] }
export interface PlanStation {
  slug: string; name: string; structure: string; lines: string[];
  world: [number, number, number, number, number, number, number];   // ox, oy, oz, s-vector xy, t-vector xy
  look?: Record<string, { wallHex?: string; floorHex?: string; accentHex?: string; columnHex?: string; hall?: Record<string, string>; plat?: Record<string, string> }>;
  levels: PlanLevel[]; moves: PlanMove[]; gates: PlanGate[]; rooms: PlanRoom[]; columns: PlanColumn[]; platforms: PlanPlatform[];
}
export interface StationPlans { [slug: string]: PlanStation }
export interface PlanMesh { normal: Float32Array; xray: Float32Array; cx: number; cy: number }

type V3 = [number, number, number];
type RGB = [number, number, number];
const rgb = (hex: string): RGB => lin(hex) as RGB;

class Acc {
  a: number[] = [];
  private v(p: V3, n: V3, c: RGB, alpha: number) { this.a.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], alpha); }
  /** A quad with an outward normal given, or worked out and turned away from `inside`. */
  quad(p: V3[], c: RGB, alpha: number, n?: V3, inside?: V3) {
    const [a, b, q, d] = p as [V3, V3, V3, V3];
    let u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w: V3 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    if (n) { const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; }
    else {
      let x: V3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...x) || 1; x = [x[0] / l, x[1] / l, x[2] / l];
      if (inside) { const m: V3 = [(a[0] + b[0] + q[0] + d[0]) / 4 - inside[0], (a[1] + b[1] + q[1] + d[1]) / 4 - inside[1], (a[2] + b[2] + q[2] + d[2]) / 4 - inside[2]]; if (x[0] * m[0] + x[1] * m[1] + x[2] * m[2] < 0) x = [-x[0], -x[1], -x[2]]; }
      n = x;
    }
    for (const t of [a, b, q, a, q, d]) this.v(t, n, c, alpha);
  }
  tri(a: V3, b: V3, c: V3, n: V3, col: RGB, alpha: number) { for (const t of [a, b, c]) this.v(t, n, col, alpha); }
  done(): Float32Array { return new Float32Array(this.a); }
}

/** Ear clipping for one simple ring; returns triangles as [a, b, c] points. */
function earclip(ring: number[][]): number[][][] {
  let P = ring.map((p) => [p[0]!, p[1]!] as [number, number]);
  if (P.length > 1 && Math.hypot(P[0]![0] - P.at(-1)![0], P[0]![1] - P.at(-1)![1]) < 1e-4) P.pop();
  if (P.length < 3) return [];
  let area = 0; for (let i = 0; i < P.length; i++) { const a = P[i]!, b = P[(i + 1) % P.length]!; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) P = P.reverse();
  const out: number[][][] = [], cross = (a: number[], b: number[], c: number[]) => (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!), inTri = (p: number[], a: number[], b: number[], c: number[]) => cross(a, b, p) >= -1e-7 && cross(b, c, p) >= -1e-7 && cross(c, a, p) >= -1e-7;
  let guard = P.length * P.length + 10;
  while (P.length > 3 && guard-- > 0) {
    let cut = false;
    for (let i = 0; i < P.length; i++) {
      const a = P[(i - 1 + P.length) % P.length]!, b = P[i]!, c = P[(i + 1) % P.length]!;
      if (cross(a, b, c) <= 1e-8) continue;
      let bad = false; for (let j = 0; j < P.length; j++) { if (j === i || j === (i - 1 + P.length) % P.length || j === (i + 1) % P.length) continue; if (inTri(P[j]!, a, b, c)) { bad = true; break; } }
      if (bad) continue;
      out.push([[a[0], a[1]], [b[0], b[1]], [c[0], c[1]]]); P.splice(i, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (P.length === 3) out.push([P[0]!, P[1]!, P[2]!]);
  return out;
}

function lookOf(p: PlanStation, l: PlanLevel) {
  const plat = l.kind === 'platform' ? p.platforms.find((q) => q.level === l.id) : undefined;
  const look = p.look || {};
  const base = (plat && look[plat.line]) || look[l.id] || look[p.lines[0] || ''] || {};
  const sub = l.kind === 'platform' ? base.plat || base.hall : base.hall;
  return { floor: sub?.floorHex || base.floorHex || '#aaa59b', wall: base.wallHex || sub?.wallHex || '#d5d2c9', accent: base.accentHex || '#2f8a86', column: base.columnHex || sub?.columnHex || '#e4e2dc' };
}

export function buildPlan(p: PlanStation): PlanMesh {
  const [ox, oy, oz, sx, sy, tx, ty] = p.world;
  const accN = new Acc(), accX = new Acc();
  const W = (s: number, t: number, y: number): V3 => [ox + s * sx + t * tx, oy + s * sy + t * ty, oz + y];
  const lv = new Map(p.levels.map((l) => [l.id, l]));
  const levelOf = (id: string) => lv.get(id);

  // ---- floors, walls and roofs of halls, passages and platforms
  for (const l of p.levels) {
    if (l.kind === 'mall') continue;
    const under = l.y < -0.25, acc = under ? accX : accN, L = lookOf(p, l), floor = rgb(L.floor), wall = rgb(L.wall), accent = rgb(L.accent);
    const fa = under ? .88 : .96, wa = under ? .22 : .74;
    for (const ring of l.floors || []) for (const tri of earclip(ring)) {
      acc.tri(W(tri[0]![0]!, tri[0]![1]!, l.y), W(tri[1]![0]!, tri[1]![1]!, l.y), W(tri[2]![0]!, tri[2]![1]!, l.y), [0, 0, 1], floor, fa);
    }
    if (l.kind === 'platform') continue;
    for (const ring of l.pieces || []) for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
      if (Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) < .05) continue;
      const P = W(a[0]!, a[1]!, l.y), Q = W(b[0]!, b[1]!, l.y), R = W(b[0]!, b[1]!, l.y + l.h), S = W(a[0]!, a[1]!, l.y + l.h);
      acc.quad([P, Q, R, S], wall, wa);
      if (under) { const P0 = W(a[0]!, a[1]!, l.y), Q0 = W(b[0]!, b[1]!, l.y); acc.quad([P0, Q0, W(b[0]!, b[1]!, l.y + .18), W(a[0]!, a[1]!, l.y + .18)], accent, .55); }
    }
  }

  // ---- platform edges in yellow
  for (const pl of p.platforms) {
    const l = levelOf(pl.level); if (!l) continue; const under = l.y < -0.25, acc = under ? accX : accN, yellow = rgb('#e2b52a'), a = under ? .85 : .95;
    const c = Math.cos(pl.yaw), s = Math.sin(pl.yaw), P = (x: number, tt: number, y: number) => W(pl.s + c * x - s * tt, pl.t + s * x + c * tt, y);
    for (const tr of pl.tracks) {
      const lat = (tr.off ?? 0) - tr.side * pl.edge, w = .22, y = pl.y + .03;
      for (const [x0, x1] of [[-pl.length / 2 + 1, pl.length / 2 - 1]] as const) {
        const A = P(x0, lat - w, y), B = P(x1, lat - w, y), C = P(x1, lat + w, y), D = P(x0, lat + w, y);
        acc.quad([A, B, C, D], yellow, a, [0, 0, 1]);
      }
    }
  }

  // ---- boxes and ramps in a plan's local frame
  const box = (acc: Acc, bs: number, bt: number, yaw: number, lx: number, lt: number, y0: number, y1: number, along: number, across: number, col: RGB, alpha: number) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), la = along / 2, wa = across / 2;
    const P = (u: number, v: number, y: number): V3 => W(bs + c * (lx + u * la) - s * (lt + v * wa), bt + s * (lx + u * la) + c * (lt + v * wa), y);
    const ctr = P(0, 0, (y0 + y1) / 2);
    const corners = [P(-1, -1, y0), P(1, -1, y0), P(1, 1, y0), P(-1, 1, y0), P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1)];
    const faces = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [0, 3, 2, 1]];
    for (const f of faces) acc.quad(f.map((i) => corners[i]!), col, alpha, undefined, ctr);
  };

  // ---- fare gates: a row of pedestals across the gate line
  {
    const grey = rgb('#d9dcd9'), dark = rgb('#3b4042'), accent = rgb('#1f9e57');
    for (const g of p.gates) {
      const l = levelOf(g.level); if (!l) continue; const under = l.y < -0.25, acc = under ? accX : accN, a = under ? .9 : .96;
      const n = g.count + 1, pitch = .62;
      for (let i = 0; i < n; i++) {
        const lt = (i - (n - 1) / 2) * pitch;
        box(acc, g.s, g.t, g.yaw, 0, lt, l.y, l.y + 1.02, .46, .15, grey, a);
        box(acc, g.s, g.t, g.yaw, 0, lt, l.y + 1.02, l.y + 1.1, .46, .17, dark, a);
        box(acc, g.s, g.t, g.yaw, -.06, lt, l.y + .55, l.y + .68, .34, .03, accent, a);
      }
    }
  }

  // ---- columns
  for (const c of p.columns) {
    const l = levelOf(c.level); if (!l) continue; if (l.kind === 'bridge' || l.kind === 'walkway') continue;
    const under = l.y < -0.25, acc = under ? accX : accN, col = rgb(lookOf(p, l).column);
    box(acc, c.s, c.t, 0, 0, 0, l.y, l.y + l.h, c.r * 2, c.r * 2, col, under ? .78 : .92);
  }

  // ---- service centres / rooms
  for (const r of p.rooms) {
    const l = levelOf(r.level); if (!l) continue; const under = l.y < -0.25, acc = under ? accX : accN, h = Math.min(2.7, l.h - .1);
    box(acc, r.s, r.t, r.yaw, 0, 0, l.y, l.y + h, r.w, r.d, rgb('#9fb7ba'), under ? .7 : .86);
    box(acc, r.s, r.t, r.yaw, 0, 0, l.y + h - .35, l.y + h, r.w + .06, r.d + .06, rgb(lookOf(p, l).accent), under ? .75 : .9);
  }

  // ---- stairs and escalators as sloped prisms; lifts as shafts
  const liftSeen = new Map<string, { s: number; t: number; yaw: number; lo: number; hi: number }>();
  for (const m of p.moves) {
    if (m.kind === 'lift') {
      const key = Math.round(m.from[0]) + ':' + Math.round(m.from[2]);
      const hi = m.from[1] + m.rise, q = liftSeen.get(key);
      if (!q) liftSeen.set(key, { s: m.from[0], t: m.from[2], yaw: m.yaw, lo: Math.min(m.from[1], hi), hi: Math.max(m.from[1], hi) });
      else { q.lo = Math.min(q.lo, m.from[1], hi); q.hi = Math.max(q.hi, m.from[1], hi); }
      continue;
    }
    const run = m.run || 0, rise = m.rise || 0, width = m.width || 2.2; if (run < .2 || Math.abs(rise) < .2) continue;
    const w = m.kind === 'escalator' ? Math.max(1.65, width < 1.4 ? 1.65 : width) : Math.max(1.2, width);
    const y0 = m.from[1], y1 = y0 + rise, under = Math.min(y0, y1) < -.25, acc = under ? accX : accN;
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw), P = (x: number, lt: number, y: number) => W(m.from[0] + c * x - s * lt, m.from[2] + s * x + c * lt, y);
    const col = rgb(m.kind === 'escalator' ? '#aeb8ba' : '#bfb9ad'), dark = rgb('#394044'), a = under ? .9 : .96, th = .3;
    const BL = P(0, -w / 2, y0 - th), BR = P(0, w / 2, y0 - th), FL = P(run, -w / 2, y1 - th), FR = P(run, w / 2, y1 - th);
    const TL = P(0, -w / 2, y0), TR = P(0, w / 2, y0), UL = P(run, -w / 2, y1), UR = P(run, w / 2, y1);
    const ctr: V3 = [(TL[0] + BR[0] + UL[0] + FR[0]) / 4, (TL[1] + BR[1] + UL[1] + FR[1]) / 4, (TL[2] + BR[2] + UL[2] + FR[2]) / 4];
    acc.quad([TL, TR, UR, UL], col, a, undefined, ctr);
    acc.quad([BL, BR, FR, FL], rgb('#5f6466'), a, undefined, ctr);
    acc.quad([BL, TL, UL, FL], col, a, undefined, ctr);
    acc.quad([BR, TR, UR, FR], col, a, undefined, ctr);
    acc.quad([BL, BR, TR, TL], col, a, undefined, ctr);
    acc.quad([FL, FR, UR, UL], col, a, undefined, ctr);
    // side balustrades, a little above the ramp
    const up = m.kind === 'escalator' ? .92 : .8;
    for (const side of [-1, 1]) {
      const A = P(0, side * (w / 2 + .05), y0), B = P(run, side * (w / 2 + .05), y1), Cc = P(run, side * (w / 2 + .05), y1 + up), D = P(0, side * (w / 2 + .05), y0 + up);
      const A2 = P(0, side * (w / 2 + .16), y0), B2 = P(run, side * (w / 2 + .16), y1), C2 = P(run, side * (w / 2 + .16), y1 + up), D2 = P(0, side * (w / 2 + .16), y0 + up);
      acc.quad([A, B, Cc, D], dark, a, undefined, ctr); acc.quad([A2, B2, C2, D2], dark, a, undefined, ctr);
      acc.quad([D, Cc, C2, D2], dark, a, undefined, ctr); acc.quad([A, B, B2, A2], dark, a, undefined, ctr);
    }
    if (m.kind === 'stair') { // nosing lines every 0.55 m
      const n = Math.max(2, Math.round(run / .55));
      for (let i = 1; i < n; i++) { const x = run * i / n, y = y0 + rise * i / n + .02; const A = P(x - .03, -w / 2 + .04, y), B = P(x + .03, -w / 2 + .04, y), Cc = P(x + .03, w / 2 - .04, y), D = P(x - .03, w / 2 - .04, y); acc.quad([A, B, Cc, D], rgb('#8e8a82'), a, [0, 0, 1]); }
    }
    if (run > 4) { const A = P(run * .55, -w / 2 + .06, y0 + rise * .55 + .02), B = P(run * .55, w / 2 - .06, y0 + rise * .55 + .02), Cc = P(run * .55 + .16, w / 2 - .06, y0 + rise * .55 + .02), D = P(run * .55 + .16, -w / 2 + .06, y0 + rise * .55 + .02); acc.quad([A, B, Cc, D], rgb('#e8e4d8'), a, [0, 0, 1]); }
  }
  for (const q of liftSeen.values()) {
    const under = q.lo < -.25, acc = under ? accX : accN, a = under ? .62 : .82;
    if (q.hi - q.lo < 1) continue;
    box(acc, q.s, q.t, q.yaw, 0, 0, q.lo, q.hi, 2.36, 2.36, rgb('#a7c5d6'), under ? .36 : .58);
    box(acc, q.s, q.t, q.yaw, 0, 0, q.lo + .08, q.lo + 2.35, 1.85, 1.85, rgb('#d7dee0'), a);
  }

  return { normal: accN.done(), xray: accX.done(), cx: ox, cy: oy };
}
