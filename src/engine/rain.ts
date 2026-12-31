import type { Camera } from '../view/camera.ts';
import { clamp, type Vec3 } from './math.ts';
import { DRAWN, LIGHT } from './shaders.ts';
import type { Layer, Renderer, Way } from './renderer.ts';
import type { Weather } from './weather.ts';

const NEAR_COUNT = 5500;
const FAR_COUNT = 5500;
const TOTAL = NEAR_COUNT + FAR_COUNT;

const RAIN_WGSL = DRAWN + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
struct RainU {
  cam: vec4f,    // xyz world eye (relative to 30000), w = time
  vel: vec4f,    // xyz camera velocity, w = rain amount
  fall: vec4f,   // xyz rain velocity (Z-up), w = nearCount
  boxNear: vec4f,// xyz near wrap box, w = exposure near
  boxFar: vec4f, // xyz far wrap box, w = exposure far
  dry: vec4f,    // xyz dry cab half-extents (0 when open), w = active
}
@group(0) @binding(4) var<uniform> ru: RainU;
@group(0) @binding(5) var<storage, read> seeds: array<vec4f>;
` + LIGHT + /* wgsl */`

const QUAD = array<vec2f, 6>(vec2f(-0.5, 0.0), vec2f(0.5, 0.0), vec2f(0.5, 1.0), vec2f(-0.5, 0.0), vec2f(0.5, 1.0), vec2f(-0.5, 1.0));
fn hs(x: f32) -> f32 { return fract(sin(x * 127.1) * 43758.5453); }
fn gnoise(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let h = vec4f(hs(dot(i, vec2f(1.0, 57.0))), hs(dot(i + vec2f(1.0, 0.0), vec2f(1.0, 57.0))), hs(dot(i + vec2f(0.0, 1.0), vec2f(1.0, 57.0))), hs(dot(i + vec2f(1.0, 1.0), vec2f(1.0, 57.0))));
  return mix(mix(h.x, h.y, u.x), mix(h.z, h.w, u.x), u.y);
}

