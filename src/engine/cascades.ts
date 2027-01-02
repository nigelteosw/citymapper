/** The sun's shadow maps: what ground each covers, and when one must be drawn again. */
import type { Camera } from '../view/camera.ts';
import { clamp, cross, dot, type Mat4, mul, norm, ortho, type Vec3, viewRotation } from './math.ts';

export const SHADOW_SIZE = 2048, CASCADES = 3;
interface Map { key: string; r: number; c: Vec3; L: Vec3; at: number }
/** One map as this frame needs it: its matrix from the eye, its radius and the size of a texel, in metres. */
export interface Cast { vp: Mat4; r: number; texel: number }

/**
 * Spheres around what the camera looks at, snapped to whole texels. Sun and city stand still, so a map is drawn again only when the ground it covers (coarsely
 * snapped) changes, and only one a frame, to keep frames even.
 */
export class Cascades {
  private maps: Map[] = []; private frame = 0;
  /** Which to draw this frame, and whether others wait for their turn. */
  stale: number[] = []; waiting = false;

  /** For the camera and the light from `key`. `loaded` changes whenever the city does. */
  update(cam: Camera, key: Vec3, loaded: number): Cast[] {
    const eye = cam.eye, d = cam.walk ? 150 : Math.hypot(cam.cur.x - eye[0], cam.cur.y - eye[1], eye[2]), flat = norm([cam.fwd[0], cam.fwd[1], 0]); this.frame++;
    const want = [.75, 2.4, 8].map((k, i): Map => {
      const r = 2 ** (Math.ceil(Math.log2(Math.max(120, d * k)) * 2) / 2) * 1.12, reach = clamp(d * [.85, 1.9, 5.5][i]!, 0, 24000), ahead = Math.max(0, reach - d) * Math.cos(cam.cur.pitch), grid = r / 6;
      const c: Vec3 = [Math.round((cam.cur.x + flat[0] * ahead) / grid) * grid, Math.round((cam.cur.y + flat[1] * ahead) / grid) * grid, 0];
      return { key: [r, c[0], c[1], ...key, loaded].join(), r, c, L: key, at: this.frame };
    });
    const stale = want.map((_, i) => i).filter((i) => want[i]!.key !== this.maps[i]?.key).sort((a, b) => (this.maps[a]?.at ?? -1) - (this.maps[b]?.at ?? -1));
    this.stale = this.maps.length ? stale.slice(0, 1) : stale; this.waiting = stale.length > this.stale.length; for (const i of this.stale) this.maps[i] = want[i]!;
    // The matrices follow the eye every frame even when the maps themselves are kept. Each is that of the map as it was drawn, not as it is wanted: one still waiting its turn would throw its shadows askew.
    return this.maps.map(({ r, c, L }) => {
      const side = norm(cross(Math.abs(L[2]) > .98 ? [0, 1, 0] : [0, 0, 1], L)), top = cross(L, side), rot = viewRotation(side, top, [-L[0], -L[1], -L[2]]), texel = 2 * r / SHADOW_SIZE;
      const snap = (v: Vec3) => Math.floor(dot(c, v) / texel) * texel - dot(eye, v), depth = r + 700;
      const t = Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -snap(side), -snap(top), -(dot(c, L) - dot(eye, L)), 1);
      return { vp: mul(mul(ortho(r, depth), t), rot), r, texel };
    });
  }
}
