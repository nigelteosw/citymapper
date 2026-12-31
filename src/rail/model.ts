/** Car meshes with interiors and sliding doors, built from the figures in fleet.ts.
 * Car frame: x forward, y left, z up from the rail top, origin at the middle of the car.
 * Unindexed triangles, 12 floats a vertex: position (xyz), part tag (0 fixed, 1-4 sliding door leaf),
 * normal (xyz), 0, linear rgb, glow. */
import { STOCK, doorCenters, doorWidth, section, type Stock } from './fleet.ts';

export type Kind = 'mid' | 'front' | 'back' | 'both';
export interface Shape { first: number; count: number; far?: Shape }
export interface ShapeTable { shapes: Float32Array; offsets: Map<string, Shape>; maxVerts: number; totalVerts: number }
export const KINDS: Kind[] = ['mid', 'front', 'back', 'both'];

/** Vertex part tags stored in `p.w` so the vertex shader slides door leaves without extra draw calls. */
export const TAG_FIXED = 0, TAG_DOOR_LF = 1, TAG_DOOR_LB = 2, TAG_DOOR_RF = 3, TAG_DOOR_RB = 4;

/** sRGB hex to linear light, near enough, by squaring each channel. */
export function lin(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16), c = (v: number) => (v / 255) ** 2;
  return [c((n >> 16) & 255), c((n >> 8) & 255), c(n & 255)];
}

/** Space between neighbouring bodies; the published car length is over the couplers, so the gangway fills it. */
const GAP = .6;
type V = [number, number, number];

class Mesh {
  a: number[] = [];
  /** A flat triangle whose normal is turned to point away from `from`. */
  tri(p: V, q: V, r: V, hex: string, from: V, glow = 0, tag = 0) {
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return;
    const out = (p[0] + q[0] + r[0]) / 3 - from[0], side = (p[1] + q[1] + r[1]) / 3 - from[1], up = (p[2] + q[2] + r[2]) / 3 - from[2];
    const k = (nx * out + ny * side + nz * up < 0 ? -1 : 1) / l; nx *= k; ny *= k; nz *= k;
    const c = lin(hex);
    for (const v of [p, q, r]) this.a.push(v[0], v[1], v[2], tag, nx, ny, nz, 0, c[0], c[1], c[2], glow);
  }
  quad(p: V, q: V, r: V, s: V, hex: string, from: V, glow = 0, tag = 0) {
    this.tri(p, q, r, hex, from, glow, tag);
    this.tri(p, r, s, hex, from, glow, tag);
  }
  /** A box centred on y = 0 without its underside, used for roof equipment and bogies. */
  box(x0: number, x1: number, half: number, z0: number, z1: number, hex: string) {
    this.block(x0, x1, -half, half, z0, z1, hex, false);
  }
  /** An arbitrary axis-aligned box. */
  block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, hex: string, bottom = true, glow = 0, tag = 0) {
    if (x1 <= x0 + 1e-4 || y1 <= y0 + 1e-4 || z1 <= z0 + 1e-4) return;
    const c: V = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex, c, glow, tag);
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], hex, c, glow, tag);
    for (const y of [y0, y1]) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], hex, c, glow, tag);
    for (const x of [x0, x1]) this.quad([x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1], hex, c, glow, tag);
  }
  /** A vertical or horizontal 4-sided bar (lightweight grab pole or handrail). */
  poleV(x: number, y: number, z0: number, z1: number, r: number, hex: string) {
    const c: V = [x, y, (z0 + z1) / 2];
    const P: [number, number][] = [[x + r, y], [x, y + r], [x - r, y], [x, y - r]];
    for (let i = 0; i < 4; i++) {
      const a = P[i]!, b = P[(i + 1) & 3]!;
      this.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], hex, c);
    }
  }
  poleX(x0: number, x1: number, y: number, z: number, r: number, hex: string) {
    const c: V = [(x0 + x1) / 2, y, z];
    const P: [number, number][] = [[y + r, z], [y, z + r], [y - r, z], [y, z - r]];
    for (let i = 0; i < 4; i++) {
      const a = P[i]!, b = P[(i + 1) & 3]!;
      this.quad([x0, a[0], a[1]], [x1, a[0], a[1]], [x1, b[0], b[1]], [x0, b[0], b[1]], hex, c);
    }
  }
  poleY(x: number, y0: number, y1: number, z: number, r: number, hex: string) {
    const c: V = [x, (y0 + y1) / 2, z];
    const P: [number, number][] = [[x + r, z], [x, z + r], [x - r, z], [x, z - r]];
    for (let i = 0; i < 4; i++) {
      const a = P[i]!, b = P[(i + 1) & 3]!;
      this.quad([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], hex, c);
    }
  }
}

/** Sorted heights at which the paint on a side can change. */
function levels(s: Stock, extra: number[] = []): number[] {
  const t = section(s);
  const all = [t.bottom, t.floor, t.shoulder, t.sill, t.head, ...extra, ...s.look.stripes.flatMap(([a, b]) => [t.floor + a, t.floor + b])];
  return [...new Set(all.map((z) => Math.round(Math.max(t.bottom, Math.min(t.shoulder, z)) * 1000) / 1000))].sort((a, b) => a - b);
}
const stripeAt = (s: Stock, z: number) => { const h = z - section(s).floor; return s.look.stripes.find(([a, b]) => h > a && h < b)?.[2]; };

