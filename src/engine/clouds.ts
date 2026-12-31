import { DRAWN, LIGHT } from './shaders.ts';
import type { Weather } from './weather.ts';
import type { Vec3 } from './math.ts';
import { DEPTH, SAMPLES, type Way } from './renderer.ts';

const PANO_W = 512, PANO_H = 128, ROWS_PER_FRAME = 16;
const HEAP_SZ = 256, LUMP_SZ = 64;
const TILE = 26000.0;
/** Seconds a new panorama takes to fade in over the last. */
const FADE = 1.2;

const NOISE_WGSL = /* wgsl */`
fn h2(p: vec2f, s: f32) -> vec3f {
  var q = fract(vec3f(p.x, p.y, p.x + s * 13.7) * vec3f(0.1031, 0.1030, 0.0973) + s * 0.17);
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}
fn h3(p: vec3f) -> vec3f {
  var q = fract(p * vec3f(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}
fn vnoise(uv: vec2f, per: f32, s: f32) -> f32 {
  let p = uv * per; let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let a = h2(i - floor(i / per) * per, s).x;
  let b = h2((i + vec2f(1.0, 0.0)) - floor((i + vec2f(1.0, 0.0)) / per) * per, s).x;
  let c = h2((i + vec2f(0.0, 1.0)) - floor((i + vec2f(0.0, 1.0)) / per) * per, s).x;
  let d = h2((i + vec2f(1.0, 1.0)) - floor((i + vec2f(1.0, 1.0)) / per) * per, s).x;
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
fn fbm2(uv: vec2f, per: f32, s: f32) -> f32 {
  return vnoise(uv, per, s) * 0.5 + vnoise(uv, per * 2.0, s + 1.0) * 0.3 + vnoise(uv, per * 4.0, s + 2.0) * 0.2;
}
`;

const LUMPS_WGSL = NOISE_WGSL + /* wgsl */`
@group(0) @binding(0) var outTex: texture_storage_3d<rgba8unorm, write>;

fn wrap3(p: vec3f, per: f32) -> vec3f { return p - floor(p / per) * per; }
fn hh(p: vec3f, per: f32, s: f32) -> vec3f { return h3(wrap3(p, per) + vec3f(0.0, 0.0, s * 97.0)); }
fn wor(p: vec3f, per: f32, s: f32) -> f32 {
  let i = floor(p); let f = fract(p); var d = 9.0;
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let o = vec3f(f32(x), f32(y), f32(z));
        d = min(d, length(o + hh(i + o, per, s) - f));
      }
    }
  }
  return 1.0 - clamp(d, 0.0, 1.0);
}
fn vn3(p: vec3f, per: f32, s: f32) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  var v = 0.0;
  for (var k = 0u; k < 8u; k++) {
    let o = vec3f(f32(k & 1u), f32((k >> 1u) & 1u), f32(k >> 2u));
    let w = mix(vec3f(1.0) - u, u, o);
    v += w.x * w.y * w.z * hh(i + o, per, s).x;
  }
  return v;
}
@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id >= vec3u(${LUMP_SZ}u))) { return; }
  let p = (vec3f(id) + 0.5) / ${LUMP_SZ}.0;
  let a = wor(p * 4.0, 4.0, 1.0) * 0.6 + wor(p * 8.0, 8.0, 2.0) * 0.28 + wor(p * 16.0, 16.0, 3.0) * 0.12;
  let b = wor(p * 8.0, 8.0, 4.0) * 0.6 + wor(p * 16.0, 16.0, 5.0) * 0.4;
  let n = vn3(p * 4.0, 4.0, 6.0) * 0.55 + vn3(p * 8.0, 8.0, 7.0) * 0.3 + vn3(p * 16.0, 16.0, 8.0) * 0.15;
  textureStore(outTex, id, vec4f(clamp(a * 0.7 + n * 0.45 - 0.08, 0.0, 1.0), b, wor(p * 16.0, 16.0, 9.0), 1.0));
}
`;

