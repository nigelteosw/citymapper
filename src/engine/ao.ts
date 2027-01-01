// Half-resolution Horizon-Based Ambient Occlusion (GTAO) with Jimenez-style multi-bounce lift.
// Reads sample 0 of the reversed-Z depth buffer, blurs depth-aware, and multiplies softly onto the resolved picture.

const AO_WGSL = /* wgsl */`
struct AoU {
  lens: vec4f,   // xy = tan(fovX/2), tan(fovY/2), z = near, w = maxDist
  size: vec4f,   // xy = halfW, halfH, zw = fullW, fullH
}
@group(0) @binding(0) var<uniform> u: AoU;
@group(0) @binding(1) var tDepth: texture_depth_multisampled_2d;
@group(0) @binding(2) var outAo: texture_storage_2d<rgba8unorm, write>;

fn distAt(uv: vec2f) -> f32 {
  let c = clamp(vec2i(uv * u.size.zw), vec2i(0), vec2i(u.size.zw) - 1);
  let d = textureLoad(tDepth, c, 0);
  if (d <= 1e-6) { return 1e6; }
  return u.lens.z / d;
}
fn placeAt(uv: vec2f, z: f32) -> vec3f {
  return vec3f((uv * 2.0 - 1.0) * vec2f(u.lens.x, -u.lens.y) * z, -z);
}
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(floor(p), vec2f(0.06711056, 0.00583715)))); }

fn facing(uv: vec2f, p: vec3f, px: vec2f) -> vec3f {
  let zl = distAt(uv - vec2f(px.x, 0.0)); let zr = distAt(uv + vec2f(px.x, 0.0));
  let zd = distAt(uv - vec2f(0.0, px.y)); let zu = distAt(uv + vec2f(0.0, px.y));
  let l = p - placeAt(uv - vec2f(px.x, 0.0), zl);
  let r = placeAt(uv + vec2f(px.x, 0.0), zr) - p;
  let d = p - placeAt(uv - vec2f(0.0, px.y), zd);
  let up = placeAt(uv + vec2f(0.0, px.y), zu) - p;
  // uv.y grows downward in view space (-Y), so cross(dy, dx) points toward the camera (+Z).
  let n = normalize(cross(select(up, d, abs(d.z) < abs(up.z)), select(r, l, abs(l.z) < abs(r.z))));
  return select(n, -n, dot(n, -p) < 0.0);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let hw = u32(u.size.x); let hh = u32(u.size.y);
  if (id.x >= hw || id.y >= hh) { return; }
  let uv = (vec2f(id.xy) + 0.5) / u.size.xy;
  let z = distAt(uv);
  let maxD = u.lens.w;
  if (z >= maxD) {
    textureStore(outAo, id.xy, vec4f(1.0, 1.0, 0.0, 1.0));
    return;
  }
  let px = 1.0 / u.size.zw;
  var p = placeAt(uv, z);
  let n = facing(uv, p, px);
  let v = normalize(-p);
  p += n * z * 0.0015;
  let R = clamp(0.35 + 0.09 * z, 0.5, 4.2);
  let rot = ign(vec2f(id.xy));
  let off = ign(vec2f(id.yx) + 17.0);
  let reach = R / (2.0 * u.lens.xy * z);
  var sum = 0.0;
  for (var s = 0; s < 2; s++) {
    let a = (f32(s) + rot) * 1.5707963;
    let o = vec2f(cos(a), sin(a));
    let dir = vec3f(o.x, -o.y, 0.0);
    let t = dir - v * dot(dir, v);
    let ax = normalize(cross(t, v) + vec3f(1e-5, 0.0, 0.0));
    let pn = n - ax * dot(n, ax);
    let pl = length(pn);
    let g = sign(dot(pn, t)) * acos(clamp(dot(pn, v) / max(pl, 1e-4), -1.0, 1.0));
    var h = vec2f(-1.0);
    for (var k = 0; k < 2; k++) {
      let sg = select(-1.0, 1.0, k == 0);
      var hc = -1.0;
      for (var i = 0; i < 4; i++) {
        var q = (f32(i) + off) * 0.25;
        q = q * q + 0.015;
        let suv = uv + sg * o * reach * q;
        if (any(abs(suv - 0.5) > vec2f(0.5))) { break; }
        let sz = distAt(suv);
        let e = placeAt(suv, sz) - p;
        let d = length(e);
        var c = dot(e / max(d, 1e-4), v);
        c = mix(-1.0, c, clamp(1.6 - 1.6 * d / R, 0.0, 1.0));
        hc = select(mix(hc, c, 0.12), c, c > hc);
      }
      if (k == 0) { h.x = hc; } else { h.y = hc; }
    }
    let h1 = g + max(-acos(clamp(h.y, -1.0, 1.0)) - g, -1.5707963);
    let h2 = g + min(acos(clamp(h.x, -1.0, 1.0)) - g, 1.5707963);
    let sn = sin(g); let cn = cos(g);
    sum += pl * 0.25 * ((-cos(2.0 * h1 - g) + cn + 2.0 * h1 * sn) + (-cos(2.0 * h2 - g) + cn + 2.0 * h2 * sn));
  }
  let ao = mix(clamp(sum * 0.5, 0.0, 1.0), 1.0, smoothstep(maxD * 0.55, maxD, z));
  textureStore(outAo, id.xy, vec4f(ao, clamp(z / maxD, 0.0, 1.0), 0.0, 1.0));
}
`;

