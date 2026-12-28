import type { Camera } from './camera.ts';
import { FOV } from './camera.ts';
import type { Layer, Renderer, Way } from './renderer.ts';
import { type Farm, type Fleet, type Kind, KINDS, type Mover, place, type Place, type Still } from './ships.ts';
import { SIMPLE } from './simple.ts';

// --- shapes. Metres, x forward from amidships, y to port, z up from the water. What a corner is painted with is its role.
const HULL = 0, BOOT = 1, DECK = 2, WHITE = 3, GLASS = 4, DARK = 5, FUNNEL = 6, GREY = 7, ORANGE = 8, TANK = 9, SAIL = 10, WOOD = 11, NET = 12, TIN = 13, CABIN = 14, BLUE = 15, WAKE = 16, SHADE = 17, LIGHT = 18, BOX = 32;
type P3 = [number, number, number];
/** Detail: far away, in between, and close by. */
type Detail = 0 | 1 | 2;
const pack = (n: P3, role: number) => { const b = (k: number) => Math.round(Math.max(-1, Math.min(1, k)) * 127) & 255; return new Float32Array(Uint32Array.of((b(n[0]) | b(n[1]) << 8 | b(n[2]) << 16 | role << 24) >>> 0).buffer)[0]!; };

/**
 * While the view rests, ships are painted over a kept picture of the city and hide one another only by the order they are painted in. So a ship is
 * built of slices from stern to bow, each painted from the bottom up, and is kept in two orders: one to be seen from ahead, one from behind.
 */
class Shape {
  base: number[] = []; slices: [number, number[]][] = []; under: number[] = []; lights: number[] = []; private v = this.base;
  readonly q: Detail; constructor(q: Detail) { this.q = q; }
  slice(x: number, make: () => void) { const v: number[] = []; this.slices.push([x, v]); this.v = v; make(); this.v = this.base; }
  quad(role: number, a: P3, b: P3, c: P3, d: P3) {
    const u = [0, 1, 2].map((k) => c[k]! - a[k]!) as P3, w = [0, 1, 2].map((k) => d[k]! - b[k]!) as P3, n: P3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, t = pack(n.map((k) => k / l) as P3, role);
    for (const p of [a, b, c, a, c, d]) this.v.push(...p, t);
  }
  /** A thin sheet, seen from both sides. */
  sheet(role: number, a: P3, b: P3, c: P3) { for (const [p, q, r] of [[a, b, c], [a, c, b]] as const) this.quad(role, p, q, r, r); }
  /** A box from stern to bow, starboard to port and foot to top, whose top may be drawn in at stern, bow and sides. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, side: number, top = side, aft = 0, fore = 0, tuck = 0) {
    const X0 = x0 + aft, X1 = x1 - fore, Y0 = y0 + tuck, Y1 = y1 - tuck;
    this.quad(side, [x0, y1, z0], [x0, y0, z0], [X0, Y0, z1], [X0, Y1, z1]); this.quad(side, [x1, y0, z0], [x1, y1, z0], [X1, Y1, z1], [X1, Y0, z1]);
    this.quad(side, [x0, y0, z0], [x1, y0, z0], [X1, Y0, z1], [X0, Y0, z1]); this.quad(side, [x1, y1, z0], [x0, y1, z0], [X0, Y1, z1], [X1, Y1, z1]); this.quad(top, [X0, Y0, z1], [X1, Y0, z1], [X1, Y1, z1], [X0, Y1, z1]);
  }
  /** A box as wide as it is told, on the middle line. */
  mid(x0: number, x1: number, w: number, z0: number, z1: number, side: number, top = side, aft = 0, fore = 0, tuck = 0) { this.box(x0, x1, -w, w, z0, z1, side, top, aft, fore, tuck); }
  dome(x: number, r: number, z: number, role: number, squash = 1) {
    const n = [6, 8, 14][this.q]!, m = [2, 3, 5][this.q]!, p = (i: number, j: number): P3 => { const a = i / n * 2 * Math.PI, b = j / m * Math.PI / 2; return [x + r * Math.cos(a) * Math.cos(b), r * Math.sin(a) * Math.cos(b), z + r * Math.sin(b) * squash]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) this.quad(role, p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1));
  }
  /** The hull: sides, stern and deck. `full` is where the bow starts to narrow, `rake` how far it leans out, `stern` its width there, `sheer` its rise at the bow. */
  hull(l: number, b: number, z: number, o: { full?: number; rake?: number; stern?: number; sheer?: number; boot?: number; deck?: number; side?: number; blunt?: number } = {}) {
    const { full = .3, rake = .03, stern = .85, sheer = 0, boot = z * .16, deck = DECK, side = HULL, blunt = 2 } = o;
    const T = this.q === 0 ? [-.5, full, .5] : this.q === 1 ? [-.5, -.4, full, (full + .5) / 2, .46, .5] : [-.5, -.45, -.36, full, full + (.5 - full) * .3, full + (.5 - full) * .55, full + (.5 - full) * .78, .485, .5];
    const w = (t: number) => b / 2 * (t < -.36 ? stern + (1 - stern) * (t + .5) / .14 : t > full ? Math.max(.015, 1 - ((t - full) / (.5 - full)) ** blunt) : 1), top = (t: number) => z + sheer * Math.max(0, (t - .2) / .3) ** 2, foot = (t: number) => l * (t > 0 ? t * (1 - 2 * rake) : t * .985);
    const lean = (t: number, h: number) => foot(t) + (l * t - foot(t)) * h, bands: [number, number, number][] = this.q && boot ? [[-1, boot, BOOT], [boot, 1e9, side]] : [[-1, 1e9, side]];
    for (const [lo, hi, role] of bands) {
      const at = (t: number, up: boolean, s: number): P3 => { const h = up ? Math.min(hi, top(t)) : lo; return [lean(t, Math.max(0, h) / top(t)), s * w(t) * (t > full ? .72 + .28 * Math.max(0, h) / top(t) : 1), h]; };
      for (let i = 0; i + 1 < T.length; i++) { const a = T[i]!, c = T[i + 1]!; this.quad(role, at(a, false, -1), at(c, false, -1), at(c, true, -1), at(a, true, -1)); this.quad(role, at(c, false, 1), at(a, false, 1), at(a, true, 1), at(c, true, 1)); }
      this.quad(role, at(-.5, false, 1), at(-.5, false, -1), at(-.5, true, -1), at(-.5, true, 1));
    }
    for (let i = 0; i + 1 < T.length; i++) { const a = T[i]!, c = T[i + 1]!; this.quad(deck, [l * a, -w(a), top(a)], [l * c, -w(c), top(c)], [l * c, w(c), top(c)], [l * a, w(a), top(a)]); }
    this.card(this.under, SHADE, (u, v) => [u * l * .53, v * (b * .62 + 1), .1]);
  }
  /** Flat patches on the water and round lights: the corner (-1 to 1) travels in place of the normal. */
  card(to: number[], role: number, at: (u: number, v: number) => P3) { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) to.push(...at(u, v), pack([u, v, 0], role)); }
  light(x: number, y: number, z: number) { this.card(this.lights, LIGHT, () => [x, y, z]); }
  /** Foam astern, and a wave running back from each side of the bow. */
  wake(l: number, b: number, long: number) {
    this.card(this.under, WAKE, (u, v) => [-l * .5 + long * .42 - long * (1 - u) * .7, v * b * (.95 - u * .4), .12]);
    if (this.q) for (const s of [1, -1]) this.card(this.under, WAKE, (u, v) => { const k = (1 - u) / 2; return [l * .47 - k * (l * 1.15 + long * .3), s * (b * .12 + k * (b * .7 + long * .16)) + v * s * b * (.1 + k * .16), .14]; });
  }
}