const HEAPS_WGSL = NOISE_WGSL + /* wgsl */`
struct Params { cover: f32, sheet: f32, a: f32, b: f32 }
@group(0) @binding(0) var<uniform> u: Params;
@group(0) @binding(1) var outTex: texture_storage_2d<rgba8unorm, write>;

fn heaps(uv: vec2f, per: f32, s: f32, cov: f32, fat: f32) -> f32 {
  let p = uv * per; let i = floor(p); let f = fract(p); var t = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let o = vec2f(f32(x), f32(y));
      let cell = (i + o) - floor((i + o) / per) * per;
      let h = h2(cell, s); let g = h2(cell, s + 31.0);
      let sz = smoothstep(1.0 - cov, 1.0 - cov * 0.35, h.z);
      if (sz <= 0.0) { continue; }
      var q = o + 0.5 + (h.xy - 0.5) * 0.75 - f;
      let an = g.x * 3.14159; let ca = cos(an); let sa = sin(an);
      q = vec2f(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
      q.x *= mix(1.0, 1.7, g.y);
      let rr = dot(q, q) / (fat * fat * (0.35 + 0.65 * sz));
      if (rr < 1.0) { t = max(t, (0.35 + 0.65 * sz * g.z) * sqrt(1.0 - rr) * sz); }
    }
  }
  return t;
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= ${HEAP_SZ}u || id.y >= ${HEAP_SZ}u) { return; }
  let uv = (vec2f(id.xy) + 0.5) / ${HEAP_SZ}.0;
  let cl = smoothstep(0.32, 0.72, fbm2(uv, 3.0, 5.0));
  let w = uv + vec2f(fbm2(uv, 9.0, 11.0) - 0.5, fbm2(uv, 9.0, 12.0) - 0.5) * 0.05;
  let cov = clamp(u.cover * (0.38 + 0.95 * cl), 0.0, 1.0);
  let big = heaps(w, 7.0, 1.0, cov * 0.95, 0.70);
  let tw = max(heaps(w, 23.0, 7.0, 0.95, 0.72), 0.75 * heaps(w, 41.0, 8.0, 0.95, 0.72));
  let mid = heaps(w, 15.0, 2.0, cov, 0.66) * (0.35 + 0.65 * tw) * 0.62;
  let sml = heaps(w, 31.0, 3.0, cov * 0.95, 0.70) * 0.25;
  var t = max(big * (0.30 + 0.85 * tw), max(mid, sml));
  t = max(t, u.sheet * (0.45 + 0.65 * fbm2(uv, 7.0, 21.0) + 0.25 * cl));
  textureStore(outTex, id.xy, vec4f(clamp(t, 0.0, 1.0), big, cl, 1.0));
}
`;

const PANO_WGSL = /* wgsl */`
fn panoUv(d: vec3f) -> vec2f {
  return vec2f(atan2(d.y, d.x) * 0.15915494 + 0.5, pow(clamp(asin(clamp(d.z, 0.0, 1.0)) / 1.5707963, 0.0, 1.0), 0.62));
}
fn panoDir(uv: vec2f) -> vec3f {
  let e = pow(clamp(uv.y, 0.0, 1.0), 1.0 / 0.62) * 1.5707963;
  let a = (uv.x - 0.5) * 6.2831853;
  return vec3f(cos(e) * cos(a), cos(e) * sin(a), sin(e));
}
`;