const BLUR_WGSL = /* wgsl */`
struct BlurU { dir: vec2f, size: vec2f }
@group(0) @binding(0) var<uniform> u: BlurU;
@group(0) @binding(1) var tIn: texture_2d<f32>;
@group(0) @binding(2) var tOut: texture_storage_2d<rgba8unorm, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let w = i32(u.size.x); let h = i32(u.size.y);
  if (i32(id.x) >= w || i32(id.y) >= h) { return; }
  let c = textureLoad(tIn, vec2i(id.xy), 0).rg;
  var sum = c.r; var wt = 1.0;
  for (var i = -3; i <= 3; i++) {
    if (i == 0) { continue; }
    let p = clamp(vec2i(id.xy) + vec2i(u.dir * f32(i)), vec2i(0), vec2i(w - 1, h - 1));
    let t = textureLoad(tIn, p, 0).rg;
    let k = exp(-f32(i * i) * 0.14) * max(0.0, 1.0 - abs(t.g - c.g) / (0.04 * c.g + 0.01));
    sum += t.r * k; wt += k;
  }
  textureStore(tOut, id.xy, vec4f(sum / wt, c.g, 0.0, 1.0));
}
`;

const APPLY_WGSL = /* wgsl */`
@group(0) @binding(0) var tAo: texture_2d<f32>;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var<uniform> much: vec4f;
struct O { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> O {
  let c = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return O(vec4f(c * 2.0 - 1.0, 0.0, 1.0), vec2f(c.x, 1.0 - c.y));
}
@fragment fn fs(v: O) -> @location(0) vec4f {
  let raw = textureSampleLevel(tAo, linSamp, v.uv, 0.0).r;
  // Jimenez-style multi-bounce lift so pale HDB and concrete corners stay airy rather than muddy.
  let multi = raw + (1.0 - raw) * raw * 0.42;
  let k = mix(1.0, clamp(multi, 0.52, 1.0), 0.72 * much.x);
  return vec4f(k, k, k, 1.0);
}
`;

export class AmbientOcclusion {
  private device: GPUDevice;
  private aoPipe: GPUComputePipeline;
  private blurPipe: GPUComputePipeline;
  private applyPipe: GPURenderPipeline;
  private aoBuf: GPUBuffer;
  private blurHBuf: GPUBuffer;
  private muchBuf: GPUBuffer;
  private blurVBuf: GPUBuffer;
  private linSamp: GPUSampler;

  private hw = 0; private hh = 0;
  private texA?: GPUTexture; private texB?: GPUTexture;
  private depthRef?: GPUTexture;
  private aoBind?: GPUBindGroup;
  private blurHBind?: GPUBindGroup;
  private blurVBind?: GPUBindGroup;
  private applyBind?: GPUBindGroup;