type Cut = { a: number; b: number; what: 'wall' | 'pane' | 'door' };

/** Compute wall, window pane and doorway stretches along [x0, x1] from the stock's true door pitches. */
function wallCuts(s: Stock, kind: Kind, x0: number, x1: number): { cuts: Cut[]; doors: number[]; hw: number } {
  const hw = doorWidth(s) / 2, doors = doorCenters(s, kind).filter((d) => d - hw > x0 + .15 && d + hw < x1 - .15);
  const pillar = s.look.windows === 'panes' ? .36 : .22;
  const cuts: Cut[] = [];
  let x = x0;
  const add = (b: number, what: Cut['what']) => {
    const hi = Math.min(b, x1);
    if (hi > x + .02) { cuts.push({ a: x, b: hi, what }); x = hi; }
  };
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i]!, gapStart = i === 0 ? x0 + .30 : x;
    if (i === 0 && d - hw - pillar > gapStart + .35) {
      add(gapStart, 'wall');
      add(d - hw - pillar, 'pane');
    } else if (i > 0 && d - hw - pillar > x + .35) {
      add(d - hw - pillar, 'pane');
    }
    add(d - hw, 'wall');
    add(d + hw, 'door');
    add(d + hw + pillar, 'wall');
  }
  if (x1 - .30 > x + .35) {
    add(x1 - .30, 'pane');
  }
  add(x1, 'wall');
  return { cuts, doors, hw };
}

/** Merge contiguous same-colour rectangles on a 2D wall grid, skipping null (open) cells. */
function emitWall(
  m: Mesh,
  cuts: Cut[],
  z: number[],
  y: number,
  from: V,
  colour: (what: Cut['what'], h: number) => string | null,
) {
  type Rect = { a: number; b: number; z0: number; z1: number; hex: string };
  const rects: Rect[] = [];
  for (let i = 0; i + 1 < z.length; i++) {
    const z0 = z[i]!, z1 = z[i + 1]!, h = (z0 + z1) / 2;
    const row: Rect[] = [];
    for (const c of cuts) {
      const hex = colour(c.what, h);
      if (!hex) { row.push({ a: c.a, b: c.b, z0, z1, hex: '' }); continue; }
      const prev = row[row.length - 1];
      if (prev && prev.hex === hex) prev.b = c.b; else row.push({ a: c.a, b: c.b, z0, z1, hex });
    }
    for (const r of row) {
      if (!r.hex) continue;
      const under = rects.find((q) => q.z1 === r.z0 && q.a === r.a && q.b === r.b && q.hex === r.hex);
      if (under) under.z1 = r.z1; else rects.push(r);
    }
  }
  for (const r of rects) m.quad([r.a, y, r.z0], [r.b, y, r.z0], [r.b, y, r.z1], [r.a, y, r.z1], r.hex, from);
}

/** Exterior side walls with real doorway and window openings, plus wall-thickness reveals. */
function sides(m: Mesh, s: Stock, kind: Kind, x0: number, x1: number) {
  const t = section(s), l = s.look, { cuts, doors, hw } = wallCuts(s, kind, x0, x1);
  const z = levels(s), Wi = t.half - t.wall, midX = (x0 + x1) / 2;
  const outColour = (what: Cut['what'], h: number): string | null => {
    if (what === 'door' && h > t.floor && h < t.head) return null;
    if (what === 'pane' && h > t.sill && h < t.head) return null;
    if (l.windows === 'ribbon' && what === 'wall' && h > t.sill && h < t.head) return l.glass;
    return stripeAt(s, h) ?? l.body;
  };
  for (const k of [-1, 1]) {
    emitWall(m, cuts, z, k * t.half, [midX, 0, (t.bottom + t.shoulder) / 2], outColour);
    // Wall-thickness reveals around doorways and windows
    const yO = k * t.half, yI = k * Wi;
    for (const c of cuts) {
      if (c.what === 'door') {
        const fc: V = [(c.a + c.b) / 2, k * (Wi + t.wall / 2), (t.floor + t.head) / 2];
        // Jambs and lintel (facing into the opening)
        m.quad([c.a, yI, t.floor], [c.a, yO, t.floor], [c.a, yO, t.head], [c.a, yI, t.head], '#4a4e52', [c.a - 1, fc[1], fc[2]]);
        m.quad([c.b, yI, t.floor], [c.b, yO, t.floor], [c.b, yO, t.head], [c.b, yI, t.head], '#4a4e52', [c.b + 1, fc[1], fc[2]]);
        m.quad([c.a, yI, t.head], [c.b, yI, t.head], [c.b, yO, t.head], [c.a, yO, t.head], '#4a4e52', [fc[0], fc[1], t.head + 1]);
        // Brushed steel doorway threshold sill
        m.quad([c.a, yI, t.floor], [c.b, yI, t.floor], [c.b, yO, t.floor], [c.a, yO, t.floor], '#a8acad', [fc[0], fc[1], t.floor - 1]);
      } else if (c.what === 'pane') {
        const fc: V = [(c.a + c.b) / 2, k * (Wi + t.wall / 2), (t.sill + t.head) / 2];
        const frame = '#1a1c1f';
        m.quad([c.a, yI, t.sill], [c.a, yO, t.sill], [c.a, yO, t.head], [c.a, yI, t.head], frame, [c.a - 1, fc[1], fc[2]]);
        m.quad([c.b, yI, t.sill], [c.b, yO, t.sill], [c.b, yO, t.head], [c.b, yI, t.head], frame, [c.b + 1, fc[1], fc[2]]);
        m.quad([c.a, yI, t.head], [c.b, yI, t.head], [c.b, yO, t.head], [c.a, yO, t.head], frame, [fc[0], fc[1], t.head + 1]);
        m.quad([c.a, yI, t.sill], [c.b, yI, t.sill], [c.b, yO, t.sill], [c.a, yO, t.sill], frame, [fc[0], fc[1], t.sill - 1]);
      }
    }
  }
  // Sliding door leaves, recessed inside the wall pocket so they slide cleanly into the wall
  doorLeaves(m, s, doors, hw);
}