/** Decks of cabins or offices across the stern half: a house with bands of windows, bridge wings and a funnel behind. */
function house(s: Shape, x0: number, x1: number, w: number, z: number, h: number, beam: number, funnel = true) {
  if (funnel) s.slice(x0 - 4, () => s.mid(x0 - Math.max(5, w * .5), x0 - 1.5, w * .26, z, z + h * .95, FUNNEL, DARK, .6));
  s.slice((x0 + x1) / 2, () => {
    if (s.q < 2) s.mid(x0, x1, w, z, z + h - 3, WHITE); else { const n = Math.max(1, Math.round((h - 3) / 3.1)); for (let i = 0; i < n; i++) { const a = z + (h - 3) * i / n, b = z + (h - 3) * (i + 1) / n, c = (b - a) * .34; s.mid(x0, x1, w, a, a + c, WHITE); s.mid(x0, x1, w - .02, a + c, b - c, i ? CABIN : WHITE); s.mid(x0, x1, w, b - c, b, WHITE); } }
    if (s.q) { s.mid(x1 - (x1 - x0) * .55, x1, beam, z + h - 3, z + h - 2, WHITE); s.mid(x0 + 1, x1, w * .96, z + h - 2, z + h - .5, GLASS); s.mid(x0 + 1, x1 + .3, w, z + h - .5, z + h, WHITE); if (s.q > 1) s.mid(x0 + 2, x0 + 3, .5, z + h, z + h + 7, WHITE); }
  });
  s.light((x0 + x1) / 2, 0, z + h + 5);
}
/** Stacks of containers between two points, in bays. */
function stacks(s: Shape, x0: number, x1: number, w: number, z: number, tiers: number, seed: number) {
  const bay = 14.2, n = Math.max(1, Math.round((x1 - x0) / (s.q === 0 ? 70 : s.q === 1 ? bay * 2 : bay))), step = (x1 - x0) / n, r = (k: number) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < n; i++) {
    const a = x0 + i * step, b = a + step - (s.q ? 1.6 : 0), h = 2.6 * Math.max(1, tiers - Math.floor(r(i) * 3)), across = [1, 2, 4][s.q]!, rows = [1, 2, 4][s.q]!, role = (j: number, k: number) => BOX + Math.floor(r(i * 31 + j * 7 + k * 3.7) * 16);
    s.slice((a + b) / 2, () => {
      for (let k = 0; k < rows; k++) {
        const lo = z + h * k / rows, hi = z + h * (k + 1) / rows; s.quad(role(9, k), [a, -w, lo], [b, -w, lo], [b, -w, hi], [a, -w, hi]); s.quad(role(8, k), [b, w, lo], [a, w, lo], [a, w, hi], [b, w, hi]);
        for (let j = 0; j < across; j++) { const c = -w + 2 * w * j / across, d = c + 2 * w / across; s.quad(role(j, k), [a, d, lo], [a, c, lo], [a, c, hi], [a, d, hi]); s.quad(role(j, k + 5), [b, c, lo], [b, d, lo], [b, d, hi], [b, c, hi]); }
      }
      for (let j = 0; j < across; j++) { const c = -w + 2 * w * j / across, d = c + 2 * w / across; s.quad(role(j, rows - 1), [a, c, z + h], [b, c, z + h], [b, d, z + h], [a, d, z + h]); }
    });
  }
}
/** A deck crane: post, cab and jib laid forward. */
const crane = (s: Shape, x: number, z: number, h: number, reach: number) => s.slice(x, () => { s.mid(x - 1.6, x + 1.6, 1.6, z, z + h, ORANGE); if (s.q) s.box(x, x + reach, -.7, .7, z + h - 1, z + h, ORANGE, ORANGE, 0, 0, .1); });
const masts = (s: Shape, x: number, z0: number, z1: number, r: number, role = GREY) => { if (s.q) s.mid(x - r, x + r, r, z0, z1, role, role, r * .5, r * .5, r * .5); };