  constructor(device: GPUDevice, fmt: GPUTextureFormat) {
    this.device = device;
    const U = GPUBufferUsage;
    this.aoBuf = device.createBuffer({ size: 32, usage: U.UNIFORM | U.COPY_DST });
    this.blurHBuf = device.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
    this.blurVBuf = device.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
    this.muchBuf = device.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
    this.linSamp = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });

    this.aoPipe = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: AO_WGSL }), entryPoint: 'main' } });
    this.blurPipe = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: BLUR_WGSL }), entryPoint: 'main' } });
    const applyMod = device.createShaderModule({ code: APPLY_WGSL });
    this.applyPipe = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: applyMod, entryPoint: 'vs' },
      fragment: {
        module: applyMod,
        entryPoint: 'fs',
        targets: [{
          format: fmt,
          // Multiply existing RGB in-place while leaving destination alpha (water mask) untouched.
          blend: {
            color: { srcFactor: 'dst', dstFactor: 'zero' },
            alpha: { srcFactor: 'zero', dstFactor: 'one' },
          },
        }],
      },
    });
  }

  private ensure(depth: GPUTexture) {
    const hw = Math.max(1, depth.width >> 1), hh = Math.max(1, depth.height >> 1);
    if (this.hw === hw && this.hh === hh && this.depthRef === depth) return;
    this.hw = hw; this.hh = hh; this.depthRef = depth;
    this.texA?.destroy(); this.texB?.destroy();
    const usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;
    this.texA = this.device.createTexture({ size: [hw, hh], format: 'rgba8unorm', usage });
    this.texB = this.device.createTexture({ size: [hw, hh], format: 'rgba8unorm', usage });

    this.aoBind = this.device.createBindGroup({
      layout: this.aoPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.aoBuf } },
        { binding: 1, resource: depth.createView() },
        { binding: 2, resource: this.texA.createView() },
      ],
    });
    this.blurHBind = this.device.createBindGroup({
      layout: this.blurPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.blurHBuf } },
        { binding: 1, resource: this.texA.createView() },
        { binding: 2, resource: this.texB.createView() },
      ],
    });
    this.blurVBind = this.device.createBindGroup({
      layout: this.blurPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.blurVBuf } },
        { binding: 1, resource: this.texB.createView() },
        { binding: 2, resource: this.texA.createView() },
      ],
    });
    this.applyBind = this.device.createBindGroup({
      layout: this.applyPipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: this.texA.createView() },
        { binding: 1, resource: this.linSamp },
        { binding: 2, resource: { buffer: this.muchBuf } },
      ],
    });
    this.device.queue.writeBuffer(this.blurHBuf, 0, new Float32Array([1, 0, hw, hh]));
    this.device.queue.writeBuffer(this.blurVBuf, 0, new Float32Array([0, 1, hw, hh]));
  }

  /** Run half-res GTAO + bilateral blur and multiply onto `target`, `much` of it (0 to 1). */
  apply(enc: GPUCommandEncoder, depth: GPUTexture, target: GPUTextureView, fov: number, aspect: number, near: number, much = 1) {
    this.ensure(depth); this.device.queue.writeBuffer(this.muchBuf, 0, Float32Array.of(much, 0, 0, 0));
    const tanY = Math.tan(fov / 2), tanX = tanY * aspect;
    this.device.queue.writeBuffer(this.aoBuf, 0, new Float32Array([tanX, tanY, near, 175, this.hw, this.hh, depth.width, depth.height]));

    const cp = enc.beginComputePass();
    cp.setPipeline(this.aoPipe); cp.setBindGroup(0, this.aoBind!);
    cp.dispatchWorkgroups(Math.ceil(this.hw / 8), Math.ceil(this.hh / 8));
    cp.setPipeline(this.blurPipe); cp.setBindGroup(0, this.blurHBind!);
    cp.dispatchWorkgroups(Math.ceil(this.hw / 8), Math.ceil(this.hh / 8));
    cp.setBindGroup(0, this.blurVBind!);
    cp.dispatchWorkgroups(Math.ceil(this.hw / 8), Math.ceil(this.hh / 8));
    cp.end();

    const rp = enc.beginRenderPass({
      colorAttachments: [{ view: target, loadOp: 'load', storeOp: 'store' }],
    });
    rp.setPipeline(this.applyPipe);
    rp.setBindGroup(0, this.applyBind!);
    rp.draw(3);
    rp.end();
  }
}