/** Exterior side walls for a train far off: one flat face a side, with its windows and doors as dark glass and paint. */
function plainSides(m: Mesh, s: Stock, kind: Kind, x0: number, x1: number) {
  const t = section(s), l = s.look, { cuts } = wallCuts(s, kind, x0, x1), z = levels(s);
  for (const k of [-1, 1]) emitWall(m, cuts, z, k * t.half, [(x0 + x1) / 2, 0, (t.bottom + t.shoulder) / 2], (what, h) => h > t.sill && h < t.head && (what !== 'wall' || l.windows === 'ribbon') ? l.glass : what === 'door' && h > t.floor && h < t.head ? stripeAt(s, h) ?? l.door : stripeAt(s, h) ?? l.body);
}

/** Pair of sliding door leaves per doorway on both sides, tagged in `p.w` for GPU door animation. */
function doorLeaves(m: Mesh, s: Stock, doors: number[], hw: number) {
  const t = section(s), l = s.look;
  const z0 = t.floor + .01, z1 = t.head - .01;
  const wz0 = Math.max(t.sill + .04, t.floor + .92), wz1 = t.head - .12;
  const zOut = [...new Set([z0, wz0, wz1, z1, ...s.look.stripes.flatMap(([a, b]) => [t.floor + a, t.floor + b]).filter((v) => v > z0 && v < z1)])].sort((a, b) => a - b);
  const kick = t.floor + .16;
  const zIn = [z0, kick, wz0, wz1, z1];
  const yOutAbs = t.half - .025, yInAbs = t.half - .068;

  for (const k of [-1, 1]) {
    const yO = k * yOutAbs, yI = k * yInAbs;
    for (const d of doors) {
      for (const e of [-1, 1]) {
        const tag = k > 0 ? (e > 0 ? TAG_DOOR_LF : TAG_DOOR_LB) : (e > 0 ? TAG_DOOR_RF : TAG_DOOR_RB);
        const xa = e > 0 ? d : d - hw - .015, xb = e > 0 ? d + hw + .015 : d;
        const wxa = xa + .11, wxb = xb - .11;
        const midX = (xa + xb) / 2;
        const outFrom: V = [midX, 0, (z0 + z1) / 2];
        const inFrom: V = [midX, k * (t.half + 2), (z0 + z1) / 2];
        // Exterior leaf panels around the door window
        for (let i = 0; i + 1 < zOut.length; i++) {
          const za = zOut[i]!, zb = zOut[i + 1]!, h = (za + zb) / 2;
          const hex = stripeAt(s, h) ?? l.door;
          if (h > wz0 && h < wz1) {
            m.quad([xa, yO, za], [wxa, yO, za], [wxa, yO, zb], [xa, yO, zb], hex, outFrom, 0, tag);
            m.quad([wxb, yO, za], [xb, yO, za], [xb, yO, zb], [wxb, yO, zb], hex, outFrom, 0, tag);
          } else {
            m.quad([xa, yO, za], [xb, yO, za], [xb, yO, zb], [xa, yO, zb], hex, outFrom, 0, tag);
          }
        }
        // Interior leaf panels around the door window
        for (let i = 0; i + 1 < zIn.length; i++) {
          const za = zIn[i]!, zb = zIn[i + 1]!, h = (za + zb) / 2;
          const hex = h < kick ? '#9ea2a5' : '#d5d8da';
          if (h > wz0 && h < wz1) {
            m.quad([xa, yI, za], [wxa, yI, za], [wxa, yI, zb], [xa, yI, zb], hex, inFrom, 0, tag);
            m.quad([wxb, yI, za], [xb, yI, za], [xb, yI, zb], [wxb, yI, zb], hex, inFrom, 0, tag);
          } else {
            m.quad([xa, yI, za], [xb, yI, za], [xb, yI, zb], [xa, yI, zb], hex, inFrom, 0, tag);
          }
        }
        // Dark rubber meeting edge at x = d
        m.quad([d, yI, z0], [d, yO, z0], [d, yO, z1], [d, yI, z1], '#181a1c', [midX, (yI + yO) / 2, (z0 + z1) / 2], 0, tag);
        // Door window inner reveal frame
        const wf = '#1a1c1f', wMid: V = [midX, (yI + yO) / 2, (wz0 + wz1) / 2];
        m.quad([wxa, yI, wz0], [wxa, yO, wz0], [wxa, yO, wz1], [wxa, yI, wz1], wf, [wxa - 1, wMid[1], wMid[2]], 0, tag);
        m.quad([wxb, yI, wz0], [wxb, yO, wz0], [wxb, yO, wz1], [wxb, yI, wz1], wf, [wxb + 1, wMid[1], wMid[2]], 0, tag);
        m.quad([wxa, yI, wz0], [wxb, yI, wz0], [wxb, yO, wz0], [wxa, yO, wz0], wf, [wMid[0], wMid[1], wz0 - 1], 0, tag);
        m.quad([wxa, yI, wz1], [wxb, yI, wz1], [wxb, yO, wz1], [wxa, yO, wz1], wf, [wMid[0], wMid[1], wz1 + 1], 0, tag);
      }
    }
  }
}