const MAKE: Record<Kind, (s: Shape, l: number, b: number) => void> = {
  ultra(s, l, b) { s.hull(l, b, 15, { full: .26, sheer: 6, rake: .025, stern: .92 }); const w = b / 2 - .8; stacks(s, -l * .485, -l * .3, w, 15, 9, 1); s.slice(-l * .265, () => { s.mid(-l * .285, -l * .25, w * .8, 15, 40, WHITE); s.mid(-l * .28, -l * .26, w * .42, 40, 52, FUNNEL, DARK); }); stacks(s, -l * .24, l * .17, w, 15, 9, 2); house(s, l * .18, l * .21, w * .72, 15, 46, w, false); stacks(s, l * .218, l * .36, w * .92, 16, 7, 3); s.light(-l * .27, 0, 55); s.light(l * .47, 0, 26); s.wake(l, b, 260); },
  feeder(s, l, b) { s.hull(l, b, 8, { sheer: 4 }); const w = b / 2 - .6; house(s, -l * .4, -l * .32, w * .85, 8, 24, w); stacks(s, -l * .3, l * .36, w, 8, 5, 4); s.light(l * .46, 0, 16); s.wake(l, b, 130); },
  bulker(s, l, b) {
    s.hull(l, b, 9, { full: .38, sheer: 3, blunt: 2.6 }); house(s, -l * .43, -l * .36, b * .36, 9, 19, b * .5); const n = s.q ? 7 : 1, x0 = -l * .33, w = l * .75 / n;
    for (let i = 0; i < n; i++) { const a = x0 + i * w; s.slice(a + w * .4, () => s.mid(a, a + w * (s.q ? .7 : .95), b * .27, 9, 11.4, GREY)); if (i && i < 6 && i % 2 && s.q) crane(s, a - w * .14, 9, 15, w * .8); } s.light(l * .46, 0, 18); s.wake(l, b, 150);
  },
  crude(s, l, b) { tanker(s, l, b, 11, 26, 28); }, product(s, l, b) { tanker(s, l, b, 8, 20, 22); }, bunker(s, l, b) { tanker(s, l, b, 3.6, 9, 11); },
  moss(s, l, b) { s.hull(l, b, 14, { sheer: 4, full: .3 }); house(s, -l * .42, -l * .355, b * .42, 14, 32, b * .5); for (let i = 0; i < 4; i++) { const x = -l * .235 + i * l * .152; s.slice(x, () => { s.mid(x - 20, x + 20, 20.6, 14, 17, TANK); s.dome(x, 20.4, 17, TANK, 1.02); }); } if (s.q) s.slice(l * .5, () => s.mid(l * .4, l * .405, 1, 18, 34, WHITE)); s.light(l * .46, 0, 24); s.wake(l, b, 200); },
  membrane(s, l, b) { s.hull(l, b, 15, { sheer: 3, full: .32 }); house(s, -l * .43, -l * .365, b * .42, 15, 32, b * .5); const n = s.q ? 4 : 1; for (let i = 0; i < n; i++) { const w = l * .72 / n, x = -l * .345 + i * w; s.slice(x + w / 2, () => { s.box(x, x + w - (s.q ? 1.5 : 0), -b * .42, b * .42, 15, 22.5, DECK, DECK, 0, 0, b * .1); if (s.q) s.mid(x + w * .3, x + w * .55, 2.4, 22.5, 27, TANK); }); } s.light(l * .46, 0, 24); s.wake(l, b, 200); },
  lpg(s, l, b) { s.hull(l, b, 6, { sheer: 3 }); house(s, -l * .42, -l * .32, b * .42, 6, 14, b * .5); for (let i = 0; i < 2; i++) { const x = -l * .13 + i * l * .31; s.slice(x, () => { const r = b * .34, n = [5, 7, 10][s.q]!, h = l * .14; for (let k = 0; k < n; k++) { const p = (j: number, e: number): P3 => { const a = j / n * Math.PI; return [x + e, -r * Math.cos(a), 6 + r * Math.sin(a) * 1.1]; }; s.quad(TANK, p(k, -h), p(k, h), p(k + 1, h), p(k + 1, -h)); s.quad(TANK, p(k, h), [x + h + r * .5, 0, 6 + r * .3], p(k + 1, h), p(k + 1, h)); s.quad(TANK, p(k + 1, -h), [x - h - r * .5, 0, 6 + r * .3], p(k, -h), p(k, -h)); } if (s.q) s.mid(x - 2, x + 2, 1.4, 6 + r * 1.05, 9 + r, WHITE); }); } s.light(l * .46, 0, 13); s.wake(l, b, 90); },
  cars(s, l, b) { s.hull(l, b, 12, { full: .33, rake: .02, stern: .97, deck: HULL }); s.slice(0, () => { s.mid(-l * .497, l * .38, b * .498, 12, 29, WHITE, GREY, 0, 7, .3); if (s.q > 1) for (let i = 0; i < 5; i++) s.mid(-l * .42 + i * 30, -l * .42 + i * 30 + 9, 1.8, 29, 30.6, WHITE); }); s.slice(l * .3, () => { s.mid(l * .29, l * .335, b * .46, 29, 32, GLASS, WHITE); }); s.slice(-l * .4, () => s.mid(-l * .43, -l * .4, 3, 29, 36, FUNNEL, DARK)); s.light(l * .3, 0, 38); s.wake(l, b, 150); },
  cargo(s, l, b) { s.hull(l, b, 5.5, { sheer: 3.4 }); house(s, -l * .43, -l * .33, b * .42, 5.5, 13, b * .5); for (let i = 0; i < 2; i++) { const x = -l * .28 + i * l * .33; s.slice(x + 10, () => s.mid(x, x + l * .27, b * .33, 5.5, 7.6, i ? GREY : BLUE)); if (s.q) crane(s, x + l * .3, 5.5, 13, l * .16); } s.light(l * .45, 0, 13); s.wake(l, b, 80); },
  cruise(s, l, b) {
    s.hull(l, b, 10, { full: .22, rake: .05, sheer: 4, stern: .9, side: HULL, boot: 1.5 }); const n = s.q === 2 ? 11 : s.q === 1 ? 5 : 2, w = b * .495, h = 33 / n;
    // the whole length is one slice, a deck at a time, since each deck hides nothing but the one below it
    s.slice(0, () => { for (let i = 0; i < n; i++) { const z = 10 + i * h, k = i / n, a = -l * (.475 - k * .035), f = l * (.36 - k * .09); s.mid(a, f, w, z, z + h * .62, CABIN, WHITE); s.mid(a, f + .5, w + .15, z + h * .62, z + h, WHITE); } });
    s.slice(l * .22, () => s.mid(l * .2, l * .262, w * 1.06, 43, 46.5, GLASS, WHITE, 0, 1)); s.slice(l * .05, () => { s.mid(-l * .04, l * .13, w * .5, 43, 43.4, BLUE); }); if (s.q) { s.slice(-l * .06, () => s.mid(-l * .08, -l * .05, w * .8, 43, 47, WHITE)); s.slice(l * .16, () => s.mid(l * .15, l * .17, 1.2, 43, 60, WHITE, WHITE, 1, .5, .5)); for (const y of [1, -1]) s.slice(y * .01, () => { if (s.q > 1) for (let i = 0; i < 9; i++) { const x = -l * .3 + i * l * .06; s.box(x, x + 11, y > 0 ? w : -w - 2.4, y > 0 ? w + 2.4 : -w, 15, 18, ORANGE, WHITE); } }); }
    s.slice(-l * .27, () => s.mid(-l * .3, -l * .245, w * .4, 43, 58, FUNNEL, DARK, 5, 2, 1)); for (const x of [-.45, -.25, 0, .2, .4]) s.light(l * x, 0, 47); s.wake(l, b, 200);
  },
  frigate(s, l, b) { s.hull(l, b, 5.4, { full: .02, rake: .04, sheer: 2.2, stern: .86, boot: 0, side: HULL }); navy(s, l, b, 5.4, [[-.24, -.05, .9, 7, 0], [-.05, .17, .92, 9, 3]], 27, .29); },
  littoral(s, l, b) { s.hull(l, b, 4.6, { full: .0, rake: .04, sheer: 1.8, stern: .9, boot: 0 }); navy(s, l, b, 4.6, [[-.2, .22, .94, 6.2, 3]], 21, .33); },
  landing(s, l, b) { s.hull(l, b, 8.5, { full: .24, rake: .03, sheer: 2.4, stern: .98, boot: 0 }); navy(s, l, b, 8.5, [[-.14, .24, .96, 11, 4]], 34, .35); s.slice(-l * .1, () => { if (s.q) s.mid(-l * .1, -l * .06, b * .18, 19.5, 25, HULL, DARK, 1, 1, .5); }); },
  patrol(s, l, b) { s.hull(l, b, 2.3, { full: .1, rake: .05, sheer: .9, stern: .95, boot: 0, side: HULL }); s.slice(0, () => { s.mid(-l * .26, l * .16, b * .36, 2.3, 4.3, WHITE, WHITE, .3, 1.4, .2); s.mid(-l * .2, l * .09, b * .33, 4.3, 5.5, GLASS, WHITE, .4, .7, .2); masts(s, -l * .1, 5.5, 9, .18, WHITE); if (s.q > 1) s.mid(-l * .12, -l * .09, 1.1, 6.6, 6.9, BLUE); }); s.slice(l * .27, () => { if (s.q) s.mid(l * .24, l * .28, .5, 2.6, 3.8, GREY); }); s.light(-l * .1, 0, 9); s.wake(l, b, 42); },
  interceptor(s, l, b) { s.hull(l, b, 1.2, { full: .1, rake: .06, sheer: .5, stern: .95, boot: 0 }); s.slice(0, () => { s.mid(-l * .12, l * .1, b * .3, 1.2, 2.2, DARK, DARK, .2, .9, .1); s.mid(-l * .14, l * .06, b * .32, 2.8, 2.95, WHITE); }); s.slice(-l * .46, () => { if (s.q) s.mid(-l * .5, -l * .43, b * .3, .5, 1.9, DARK); }); s.light(0, 0, 3.4); s.wake(l, b, 28); },
  ferry(s, l, b) { s.hull(l, b, 2.6, { full: .2, rake: .04, sheer: .7, stern: .98, boot: .5 }); s.slice(0, () => { s.mid(-l * .44, l * .3, b * .47, 2.6, 3.3, WHITE); s.mid(-l * .44, l * .295, b * .465, 3.3, 4.5, GLASS, WHITE, 0, 1.2); s.mid(-l * .44, l * .25, b * .47, 4.5, 5.1, WHITE); }); s.slice(l * .1, () => { s.mid(-l * .3, l * .17, b * .36, 5.1, 6, WHITE, WHITE); s.mid(-l * .1, l * .17, b * .34, 6, 7.1, GLASS, WHITE, 0, .9, .2); masts(s, l * .02, 7.1, 10, .15, WHITE); }); s.light(l * .02, 0, 10); s.wake(l, b, 85); },
  island(s, l, b) { s.hull(l, b, 1.9, { full: .18, sheer: .8, stern: .95, boot: .4 }); s.slice(0, () => { s.mid(-l * .42, l * .26, b * .45, 1.9, 2.7, WHITE); s.mid(-l * .42, l * .255, b * .44, 2.7, 3.8, GLASS, WHITE); s.mid(-l * .44, l * .28, b * .48, 3.8, 4.1, WHITE); }); s.slice(l * .1, () => { s.mid(l * .08, l * .2, b * .3, 4.1, 5.9, GLASS, WHITE, 0, .5); if (s.q > 1) s.mid(-l * .38, l * .02, b * .42, 6, 6.12, BLUE); }); s.light(l * .1, 0, 7); s.wake(l, b, 34); },
  bumboat(s, l, b) { s.hull(l, b, 1.15, { full: .12, rake: .05, sheer: .9, stern: .7, boot: .25, deck: WOOD }); s.slice(-l * .08, () => { if (s.q) s.mid(-l * .34, l * .16, b * .4, 1.15, 1.7, WOOD, WOOD); if (s.q > 1) for (const x of [-.33, -.12, .13]) for (const y of [-1, 1]) s.box(l * x, l * x + .1, y * b * .38 - .05, y * b * .38 + .05, 1.7, 2.75, WHITE); s.mid(-l * .37, l * .19, b * .46, 2.75, 2.95, TIN, TIN, 0, 0, .15); }); s.slice(-l * .42, () => { if (s.q) s.mid(-l * .46, -l * .38, b * .24, 1.1, 2.6, WHITE, TIN); }); s.light(-l * .1, 0, 3.4); s.wake(l, b, 18); },
  // sails are set only while under way: the shader leaves them out of a boat that lies still
  dinghy(s, l, b) { s.hull(l, b, .4, { full: -.1, sheer: .1, stern: .8, boot: 0 }); s.slice(0, () => { s.sheet(SAIL, [.75, 0, .7], [-1.9, .35, .8], [.45, .28, 5.9]); }); s.wake(l, b, 5); },
  yacht(s, l, b) { s.hull(l, b, 1.25, { full: -.05, sheer: .35, stern: .72, boot: .2 }); s.slice(0, () => { s.mid(-l * .16, l * .18, b * .27, 1.25, 1.85, WHITE, WHITE, .1, .9, .15); masts(s, l * .08, 1.25, 16.5, .11, GREY); s.sheet(SAIL, [l * .07, 0, 2.6], [-l * .36, 1.1, 2.8], [l * .06, .5, 16]); s.sheet(SAIL, [l * .47, 0, 1.9], [l * .02, 1.2, 2.4], [l * .1, .4, 14.6]); }); s.light(l * .08, 0, 16.5); s.wake(l, b, 14); },
  motor(s, l, b) { s.hull(l, b, 2, { full: .02, rake: .05, sheer: .6, stern: .9, boot: .25 }); s.slice(0, () => { s.mid(-l * .3, l * .2, b * .38, 2, 3.2, GLASS, WHITE, .2, 2.2, .25); if (s.q) s.mid(-l * .24, l * .02, b * .3, 4.2, 4.4, WHITE, WHITE, 0, .4); }); s.light(-l * .1, 0, 5.4); s.wake(l, b, 24); },
  tug(s, l, b) { s.hull(l, b, 2.8, { full: .15, sheer: 1.6, stern: .8, boot: .6, blunt: 2.4 }); s.slice(l * .08, () => { s.mid(-l * .12, l * .24, b * .34, 2.8, 6, WHITE, WHITE); s.mid(l * .02, l * .2, b * .26, 6, 8.6, GLASS, WHITE, .2, .2, .2); masts(s, l * .06, 8.6, 14, .25); }); s.slice(-l * .15, () => { for (const y of [-1, 1]) s.box(-l * .2, -l * .14, y * b * .22 - .7, y * b * .22 + .7, 2.8, 8, FUNNEL, DARK); }); s.light(l * .06, 0, 14); s.wake(l, b, 40); },
};
function tanker(s: Shape, l: number, b: number, z: number, h: number, w: number) {
  s.hull(l, b, z, { full: .36, sheer: z * .3, blunt: 2.6 }); house(s, -l * .43, -l * .36, w * .5 * Math.min(1, b / w * .85), z, h, b * .5);
  if (s.q) { const pipe = Math.max(.4, b * .02); s.slice(l * .05, () => { for (const y of s.q > 1 ? [-.08, 0, .08] : [0]) s.box(-l * .33, l * .38, y * b - pipe, y * b + pipe, z, z + pipe * 3, GREY); s.box(l * .02, l * .035, -b * .46, b * .46, z, z + pipe * 4, GREY); }); if (s.q > 1) crane(s, l * .05, z, h * .5, l * .05); }
  s.light(l * .45, 0, z + 8); s.wake(l, b, l * .6);
}
/** A warship's upper works: sloped blocks, each with a bridge if it says so, one mast, a gun ahead and a flight deck behind. */
function navy(s: Shape, l: number, b: number, z: number, blocks: number[][], mast: number, gun: number) {
  for (const [x0, x1, w, h, bridge] of blocks as [number, number, number, number, number][]) s.slice((x0 + x1) / 2 * l, () => { s.mid(x0 * l, x1 * l, b * w / 2, z, z + h, HULL, DECK, 1, 3, h * .16); if (bridge && s.q) { const v = b * w / 2 - h * .16 - .4; s.mid(x1 * l - 13, x1 * l - 4, v, z + h, z + h + 1.6, GLASS, HULL, 0, .6, .2); } });
  const m = (blocks.at(-1)![0]! * .55 + blocks.at(-1)![1]! * .45) * l, foot = z + blocks.at(-1)![3]!; s.slice(m + .5, () => s.mid(m - 3, m + 3, 2.4, foot, mast, HULL, HULL, 1.8, 1.8, 1.4)); s.slice(gun * l, () => { if (s.q) { s.mid(gun * l - 2, gun * l + 1.6, 1.5, z, z + 3, HULL, HULL, .5, .9, .4); if (s.q > 1) s.mid(gun * l + 1, gun * l + 6, .14, z + 2, z + 2.3, HULL); } });
  if (s.q > 1) s.slice(-l * .36, () => { s.quad(GREY, [-l * .46, -b * .3, z + .05], [-l * .28, -b * .3, z + .05], [-l * .28, b * .3, z + .05], [-l * .46, b * .3, z + .05]); }); s.light(m, 0, mast + 1); s.wake(l, b, l * .8);
}
/** Rafts are drawn one metre square and stretched to their size: boards round `n` by `m` cages of net. Then the hut that stands on them. */
const raft = (n: number, m: number) => (s: Shape) => {
  const w = .055, z = .55; s.quad(NET, [-.5, -.5, .2], [.5, -.5, .2], [.5, .5, .2], [-.5, .5, .2]); if (!s.q) { s.quad(WOOD, [-.5, -.5, .4], [.5, -.5, .4], [.5, -.3, .4], [-.5, -.3, .4]); return; }
  for (let i = 0; i <= n; i++) { const x = -.5 + i / n, r = w / n * 2; if (s.q > 1) s.box(x - r, x + r, -.5, .5, .1, z, WOOD); else s.quad(WOOD, [x - r, -.5, z], [x + r, -.5, z], [x + r, .5, z], [x - r, .5, z]); }
  for (let i = 0; i <= m; i++) { const y = -.5 + i / m, r = w / m * 2; if (s.q > 1) s.box(-.5, .5, y - r, y + r, .1, z, WOOD); else s.quad(WOOD, [-.5, y - r, z], [.5, y - r, z], [.5, y + r, z], [-.5, y + r, z]); }
};
const hut = (s: Shape) => { s.box(-4, 4, -2.6, 2.6, .5, 3, WOOD, WOOD); s.quad(TIN, [-4.7, -3.4, 2.7], [4.7, -3.4, 2.7], [4.7, 0, 4.3], [-4.7, 0, 4.3]); s.quad(TIN, [4.7, 3.4, 2.7], [-4.7, 3.4, 2.7], [-4.7, 0, 4.3], [4.7, 0, 4.3]); if (s.q) for (const x of [-4, 4]) s.sheet(WOOD, [x, -2.6, 3], [x, 2.6, 3], [x, 0, 4.2]); if (s.q > 1) { s.box(-2.5, -1.5, -2.65, -2.6, .5, 2.4, DARK); s.box(.5, 2.5, -2.65, -2.6, 1.3, 2.2, DARK); for (let i = 0; i < 4; i++) s.box(5 + i * .9, 5.6 + i * .9, -1.4, -.8, .5, 1.4, BLUE); } s.light(4.4, -2.8, 2.6); };
const RAFT = KINDS.length, HUT = RAFT + 3, ALL = [...KINDS.map(([k, l, b]) => (s: Shape) => MAKE[k](s, l, b)), raft(3, 2), raft(5, 3), raft(8, 5), hut], LONG = [...KINDS.map((k) => k[1] as number), 1, 1, 1, 9];

