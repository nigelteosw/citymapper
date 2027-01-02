import type { Camera } from '../view/camera.ts';
import { columns } from '../engine/columns.ts';
import type { Layer, Renderer, Way } from '../engine/renderer.ts';
import { SIMPLE } from '../engine/simple.ts';
import { CLEAR, CROSS, FLASH, GO, MAN, MAN_END, RED, STAGGER, TURN, WALK } from './times.ts';
import { SIGNAL_SPEC } from '../decor/street.ts';

const MAGIC = 0x31474953, CELL = 250, WORDS = 4;
/** How far off (m) posts and heads are drawn, what they show, and the figures of a countdown. */
const POSTS = SIGNAL_SPEC.distances.posts, SHOWN = SIGNAL_SPEC.distances.shown, COUNT = 90;
/** Which of a figure's seven bars are lit for 0 to 9: top, upper right, lower right, bottom, lower left, upper left, middle. */
const BARS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];

const SHADER = SIMPLE + /* wgsl */`
@group(0) @binding(4) var<storage, read> heads: array<vec4u>;
@group(0) @binding(5) var<uniform> clock: vec4f;
const CORNER = array<vec2f, 6>(vec2f(-1, 0), vec2f(1, 0), vec2f(1, 1), vec2f(-1, 0), vec2f(1, 1), vec2f(-1, 1));
// by kind: on a post, over the road, for walkers, a set of arrows, a single arrow
const HIGH = array<f32, 5>(${SIGNAL_SPEC.high.map((v) => v.toFixed(2)).join(', ')});                   // middle of the head
const HALF = array<vec2f, 5>(${SIGNAL_SPEC.half.map(([a, b]) => `vec2f(${a.toFixed(2)}, ${b.toFixed(2)})`).join(', ')});
struct Head { foot: vec3f, at: vec3f, to: vec2f, kind: u32, arm: f32, lamp: u32, code: u32 }
fn head(ii: u32) -> Head {
  let w = heads[ii]; var h: Head; h.kind = (w.z >> 24u) & 7u; let g = f32((w.z >> 16u) & 255u) / 128.0 * 3.14159265; h.to = vec2f(cos(g), sin(g)); h.arm = f32(i32(w.w << 24u) >> 24u) * 0.25; h.lamp = (w.w >> 8u) & 0xffffu; h.code = w.w >> 24u;
  h.foot = vec3f(vec2f(bitcast<f32>(w.x), bitcast<f32>(w.y)) - view.camFloor.xy, f32(w.z & 0xffffu) * 0.05 - 60.0) - view.camFrac.xyz; let left = vec2f(-h.to.y, h.to.x);
  var aside = h.arm; if (h.kind == 3u) { aside = -0.42; } if (h.kind == 4u) { aside = -0.42; }                                  // arrows hang to the right of the post's own head
  h.at = h.foot + vec3f(left * aside - h.to * 0.24, HIGH[h.kind]); return h;
}
/** What a head shows: 0 nothing lit, 1 red, 2 amber, 3 green. The same sums as in traffic.ts, which decides who drives. A crossing that traffic does not know of stays open to it. */
fn shows(h: Head) -> u32 {
  let walk = h.kind == 2u; if (h.code == 0u) { return select(select(3u, 0u, h.kind >= 3u), 1u, walk); }
  if (h.code == ${WALK}u) {                                                  // a crossing away from junctions
    let now = clock.x + f32(h.lamp) * ${STAGGER}; let at = now - floor(now / ${CROSS}.0) * ${CROSS}.0;
    if (walk) { if (at < ${MAN}.0 || at >= ${MAN_END}.0) { return 1u; } return select(3u, 0u, at > ${MAN_END - FLASH}.0 && fract(at * 1.4) > 0.5); }
    if (at <= ${GO}.0) { return 3u; } if (h.kind == 4u) { return 0u; } return select(1u, 2u, at < ${RED}.0);
  }
  let turns = f32(h.code >> 3u); let round = turns * ${TURN}.0; let t = clock.x + f32(h.lamp) * ${STAGGER}; let into = t - floor(t / round) * round - f32((h.code & 7u) - 1u) * ${TURN}.0;
  let open = into >= 0.0 && into < ${TURN - CLEAR}.0;
  if (walk) { if (!open) { return 1u; } return select(3u, 0u, into > ${TURN - CLEAR - FLASH}.0 && fract(into * 1.4) > 0.5); }
  if (open) { return 3u; } if (h.kind == 4u) { return 0u; } return select(1u, 2u, into >= 0.0 && into < ${TURN - 1}.0);
}
/** Seconds left of the green man, 0 while it is red: manLeft() in times.ts. */
fn manLeft(h: Head) -> f32 {
  let t = clock.x + f32(h.lamp) * ${STAGGER}; if (h.code == 0u) { return 0.0; }
  if (h.code == ${WALK}u) { let at = t - floor(t / ${CROSS}.0) * ${CROSS}.0; return select(0.0, ${MAN_END}.0 - at, at >= ${MAN}.0 && at < ${MAN_END}.0); }
  let round = f32(h.code >> 3u) * ${TURN}.0; let into = t - floor(t / round) * round - f32((h.code & 7u) - 1u) * ${TURN}.0; return select(0.0, ${TURN - CLEAR}.0 - into, into >= 0.0 && into < ${TURN - CLEAR}.0);
}
fn shade(n: vec3f, base: vec3f, p: vec3f, lit: f32) -> vec3f { return finish(base * (ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0) * lit), p).rgb; }
/** Post, arm, and the head as a box. Posts are strips turned to face the eye, never thinner than a pixel, as for street lamps. */
@vertex fn vsPost(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let h = head(ii); let d = length(h.foot); let fade = 1.0 - smoothstep(${POSTS * .65}, ${POSTS}.0, d); if (fade <= 0.0) { return none(); }
  let lit = sunlight(h.at, vec3f(0, 0, 1)) / max(scene.sun.z, 0.02); let k = CORNER[vi % 6u]; let part = vi / 6u; var o: O; o.soft = 0.0; o.uv = vec2f(0.0);
  if (part < 2u) {
    let tall = select(HIGH[h.kind] + 0.55, 6.6, h.kind == 1u); var a = h.foot; var b = h.foot + vec3f(0.0, 0.0, tall); var r = select(${SIGNAL_SPEC.postRadius.toFixed(3)}, ${SIGNAL_SPEC.overheadRadius.toFixed(1)}, h.kind == 1u);
    if (part == 1u) { if (h.kind != 1u) { return none(); } a = b; b = vec3f(h.at.xy, a.z); r = ${SIGNAL_SPEC.armRadius.toFixed(2)}; }
    let p = mix(a, b, k.y); let side = normalize(cross(b - a, p)); let wide = max(r, 0.55 * length(p) / view.px); let n = normalize(vec3f(-normalize(p).xy, 0.35));
    let cover = clamp(r / wide, 0.0, 1.0) * fade; o.pos = view.vp * vec4f(p + side * k.x * wide, 1.0); o.col = vec4f(shade(n, hex(0x${SIGNAL_SPEC.post.slice(1)}u), p, lit) * cover, cover); return o;
  }
  // front, back, two sides, top
  let f = part - 2u; let s = HALF[h.kind]; let x = vec3f(h.to, 0.0); let y = vec3f(-h.to.y, h.to.x, 0.0); let z = vec3f(0.0, 0.0, 1.0); let u = k.x; let v = k.y * 2.0 - 1.0; var q: vec3f; var n: vec3f;
  if (f == 0u) { n = -x; q = y * u * s.x + z * v * s.y - x * ${SIGNAL_SPEC.headHalf}; } else if (f == 1u) { n = x; q = y * u * s.x + z * v * s.y + x * ${SIGNAL_SPEC.headHalf}; }
  else if (f == 2u) { n = y; q = y * s.x + x * u * ${SIGNAL_SPEC.headHalf} + z * v * s.y; } else if (f == 3u) { n = -y; q = -y * s.x + x * u * ${SIGNAL_SPEC.headHalf} + z * v * s.y; } else { n = z; q = z * s.y + y * u * s.x + x * v * ${SIGNAL_SPEC.headHalf}; }
  let p = h.at + q; if (dot(n, p) >= 0.0) { return none(); }
  o.pos = view.vp * vec4f(p, 1.0); o.col = vec4f(shade(n, hex(0x${SIGNAL_SPEC.head.slice(1)}u), p, lit) * fade, fade); return o;
}
const LAMP = array<vec3f, 4>(vec3f(0.03), vec3f(1.0, 0.07, 0.04), vec3f(1.0, 0.5, 0.03), vec3f(0.05, 0.95, 0.42));
/** The lamps, seen from in front: the one that is lit, and close by the dark ones as well. A lit one never gets smaller than a pixel or so. */
@vertex fn vsLamp(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let h = head(ii); let d = length(h.at); let front = dot(-normalize(h.at), vec3f(-h.to, 0.0)); if (d > ${SHOWN}.0 || front < 0.06) { return none(); }
  let row = vi / 6u; let now = shows(h); let k = CORNER[vi % 6u] * vec2f(1.0, 2.0) - vec2f(0.0, 1.0); var is = row + 1u; var up = 0.32 - 0.32 * f32(row);
  if (h.kind == 1u) { up *= 1.2; } if (h.kind == 2u) { if (row == 1u) { return none(); } up = select(0.0, 0.32, row == 0u); } if (h.kind == 4u) { if (row != 2u) { return none(); } up = 0.0; }
  let on = is == now; if (!on && d > 90.0) { return none(); }
  let r = select(0.125, 0.155, h.kind == 1u); let size = select(r, max(r, 0.9 * d / view.px), on); let p = h.at + vec3f(-h.to * ${SIGNAL_SPEC.lampOffset}, up) + vec3f(vec2f(-h.to.y, h.to.x) * k.x, k.y) * size;
  var o: O; o.pos = view.vp * vec4f(p, 1.0); o.pos.z *= 1.0004; o.uv = k; o.soft = 0.0; let fade = (1.0 - smoothstep(${SHOWN * .6}.0, ${SHOWN}.0, d)) * smoothstep(0.06, 0.2, front);
  if (on) { let c = LAMP[is] * mix(1.9, 2.6, scene.night) * fade; o.col = vec4f(c, 0.75 * fade); } else { o.col = vec4f(LAMP[is] * 0.05, 0.3) * (1.0 - smoothstep(50.0, 90.0, d)); }
  return o;
}
/** The countdown under the green man, as two figures of seven bars each. */
const LIT = array<u32, 10>(${BARS.map((v) => `${v}u`).join(', ')});
const BAR = array<vec4f, 7>(vec4f(0, 1, 0.42, 0.11), vec4f(0.5, 0.5, 0.09, 0.42), vec4f(0.5, -0.5, 0.09, 0.42), vec4f(0, -1, 0.42, 0.11), vec4f(-0.5, -0.5, 0.09, 0.42), vec4f(-0.5, 0.5, 0.09, 0.42), vec4f(0, 0, 0.42, 0.11));
@vertex fn vsCount(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let h = head(ii); if (h.kind != 2u) { return none(); } let left = manLeft(h); let d = length(h.at); let front = dot(-normalize(h.at), vec3f(-h.to, 0.0)); if (left <= 0.0 || left > ${FLASH}.0 || d > ${COUNT}.0 || front < 0.06) { return none(); }
  let n = u32(ceil(left)); let unit = vi / 42u; let figure = select(n / 10u, n % 10u, unit == 1u); let bar = (vi / 6u) % 7u; if ((unit == 0u && n < 10u) || ((LIT[figure] >> bar) & 1u) == 0u) { return none(); }
  let b = BAR[bar]; let k = CORNER[vi % 6u] * vec2f(1.0, 2.0) - vec2f(0.0, 1.0); let middle = select(select(-0.075, 0.075, unit == 1u), 0.0, n < 10u); let q = (b.xy + k * b.zw) * vec2f(0.105, 0.105) + vec2f(middle, -0.32);
  var o: O; o.pos = view.vp * vec4f(h.at + vec3f(-h.to * ${SIGNAL_SPEC.lampOffset}, 0.0) + vec3f(vec2f(h.to.y, -h.to.x) * q.x, q.y), 1.0); o.pos.z *= 1.0004; o.uv = vec2f(0.0); o.soft = 1.0;
  let fade = (1.0 - smoothstep(${COUNT * .6}.0, ${COUNT}.0, d)) * smoothstep(0.06, 0.2, front); o.col = vec4f(LAMP[2] * 2.0 * fade, 0.8 * fade); return o;
}
`;

