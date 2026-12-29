/**
 * Ships, boats and fish farms, placed by pipeline/ships.py. No drawing and no browser APIs here.
 *
 * Where a vessel under way is depends only on the time of day, so nothing is simulated or remembered: any moment can be asked for by itself.
 */
import { columns } from '../engine/columns.ts';

const MAGIC = 0x50494853;
/** Length and beam in metres, in the order of KINDS in pipeline/ships.py. */
export const KINDS = [
  ['ultra', 400, 61], ['feeder', 172, 28], ['bulker', 225, 32], ['crude', 330, 58], ['product', 183, 32], ['bunker', 85, 15], ['moss', 290, 49], ['membrane', 290, 46], ['lpg', 120, 20], ['cars', 200, 35], ['cargo', 120, 19],
  ['cruise', 330, 41], ['frigate', 115, 16], ['littoral', 80, 12], ['landing', 141, 21], ['patrol', 23, 6.2], ['interceptor', 12, 3.4], ['ferry', 40, 9], ['island', 24, 7], ['bumboat', 12, 3.6], ['dinghy', 4.2, 1.4], ['yacht', 12, 3.8], ['motor', 18, 5], ['tug', 30, 11]] as const;
export type Kind = typeof KINDS[number][0];
/** There and back with a wait at each end; round and round; or through, and in again at the start. */
export const SHUTTLE = 0, LOOP = 1, PASS = 2;

/** A vessel lying still: place, heading (radians from east), kind, look (0 to 255) and size. */
export interface Still { x: number; y: number; turn: number; kind: number; look: number; size: number; /** Height of the water. */ z: number }
export interface Course { how: number; x: Float64Array; y: Float64Array; z: Float64Array; s: Float64Array; length: number }
export interface Mover { course: Course; kind: number; look: number; speed: number; phase: number; wait: number; size: number; off: number }
/** A raft of net cages: middle, heading, length and width. */
export interface Farm { x: number; y: number; turn: number; long: number; wide: number; look: number; big: boolean }
export interface Fleet { still: Still[]; movers: Mover[]; farms: Farm[]; kinds: [number, number][] }

export function decode(raw: Uint8Array): Fleet {
  const h = new Uint32Array(raw.slice(0, 28).buffer); if (h[0] !== MAGIC) throw new Error('not ships');
  const [, k, s, r, p, m, f] = h as unknown as number[], c = columns(raw, 28, [k!, k!, ...Array<number>(7).fill(s!), r!, r!, p!, p!, p!, ...Array<number>(8).fill(m!), ...Array<number>(7).fill(f!)]), turn = (v: number) => v / 2048 * Math.PI;
  const list = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i)), at = (j: number, i: number) => c[j]![i]!; let first = 0;
  const courses = list(r!, (i): Course => {
    const n = at(9, i), [x, y, z] = [11, 12, 13].map((j) => Float64Array.from(c[j]!.subarray(first, first + n), (v) => v / 8)) as [Float64Array, Float64Array, Float64Array], d = new Float64Array(n); first += n;
    for (let j = 1; j < n; j++) d[j] = d[j - 1]! + Math.hypot(x[j]! - x[j - 1]!, y[j]! - y[j - 1]!);
    return { how: at(10, i), x, y, z, s: d, length: d[n - 1]! };
  });
  return {
    kinds: list(k!, (i) => [at(0, i) / 10, at(1, i) / 10]), still: list(s!, (i) => ({ x: at(2, i) / 8, y: at(3, i) / 8, turn: turn(at(4, i)), kind: at(5, i), look: at(6, i), size: at(7, i) / 100, z: at(8, i) / 8 })),
    movers: list(m!, (i) => ({ course: courses[at(14, i)]!, kind: at(15, i), look: at(16, i), speed: at(17, i) / 100, phase: at(18, i) / 4096, wait: at(19, i), size: at(20, i) / 100, off: at(21, i) / 10 })),
    farms: list(f!, (i) => ({ x: at(22, i) / 8, y: at(23, i) / 8, turn: turn(at(24, i)), long: at(25, i) / 10, wide: at(26, i) / 10, look: at(27, i), big: at(28, i) > 0 })),
  };
}

/** The point `s` metres along a course; before its start or past its end, straight on. */
function along(c: Course, s: number, out: { x: number; y: number; z: number }) {
  if (c.how === LOOP) s -= Math.floor(s / c.length) * c.length;
  let a = 0, b = c.s.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (c.s[m]! <= s) a = m; else b = m; }
  const u = (s - c.s[a]!) / (c.s[b]! - c.s[a]! || 1); out.x = c.x[a]! + (c.x[b]! - c.x[a]!) * u; out.y = c.y[a]! + (c.y[b]! - c.y[a]!) * u; const v = Math.min(1, Math.max(0, u)); out.z = c.z[a]! + (c.z[b]! - c.z[a]!) * v;
}
/** Seconds a vessel takes to gather way, and to lose it. */
const EASE = 22;
export interface Place { x: number; y: number; z: number; cos: number; sin: number; /** Speed now, as a share of its full speed. */ way: number; /** 1, or less where it comes onto the map or leaves it. */ size: number }
const bow = { x: 0, y: 0, z: 0 }, stern = { x: 0, y: 0, z: 0 };
/** Where a vessel is at a time in seconds. Bow and stern both follow the course, so it turns as a ship does. */
export function place(m: Mover, time: number, out: Place): Place {
  const c = m.course, half = KINDS[m.kind]![1] * m.size / 2; let s: number, way = 1, back = false, spin = 0, off = m.off; out.size = 1;
  if (c.how === SHUTTLE) {
    const ramp = Math.min(EASE, c.length / m.speed / 2), T = c.length / m.speed + ramp, half_ = T + m.wait; let t = (time / (2 * half_) + m.phase) % 1 * 2 * half_; if (t >= half_) { t -= half_; back = true; }
    if (t >= T) { s = c.length; way = 0; const u = Math.min(1, Math.max(0, ((t - T) / Math.max(1, m.wait) - .55) / .4)); spin = u * u * (3 - 2 * u); }   // turns about before it sets off again
    else { const e = Math.min(t, T - t); way = Math.min(1, e / ramp); s = t < ramp ? m.speed * t * t / 2 / ramp : t > T - ramp ? c.length - m.speed * (T - t) ** 2 / 2 / ramp : m.speed * (t - ramp / 2); }
    off *= Math.min(1, Math.min(s, c.length - s) / (12 * m.off + 1)); if (back) s = c.length - s;
  } else { s = (time * m.speed / c.length + m.phase) % 1 * c.length; if (c.how === PASS) out.size = Math.min(1, Math.min(s, c.length - s) / 400); }
  const dir = back ? -1 : 1, open = c.how === SHUTTLE; let a = s + half * dir, b = s - half * dir;
  if (open) { const lo = Math.min(half, c.length / 2), mid = Math.min(c.length - lo, Math.max(lo, s)); a = mid + half * dir; b = mid - half * dir; }
  along(c, a, bow); along(c, b, stern); let x = bow.x - stern.x, y = bow.y - stern.y; const l = Math.hypot(x, y) || 1; x /= l; y /= l;
  const mx = (bow.x + stern.x) / 2 + y * off, my = (bow.y + stern.y) / 2 - x * off;
  if (spin) { const g = spin * Math.PI, k = Math.cos(g), q = Math.sin(g); [x, y] = [x * k - y * q, x * q + y * k]; }
  out.x = mx; out.y = my; out.z = Math.max(bow.z, stern.z); out.cos = x; out.sin = y; out.way = way; return out;
}
