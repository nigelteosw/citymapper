import type { Camera } from '../view/camera.ts';
import type { Layer, Renderer, Way } from '../engine/renderer.ts';
import { columns } from '../engine/columns.ts';
import { SIMPLE } from '../engine/simple.ts';
import { LAMP_SPEC } from '../decor/street.ts';

const MAGIC = 0x31504d4c, CELL = 500, WORDS = 3;
/** How far off (m) posts are drawn, the pool of light under each, and the light itself: from high up, those are what draws the road network at night. */
const { posts: POSTS, pools: POOLS, lights: LIGHTS } = LAMP_SPEC.distances;

const SHADER = SIMPLE + /* wgsl */`
@group(0) @binding(4) var<storage, read> lamps: array<u32>;
// by nearest road: service, local, main, expressway; heights and arms from the unified street catalogue
const TALL = array<f32, ${LAMP_SPEC.heights.length}>(${LAMP_SPEC.heights.map((v) => v.toFixed(1)).join(', ')}); const ARM = array<f32, ${LAMP_SPEC.arms.length}>(${LAMP_SPEC.arms.map((v) => v.toFixed(1)).join(', ')});
const CORNER = array<vec2f, 6>(vec2f(-1, 0), vec2f(1, 0), vec2f(1, 1), vec2f(-1, 0), vec2f(1, 1), vec2f(-1, 1));
struct Lamp { foot: vec3f, arm: vec2f, tall: f32 }
fn lamp(ii: u32) -> Lamp {
  let w = ii * ${WORDS}u; let z = lamps[w + 2u]; let s = z >> 24u; let g = f32((z >> 16u) & 255u) / 128.0 * 3.14159265;
  return Lamp(vec3f(vec2f(bitcast<f32>(lamps[w]), bitcast<f32>(lamps[w + 1u])) - view.camFloor.xy, f32(z & 0xffffu) * 0.05 - 60.0) - view.camFrac.xyz, vec2f(cos(g), sin(g)) * ARM[s], TALL[s]);
}
/** Post, arm and lantern, each a strip turned to face the eye. Once thinner than a pixel it is drawn a pixel wide and fainter, so it never flickers. */
@vertex fn vsPost(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let l = lamp(ii); let d = length(l.foot); let fade = 1.0 - smoothstep(${POSTS * .6}.0, ${POSTS}.0, d); if (fade <= 0.0) { return none(); }
  let k = CORNER[vi % 6u]; let part = vi / 6u; let top = l.foot + vec3f(0.0, 0.0, l.tall); let tip = top + vec3f(l.arm, 0.35);
  var a = l.foot; var b = top; var r = mix(${LAMP_SPEC.footRadius.toFixed(3)}, ${LAMP_SPEC.topRadius.toFixed(3)}, k.y);
  if (part == 1u) { a = top; b = tip; r = ${LAMP_SPEC.armRadius.toFixed(3)}; } if (part == 2u) { b = tip + vec3f(normalize(l.arm) * 0.35, 0.0); a = tip - vec3f(normalize(l.arm) * 0.35, 0.0); r = 0.13; }
  let p = mix(a, b, k.y); let side = normalize(cross(b - a, p)); let wide = max(r, 0.55 * length(p) / view.px);
  let n = normalize(vec3f(-normalize(p).xy, 0.35)); let base = select(hex(0x${LAMP_SPEC.post.slice(1)}u), hex(0x${LAMP_SPEC.lantern.slice(1)}u), part == 2u); let lit = sunlight(top, vec3f(0, 0, 1)) / max(scene.sun.z, 0.02);
  var o: O; o.pos = view.vp * vec4f(p + side * k.x * wide, 1.0); o.soft = 0.0; o.uv = vec2f(0.0);
  let c = finish(base * (ambient(n) + scene.sunCol.rgb * (0.25 + 0.5 * max(dot(n, scene.sun.xyz), 0.0)) * lit) + vec3f(1.2, 1.05, 0.75) * select(0.0, scene.night, part == 2u), p); let cover = clamp(r / wide, 0.0, 1.0) * fade; o.col = vec4f(c.rgb * cover, cover); return o;
}
/** At night: the lantern's glow, and the pool of light below it. */
@vertex fn vsLight(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let l = lamp(ii); let d = length(l.foot); let fade = scene.night; let k = CORNER[vi % 6u] * vec2f(1.0, 2.0) - vec2f(0.0, 1.0); var o: O; o.soft = 0.0; o.uv = k;
  if (vi < 6u) {
    let near = 1.0 - smoothstep(1200.0, ${POOLS}.0, d); if (near * fade <= 0.0) { return none(); }
    let p = l.foot + vec3f(l.arm * 1.6 + k * l.tall * 1.15, ${LAMP_SPEC.lanternTip}); o.pos = view.vp * vec4f(p, 1.0);
    let q = length(p); o.pos.z *= q / max(q - 3.0, q * 0.5);                      // reaches 3 m nearer, so that it lies on bumpy ground and on passing roofs alike
    o.col = vec4f(vec3f(0.30, 0.235, 0.14) * near * fade, 0.0); return o;
  }
  let crowd = clamp(16.0 * view.px / d, 0.14, 1.0);                               // lamps stand some 35 m apart: once they share pixels, each gives less
  o.pos = flare(l.foot + vec3f(l.arm, l.tall + 0.25), k, 0.55); o.col = vec4f(mix(vec3f(1.0, 0.86, 0.62), vec3f(0.62, 0.43, 0.21), smoothstep(800.0, 6000.0, d)) * fade * crowd, 0.0); return o;
}
`;