/** Traffic lights where LTA records them. Posts and heads stand still, so they are drawn with the city. What they show changes with the traffic, so while there is
 * traffic the lamps are drawn over the city with it; without traffic they show the time at which the view was last drawn, and never wake the app. */
export class Signals implements Layer {
  readonly count: number; drawn = 0;
  /** The lamps alone, to be drawn with whatever moves. While that is done, `apart` keeps them out of the city. */
  readonly lamps: Layer; apart = false;
  private r: Renderer; private bind: GPUBindGroup; private clock: GPUBuffer; private time: () => number; private pipes?: Record<Way, GPURenderPipeline[]>;
  private cells: { x: number; y: number; z: number; a: number; b: number }[] = []; private runs: [number, number, boolean][] = [];

  constructor(r: Renderer, raw: Uint8Array, time: () => number, wake: () => void) {
    this.r = r; this.time = time; const h = new Uint32Array(raw.slice(0, 8).buffer); if (h[0] !== MAGIC) throw new Error('not traffic lights');
    const n = this.count = h[1]!, [x, y, z, way, kind, arm, lamp, code] = columns(raw, 8, Array<number>(8).fill(n)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array];
    const at = (i: number) => Math.floor(y[i]! / 8 / CELL) * 1000 + Math.floor(x[i]! / 8 / CELL), order = Array.from({ length: n }, (_, i) => i).sort((a, b) => at(a) - at(b)), f = new Float32Array(n * WORDS), u = new Uint32Array(f.buffer); let last = -1;
    order.forEach((i, k) => {
      f[k * WORDS] = x[i]! / 8; f[k * WORDS + 1] = y[i]! / 8; u[k * WORDS + 2] = z[i]! | (way[i]! & 255) << 16 | kind[i]! << 24; u[k * WORDS + 3] = (arm[i]! & 255) | lamp[i]! << 8 | code[i]! << 24;
      const c = at(i); if (c !== last) { last = c; this.cells.push({ x: (c % 1000 + .5) * CELL, y: (Math.floor(c / 1000) + .5) * CELL, z: 0, a: k, b: k }); } const q = this.cells.at(-1)!; q.b = k + 1; q.z = Math.max(q.z, z[i]! / 20 - 60);
    });
    const { device } = r, U = GPUBufferUsage, buffer = device.createBuffer({ label: 'signals', size: f.byteLength, usage: U.STORAGE | U.COPY_DST }); device.queue.writeBuffer(buffer, 0, f); this.clock = device.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
    const layout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'uniform' }]); this.bind = r.layerBind(layout, [buffer, this.clock]);
    this.lamps = { prepare: (cam) => { this.look(cam); this.tick(); }, draw: (p, way) => { this.show(p, way); } };
    void r.layerPipes(device.createShaderModule({ code: SHADER }), layout, ['vsPost', 'vsLamp', 'vsCount'], false, 1).then((p) => { this.pipes = p; wake(); }).catch(console.error);
  }
  private tick() { this.r.device.queue.writeBuffer(this.clock, 0, Float32Array.of(this.time(), 0, 0, 0)); }
  /** Find the squares of signals in view, joining neighbours in the buffer into one draw. */
  private look(cam: Camera) {
    this.runs = []; this.drawn = 0; const [ex, ey, ez] = cam.eye; if (ez > SHOWN + 200) return;
    const limit = SHOWN + 190, limit2 = limit * limit;
    for (const c of this.cells) {
      const x = c.x - ex, y = c.y - ey, z = c.z - ez, d2 = x * x + y * y + z * z; if (d2 > limit2) continue;
      if (cam.planes.some((p) => p[0]! * x + p[1]! * y + p[2]! * z + p[3]! < -200)) continue;
      const d = Math.sqrt(d2) - 190, near = d < POSTS, q = this.runs.at(-1); if (q && q[1] === c.a && q[2] === near) q[1] = c.b; else this.runs.push([c.a, c.b, near]); this.drawn += c.b - c.a;
    }
  }
  prepare(cam: Camera) { this.look(cam); if (!this.apart) this.tick(); }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || !this.runs.length) return; p.setBindGroup(0, this.bind); p.setPipeline(this.pipes[way][0]!); for (const [a, b, near] of this.runs) if (near) p.draw(42, b - a, 0, a);
    if (!this.apart) this.show(p, way);
  }
  private show(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || !this.runs.length) return; p.setBindGroup(0, this.bind); p.setPipeline(this.pipes[way][1]!); for (const [a, b] of this.runs) p.draw(18, b - a, 0, a);
    p.setPipeline(this.pipes[way][2]!); for (const [a, b, near] of this.runs) if (near) p.draw(84, b - a, 0, a);
  }
}
