import type { Camera } from './camera.ts';

/** `key` tells tiles apart; the walls of one tile may come in several of these. */
export interface TileWalls { x: number; y: number; key: number; walls: Uint32Array }
/** x0, y0, x1, y1, building key */
type Seg = [number, number, number, number, number];
const BODY = .6, NEAR = 140;

/** Street-level movement: keeps the eye out of buildings, sliding along walls it meets. */
export class Walker {
  private segs: Seg[] = []; private at: [number, number, number] = [NaN, NaN, 0];
  private cam: Camera; private tiles: () => TileWalls[]; private ground: (x: number, y: number) => number;
  private target: [number, number, number] | null = null;
  constructor(cam: Camera, tiles: () => TileWalls[], ground: (x: number, y: number) => number) { this.cam = cam; this.tiles = tiles; this.ground = ground; }

  private gather(x: number, y: number) {
    const all = this.tiles();
    if (all.length === this.at[2] && Math.hypot(x - this.at[0], y - this.at[1]) < NEAR / 3) return;
    this.at = [x, y, all.length]; this.segs = [];
    const g = this.ground(x, y);
    all.forEach((t) => {
      if (Math.abs(t.x + 500 - x) > 1100 || Math.abs(t.y + 500 - y) > 1100) return;
      const w = t.walls, ox = t.x - 512, oy = t.y - 512;
      for (let i = 0; i < w.length; i += 4) {
        const a = w[i]!, b = w[i + 1]!, x0 = (a & 0xffff) / 32 + ox, y0 = (a >>> 16) / 32 + oy, x1 = (b & 0xffff) / 32 + ox, y1 = (b >>> 16) / 32 + oy;
        if (Math.min(x0, x1) > x + NEAR || Math.max(x0, x1) < x - NEAR || Math.min(y0, y1) > y + NEAR || Math.max(y0, y1) < y - NEAR) continue;
        const z = w[i + 2]!, lo = (z & 0xffff) / 100 - 60, hi = (z >>> 16) / 100 - 60, here = Math.max(g - 15, this.ground((x0 + x1) / 2, (y0 + y1) / 2));
        if (lo > here + 2.2 || hi < here + .9) continue;   // overhead, or low enough to step over
        this.segs.push([x0, y0, x1, y1, t.key * 1e6 + w[i + 3]!]);
      }
    });
  }
  /** Is this point inside a building? Counts wall crossings separately for each one. */
  private inside(x: number, y: number): boolean {
    const odd = new Set<number>();
    for (const [x0, y0, x1, y1, id] of this.segs) if ((y0 > y) !== (y1 > y) && x < x0 + (y - y0) / (y1 - y0) * (x1 - x0)) { if (!odd.delete(id)) odd.add(id); }
    return odd.size > 0;
  }
  /** Nearest open spot to a point. */
  open(x: number, y: number): [number, number] {
    this.gather(x, y);
    for (let r = 0; r < NEAR; r += 2) for (let k = 0, n = Math.max(1, Math.ceil(r * 1.5)); k < n; k++) {
      const a = k / n * 2 * Math.PI, p = x + Math.cos(a) * r, q = y + Math.sin(a) * r;
      if (!this.inside(p, q) && this.push(p, q, BODY)[2] === 0) return [p, q];
    }
    return [x, y];
  }
  /** Step out of a building that arrived after you did. Only for use when every wall nearby is here. */
  settle() { const g = this.cam.goal; this.gather(g.x, g.y); if (this.inside(g.x, g.y)) [g.x, g.y] = this.open(g.x, g.y); }
  /** Push a body of radius r out of any wall it touches. Third value counts contacts. */
  private push(x: number, y: number, r: number): [number, number, number] {
    let hits = 0;
    for (const [x0, y0, x1, y1] of this.segs) {
      const dx = x1 - x0, dy = y1 - y0, t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
      const ex = x - x0 - dx * t, ey = y - y0 - dy * t, d = Math.hypot(ex, ey);
      if (d < r) { hits++; const k = d > 1e-6 ? (r - d) / d : 0; x += ex * k; y += ey * k; }
    }
    return [x, y, hits];
  }
  /** Move the goal by a vector, in steps shorter than the body so walls cannot be skipped. */
  move(dx: number, dy: number): number {
    const g = this.cam.goal, sx = g.x, sy = g.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (BODY * .8)));
    this.gather(g.x, g.y);
    for (let i = 0; i < n; i++) {
      let [x, y] = this.push(g.x + dx / n, g.y + dy / n, BODY); let c: number; [x, y, c] = this.push(x, y, BODY * .98);
      if (c > 1 || this.crosses(g.x, g.y, x, y)) break;
      g.x = x; g.y = y;
    }
    return Math.hypot(g.x - sx, g.y - sy);
  }
  private crosses(ax: number, ay: number, bx: number, by: number): boolean {
    const side = (x0: number, y0: number, x1: number, y1: number, x: number, y: number) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
    return this.segs.some(([x0, y0, x1, y1]) => side(ax, ay, bx, by, x0, y0) * side(ax, ay, bx, by, x1, y1) < 0 && side(x0, y0, x1, y1, ax, ay) * side(x0, y0, x1, y1, bx, by) < 0);
  }
  /** Walk toward a point chosen with a click. */
  goTo(x: number, y: number) { const d = Math.hypot(x - this.cam.goal.x, y - this.cam.goal.y); this.target = [x, y, Math.min(45, Math.max(5, d / 1.3))]; }
  stop() { this.target = null; }
  /** Advance a click-to-walk; true while under way. */
  tick(dt: number): boolean {
    const t = this.target; if (!t) return false;
    const g = this.cam.goal, dx = t[0] - g.x, dy = t[1] - g.y, d = Math.hypot(dx, dy), s = Math.min(d, t[2] * dt);
    if (d < .3 || this.move(dx / d * s, dy / d * s) < s * .15) this.target = null;
    return this.target !== null;
  }
}
