export type Vec3 = [number, number, number];
/** Column-major 4x4, as WGSL expects. */
export type Mat4 = Float64Array;

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Follows a moving angle without ever starting, stopping or turning back with a jerk. On a steady turn it trails by about `time` seconds, and never by more than `most`. */
export class Follower {
  at = 0; speed = 0;
  set(a: number) { this.at = a; this.speed = 0; }
  to(a: number, dt: number, time: number, most: number) {
    let off = this.at - a; off = Math.atan2(Math.sin(off), Math.cos(off)); const w = 2 / time;
    for (let left = Math.min(dt, .25); left > 1e-6; left -= 1 / 240) { const h = Math.min(left, 1 / 240); this.speed += (-w * w * off - 2 * w * this.speed) * h; off += this.speed * h; }
    if (Math.abs(off) > most) off += (Math.sign(off) * most - off) * Math.min(1, dt * 8); this.at = a + off; return off;
  }
}
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: Vec3): Vec3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!;
    o[c * 4 + r] = s;
  }
  return o;
}
/** Rotation-only view: the eye is the origin, so all geometry is camera-relative. */
export function viewRotation(right: Vec3, up: Vec3, fwd: Vec3): Mat4 {
  return Float64Array.of(right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0, right[2], up[2], -fwd[2], 0, 0, 0, 0, 1);
}
/** Reversed-Z, infinite far plane: depth = near / distance. */
export function perspective(fovY: number, aspect: number, near: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2);
  return Float64Array.of(f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, 0, -1, 0, 0, near, 0);
}
/** Orthographic box of half-size r and depth range [-d, d] about the origin of light space, reversed-Z. */
export function ortho(r: number, d: number): Mat4 {
  return Float64Array.of(1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 1 / (2 * d), 0, 0, 0, .5, 1);
}
/** Left, right, bottom, top, near planes (inward normals) of a clip matrix with 0..1 depth. */
export function planes(m: Mat4): number[][] {
  const row = (i: number) => [m[i]!, m[4 + i]!, m[8 + i]!, m[12 + i]!];
  const [x, y, z, w] = [row(0), row(1), row(2), row(3)] as [number[], number[], number[], number[]];
  const mix = (a: number[], b: number[], s: number) => a.map((v, i) => v + s * b[i]!);
  return [mix(w, x, 1), mix(w, x, -1), mix(w, y, 1), mix(w, y, -1), mix(w, z, -1)].map((p) => {
    const l = Math.hypot(p[0]!, p[1]!, p[2]!) || 1;
    return p.map((v) => v / l);
  });
}

/** Unit vector to the sun over Singapore. `hour` is Singapore time (UTC+8). NOAA low-precision solar position. */
export function sunDirection(dayOfYear: number, hour: number, lat = 1.3521, lon = 103.8198): Vec3 {
  const g = 2 * Math.PI / 365 * (dayOfYear - 1 + (hour - 12) / 24);
  const eqTime = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const ha = ((hour * 60 + eqTime + 4 * lon - 480) / 4 - 180) * Math.PI / 180, la = lat * Math.PI / 180;
  return [-Math.cos(dec) * Math.sin(ha), Math.sin(dec) * Math.cos(la) - Math.cos(dec) * Math.sin(la) * Math.cos(ha), Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)];
}
