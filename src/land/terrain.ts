import type { Manifest } from '../engine/format.ts';
import { clamp } from '../engine/math.ts';

/** The terrain grid, in metres; sampled on the CPU for the camera and labels. */
export class Terrain {
  readonly m: Manifest;
  readonly h: Uint16Array;
  constructor(m: Manifest, raw: Uint8Array) { this.m = m; this.h = new Uint16Array(raw.slice().buffer); }
  at(x: number, y: number): number {
    const { x0, y0, cell, gw, gh } = this.m;
    const u = clamp((x - x0) / cell, 0, gw - 1.001), v = clamp((y - y0) / cell, 0, gh - 1.001);
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, k = j * gw + i;
    const a = this.h[k]!, b = this.h[k + 1]!, c = this.h[k + gw]!, d = this.h[k + gw + 1]!;
    return (fu >= fv ? a + fu * (b - a) + fv * (d - b) : a + fv * (c - a) + fu * (d - c)) / 100 - 60;
  }
}