/** Where in the corner buffer a shape's parts are: on the water, the solid ship in either order, and its lights. */
interface Part { under: [number, number]; solid: [number, number, number]; lights: [number, number] }
function table(): [Float32Array<ArrayBuffer>, Part[][]] {
  const v: number[] = [], put = (a: number[]) => { const at = v.length / 4; for (const k of a) v.push(k); return at; };
  const parts = ALL.map((make) => ([0, 1, 2] as Detail[]).map((q): Part => {
    const s = new Shape(q); make(s); const up = s.slices.map(([x, a], i) => [x, i, a] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]), fore = [...s.base, ...up.flatMap((k) => k[2])], aft = [...s.base, ...up.reverse().flatMap((k) => k[2])];
    return { under: [put(s.under), s.under.length / 4], solid: [put(fore), put(aft), fore.length / 4], lights: [put(s.lights), s.lights.length / 4] };
  }));
  return [new Float32Array(v), parts];
}

const NAVY = [0x858d93, 0x858d93, 0x7f888f, 0x8b9398], PAINT: Partial<Record<Kind, number[]>> = {
  ultra: [0x1f4e79, 0x2a7a4b, 0x9c2f2a, 0x1c2b3a, 0xc9508a, 0x2b6ca3, 0x3a3f45, 0x0f5a5a], feeder: [0x2b5f8f, 0x8f2f2a, 0x26323c, 0x2f7a5a, 0x1f2f55, 0xc26a2a], bulker: [0x23282d, 0x7a2b26, 0x1f3550, 0x2f4a3a, 0x33383d], crude: [0x1b1e22, 0x2a2024, 0x1d2c40, 0x6a2320], product: [0x1d2f45, 0x7a2824, 0x22272c, 0x2f6a78, 0x274a35], bunker: [0x23303c, 0x7a2f28, 0x2a5a8a, 0x2f5a3f],
  moss: [0x1f4a78, 0x24567c, 0x8a2d28, 0x2f6a5f], membrane: [0x1f5a80, 0x243a55, 0x2a7a86, 0x9a3a2c], lpg: [0xb5452f, 0x2a5a80, 0x2f6a4a, 0xd8d5cc], cars: [0x1f3f6f, 0x2d6a55, 0x33383d, 0x8f2f30], cargo: [0x24476a, 0x7a2a26, 0x2a3036, 0x3f6a4a, 0x4a6a80], cruise: [0xf4f4f0, 0xf4f4f0, 0xf4f4f0, 0x1c2f55], frigate: NAVY, littoral: NAVY, landing: NAVY,
  patrol: [0x1f3a68], interceptor: [0x22384f, 0x2b2f34], ferry: [0xf0f0ec, 0x1f5a9a, 0xd8432f, 0xf0f0ec], island: [0xf0efe8, 0x2a6a9a, 0xf0efe8], bumboat: [0x2f6a4a, 0x2a5f8f, 0x8a3a2a, 0x3a7a7a, 0x6a4a2f], dinghy: [0xf6f6f2, 0xf6f6f2, 0xd8e4ea, 0xf0c23a], yacht: [0xf6f6f2, 0xf6f6f2, 0xf6f6f2, 0x22324f], motor: [0xf6f6f2, 0xf6f6f2, 0x2a3036, 0xf6f6f2], tug: [0x1f3f6a, 0x8f2f28, 0x26303a, 0xc07a2a],
}, FLOOR: Partial<Record<Kind, number>> = { crude: 0x8a3b30, product: 0x7a3a32, bunker: 0x7a4038, bulker: 0x8a4a3c, moss: 0x9a4a3c, membrane: 0xa05a48, lpg: 0x4a7a5a, cargo: 0x6a4a40, cruise: 0xb89a74, frigate: 0x6f777d, littoral: 0x6f777d, landing: 0x6f777d, patrol: 0x9aa0a3, dinghy: 0xe4e4dc, yacht: 0xc9b08a, motor: 0xd8cbb0, tug: 0x6a4038 };
const HULLS = ALL.flatMap((_, k) => { const p = PAINT[KINDS[k]?.[0] as Kind] ?? [0x8a7a62]; return Array.from({ length: 8 }, (_, i) => p[i % p.length]!); }), FLOORS = ALL.map((_, k) => FLOOR[KINDS[k]?.[0] as Kind] ?? 0x7d6a5c);
const words = (a: number[]) => `array<u32, ${a.length}>(${a.map((c) => c + 'u').join()})`;
/** Numbers per vessel: place, heading, size along each axis, and kind, look, wake and height of the water (4 cm steps) as bits. */
const WORDS = 8, high = (z: number) => Math.min(255, Math.ceil(z * 25)) << 24;

