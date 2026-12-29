import type { Camera } from '../view/camera.ts';
import type { Layer, Renderer, Way } from '../engine/renderer.ts';
import { columns } from '../engine/columns.ts';
import { SIMPLE } from '../engine/simple.ts';

const MAGIC = 0x31504d4c, CELL = 500, WORDS = 3;
/** How far off (m) posts are drawn, the pool of light under each, and the light itself: from high up, those are what draws the road network at night. */
const POSTS = 1500, POOLS = 2600, LIGHTS = 90000;
/** From high up lamps share pixels: between THIN and FAR they drop out one by one until FLOOR of them are left, each brighter to match. FADE is the share changing over at once. */
const THIN = 6000, FAR = 14000, FLOOR = 0.3, FADE = 0.1;

const SHADER = SIMPLE + /* wgsl */`
@group(0) @binding(4) var<storage, read> lamps: array<u32>;
// by nearest road: service, local, main, expressway
const TALL = array<f32, 4>(6.0, 8.5, 10.2, 12.0); const ARM = array<f32, 4>(0.7, 1.4, 1.9, 2.4);
const CORNER = array<vec2f, 6>(vec2f(-1, 0), vec2f(1, 0), vec2f(1, 1), vec2f(-1, 0), vec2f(1, 1), vec2f(-1, 1));
struct Lamp { foot: vec3f, arm: vec2f, tall: f32 }
fn lamp(ii: u32) -> Lamp {
  let w = ii * ${WORDS}u; let z = lamps[w + 2u]; let s = (z >> 24u) & 3u; let g = f32((z >> 16u) & 255u) / 128.0 * 3.14159265;
  return Lamp(vec3f(vec2f(bitcast<f32>(lamps[w]), bitcast<f32>(lamps[w + 1u])) - view.camFloor.xy, f32(z & 0xffffu) * 0.05 - 60.0) - view.camFrac.xyz, vec2f(cos(g), sin(g)) * ARM[s], TALL[s]);
}
/** Post, arm and lantern, each a strip turned to face the eye. Once thinner than a pixel it is drawn a pixel wide and fainter, so it never flickers. */
@vertex fn vsPost(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let l = lamp(ii); let d = length(l.foot); let fade = 1.0 - smoothstep(${POSTS * .6}.0, ${POSTS}.0, d); if (fade <= 0.0) { return none(); }
  let k = CORNER[vi % 6u]; let part = vi / 6u; let top = l.foot + vec3f(0.0, 0.0, l.tall); let tip = top + vec3f(l.arm, 0.35);
  var a = l.foot; var b = top; var r = mix(0.1, 0.055, k.y);
  if (part == 1u) { a = top; b = tip; r = 0.045; } if (part == 2u) { b = tip + vec3f(normalize(l.arm) * 0.35, 0.0); a = tip - vec3f(normalize(l.arm) * 0.35, 0.0); r = 0.13; }
  let p = mix(a, b, k.y); let side = normalize(cross(b - a, p)); let wide = max(r, 0.55 * length(p) / view.px);
  let n = normalize(vec3f(-normalize(p).xy, 0.35)); let base = select(hex(0x9aa1a3u), hex(0xc4c8c8u), part == 2u); let lit = sunlight(top, vec3f(0, 0, 1)) / max(scene.sun.z, 0.02);
  var o: O; o.pos = view.vp * vec4f(p + side * k.x * wide, 1.0); o.soft = 0.0; o.uv = vec2f(0.0);
  let c = finish(base * (ambient(n) + scene.sunCol.rgb * (0.25 + 0.5 * max(dot(n, scene.sun.xyz), 0.0)) * lit) + vec3f(1.2, 1.05, 0.75) * select(0.0, scene.night, part == 2u), p); let cover = clamp(r / wide, 0.0, 1.0) * fade; o.col = vec4f(c.rgb * cover, cover); return o;
}
/** At night: the lantern's glow, and the pool of light below it. */
@vertex fn vsLight(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let l = lamp(ii); let d = length(l.foot); let k = CORNER[vi % 6u] * vec2f(1.0, 2.0) - vec2f(0.0, 1.0); var o: O; o.soft = 0.0; o.uv = k; let fade = scene.night;
  if (vi < 6u) {
    let near = 1.0 - smoothstep(1200.0, ${POOLS}.0, d); if (near * fade <= 0.0) { return none(); }
    let p = l.foot + vec3f(l.arm * 1.6 + k * l.tall * 1.15, 0.3); o.pos = view.vp * vec4f(p, 1.0);
    let q = length(p); o.pos.z *= q / max(q - 3.0, q * 0.5);                      // reaches 3 m nearer, so that it lies on bumpy ground and on passing roofs alike
    o.col = vec4f(vec3f(0.30, 0.235, 0.14) * near * fade, 0.0); return o;
  }
  let keep = mix(1.0, ${FLOOR}, smoothstep(${THIN}.0, ${FAR}.0, d)); let w = clamp(2.0 * (1.0 - keep), 0.001, ${FADE}); let rank = (f32(lamps[ii * ${WORDS}u + 2u] >> 26u) + 0.5) / 64.0;
  let shown = clamp((keep + 0.5 * w - rank) / w, 0.0, 1.0) / keep; if (shown <= 0.0) { return none(); }
  let crowd = clamp(16.0 * view.px / d, 0.14, 1.0);                               // lamps stand some 35 m apart: once they share pixels, each gives less
  o.pos = flare(l.foot + vec3f(l.arm, l.tall + 0.25), k, 0.55); o.col = vec4f(mix(vec3f(1.0, 0.86, 0.62), vec3f(0.62, 0.43, 0.21), smoothstep(800.0, 6000.0, d)) * fade * shown * crowd, 0.0); return o;
}
`;