const MARCH_WGSL = PANO_WGSL + /* wgsl */`
struct MarchU {
  sun: vec4f,      // xyz sun dir, w = row0
  shape: vec4f,    // x base, y thick, z density, w openOverhead
  off: vec4f,      // xy wind offset, z veil, w shelf
}
@group(0) @binding(0) var<uniform> u: MarchU;
@group(0) @binding(1) var tLumps: texture_3d<f32>;
@group(0) @binding(2) var tHeaps: texture_2d<f32>;
@group(0) @binding(3) var linSamp: sampler;
@group(0) @binding(4) var outPano: texture_storage_2d<rgba8unorm, write>;

const RE = 6371000.0;
fn shell(z: f32, h: f32) -> f32 { let b = z * RE; return 2.0 * h * RE / (sqrt(b * b + 2.0 * RE * h) + b); }
fn curveAlt(p: vec3f) -> f32 { return p.z + dot(p.xy, p.xy) / (2.0 * RE); }

fn dens(p: vec3f, alt: f32, fine: bool) -> f32 {
  let q = vec3f(p.x + u.off.x, p.y + u.off.y, alt * 0.9);
  let wv = textureSampleLevel(tLumps, linSamp, fract(q.xzy / 5200.0), 0.0).rgb - 0.5;
  let hSample = textureSampleLevel(tHeaps, linSamp, fract((q.xy + wv.xy * 1300.0) / ${TILE.toFixed(1)}), 0.0).r;
  let open = mix(1.0, smoothstep(1200.0, 6500.0, length(p.xy)), u.shape.w);
  let top = max(hSample * u.shape.y * open - 150.0, 0.0) * 1.06;
  let a = alt - u.shape.x;
  if (top <= 0.0 || a <= 0.0 || a > top * 1.4 + 200.0) { return 0.0; }
  let up = smoothstep(0.0, 600.0, a); let big = top / max(u.shape.y, 1.0);
  var lump = textureSampleLevel(tLumps, linSamp, fract(q / 3300.0), 0.0).r - 0.52;
  var sd = top - a + lump * mix(380.0, 2000.0, up) * (0.10 + 0.90 * big);
  if (fine) {
    let m = textureSampleLevel(tLumps, linSamp, fract(q / 1500.0), 0.0).g - 0.52;
    sd += m * mix(140.0, 950.0, up) * (0.25 + 0.75 * big);
  }
  return clamp(sd / 130.0, 0.0, 1.0) * smoothstep(0.0, 60.0, a + lump * 70.0);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let row = id.y + u32(u.sun.w);
  if (id.x >= ${PANO_W}u || row >= ${PANO_H}u) { return; }
  let uv = (vec2f(f32(id.x), f32(row)) + 0.5) / vec2f(${PANO_W}.0, ${PANO_H}.0);
  let d = panoDir(uv);
  let t0 = shell(d.z, u.shape.x);
  let t1 = min(shell(d.z, u.shape.x + u.shape.y * 1.3 + 200.0), 58000.0);
  let steps = 22;
  let dt = max((t1 - t0) / f32(steps), 40.0);
  let jit = fract(sin(dot(vec2f(f32(id.x), f32(row)), vec2f(12.9898, 78.233))) * 43758.5453);
  var T = 1.0; var sunSum = 0.0; var ambSum = 0.0;
  let sunDir = u.sun.xyz;
  for (var i = 0; i < steps; i++) {
    let t = t0 + (f32(i) + jit) * dt;
    let p = d * t;
    let alt = curveAlt(p);
    let rho = dens(p, alt, true);
    if (rho > 0.002) {
      let ex = rho * u.shape.z * dt;
      // 3-step shadow ray toward the sun for silver linings & dark undersides
      var sOd = 0.0;
      for (var k = 1; k <= 3; k++) {
        let st = f32(k) * 260.0;
        let sp = p + sunDir * st;
        sOd += dens(sp, curveAlt(sp), false) * u.shape.z * 260.0;
      }
      let hFrac = clamp((alt - u.shape.x) / max(u.shape.y, 1.0), 0.0, 1.0);
      let beer = exp(-sOd * 0.85) * 0.72 + exp(-sOd * 0.22) * 0.28;
      let aStep = 1.0 - exp(-ex);
      sunSum += T * aStep * beer;
      ambSum += T * aStep * mix(0.32, 0.96, pow(hFrac, 0.65));
      T *= exp(-ex);
      if (T < 0.02) { T = 0.0; break; }
    }
  }
  let alpha = clamp(1.0 - T, 0.0, 1.0);
  // Distance fade near the horizon so cumulus melts into haze cleanly.
  let hor = smoothstep(0.015, 0.14, d.z);
  textureStore(outPano, vec2u(id.x, row), vec4f(clamp(sunSum * hor, 0.0, 1.0), clamp(ambSum * hor, 0.0, 1.0), clamp(alpha * hor, 0.0, 1.0), 1.0));
}
`;