const SHADER = SIMPLE + /* wgsl */`
@group(0) @binding(4) var<storage, read> fleet: array<vec4f>;
@group(0) @binding(5) var<storage, read> shapes: array<vec4f>;
const HULLS = ${words(HULLS)}; const FLOORS = ${words(FLOORS)};
const FUNNELS = array<u32, 8>(0xc8352bu, 0x1f3f77u, 0xe0a52cu, 0x24292eu, 0x2f7f5cu, 0xe8e6e0u, 0xc8622bu, 0x2a6f9cu); const TINS = array<u32, 4>(0x3f6f9fu, 0x9aa3a6u, 0x8a4a38u, 0x4f7f62u);
const SAILS = array<u32, 8>(0xfafaf6u, 0xfafaf6u, 0xf4f2eau, 0xfafaf6u, 0xe8543au, 0xf6f6f0u, 0x3f7fc0u, 0xfafaf6u);
const BOXES = array<u32, 12>(0x9c3a2eu, 0x2f5f8cu, 0x7a2f2au, 0xc26a2cu, 0x3f7a55u, 0xd9d6ccu, 0x6f7a80u, 0x1f3f66u, 0xb84f7cu, 0x2f7f80u, 0xc9a23cu, 0x8c4a30u);
struct Vessel { mid: vec3f, f: vec2f, size: vec3f, kind: u32, look: u32, way: f32 }
fn vessel(ii: u32) -> Vessel {
  let a = fleet[ii * 2u]; let b = fleet[ii * 2u + 1u]; let bits = bitcast<u32>(b.w);
  return Vessel(vec3f(a.xy - view.camFloor.xy, f32(bits >> 24u) * 0.04) - view.camFrac.xyz, a.zw, b.xyz, bits & 31u, (bits >> 8u) & 255u, f32((bits >> 16u) & 255u) / 255.0);
}
fn spot(s: Vessel, p: vec3f) -> vec3f { let q = p * s.size; return s.mid + vec3f(s.f * q.x + vec2f(-s.f.y, s.f.x) * q.y, q.z); }
/** The solid ship. */
@vertex fn vsShip(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let s = vessel(ii); let m = shapes[vi]; let tag = bitcast<u32>(m.w); let role = tag >> 24u; let k = unpack4x8snorm(tag).xyz; let rel = spot(s, m.xyz);
  let n = vec3f(s.f * k.x + vec2f(-s.f.y, s.f.x) * k.y, k.z); let night = scene.night; if (role == ${SAIL}u && s.way <= 0.0) { return none(); } var c = vec3f(0.8); var glow = vec3f(0.0);
  if (role >= ${BOX}u) { c = hex(BOXES[(role * 7u + s.look * 5u) % 12u]); }
  else { switch role {
    case ${HULL}u: { c = hex(HULLS[s.kind * 8u + (s.look & 7u)]); } case ${BOOT}u: { c = hex(select(0x7a2a24u, 0x23313fu, (s.look & 24u) == 8u)); } case ${DECK}u: { c = hex(FLOORS[s.kind]); glow = c * vec3f(1.0, 0.86, 0.62) * night * 0.4; }
    case ${WHITE}u: { c = hex(0xeeeee8u); glow = vec3f(0.30, 0.27, 0.2) * night * 0.35; } case ${GLASS}u: { c = hex(0x2b353du) + scene.skyLow.rgb * 0.1; glow = vec3f(0.6, 0.52, 0.36) * night * 0.55; }
    case ${CABIN}u: { c = hex(0x5b6a74u) + scene.skyLow.rgb * 0.08; glow = vec3f(1.0, 0.78, 0.45) * night * 0.8; } case ${DARK}u: { c = hex(0x25282bu); } case ${FUNNEL}u: { c = hex(FUNNELS[(s.look >> 2u) & 7u]); }
    case ${GREY}u: { c = hex(0xa9aeb0u); } case ${ORANGE}u: { c = hex(0xd98a2fu); } case ${TANK}u: { c = hex(select(0xe6e2d6u, 0xd8c39au, (s.look & 3u) == 1u)); glow = c * night * 0.12; } case ${SAIL}u: { c = hex(SAILS[(s.look >> 3u) & 7u]); }
    case ${WOOD}u: { c = hex(0x9a8262u); } case ${NET}u: { c = hex(0x1f3a3cu); } case ${TIN}u: { c = hex(TINS[(s.look >> 1u) & 3u]); } case ${BLUE}u: { c = hex(0x2f78b8u); } default: {} } }
  let up = vec3f(0.0, 0.0, 1.0); let lit = sunlight(s.mid + up * 9.0, up) / max(scene.sun.z, 0.02); var face = max(dot(n, scene.sun.xyz), 0.0); if (role == ${SAIL}u) { face = 0.45 + 0.4 * abs(dot(n, scene.sun.xyz)); }   // sailcloth lets light through
  var o: O; o.soft = 0.0; o.uv = vec2f(0.0); o.pos = view.vp * vec4f(rel, 1.0); o.col = finish(c * (ambient(n) + scene.sunCol.rgb * face * lit) + glow, s.mid); return o;
}
/** What lies flat on the water, and lights. */
@vertex fn vsCard(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let s = vessel(ii); let m = shapes[vi]; let tag = bitcast<u32>(m.w); let role = tag >> 24u; let uv = unpack4x8snorm(tag).xy; let rel = spot(s, m.xyz); var o: O; o.uv = uv; o.soft = 0.0;
  if (role == ${LIGHT}u) {
    if (scene.night <= 0.0) { return none(); }
    o.pos = flare(rel, uv, 0.5 + s.size.z * 0.35); o.col = vec4f(vec3f(1.0, 0.88, 0.64) * scene.night * mix(0.9, 0.45, smoothstep(2000.0, 14000.0, length(rel))), 0.0); return o;
  }
  var a = 0.42; var c = vec3f(0.012, 0.03, 0.04);
  if (role == ${WAKE}u) { a = 0.62 * s.way; if (a <= 0.02) { return none(); } c = vec3f(0.82) * (ambient(vec3f(0.0, 0.0, 1.0)) + scene.sunCol.rgb * scene.sun.z * 0.8); } else { c *= 1.0 - scene.night * 0.8; }
  o.pos = view.vp * vec4f(rel, 1.0); o.pos.z *= 1.0004; o.col = vec4f(finish(c, rel).rgb * a, a); return o;
}
`;