/** Interior saloon: floor, inner wall lining, ceiling with glowing light strips, benches, poles and overhead handrails. */
function interior(m: Mesh, s: Stock, kind: Kind, x0: number, x1: number) {
  const t = section(s), I = s.look.interior, { cuts, doors, hw } = wallCuts(s, kind, x0, x1);
  const Wi = t.half - t.wall, ceilZ = t.ceil, coveY = Wi - .24, midX = (x0 + x1) / 2;

  // Floor
  m.quad([x0, -Wi, t.floor], [x1, -Wi, t.floor], [x1, Wi, t.floor], [x0, Wi, t.floor], I.floor, [midX, 0, t.floor - 1]);
  // Yellow tactile door-edge strips
  for (const k of [-1, 1]) {
    const ya = k > 0 ? Wi - .11 : -Wi, yb = k > 0 ? Wi : -Wi + .11;
    for (const d of doors) {
      m.quad([d - hw, ya, t.floor + .005], [d + hw, ya, t.floor + .005], [d + hw, yb, t.floor + .005], [d - hw, yb, t.floor + .005], '#d9b92e', [d, (ya + yb) / 2, t.floor - 1]);
    }
  }

  // Inner wall lining (floor to head) with matching doorway & window openings
  const kick = t.floor + .14;
  const zIn = [...new Set([t.floor, kick, t.sill, t.head].filter((v) => v >= t.floor && v <= t.head))].sort((a, b) => a - b);
  const inColour = (what: Cut['what'], h: number): string | null => {
    if (what === 'door' && h > t.floor && h < t.head) return null;
    if (what === 'pane' && h > t.sill && h < t.head) return null;
    return h < kick ? '#a4a8ab' : I.wall;
  };
  for (const k of [-1, 1]) {
    emitWall(m, cuts, zIn, k * Wi, [midX, k * (t.half + 2), (t.floor + t.head) / 2], inColour);
    // Sloping cove panel from wall top (t.head) up to ceiling (ceilZ)
    m.quad([x0, k * Wi, t.head], [x1, k * Wi, t.head], [x1, k * coveY, ceilZ], [x0, k * coveY, ceilZ], I.wall, [midX, k * (t.half + 2), ceilZ + 1]);
    // Route map / LED header above each doorway
    for (const d of doors) {
      const m0 = .18, m1 = .76, y0 = k * (Wi + (coveY - Wi) * m0 - .015), y1 = k * (Wi + (coveY - Wi) * m1 - .015);
      const z0 = t.head + (ceilZ - t.head) * m0, z1 = t.head + (ceilZ - t.head) * m1;
      m.quad([d - hw * .88, y0, z0], [d + hw * .88, y0, z0], [d + hw * .88, y1, z1], [d - hw * .88, y1, z1], '#202428', [d, k * (t.half + 2), ceilZ + 1], .25);
    }
  }

  // Ceiling, central air-conditioning duct, and twin glowing light strips
  m.quad([x0, -coveY, ceilZ], [x1, -coveY, ceilZ], [x1, coveY, ceilZ], [x0, coveY, ceilZ], '#ecebe6', [midX, 0, ceilZ + 1]);
  m.quad([x0, -.20, ceilZ - .015], [x1, -.20, ceilZ - .015], [x1, .20, ceilZ - .015], [x0, .20, ceilZ - .015], '#c4c7c9', [midX, 0, ceilZ + 1]);
  for (const k of [-1, 1]) {
    const ly = k * (coveY * .58), lw = .11;
    m.quad([x0 + .3, ly - lw, ceilZ - .012], [x1 - .3, ly - lw, ceilZ - .012], [x1 - .3, ly + lw, ceilZ - .012], [x0 + .3, ly + lw, ceilZ - .012], '#fffaf0', [midX, ly, ceilZ + 1], .95);
  }

  // Seating bays: between doorways, and at ends when wide enough
  const bays: [number, number][] = [];
  if (doors.length) {
    if (doors[0]! - hw - x0 > 1.1) bays.push([x0 + .12, doors[0]! - hw - .12]);
    for (let i = 0; i + 1 < doors.length; i++) bays.push([doors[i]! + hw + .14, doors[i + 1]! - hw - .14]);
    if (x1 - (doors[doors.length - 1]! + hw) > 1.1) bays.push([doors[doors.length - 1]! + hw + .12, x1 - .12]);
  }
  const seatD = .46, seatH = t.floor + .44, backH = t.floor + .88;
  for (const [bx0, bx1] of bays) {
    const bw = bx1 - bx0;
    if (bw < .6) continue;
    for (const k of [-1, 1]) {
      const yWall = k * Wi, yFront = k * (Wi - seatD), yPlinth = k * (Wi - seatD + .06), yBack = k * (Wi - .09);
      const y0 = Math.min(yWall, yFront), y1 = Math.max(yWall, yFront);
      const py0 = Math.min(yWall, yPlinth), py1 = Math.max(yWall, yPlinth);
      const by0 = Math.min(yWall, yBack), by1 = Math.max(yWall, yBack);
      // Plinth under bench
      m.block(bx0 + .02, bx1 - .02, py0, py1, t.floor, seatH - .06, '#9da1a4', false);
      // Seat cushion + backrest (priority seats at ends of wide benches)
      if (bw >= 1.8) {
        const pw = .46;
        const segs: [number, number, string][] = [[bx0, bx0 + pw, I.priority], [bx0 + pw, bx1 - pw, I.seat], [bx1 - pw, bx1, I.priority]];
        for (const [sa, sb, col] of segs) {
          m.block(sa, sb, y0, y1, seatH - .06, seatH, col);
          m.block(sa, sb, by0, by1, seatH, backH, col, false);
        }
      } else {
        m.block(bx0, bx1, y0, y1, seatH - .06, seatH, I.seat);
        m.block(bx0, bx1, by0, by1, seatH, backH, I.seat, false);
      }
      // End divider panels & vertical stanchion poles next to doorways
      for (const sx of [bx0 - .02, bx1 + .02]) {
        if (sx <= x0 + .2 || sx >= x1 - .2) continue;
        m.block(sx - .015, sx + .015, y0, y1, t.floor + .18, t.floor + 1.05, '#c6c9cb');
        m.poleV(sx, k * (Wi - seatD - .03), t.floor, ceilZ, .018, I.pole);
      }
    }
  }

  // Centre vertical grab poles along y = 0 (at bay centres, plus doorway centres on 4-door metro cars)
  const poleXs = bays.filter(([a, b]) => b - a > 1.5).map(([a, b]) => (a + b) / 2);
  if (s.family === 'metro' && s.doors === 4) poleXs.push(...doors);
  for (const px of poleXs) m.poleV(px, 0, t.floor, ceilZ, .022, I.pole);

  // Overhead longitudinal handrails and hanging grab straps
  const railZ = ceilZ - .32, railY = Wi * .44, rx0 = x0 + .4, rx1 = x1 - .4;
  if (rx1 > rx0 + .5) {
    for (const k of [-1, 1]) {
      const y = k * railY;
      m.poleX(rx0, rx1, y, railZ, .016, I.pole);
      const nHangers = Math.max(2, Math.round((rx1 - rx0) / 3.2));
      for (let i = 0; i <= nHangers; i++) {
        const hx = rx0 + (rx1 - rx0) * i / nHangers;
        m.poleV(hx, y, railZ, ceilZ, .012, I.pole);
      }
      const nStraps = Math.max(2, Math.floor((rx1 - rx0) / 1.1));
      for (let i = 0; i < nStraps; i++) {
        const sx = rx0 + (rx1 - rx0) * (i + .5) / nStraps;
        // Thin belt + triangular/rectangular grip handle (double-sided quads; renderers use cullMode: 'none')
        m.quad([sx - .012, y, railZ - .22], [sx + .012, y, railZ - .22], [sx + .012, y, railZ - .01], [sx - .012, y, railZ - .01], '#4c5054', [sx, y - 1, railZ]);
        m.quad([sx - .055, y, railZ - .30], [sx + .055, y, railZ - .30], [sx + .055, y, railZ - .22], [sx - .055, y, railZ - .22], I.strap, [sx, y - 1, railZ]);
      }
    }
  }
}