struct O { @builtin(position) pos: vec4f, @location(0) q: vec2f, @location(1) a: f32, @location(2) ray: vec3f }

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  var o: O;
  if (ru.vel.w <= 0.004) { o.pos = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let isNear = f32(ii) < ru.fall.w;
  let box = select(ru.boxFar.xyz, ru.boxNear.xyz, isNear);
  let expo = select(ru.boxFar.w, ru.boxNear.w, isNear);
  let wide = select(0.022, 0.0055, isNear);
  let sd = seeds[ii];
  var v = ru.fall.xyz * (0.85 + 0.3 * sd.w);
  v.x += (hs(sd.x * 91.0) - 0.5) * 1.4;
  v.y += (hs(sd.y * 77.0) - 0.5) * 1.4;
  // World-space wrap around camera (Z-up)
  let raw = sd.xyz * box + v * ru.cam.w - ru.cam.xyz;
  let p = raw - floor((raw + box * 0.5) / box) * box;
  let dist = length(p);
  // Sweeping gust curtains of heavier rain
  let g = (p.xy + ru.cam.xy) * 0.011 + ru.cam.w * vec2f(0.21, 0.13);
  let gust = gnoise(g);
  let keep = step(sd.w, ru.vel.w * (0.45 + 1.35 * smoothstep(0.32, 0.68, gust)));
  let rel = (v - ru.vel.xyz) * expo;
  let rlen = length(rel);
  let side = normalize(cross(rel, p) + vec3f(1e-5, 0.0, 0.0));
  let wpx = max(wide, dist * 0.0009);
  var a = keep * smoothstep(1.2, 2.8, dist)
    * smoothstep(0.5, 0.36, max(abs(p.x / box.x), abs(p.y / box.y)))
    * (wide / wpx) * min(1.0, 0.55 / max(rlen, 0.3) + 0.35);
  // Dry box around cockpit camera when driving
  if (ru.dry.w > 0.5 && all(abs(p) < ru.dry.xyz)) { a = 0.0; }
  // Fade rain out at high bird's-eye altitude
  a *= 1.0 - smoothstep(260.0, 700.0, scene.eyeZ);
  if (a <= 0.003) { o.pos = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let k = QUAD[vi % 6u];
  let q = p + rel * (k.y - 0.5) + side * (k.x * wpx);
  o.pos = view.vp * vec4f(q, 1.0);
  o.q = vec2f(k.x * 2.0, k.y);
  o.a = a;
  o.ray = q;
  return o;
}

@fragment fn fs(v: O) -> @location(0) vec4f {
  let a = v.a * (1.0 - v.q.x * v.q.x) * smoothstep(0.0, 0.25, v.q.y) * smoothstep(1.0, 0.6, v.q.y) * 0.36;
  if (a <= 0.003) { discard; }
  let c = tone(hazeColor(normalize(v.ray)) * 1.15 + scene.sunCol.rgb * 0.15 + vec3f(0.18, 0.20, 0.24) * scene.night);
  return vec4f(c * a, a);
}
`;

export class Rain implements Layer {
  private device: GPUDevice;
  private pipes?: Record<Way, GPURenderPipeline[]>;
  private bind: GPUBindGroup;
  private uBuf: GPUBuffer;
  private weather: Weather;
  private prevEye: Vec3 = [NaN, NaN, NaN];
  private vel: Vec3 = [0, 0, 0];
  private lastT = 0;
  private drawCount = 0;
  /** Set true while driving from the driver's seat so drops stay outside the cab. */
  sheltered = false;

  constructor(r: Renderer, weather: Weather, ready: () => void) {
    this.device = r.device;
    this.weather = weather;
    const U = GPUBufferUsage;
    this.uBuf = r.device.createBuffer({ size: 96, usage: U.UNIFORM | U.COPY_DST });
    const seedArr = new Float32Array(TOTAL * 4);
    // Deterministic pseudo-random seeds so rain pattern is crisp and consistent
    let s = 1337;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < seedArr.length; i++) seedArr[i] = rnd();
    const seedBuf = r.device.createBuffer({ size: seedArr.byteLength, usage: U.STORAGE | U.COPY_DST });
    r.device.queue.writeBuffer(seedBuf, 0, seedArr);

    const layout = r.layerLayout(
      [{ type: 'uniform' }, { type: 'read-only-storage' }],
      GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    );
    this.bind = r.layerBind(layout, [this.uBuf, seedBuf]);
    const mod = r.device.createShaderModule({ code: RAIN_WGSL });
    void r.layerPipes(mod, layout, ['vs'], false, 0).then((p) => { this.pipes = p; ready(); });
  }

  prepare(cam: Camera) {
    const m = this.weather.mood;
    if (m.rain <= 0.004 || cam.eye[2] > 700) {
      this.drawCount = 0;
      return;
    }
    const now = this.weather.time;
    const dt = now - this.lastT;
    this.lastT = now;
    const eye = cam.eye;
    if (Number.isFinite(this.prevEye[0]) && dt > 0.0001) {
      const dx = eye[0] - this.prevEye[0], dy = eye[1] - this.prevEye[1], dz = eye[2] - this.prevEye[2];
      if (dx * dx + dy * dy + dz * dz > 400) {
        this.vel = [0, 0, 0];
      } else {
        const k = 1 - Math.exp(-dt * 10);
        const vx = clamp(dx / dt, -40, 40), vy = clamp(dy / dt, -40, 40), vz = clamp(dz / dt, -40, 40);
        this.vel = [this.vel[0] + (vx - this.vel[0]) * k, this.vel[1] + (vy - this.vel[1]) * k, this.vel[2] + (vz - this.vel[2]) * k];
      }
    }
    this.prevEye = [eye[0], eye[1], eye[2]];

    const fall = 6.5 + 4.5 * m.rain;
    const data = new Float32Array([
      eye[0] - 30000, eye[1] - 30000, eye[2], now,
      this.vel[0], this.vel[1], this.vel[2], m.rain,
      -1.6 * m.wind, 1.0 * m.wind, -fall, NEAR_COUNT,
      24, 24, 14, 0.036,
      84, 84, 30, 0.070,
      1.6, 2.2, 1.6, this.sheltered ? 1 : 0,
    ]);
    this.device.queue.writeBuffer(this.uBuf, 0, data);
    this.drawCount = TOTAL;
  }

  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || this.drawCount === 0) return;
    p.setPipeline(this.pipes[way][0]!);
    p.setBindGroup(0, this.bind);
    p.draw(6, this.drawCount);
  }
}
