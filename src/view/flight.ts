import type { Pose } from './camera.ts';
import { lerp } from '../engine/math.ts';

/** Smooth zoom-and-pan path (van Wijk & Nuij 2003): long trips rise, cross, then descend. */
export function flight(a: Pose, b: Pose): { seconds: number; at: (t: number) => Pose } {
  const rho = 1.25, u = Math.hypot(b.x - a.x, b.y - a.y), w0 = a.dist, w1 = b.dist;
  const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  let S: number, path: (s: number) => [number, number];
  if (u < 1) {
    const k = Math.sign(w1 - w0) || 1; S = Math.abs(Math.log(w1 / w0)) / rho;
    path = (s) => [S ? s / S : 1, w0 * Math.exp(k * rho * s)];
  } else {
    const q = rho * rho, bi = (w: number, sg: number) => (w1 * w1 - w0 * w0 + sg * q * q * u * u) / (2 * w * q * u), r = (v: number) => -Math.asinh(v);
    const r0 = r(bi(w0, 1)), r1 = r(bi(w1, -1)); S = (r1 - r0) / rho;
    path = (s) => [w0 * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0)) / (q * u), w0 * Math.cosh(r0) / Math.cosh(rho * s + r0)];
  }
  return {
    seconds: Math.min(3.6, Math.max(.6, S * .5, Math.abs(turn) * .4)),
    at: (t) => {
      if (t >= 1) return { ...b };
      const e = t * t * t * (t * (6 * t - 15) + 10), [f, w] = path(e * S);
      return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), dist: w, yaw: a.yaw + turn * e, pitch: lerp(a.pitch, b.pitch, e) };
    },
  };
}