const DRAW_WGSL = DRAWN + LIGHT + PANO_WGSL + /* wgsl */`
struct CloudDraw {
  veil: f32, veilLight: f32, shelf: f32, mixPano: f32,
  driftA: vec2f, driftB: vec2f,
}
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
@group(0) @binding(4) var<uniform> cu: CloudDraw;
@group(0) @binding(5) var panoA: texture_2d<f32>;
@group(0) @binding(6) var panoB: texture_2d<f32>;
@group(0) @binding(7) var linSamp: sampler;

struct Bg { @builtin(position) pos: vec4f, @location(0) p: vec3f }
@vertex fn vs(@builtin(vertex_index) vi: u32) -> Bg {
  let c = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u)) * 2.0 - 1.0;
  var o: Bg; o.pos = vec4f(c, 0.0, 1.0); o.p = scene.inv0.xyz * c.x + scene.inv1.xyz * c.y + scene.inv2.xyz; return o;
}

@fragment fn fs(v: Bg) -> @location(0) vec4f {
  let d = normalize(v.p);
  if (d.z <= 0.002) { return vec4f(0.0); }
  let uv = panoUv(d);
  let a = textureSampleLevel(panoA, linSamp, vec2f(fract(uv.x + cu.driftA.x), uv.y), 0.0);
  let b = textureSampleLevel(panoB, linSamp, vec2f(fract(uv.x + cu.driftB.x), uv.y), 0.0);
  let c = mix(a, b, cu.mixPano);
  let sunLit = c.r; let ambLit = c.g; let alpha = c.b;
  let veil = cu.veil * smoothstep(0.01, 0.16, d.z);
  let totalA = clamp(max(alpha, veil * 0.88), 0.0, 1.0);
  if (totalA <= 0.002) { return vec4f(0.0); }

  let g = max(dot(d, scene.sun.xyz), 0.0);
  let phase = 0.72 + 0.65 * pow(g, 5.0) + 0.9 * pow(g, 24.0);
  let skyCol = mix(scene.skyLow.rgb, scene.skyTop.rgb, 0.45) * 0.78 + vec3f(0.035, 0.038, 0.052) * scene.night;
  let sunCol = scene.sunCol.rgb * (1.0 - cu.shelf * 0.55);
  var col = (sunCol * sunLit * phase * 0.92 + skyCol * ambLit * 1.15) / max(alpha, 0.001);
  // Overcast veil / storm shelf underneath
  let veilCol = (skyCol * 1.05 + sunCol * 0.18) * cu.veilLight * (1.0 - cu.shelf * 0.45);
  col = mix(veilCol, col, clamp(alpha / max(totalA, 0.001), 0.0, 1.0));
  // Aerial perspective toward horizon
  let horFade = 1.0 - smoothstep(0.01, 0.16, d.z);
  col = mix(col, hazeColor(d), horFade * 0.85);
  let skyBg = sky(d);
  let outLin = mix(skyBg, col, totalA);
  let outRgb = tone(outLin);
  return vec4f(outRgb * totalA, totalA);
}
`;

export class Clouds {
  private device: GPUDevice;
  private lumpsPipe: GPUComputePipeline; private lumpsBind: GPUBindGroup; private lumpsBaked = false;
  private heapsPipe: GPUComputePipeline; private heapsBind: GPUBindGroup; private heapsBuf: GPUBuffer;
  private marchPipe: GPUComputePipeline; private marchBinds: [GPUBindGroup, GPUBindGroup]; private marchBuf: GPUBuffer;
  private drawPipes: Record<'smooth' | 'quick', GPURenderPipeline>;
  private drawBind: GPUBindGroup; private drawBuf: GPUBuffer;
  private linSamp: GPUSampler;