/** Roof, floor underside, equipment boxes and bogies (or the monorail's skirts) for the saloon from x0 to x1. */
function shell(m: Mesh, s: Stock, x0: number, x1: number, far = false) {
  const t = section(s), w = t.half, r = w - t.inset, from: V = [(x0 + x1) / 2, 0, (t.bottom + t.roof) / 2], roof = s.look.roof;
  for (const k of [-1, 1]) m.quad([x0, k * w, t.shoulder], [x1, k * w, t.shoulder], [x1, k * r, t.roof], [x0, k * r, t.roof], roof, from);
  m.quad([x0, -r, t.roof], [x1, -r, t.roof], [x1, r, t.roof], [x0, r, t.roof], roof, from);
  m.quad([x0, -w, t.bottom], [x1, -w, t.bottom], [x1, w, t.bottom], [x0, w, t.bottom], '#2a2d30', from);
  const L = x1 - x0, mid = from[0];
  m.box(mid - L * .3, mid + L * .3, r * .7, t.roof, t.top, '#9da3a6');
  if (s.family === 'mono') {
    for (const k of [-1, 1]) { const y = k * (w - .08); m.quad([x0 + .6, y, -.7], [x1 - .6, y, -.7], [x1 - .3, y, t.bottom], [x0 + .3, y, t.bottom], '#2c3766', [mid, 0, -.2]); }
  } else if (s.family === 'metro') {
    const at = s.length * .33, half = 1.6;
    for (const k of [-1, 1]) {
      const bx = mid + k * at;
      m.box(bx - half, bx + half, w * .76, .28, t.bottom, '#232628');
      if (far) continue;
      // Two steel wheelsets per bogie, resting directly on the standard-gauge railheads at y = ±0.7175, z = 0.15
      for (const ax of [-1.05, 1.05]) for (const wy of [-.7175, .7175]) {
        m.block(bx + ax - .36, bx + ax + .36, wy - .06, wy + .06, .15, .56, '#3a3e42', false);
      }
    }
  } else {
    const at = s.length * .26, half = 1.0;
    for (const k of [-1, 1]) {
      const bx = mid + k * at;
      m.box(bx - half, bx + half, w * .72, .20, t.bottom, '#232628');
      if (far) continue;
      // Rubber tyres resting on the APM running pads at y = ±0.82, z = 0.04
      for (const ax of [-.6, .6]) for (const wy of [-.82, .82]) {
        m.block(bx + ax - .32, bx + ax + .32, wy - .12, wy + .12, .04, .46, '#1c1e20', false);
      }
    }
  }
}