/** The shapes and pipelines that ships, boats and fish farms share. Made once, when the first of them is to be drawn. */
export class Yard {
  readonly parts: Part[][]; readonly corners: number; pipes?: Record<Way, GPURenderPipeline[]>; private shapes: GPUBuffer; private layout: GPUBindGroupLayout; readonly r: Renderer;
  constructor(r: Renderer, wake: () => void) {
    this.r = r; const [v, parts] = table(), U = GPUBufferUsage; this.parts = parts; this.corners = v.length / 4; this.shapes = r.device.createBuffer({ label: 'ship shapes', size: v.byteLength, usage: U.STORAGE | U.COPY_DST }); r.device.queue.writeBuffer(this.shapes, 0, v);
    this.layout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }]);
    void r.layerPipes(r.device.createShaderModule({ code: SHADER }), this.layout, ['vsShip', 'vsCard'], true, 1).then((p) => { this.pipes = p; wake(); }).catch(console.error);
  }
  bind(b: GPUBuffer) { return this.r.layerBind(this.layout, [b, this.shapes]); }
}
/** How detailed to draw something: -1 not at all, for what is out of view or would be a speck. `long` is its length. */
function detail(cam: Camera, px: number, x: number, y: number, long: number): number {
  const [ex, ey, ez] = cam.eye, dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy, ez), size = long * px / d; if (size < 2.2) return -1;
  const r = long * .6 + 60; for (const p of cam.planes) if (p[0]! * dx + p[1]! * dy - p[2]! * ez + p[3]! < -r) return -1;
  return size > 190 ? 2 : size > 34 ? 1 : 0;
}
const scaleOf = (cam: Camera) => cam.h * Math.min(devicePixelRatio, 2) / (2 * Math.tan(FOV / 2));