/** Street lamps where LTA records them. They stand still, so they are drawn with the city and cost nothing while the view is at rest. */
export class Lamps implements Layer {
  readonly count: number; drawn = 0;
  private bind: GPUBindGroup; private pipes?: Record<Way, GPURenderPipeline[]>;
  private cells: { x: number; y: number; z: number; a: number; b: number; fa: number; fb: number }[] = []; private runs: [number, number, number][] = [];

  constructor(r: Renderer, raw: Uint8Array, wake: () => void) {
    const h = new Uint32Array(raw.slice(0, 8).buffer); if (h[0] !== MAGIC) throw new Error('not street lamps');
    const n = this.count = h[1]!, [x, y, z, turn, size] = columns(raw, 8, Array<number>(5).fill(n)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array];
    const at = (i: number) => Math.floor(y[i]! / 8 / CELL) * 1000 + Math.floor(x[i]! / 8 / CELL);
    const hash = (a: number, b: number) => { let v = Math.imul(a, 73856093) ^ Math.imul(b, 19349663); v = Math.imul(v ^ v >>> 16, 0x45d9f3b); return (v ^ v >>> 16) >>> 0; };
    // square by square, and within a square in a fixed shuffled order, so that the lamps left from high up are a fair sample of it
    const mixed = Uint32Array.from({ length: n }, (_, i) => hash(x[i]!, y[i]!)), order = Array.from({ length: n }, (_, i) => i).sort((a, b) => at(a) - at(b) || mixed[a]! - mixed[b]!);
    const f = new Float32Array(n * WORDS), u = new Uint32Array(f.buffer); let last = -1;
    order.forEach((i, k) => {
      f[k * WORDS] = x[i]! / 8; f[k * WORDS + 1] = y[i]! / 8; u[k * WORDS + 2] = z[i]! | (turn[i]! & 255) << 16 | size[i]! << 24; const c = at(i); if (c !== last) { last = c; this.cells.push({ x: (c % 1000 + .5) * CELL, y: (Math.floor(c / 1000) + .5) * CELL, z: 0, a: k, b: k, fa: 0, fb: 0 }); }
      const q = this.cells.at(-1)!; q.b = k + 1; q.z = Math.max(q.z, z[i]! / 20 - 60);
    });
    // ranks, spread evenly over each square (a chance offset, so squares of few lamps are fair on the whole); then the lowest ranks once more, on the end, to draw far squares from
    const far: number[] = [];
    for (const c of this.cells) {
      const off = hash(c.x, c.y) / 2 ** 32; c.fa = n + far.length;
      for (let k = c.a; k < c.b; k++) { const rank = Math.min(63, Math.floor((k - c.a + off) / (c.b - c.a) * 64)); u[k * WORDS + 2] = (u[k * WORDS + 2]! | rank << 26) >>> 0; if ((rank + .5) / 64 < FLOOR + FADE / 2) far.push(k); }
      c.fb = n + far.length;
    }
    const all = new Uint32Array((n + far.length) * WORDS); all.set(u); far.forEach((k, m) => all.set(u.subarray(k * WORDS, (k + 1) * WORDS), (n + m) * WORDS));
    const buffer = r.device.createBuffer({ label: 'lamps', size: all.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); r.device.queue.writeBuffer(buffer, 0, all);
    const layout = r.layerLayout([{ type: 'read-only-storage' }]); this.bind = r.layerBind(layout, [buffer]);
    void r.layerPipes(r.device.createShaderModule({ code: SHADER }), layout, ['vsPost', 'vsLight'], false, 1).then((p) => { this.pipes = p; wake(); }).catch(console.error);
  }
  /** Find the squares of lamps in view, joining neighbours in the buffer into one draw. */
  prepare(cam: Camera, night: number) {
    this.runs = []; this.drawn = 0; const [ex, ey, ez] = cam.eye, far = night > 0 ? LIGHTS : POSTS; if (ez > far + 200) return;
    for (const c of this.cells) {
      const x = c.x - ex, y = c.y - ey, z = c.z - ez, d = Math.hypot(x, y, z) - 380; if (d > far || cam.planes.some((p) => p[0]! * x + p[1]! * y + p[2]! * z + p[3]! < -390)) continue;
      const near = d < POSTS ? 2 : d < POOLS ? 1 : 0, [a, b] = d > FAR ? [c.fa, c.fb] : [c.a, c.b], q = this.runs.at(-1); if (a === b) continue; if (q && q[1] === a && q[2] === near) q[1] = b; else this.runs.push([a, b, near]); this.drawn += b - a;
    }
    this.lit = night > 0;
  }
  private lit = false;
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || !this.runs.length) return; const [post, light] = this.pipes[way]; p.setBindGroup(0, this.bind);
    p.setPipeline(post!); for (const [a, b, near] of this.runs) if (near === 2) p.draw(18, b - a, 0, a);
    if (this.lit) { p.setPipeline(light!); for (const [a, b, near] of this.runs) p.draw(near ? 12 : 6, b - a, near ? 0 : 6, a); }
  }
}