/** A car end with no cab: open walkthrough gangway on metro cars, closed bulkhead on LRT/monorail. `k` is +1 ahead, -1 behind. */
function gangway(m: Mesh, s: Stock, x: number, tip: number, k: number) {
  const t = section(s), w = t.half, r = w - t.inset, Wi = w - t.wall, I = s.look.interior;
  const fromOut: V = [x - k, 0, 2], fromIn: V = [x + k, 0, 2];
  if (s.family !== 'metro') {
    // Non-walkthrough end (LRT / monorail): solid outer and inner end wall
    const ring: V[] = [[x, -w, t.bottom], [x, w, t.bottom], [x, w, t.shoulder], [x, r, t.roof], [x, -r, t.roof], [x, -w, t.shoulder]];
    for (let i = 1; i + 1 < ring.length; i++) m.tri(ring[0]!, ring[i]!, ring[i + 1]!, s.look.door, fromOut);
    m.quad([x - k * .02, -Wi, t.floor], [x - k * .02, Wi, t.floor], [x - k * .02, Wi, t.ceil], [x - k * .02, -Wi, t.ceil], I.wall, fromIn);
    m.box(Math.min(x, tip), Math.max(x, tip), w * .55, t.floor, t.shoulder, '#3a3f43');
    return;
  }
  // Open walkthrough gangway on metro cars
  const gw = .74, gh = t.head, ga = Math.min(x, tip), gb = Math.max(x, tip);
  // Outer end wall surrounding the archway
  m.quad([x, -w, t.bottom], [x, w, t.bottom], [x, w, t.floor], [x, -w, t.floor], s.look.door, fromOut);
  m.quad([x, -w, t.floor], [x, -gw, t.floor], [x, -gw, gh], [x, -w, gh], s.look.door, fromOut);
  m.quad([x, gw, t.floor], [x, w, t.floor], [x, w, gh], [x, gw, gh], s.look.door, fromOut);
  m.quad([x, -w, gh], [x, w, gh], [x, w, t.shoulder], [x, -w, t.shoulder], s.look.door, fromOut);
  m.quad([x, -w, t.shoulder], [x, w, t.shoulder], [x, r, t.roof], [x, -r, t.roof], s.look.door, fromOut);
  // Inner end wall surrounding the archway
  const xi = x - k * .02;
  m.quad([xi, -Wi, t.floor], [xi, -gw, t.floor], [xi, -gw, gh], [xi, -Wi, gh], I.wall, fromIn);
  m.quad([xi, gw, t.floor], [xi, Wi, t.floor], [xi, Wi, gh], [xi, gw, gh], I.wall, fromIn);
  m.quad([xi, -Wi, gh], [xi, Wi, gh], [xi, Wi, t.ceil], [xi, -Wi, t.ceil], I.wall, fromIn);
  // Exterior bellows shell (sides and roof, open through the middle)
  const bw = .88, bh = gh + .12, bc: V = [(ga + gb) / 2, 0, (t.floor + bh) / 2];
  for (const sy of [-bw, bw]) m.quad([ga, sy, t.floor - .06], [gb, sy, t.floor - .06], [gb, sy, bh], [ga, sy, bh], '#2e3236', bc);
  m.quad([ga, -bw, bh], [gb, -bw, bh], [gb, bw, bh], [ga, bw, bh], '#2e3236', bc);
  // Interior gangway walkthrough floor, side walls and ceiling
  m.quad([ga, -gw, t.floor], [gb, -gw, t.floor], [gb, gw, t.floor], [ga, gw, t.floor], '#5a5e63', [bc[0], 0, t.floor - 1]);
  m.quad([ga, -gw, gh], [gb, -gw, gh], [gb, gw, gh], [ga, gw, gh], '#d4d6d8', [bc[0], 0, gh + 1]);
  for (const sy of [-1, 1]) m.quad([ga, sy * gw, t.floor], [gb, sy * gw, t.floor], [gb, sy * gw, gh], [ga, sy * gw, gh], '#404449', [bc[0], sy * (gw + 2), bc[2]]);
}

/** The same end from a distance: its bulkhead, and the bellows as a plain box. */
function joint(m: Mesh, s: Stock, x: number, tip: number) {
  const t = section(s), w = t.half, r = w - t.inset, ring: V[] = [[x, -w, t.bottom], [x, w, t.bottom], [x, w, t.shoulder], [x, r, t.roof], [x, -r, t.roof], [x, -w, t.shoulder]];
  for (let i = 1; i + 1 < ring.length; i++) m.tri(ring[0]!, ring[i]!, ring[i + 1]!, s.look.door, [x - Math.sign(x), 0, 2]); m.box(Math.min(x, tip), Math.max(x, tip), .88, t.floor, t.head + .12, '#2e3236');
}