/** Things afloat that do not move. They belong to the still picture of the city, so at rest they cost nothing. */
export class Moored implements Layer {
  drawn = 0; triangles = 0; readonly count: number;
  private yard: Yard; private items: Float32Array; private kinds: Uint8Array; private long: Float32Array; private data: Float32Array<ArrayBuffer>; private buffer: GPUBuffer; private group: GPUBindGroup; private runs: [Part, number, number][] = []; private at: Int32Array; private level: Int8Array; private lit = false;
  /** Each item: x, y, heading, size along, across and up, kind, look, height of the water. */
  constructor(yard: Yard, items: number[][]) {
    this.yard = yard; const n = this.count = items.length; this.items = new Float32Array(n * WORDS); this.kinds = new Uint8Array(n); this.long = new Float32Array(n); this.level = new Int8Array(n); this.data = new Float32Array(Math.max(1, n) * WORDS); this.at = new Int32Array(ALL.length * 3 + 1);
    const u = new Uint32Array(this.items.buffer); items.forEach(([x, y, a, l, w, h, k, look, z], i) => { this.items.set([x!, y!, Math.cos(a!), Math.sin(a!), l!, w!, h!], i * WORDS); u[i * WORDS + 7] = k! | look! << 8 | high(z ?? 0); this.kinds[i] = k!; this.long[i] = LONG[k!]! * l!; });
    this.buffer = yard.r.device.createBuffer({ label: 'moored', size: this.data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); this.group = yard.bind(this.buffer);
  }
  static ships(yard: Yard, still: Still[]) { return new Moored(yard, still.map((s) => [s.x, s.y, s.turn, s.size, s.size, s.size, s.kind, s.look, s.z])); }
  static farms(yard: Yard, farms: Farm[]) {
    return new Moored(yard, farms.flatMap((f) => {
      const c = Math.cos(f.turn), s = Math.sin(f.turn), at = (u: number, v: number) => [f.x + u * c - v * s, f.y + u * s + v * c] as const, z = f.big ? 1.9 : f.long > 30 ? 1.1 : .8, out = [[f.x, f.y, f.turn, f.long, f.wide, 1, RAFT + (f.long < 28 ? 0 : f.long < 52 ? 1 : 2), f.look]];
      const edge = Math.max(0, f.long / 2 - 5.5 * z), side = Math.max(0, f.wide / 2 - 3.6 * z) * (f.look & 1 ? 1 : -1); out.push([...at(-edge, side), f.turn, z, z, z, HUT, f.look]); if (f.long > 40) out.push([...at(edge * .6, -side), f.turn + Math.PI / 2 * (f.look >> 1 & 1), .7, .7, .75, HUT, f.look ^ 6]);
      out.push([...at((f.look % 7 - 3) / 8 * f.long, (f.wide / 2 + 2.2) * (f.look & 8 ? 1 : -1)), f.turn, .62, .7, .7, KINDS.findIndex((k) => k[0] === 'bumboat'), f.look]); return out;                  // its workboat, alongside
    }));
  }
  prepare(cam: Camera, night: number) {
    const n = this.count, px = scaleOf(cam), { at, level, items, data } = this; at.fill(0); this.lit = night > 0; this.runs = []; this.drawn = this.triangles = 0;
    for (let i = 0; i < n; i++) { const q = level[i] = detail(cam, px, items[i * WORDS]!, items[i * WORDS + 1]!, this.long[i]!); if (q >= 0) { at[this.kinds[i]! * 3 + q + 1]!++; this.drawn++; } }
    if (!this.drawn) return;
    for (let k = 0; k + 1 < at.length; k++) { const c = at[k + 1]!; at[k + 1] = at[k]! + c; if (c) { const p = this.yard.parts[Math.floor(k / 3)]![k % 3]!; this.runs.push([p, at[k]!, c]); this.triangles += p.solid[2] / 3 * c; } }
    for (let i = 0; i < n; i++) if (level[i]! >= 0) { const k = at[this.kinds[i]! * 3 + level[i]!]!++; for (let j = 0; j < WORDS; j++) data[k * WORDS + j] = items[i * WORDS + j]!; }
    this.yard.r.device.queue.writeBuffer(this.buffer, 0, data, 0, this.drawn * WORDS);
  }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.drawn || !this.yard.pipes) return; const [ship, card] = this.yard.pipes[way]; p.setBindGroup(0, this.group);
    p.setPipeline(card!); for (const [{ under: [a, n] }, first, c] of this.runs) if (n) p.draw(n, c, a, first);
    p.setPipeline(ship!); for (const [{ solid: [a, , n] }, first, c] of this.runs) p.draw(n, c, a, first);
    if (this.lit) { p.setPipeline(card!); for (const [{ lights: [a, n] }, first, c] of this.runs) if (n) p.draw(n, c, a, first); }
  }
  destroy() { this.drawn = 0; this.runs = []; void this.yard.r.device.queue.onSubmittedWorkDone().then(() => this.buffer.destroy()); }
}

