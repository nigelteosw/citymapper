/** Things that stand still all over the island, sorted into squares, so that those out of view are passed over a square at a time. */
import type { Camera } from '../view/camera.ts';

/** A square's middle, as high as the highest thing in it, and which things are in it: from a up to b. */
export interface Cell { x: number; y: number; z: number; a: number; b: number }

export class Cells {
  readonly list: Cell[] = []; /** the things in the order that the squares go by */ readonly order: number[]; private reach: number;
  /** `x` and `y` in eighths of a metre, as the files have them; `z` in metres. Within a square, `tie` says which thing comes first. */
  constructor(size: number, x: ArrayLike<number>, y: ArrayLike<number>, z: (i: number) => number, tie?: (a: number, b: number) => number) {
    const at = (i: number) => Math.floor(y[i]! / 8 / size) * 1000 + Math.floor(x[i]! / 8 / size), key = Array.from({ length: x.length }, (_, i) => at(i)); let last = -1;
    this.reach = size * .76; this.order = key.map((_, i) => i).sort((a, b) => key[a]! - key[b]! || (tie?.(a, b) ?? 0));
    this.order.forEach((i, k) => {
      const c = key[i]!; if (c !== last) { last = c; this.list.push({ x: (c % 1000 + .5) * size, y: (Math.floor(c / 1000) + .5) * size, z: -Infinity, a: k, b: k }); }
      const q = this.list.at(-1)!; q.b = k + 1; q.z = Math.max(q.z, z(i));
    });
  }
  /** Each square that may have something within `far` metres of the eye, with how near its nearest thing could be whether any of it can be in view, and which square it is. */
  each(cam: Camera, far: number, f: (c: Cell, near: number, seen: boolean, at: number) => void) {
    const [ex, ey, ez] = cam.eye as readonly number[] as [number, number, number], r = this.reach, most = (far + r) ** 2, P = cam.planes;
    for (let i = 0; i < this.list.length; i++) {
      const c = this.list[i]!, x = c.x - ex, y = c.y - ey, z = c.z - ez, d = x * x + y * y + z * z; if (d > most) continue;
      let seen = true; for (let k = 0; k < P.length && seen; k++) { const p = P[k]!; seen = p[0]! * x + p[1]! * y + p[2]! * z + p[3]! > -r - 10; } f(c, Math.sqrt(d) - r, seen, i);
    }
  }
}
/** Stretches of a buffer to draw, each with how: neighbours drawn alike are joined into one draw. */
export class Runs<T> {
  readonly list: [a: number, b: number, how: T][] = []; /** things in all */ count = 0;
  clear() { this.list.length = 0; this.count = 0; }
  add(a: number, b: number, how: T) { const q = this.list.at(-1); if (q && q[1] === a && q[2] === how) q[1] = b; else this.list.push([a, b, how]); this.count += b - a; }
}