/** A driving end pointing +x, lofted from the body's own cross-section at x = base to a tip at x = base + length. */
function nose(m: Mesh, s: Stock, base: number, lamp: 'head' | 'tail', far = false) {
  const t = section(s), f = s.look.face, I = s.look.interior, L = f.length, z = levels(s, [t.floor + f.maskFrom]);
  // Three stations: the body, a shoulder most of the way out, and the face. Height leans each one back in a straight line.
  const stations = [{ u: 0, w: 1, lean: 0, drop: 0 }, { u: .66, w: 1 - (1 - f.taper) * .35, lean: .4, drop: .3 }, { u: 1, w: f.taper, lean: 1, drop: 1 }];
  type St = typeof stations[number];
  const x = (st: St, h: number) => base + st.u * L - st.lean * f.rake * (h - t.bottom) / (t.roof - t.bottom);
  const side = (st: St, h: number, k: number): V => [x(st, h), k * t.half * st.w, h];
  const top = (st: St, k: number): V => { const h = t.roof - f.drop * st.drop; return [x(st, h), k * (t.half - t.inset) * st.w, h]; };
  const from: V = [base, 0, (t.bottom + t.roof) / 2];
  const dark = (h: number) => h > t.floor + f.maskFrom;
  const runs = (colour: (h: number) => string) => {
    const out: { z0: number; z1: number; hex: string }[] = [];
    for (let i = 0; i + 1 < z.length; i++) {
      const hex = colour((z[i]! + z[i + 1]!) / 2), prev = out[out.length - 1];
      if (prev && prev.hex === hex) prev.z1 = z[i + 1]!; else out.push({ z0: z[i]!, z1: z[i + 1]!, hex });
    }
    return out;
  };
  const flank = runs((h) => (h > t.sill && h < t.head ? s.look.glass : stripeAt(s, h) ?? s.look.body));
  for (const k of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const a = stations[i]!, b = stations[i + 1]!;
      for (const q of flank) {
        // On driverless trains, leave the front side window open so passengers can look out
        if (!far && !I.cab && q.hex === s.look.glass) continue;
        m.quad(side(a, q.z0, k), side(b, q.z0, k), side(b, q.z1, k), side(a, q.z1, k), q.hex, from);
      }
      m.quad(side(a, t.shoulder, k), side(b, t.shoulder, k), top(b, k), top(a, k), f.surround, from);
    }
  }
  for (let i = 0; i < 2; i++) {
    const a = stations[i]!, b = stations[i + 1]!;
    m.quad(top(a, -1), top(b, -1), top(b, 1), top(a, 1), f.surround, from);
    m.quad(side(a, t.bottom, -1), side(b, t.bottom, -1), side(b, t.bottom, 1), side(a, t.bottom, 1), f.chin, from);
  }
  // The face: the chin, then whatever stripes carry round below the glass, then dark glass framed by the surround.
  const tip = stations[2]!;
  const frontRuns = () => {
    const out: { z0: number; z1: number; hex: string; win: boolean }[] = [];
    for (let i = 0; i + 1 < z.length; i++) {
      const z0 = z[i]!, z1 = z[i + 1]!, h = (z0 + z1) / 2;
      const hex = h < t.floor ? (dark(h) ? f.black : f.chin) : dark(h) ? f.black : stripeAt(s, h) ?? f.surround;
      const win = !far && !I.cab && hex === f.black && h > t.sill && h < t.head;
      const prev = out[out.length - 1];
      if (prev && prev.hex === hex && prev.win === win) prev.z1 = z1; else out.push({ z0, z1, hex, win });
    }
    return out;
  };
  for (const q of frontRuns()) {
    const at = (share: number, h: number): V => [x(tip, h), share * t.half * tip.w, h];
    const framed = q.hex === f.black, edges = framed ? [-1, -f.mask, f.mask, 1] : [-1, 1];
    for (let i = 0; i + 1 < edges.length; i++) {
      // On driverless trains, open the windshield window panel so you can see out the front
      if (q.win && framed && i === 1) continue;
      m.quad(at(edges[i]!, q.z0), at(edges[i + 1]!, q.z0), at(edges[i + 1]!, q.z1), at(edges[i]!, q.z1), framed && i !== 1 ? f.surround : q.hex, from);
    }
  }
  // Above the shoulder the glass carries on up to the roof edge.
  const crown = top(tip, 1);
  m.quad([x(tip, t.shoulder), -t.half * tip.w, t.shoulder], [x(tip, t.shoulder), t.half * tip.w, t.shoulder], crown, top(tip, -1), f.surround, from);
  m.quad([x(tip, t.head) + .02, -crown[1] * f.mask, t.head], [x(tip, t.head) + .02, crown[1] * f.mask, t.head], [x(tip, crown[2]) + .02, crown[1] * f.mask, crown[2] - .08], [x(tip, crown[2]) + .02, -crown[1] * f.mask, crown[2] - .08], f.black, from);
  // Lamps sit just proud of the face.
  const z0 = t.floor + .12, z1 = z0 + .2, hex = lamp === 'head' ? '#fff3d0' : '#ff2a1e';
  for (const k of [-1, 1]) {
    const a = k * t.half * tip.w * .52, b = k * t.half * tip.w * .84;
    m.quad([x(tip, z0) + .03, a, z0], [x(tip, z0) + .03, b, z0], [x(tip, z1) + .03, b, z1], [x(tip, z1) + .03, a, z1], hex, from, lamp === 'head' ? 1 : .7);
  }

  if (far) return;
  // Interior end finish: cab bulkhead on driver-operated trains, open front viewing saloon on driverless trains
  const Wi = t.half - t.wall;
  if (I.cab) {
    const xb = base + .02, fi: V = [base + 1, 0, (t.floor + t.ceil) / 2];
    m.quad([xb, -Wi, t.floor], [xb, Wi, t.floor], [xb, Wi, t.ceil], [xb, -Wi, t.ceil], I.wall, fi);
    // Cab door outline and dark observation window
    m.quad([xb - .015, -.36, t.floor], [xb - .015, .36, t.floor], [xb - .015, .36, t.head], [xb - .015, -.36, t.head], '#d2d5d7', fi);
    m.quad([xb - .022, -.24, t.sill + .15], [xb - .022, .24, t.sill + .15], [xb - .022, .24, t.head - .12], [xb - .022, -.24, t.head - .12], '#1a1e22', fi);
  } else {
    // Driverless open front saloon right up to the front console
    const tipX = x(tip, t.floor) - .10, tipW = Math.max(.4, t.half * tip.w - t.wall);
    m.quad([base, -Wi, t.floor], [tipX, -tipW, t.floor], [tipX, tipW, t.floor], [base, Wi, t.floor], I.floor, [base, 0, t.floor - 1]);
    const ceilTipX = x(tip, t.ceil) - .12, ceilTipW = Math.max(.35, (t.half - t.inset) * tip.w - .08);
    m.quad([base, -(Wi - .24), t.ceil], [ceilTipX, -ceilTipW, t.ceil], [ceilTipX, ceilTipW, t.ceil], [base, Wi - .24, t.ceil], '#ecebe6', [base, 0, t.ceil + 1]);
    // Lower side walls inside the nose
    for (const k of [-1, 1]) {
      m.quad([base, k * Wi, t.floor], [tipX, k * tipW, t.floor], [tipX, k * tipW, t.sill], [base, k * Wi, t.sill], I.wall, [base, k * (t.half + 2), t.floor + .4]);
    }
    // Front emergency console and chrome viewing grab bar
    const cx0 = Math.max(base + .1, tipX - .38), cx1 = tipX - .02, ch = t.floor + .76, cw = Math.min(tipW - .06, .75);
    m.block(cx0, cx1, -cw, cw, t.floor, ch, '#3a3e42', false);
    m.poleY(cx0 - .04, -cw * .85, cw * .85, t.floor + .98, .018, I.pole);
    for (const sy of [-cw * .8, cw * .8]) m.poleV(cx0 - .04, sy, ch, t.floor + .98, .016, I.pole);
  }
}