/** How far, in pixels, a vessel may drift before it is drawn anew; and how often (s) one out of view is looked at again. */
const STEP = .3, LOOK = .7;
interface Sail { m: Mover; at: Place; long: number; next: number; level: number; d: number; ahead: boolean }
/** Vessels under way. Each is moved only once it would shift on the screen, so near ones are moved every frame and far ones a few times a second. */
export class Sailing implements Layer {
  drawn = 0; triangles = 0; /** Something in view has moved since the last frame was drawn. */ due = false; /** Moved in the last frame. */ moved = 0;
  private yard: Yard; private all: Sail[]; private seen: Sail[] = []; private data: Float32Array<ArrayBuffer>; private bits: Uint32Array; private buffer: GPUBuffer; private group: GPUBindGroup; private lit = false; private timer = 0; private wake: () => void;
  constructor(yard: Yard, movers: Mover[], wake: () => void) {
    this.yard = yard; this.wake = wake; this.all = movers.map((m, i) => ({ m, at: { x: 0, y: 0, z: 0, cos: 1, sin: 0, way: 0, size: 1 }, long: KINDS[m.kind]![1] * m.size, next: 0, level: -1, d: i, ahead: true }));
    this.data = new Float32Array(movers.length * WORDS); this.bits = new Uint32Array(this.data.buffer); this.buffer = yard.r.device.createBuffer({ label: 'under way', size: this.data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); this.group = yard.bind(this.buffer);
  }
  /** Move on to a time in seconds. True while there is anything to see; if there is not, it wakes the map itself now and then to look again. */
  advance(time: number, cam: Camera): boolean {
    const px = scaleOf(cam); let any = false; this.moved = 0;
    for (const s of this.all) {
      if (time >= s.next || time < s.next - 5) {
        place(s.m, time, s.at); this.moved++; const { m, at } = s; s.level = detail(cam, px, at.x, at.y, s.long * at.size); s.d = Math.hypot(at.x - cam.eye[0], at.y - cam.eye[1], cam.eye[2]);
        s.next = time + (s.level < 0 ? LOOK * (.75 + m.phase / 2) : at.way ? Math.min(1, STEP * s.d / px / (m.speed * at.way)) : .1); if (s.level >= 0) this.due = true;
      }
      if (s.level >= 0) any = true;
    }
    clearTimeout(this.timer); if (!any) this.timer = window.setTimeout(this.wake, LOOK * 1000); return any && !!this.yard.pipes;
  }
  prepare(cam: Camera, night: number) {
    const px = scaleOf(cam), { data, bits } = this; this.lit = night > 0; this.due = false; this.triangles = 0; this.seen = [];
    for (const s of this.all) { s.level = detail(cam, px, s.at.x, s.at.y, s.long * s.at.size); if (s.level < 0) continue; s.d = Math.hypot(s.at.x - cam.eye[0], s.at.y - cam.eye[1], cam.eye[2]); s.ahead = (cam.eye[0] - s.at.x) * s.at.cos + (cam.eye[1] - s.at.y) * s.at.sin > 0; this.seen.push(s); }
    this.seen.sort((a, b) => b.d - a.d); this.drawn = this.seen.length;                                                    // farthest first
    this.seen.forEach(({ m, at }, i) => { const k = i * WORDS, z = m.size * at.size; data[k] = at.x; data[k + 1] = at.y; data[k + 2] = at.cos; data[k + 3] = at.sin; data[k + 4] = data[k + 5] = data[k + 6] = z; bits[k + 7] = m.kind | m.look << 8 | Math.round(at.way * Math.min(1, .35 + m.speed / 11) * 255) << 16 | high(at.z); });
    if (this.drawn) this.yard.r.device.queue.writeBuffer(this.buffer, 0, data, 0, this.drawn * WORDS);
  }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.drawn || !this.yard.pipes) return; const [ship, card] = this.yard.pipes[way], part = (s: Sail) => this.yard.parts[s.m.kind]![s.level]!; p.setBindGroup(0, this.group);
    p.setPipeline(card!); this.seen.forEach((s, i) => { const [a, n] = part(s).under; if (n) p.draw(n, 1, a, i); });
    p.setPipeline(ship!); this.seen.forEach((s, i) => { const [fore, aft, n] = part(s).solid; p.draw(n, 1, s.ahead ? fore : aft, i); this.triangles += n / 3; });
    if (this.lit) { p.setPipeline(card!); this.seen.forEach((s, i) => { const [a, n] = part(s).lights; if (n) p.draw(n, 1, a, i); }); }
  }
  destroy() { clearTimeout(this.timer); this.drawn = 0; this.seen = []; this.all = []; void this.yard.r.device.queue.onSubmittedWorkDone().then(() => this.buffer.destroy()); }
}
export type { Fleet };