/** Street lamps where LTA records them. They stand still, so they are drawn with the city and cost nothing while the view is at rest. */
export class Lamps implements Layer {
  readonly count: number; drawn = 0;
  private bind: GPUBindGroup; private pipes?: Record<Way, GPURenderPipeline[]>;
  private cells: { x: number; y: number; z: number; a: number; b: number }[] = []; private runs: [number, number, number][] = [];

  constructor(r: Renderer, raw: Uint8Array, wake: () => void) {
    const h = new Uint32Array(raw.slice(0, 8).buffer); if (h[0] !== MAGIC) throw new Error('not street lamps');
    const n = this.count = h[1]!, [x, y, z, turn, size] = columns(raw, 8, Array<number>(5).fill(n)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array];
    const at = (i: number) => Math.floor(y[i]! / 8 / CELL) * 1000 + Math.floor(x[i]! / 8 / CELL), order = Array.from({ length: n }, (_, i) => i).sort((a, b) => at(a) - at(b)), f = new Float32Array(n * WORDS), u = new Uint32Array(f.buffer); let last = -1;
    order.forEach((i, k) => {
      f[k * WORDS] = x[i]! / 8; f[k * WORDS + 1] = y[i]! / 8; u[k * WORDS + 2] = z[i]! | (turn[i]! & 255) << 16 | size[i]! << 24; const c = at(i); if (c !== last) { last = c; this.cells.push({ x: (c % 1000 + .5) * CELL, y: (Math.floor(c / 1000) + .5) * CELL, z: 0, a: k, b: k }); }
      const q = this.cells.at(-1)!; q.b = k + 1; q.z = Math.max(q.z, z[i]! / 20 - 60);
    });
    const buffer = r.device.createBuffer({ label: 'lamps', size: f.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); r.device.queue.writeBuffer(buffer, 0, f);
    const layout = r.layerLayout([{ type: 'read-only-storage' }]); this.bind = r.layerBind(layout, [buffer]);
    void r.layerPipes(r.device.createShaderModule({ code: SHADER }), layout, ['vsPost', 'vsLight'], false, 1).then((p) => { this.pipes = p; wake(); }).catch(console.error);
  }
  /** Find the squares of lamps in view, joining neighbours in the buffer into one draw. */
  prepare(cam: Camera, night: number) {
    this.runs = []; this.drawn = 0; const [ex, ey, ez] = cam.eye, far = night > 0 ? LIGHTS : POSTS; if (ez > far + 200) return;
    const limit = far + 380, limit2 = limit * limit;
    for (const c of this.cells) {
      const x = c.x - ex, y = c.y - ey, z = c.z - ez, d2 = x * x + y * y + z * z; if (d2 > limit2) continue;
      if (cam.planes.some((p) => p[0]! * x + p[1]! * y + p[2]! * z + p[3]! < -390)) continue;
      const d = Math.sqrt(d2) - 380, near = d < POSTS ? 2 : d < POOLS ? 1 : 0, q = this.runs.at(-1); if (q && q[1] === c.a && q[2] === near) q[1] = c.b; else this.runs.push([c.a, c.b, near]); this.drawn += c.b - c.a;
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