  private active = 0; // which panorama is currently displayed (0 or 1)
  private bakeRow = PANO_H;
  private bakingIdx = 0;
  private bakedVersion = -1;
  private bakedSun: Vec3 = [0, 0, -9];
  private hasAny = false;
  /** Which panorama shows: 0 the first, 1 the second, and between while one gives way to the other. */
  private mixPano = 0; private then = 0;

  constructor(
    device: GPUDevice,
    fmt: GPUTextureFormat,
    viewBuf: GPUBuffer,
    sceneBuf: GPUBuffer,
    shadows: GPUTextureView,
    shadowSampler: GPUSampler,
  ) {
    this.device = device;
    const U = GPUBufferUsage, T = GPUTextureUsage;
    this.linSamp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' });
    const panoSamp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'clamp-to-edge' });

    const lumpsTex = device.createTexture({ size: [LUMP_SZ, LUMP_SZ, LUMP_SZ], dimension: '3d', format: 'rgba8unorm', usage: T.STORAGE_BINDING | T.TEXTURE_BINDING });
    const heapsTex = device.createTexture({ size: [HEAP_SZ, HEAP_SZ], format: 'rgba8unorm', usage: T.STORAGE_BINDING | T.TEXTURE_BINDING });
    const panoA = device.createTexture({ size: [PANO_W, PANO_H], format: 'rgba8unorm', usage: T.STORAGE_BINDING | T.TEXTURE_BINDING });
    const panoB = device.createTexture({ size: [PANO_W, PANO_H], format: 'rgba8unorm', usage: T.STORAGE_BINDING | T.TEXTURE_BINDING });

    this.heapsBuf = device.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
    this.marchBuf = device.createBuffer({ size: 48, usage: U.UNIFORM | U.COPY_DST });
    this.drawBuf = device.createBuffer({ size: 32, usage: U.UNIFORM | U.COPY_DST });

    this.lumpsPipe = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: LUMPS_WGSL }), entryPoint: 'main' } });
    this.lumpsBind = device.createBindGroup({ layout: this.lumpsPipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: lumpsTex.createView() }] });

    this.heapsPipe = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: HEAPS_WGSL }), entryPoint: 'main' } });
    this.heapsBind = device.createBindGroup({ layout: this.heapsPipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.heapsBuf } }, { binding: 1, resource: heapsTex.createView() }] });

    this.marchPipe = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: MARCH_WGSL }), entryPoint: 'main' } });
    const mkMarch = (tex: GPUTexture) => device.createBindGroup({
      layout: this.marchPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.marchBuf } },
        { binding: 1, resource: lumpsTex.createView() },
        { binding: 2, resource: heapsTex.createView() },
        { binding: 3, resource: this.linSamp },
        { binding: 4, resource: tex.createView() },
      ],
    });
    this.marchBinds = [mkMarch(panoA), mkMarch(panoB)];

    const drawLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', minBindingSize: 224 } },
        { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth', viewDimension: '2d-array' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 5, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 6, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 7, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ],
    });
    this.drawBind = device.createBindGroup({
      layout: drawLayout,
      entries: [
        { binding: 0, resource: { buffer: viewBuf, size: 224 } },
        { binding: 1, resource: { buffer: sceneBuf } },
        { binding: 2, resource: shadows },
        { binding: 3, resource: shadowSampler },
        { binding: 4, resource: { buffer: this.drawBuf } },
        { binding: 5, resource: panoA.createView() },
        { binding: 6, resource: panoB.createView() },
        { binding: 7, resource: panoSamp },
      ],
    });

    const mod = device.createShaderModule({ code: DRAW_WGSL });
    const blend: GPUBlendState = {
      color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
      alpha: { srcFactor: 'zero', dstFactor: 'one' },
    };
    const mkDraw = (count: number) => device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [drawLayout] }),
      vertex: { module: mod, entryPoint: 'vs' },
      fragment: { module: mod, entryPoint: 'fs', targets: [{ format: fmt, blend }] },
      multisample: { count },
      depthStencil: { format: DEPTH, depthWriteEnabled: false, depthCompare: 'equal' },
    });
    this.drawPipes = { smooth: mkDraw(SAMPLES), quick: mkDraw(1) };
  }

  /** True while a panorama is still being ray-marched row by row, or fading in. */
  get busy(): boolean { return this.bakeRow < PANO_H || this.mixPano !== this.active; }

  /** Advance amortised baking in a compute pass before the main render pass. */
  update(enc: GPUCommandEncoder, weather: Weather, sun: Vec3) {
    const m = weather.mood, aim = weather.aim, now = performance.now(), dt = Math.min(.1, (now - this.then) / 1000); this.then = now;      // baked as the weather will be, so that a panorama is never half one sky and half another
    const step = dt / FADE; this.mixPano = this.active ? Math.min(1, this.mixPano + step) : Math.max(0, this.mixPano - step);
    const sunDot = sun[0] * this.bakedSun[0] + sun[1] * this.bakedSun[1] + sun[2] * this.bakedSun[2];
    const needBake = !this.hasAny || weather.cloudVersion !== this.bakedVersion || sunDot < 0.996;

    if (needBake && !this.busy) {
      this.bakingIdx = this.hasAny ? 1 - this.active : 0;
      this.bakeRow = 0;
      this.bakedVersion = weather.cloudVersion;
      this.bakedSun = [sun[0], sun[1], sun[2]];
      this.device.queue.writeBuffer(this.heapsBuf, 0, new Float32Array([aim.cover, aim.sheet, 0, 0]));
    }

    if (!this.lumpsBaked || this.bakeRow < PANO_H) {
      const cp = enc.beginComputePass();
      if (!this.lumpsBaked) {
        cp.setPipeline(this.lumpsPipe);
        cp.setBindGroup(0, this.lumpsBind);
        cp.dispatchWorkgroups(LUMP_SZ / 4, LUMP_SZ / 4, LUMP_SZ / 4);
        this.lumpsBaked = true;
      }
      if (this.bakeRow === 0) {
        cp.setPipeline(this.heapsPipe);
        cp.setBindGroup(0, this.heapsBind);
        cp.dispatchWorkgroups(HEAP_SZ / 8, HEAP_SZ / 8);
      }
      if (this.bakeRow < PANO_H) {
        this.device.queue.writeBuffer(this.marchBuf, 0, new Float32Array([
          this.bakedSun[0], this.bakedSun[1], Math.max(this.bakedSun[2], 0.08), this.bakeRow,
          aim.base, aim.thick, aim.density, 0.35,
          450, 180, aim.veil, aim.shelf,
        ]));
        cp.setPipeline(this.marchPipe);
        cp.setBindGroup(0, this.marchBinds[this.bakingIdx]!);
        cp.dispatchWorkgroups(PANO_W / 8, ROWS_PER_FRAME / 8);
        this.bakeRow += ROWS_PER_FRAME;
        if (this.bakeRow >= PANO_H) {
          this.active = this.bakingIdx;
          if (!this.hasAny) this.mixPano = this.active;
          this.hasAny = true;
        }
      }
      cp.end();
    }

    const drift = (weather.time * m.wind * 0.0008) % 1;
    this.device.queue.writeBuffer(this.drawBuf, 0, new Float32Array([
      m.veil, m.veilLight, m.shelf, this.mixPano,
      drift, 0, drift, 0,
    ]));
  }

  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.hasAny) return;
    p.setPipeline(way === 'quick' ? this.drawPipes.quick : this.drawPipes.smooth);
    p.setBindGroup(0, this.drawBind);
    p.draw(3);
  }
}