/** One car of a type, with a cab at the end or ends that `kind` names; or, `far`, only what shows of it from a distance. */
export function buildCar(s: Stock, kind: Kind, far = false): Float32Array {
  const m = new Mesh(), len = kind === 'mid' ? s.length : s.endLength, half = len / 2;
  const ahead = kind === 'front' || kind === 'both', behind = kind === 'back' || kind === 'both', nl = s.look.face.length;
  const x0 = behind ? -half + nl : -half + GAP / 2, x1 = ahead ? half - nl : half - GAP / 2;
  if (far) plainSides(m, s, kind, x0, x1); else { sides(m, s, kind, x0, x1); interior(m, s, kind, x0, x1); }
  shell(m, s, x0, x1, far);
  if (ahead) nose(m, s, x1, 'head', far); else if (far) joint(m, s, x1, half); else gangway(m, s, x1, half, 1);
  if (behind) {
    // Built facing forwards like the other, then turned end for end.
    const start = m.a.length; nose(m, s, -x0, 'tail', far);
    for (let i = start; i < m.a.length; i += 12) { m.a[i] = -m.a[i]!; m.a[i + 4] = -m.a[i + 4]!; }
  } else if (far) joint(m, s, x0, -half); else gangway(m, s, x0, -half, -1);
  return new Float32Array(m.a);
}

/** Every type in every kind, one after another, keyed `${id}:${kind}`; `first` and `count` are in vertices, and those of its look from a distance are in `far`. */
export function buildShapes(): ShapeTable {
  const offsets = new Map<string, Shape>(), parts: Float32Array[] = [];
  let total = 0, maxVerts = 0;
  for (const s of Object.values(STOCK)) for (const kind of KINDS) {
    const mesh = buildCar(s, kind), count = mesh.length / 12;
    const plain = buildCar(s, kind, true), few = plain.length / 12;
    offsets.set(`${s.id}:${kind}`, { first: total, count, far: { first: total + count, count: few } }); parts.push(mesh, plain); total += count + few; maxVerts = Math.max(maxVerts, count);
  }
  const shapes = new Float32Array(total * 12);
  let at = 0; for (const p of parts) { shapes.set(p, at); at += p.length; }
  return { shapes, offsets, maxVerts, totalVerts: total };
}

/** Where each car's middle sits along the train, back to front, with the whole train centred on zero. */
export function carLayout(s: Stock): { offset: number; kind: Kind }[] {
  const kinds: Kind[] = Array.from({ length: s.cars }, (_, i) => (s.cars === 1 ? 'both' : i === 0 ? 'back' : i === s.cars - 1 ? 'front' : 'mid'));
  const lengths = kinds.map((k) => (k === 'mid' ? s.length : s.endLength));
  let at = -lengths.reduce((a, b) => a + b, 0) / 2;
  return kinds.map((kind, i) => { const offset = at + lengths[i]! / 2; at += lengths[i]!; return { offset, kind }; });
}
