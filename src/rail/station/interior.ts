/** Drawing a station from inside, and its ways down from the street. Lit by its own lamps, not the sun. Loaded only near a station. */
import type { Camera } from '../../view/camera.ts';
import { DEPTH, SAMPLES, type Layer, type Renderer, type Way } from '../../engine/renderer.ts';
import { DRAWN } from '../../engine/shaders.ts';
import { build, STRIDE, type Sign } from './build.ts';
import { Plan } from './plan.ts';
import { toLocal, toWorld, type Site } from './site.ts';
import { styleFor } from './styles.ts';

const COMMON = DRAWN + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(4) var<storage, read> st: array<vec4f>;   // origin and heading; then for each way down: foot and head along u, middle, opening height
fn eye() -> vec3f { return view.camFrac.xyz + vec3f(view.camFloor.xy, 0.0); }
`;

const SHADER = COMMON + /* wgsl */`
@group(1) @binding(0) var atlas: texture_2d<f32>;
@group(1) @binding(1) var soft: sampler;
struct V { @location(0) p: vec3f, @location(1) n: vec3f, @location(2) col: vec4f, @location(3) uv: vec2f, @location(4) exit: f32 }
struct F { @builtin(position) pos: vec4f, @location(0) col: vec4f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) rel: vec3f, @location(4) local: vec3f, @location(5) @interpolate(flat) exit: f32 }
@vertex fn vs(v: V) -> F {
  let o = st[0]; let w = vec3f(o.x + v.p.x, o.y + v.p.y, v.p.z);
  let rel = w - eye();
  return F(view.vp * vec4f(rel, 1.0), v.col, v.n, v.uv, rel, v.p, v.exit);
}
fn paint(v: F) -> vec4f {
  let size = vec2f(textureDimensions(atlas));
  let t = textureSample(atlas, soft, v.uv * vec2f(1.0, 96.0 / size.y));
  var c = v.col.rgb; var a = min(v.col.a, 1.0); var glow = v.col.a > 1.5 && v.col.a < 2.5;
  if (v.uv.x >= 0.0) { c = t.rgb; }
  if (v.col.a > 2.5) {
    // speckle in the stone, fading out before it can shimmer
    let q = floor(v.local * 14.0); let h = fract(sin(dot(q, vec3f(12.99, 78.23, 37.72))) * 43758.55);
    c *= 1.0 + (h - 0.5) * 0.3 * clamp(1.0 - length(v.rel) / 14.0, 0.0, 1.0);
  }
  var light = 0.7 + 0.24 * max(v.n.z, 0.0) - 0.08 * max(-v.n.z, 0.0) + 0.1 * abs(v.n.x);
  // out in the open the sky lights it, and night dims it
  if (v.exit >= 0.0 && v.local.z > st[2u + 2u * u32(v.exit)].x) { light *= mix(1.05, 0.55, scene.night); }
  if (glow) { light = 1.0; }
  return vec4f(c * light, a);
}
@fragment fn fs(v: F) -> @location(0) vec4f { let c = paint(v); return vec4f(c.rgb * c.a, c.a); }
/** From the street the ground covers the ways down. A point below an opening takes its depth from the opening, so that it shows through the ground but
 * not through what stands in front; a little of its own depth keeps the stairwell in order. */
struct D { @location(0) col: vec4f, @builtin(frag_depth) depth: f32 }
@fragment fn fsDown(v: F) -> D {
  let c = paint(v); var depth = v.pos.z;
  if (v.exit >= 0.0) {
    let ix = u32(v.exit); let seg = st[1u + 2u * ix]; let info = st[2u + 2u * ix]; let at = eye();
    let topZ = info.x;
    if (v.local.z < topZ && at.z > topZ) {
      let q = v.rel * ((topZ - at.z) / v.rel.z); let o = st[0]; let d = at.xy + q.xy - o.xy;
      let ab = seg.zw - seg.xy; let l2 = max(dot(ab, ab), 1e-4);
      let t = clamp(dot(d - seg.xy, ab) / l2, 0.0, 1.0);
      if (length(d - (seg.xy + ab * t)) > info.y) { discard; }
      let clip = view.vp * vec4f(q, 1.0); let top = clip.z / clip.w;
      depth = top * (1.001 + 0.001 * clamp(v.pos.z / top, 0.0, 1.0));
    }
  }
  return D(vec4f(c.rgb, 1.0), depth);
}
`;

const CARS = COMMON + /* wgsl */`
struct CarInst { at: vec4f, shape: vec4f, extra: vec4f }
@group(0) @binding(5) var<storage, read> shapes: array<vec4f>;
@group(0) @binding(6) var<storage, read> cars: array<CarInst>;
struct F { @builtin(position) pos: vec4f, @location(0) col: vec3f }
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> F {
  let car = cars[ii];
  if (vi >= u32(car.shape.y)) { return F(vec4f(0.0, 0.0, -1.0, 1.0), vec3f(0.0)); }
  let b = (u32(car.shape.x) + vi) * 3u; let p0 = shapes[b]; let n = shapes[b + 1u]; let c = shapes[b + 2u];
  let tag = u32(p0.w + 0.5);
  var px = p0.x;
  if (tag == 1u) { px += car.shape.z; }
  else if (tag == 2u) { px -= car.shape.z; }
  else if (tag == 3u) { px += car.shape.w; }
  else if (tag == 4u) { px -= car.shape.w; }
  let cp = cos(car.extra.y); let sp = sin(car.extra.y);
  let rx = cp * px - sp * p0.z; let rz = sp * px + cp * p0.z;
  let cy = cos(car.at.w); let sy = sin(car.at.w);
  let w = vec3f(car.at.x + cy * rx - sy * p0.y, car.at.y + sy * rx + cy * p0.y, car.at.z + rz);
  let nxp = cp * n.x - sp * n.z; let nzp = sp * n.x + cp * n.z;
  let light = 0.62 + 0.28 * max(nzp, 0.0) + 0.14 * max(-nzp, 0.0) + 0.1 * abs(sy * nxp + cy * n.y);
  let srgb = pow(clamp(c.rgb, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2));
  return F(view.vp * vec4f(w - eye(), 1.0), mix(srgb * light, srgb * (1.0 + 0.2 * c.a), min(c.a, 1.0)));
}
@fragment fn fs(v: F) -> @location(0) vec4f { return vec4f(v.col, 1.0); }
`;

const TUNNEL = COMMON + /* wgsl */`
struct TIn { @location(0) pos: vec3f, @location(1) nor: vec3f, @location(2) col: vec4f }
struct TF { @builtin(position) pos: vec4f, @location(0) col: vec3f }
@vertex fn vs(v: TIn) -> TF {
  let rel = v.pos - eye();
  let d = length(rel);
  let fog = smoothstep(35.0, 240.0, d);
  let light = 0.50 + 0.28 * max(v.nor.z, 0.0) + 0.16 * max(-v.nor.z, 0.0) + 0.10 * abs(v.nor.x);
  let srgb = pow(clamp(v.col.rgb, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2));
  let lit = mix(srgb * light, srgb * 1.15, v.col.a);
  let far = mix(vec3f(0.04, 0.045, 0.055), srgb * 0.45, v.col.a * 0.65);
  return TF(view.vp * vec4f(rel, 1.0), mix(lit, far, fog));
}
@fragment fn fs(v: TF) -> @location(0) vec4f { return vec4f(v.col, 1.0); }
`;

/** The sign atlas: one row of 1024 x 96 per sign. */
function atlas(signs: Sign[], site: Site, colours: Record<string, string>, style = styleFor('NS', site.style)): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(1, signs.length) * 96; const g = c.getContext('2d')!;
  const font = (px: number) => { g.font = `700 ${px}px 'Hanken Grotesk', Arial, sans-serif`; };
  const bg = style.sign.bg, fg = style.sign.fg, accent = style.sign.accent, exitBg = style.sign.exit, exitInk = style.sign.exitInk;
  const chip = (x: number, y: number, text: string, col: string, ink = '#fff', h = 50) => { font(h * .66); const w = g.measureText(text).width + h * .6; g.fillStyle = col; g.beginPath(); g.roundRect(x, y - h / 2, w, h, h / 4); g.fill(); g.fillStyle = ink; g.fillText(text, x + h * .3, y + 2); return x + w + 10; };
  const words = (x: number, y: number, text: string, px: number, max: number, col = '#f4f2ec') => { do font(px--); while (g.measureText(text).width > max && px > 16); g.fillStyle = col; g.fillText(text, x, y); return x + g.measureText(text).width + 24; };
  g.textBaseline = 'middle';
  signs.forEach((s, i) => {
    const y = i * 96, mid = y + 48; g.save(); g.beginPath(); g.rect(0, y, 1024, 96); g.clip();
    g.fillStyle = bg; g.fillRect(0, y, 1024, 96);
    if (s.kind === 'exit') {
      g.fillStyle = exitBg; g.fillRect(0, y, 1024, 96); let x = words(24, mid, 'MRT', 40, 120, accent); x = words(x, mid, site.name, 58, 420);
      for (const [code, line] of site.codes) x = chip(x, mid, code, colours[line]!);
      chip(920, mid, s.text[0]!, accent, exitInk, 76);
    } else if (s.kind === 'name') {
      // the band over the screen doors: Chinese, Tamil, then the name with this line's code
      const code = site.codes.find((q) => q[1] === s.text[0])!; let x = words(30, mid, site.names[0], 46, 200); x = words(x + 60, mid, site.names[1], 36, 250);
      x = words(x + 60, mid, site.name, 58, 300, fg); chip(x - 8, mid, code[0], colours[code[1]]!);
      g.fillStyle = colours[s.text[0]!]!; g.fillRect(0, y + 88, 1024, 8);
    } else if (s.kind === 'way') {
      const [letter, line, text] = s.text as [string, string, string]; let x = 24;
      if (line === 'exit') { x = words(x, mid, 'Exit', 46, 200, fg); x = chip(x, mid, letter, accent, exitInk, 68) + 14; }
      else if (colours[line]) { x = chip(x, mid, line, colours[line]!, '#fff', 60); x = chip(x, mid, letter, fg, bg, 60) + 14; }
      words(x, mid, text, 52, 1000 - x, /Exit/.test(text) ? accent : fg);
    } else {
      // a wall of small ships in blue, after the station's artwork of children's drawings
      g.fillStyle = accent; g.fillRect(0, y, 1024, 96); let seed = 7; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, tones = ['#f2c14e', '#e4572e', '#f4f2ec', '#76b041', '#e98ab0', '#8fd3e8'];
      for (let x = 14; x < 1010; x += 34) for (const row of [30, 70]) {
        const px = x + rnd() * 8 - 4 + (row > 50 ? 16 : 0), py = y + row + rnd() * 10 - 5;
        g.fillStyle = tones[rnd() * 6 | 0]!; g.beginPath(); g.moveTo(px - 13, py); g.lineTo(px + 13, py); g.lineTo(px + 8, py + 9); g.lineTo(px - 9, py + 9); g.fill();
        g.fillStyle = tones[rnd() * 6 | 0]!; g.beginPath(); g.moveTo(px, py - 17); g.lineTo(px + 11, py - 3); g.lineTo(px, py - 3); g.fill(); g.fillRect(px - 1, py - 18, 2, 18);
      }
    }
    g.restore();
  });
  return c;
}

/** What the station takes from the rail layer: car shapes, underground cars this frame, and bored tunnel geometry. */
export interface Fleet { shapesBuf: GPUBuffer; maxVerts: number; cars(): { data: Float32Array; count: number }; tunnels?(ex: number, ey: number): { buf: GPUBuffer; verts: number } | null; inTunnel?(): boolean }

export class Interior implements Layer {
  readonly plan: Plan;
  dark = false;
  private r: Renderer; private fleet: Fleet; private solid: GPUBuffer; private glass: GPUBuffer; private st: GPUBuffer; private carBuf: GPUBuffer; private tex: GPUTexture;
  private counts: [number, number]; private street: [number, number][]; private cars = 0; private carData = new Float32Array(48 * 12);
  private tunnel: { buf: GPUBuffer; verts: number } | null = null;
  private reach: [number, number];
  private bind!: GPUBindGroup; private signBind!: GPUBindGroup; private carBind!: GPUBindGroup;
  private pipes?: Record<'quick' | 'smooth', { solid: GPURenderPipeline; glass: GPURenderPipeline; down: GPURenderPipeline; cars: GPURenderPipeline; tunnel: GPURenderPipeline }>;

  constructor(r: Renderer, site: Site, points: readonly (readonly [string, number, number, ...unknown[]])[], ground: (x: number, y: number) => number, colours: Record<string, string>, fleet: Fleet, wake: () => void) {
    this.r = r; this.fleet = fleet; this.plan = new Plan(site, points, ground);
    const { device } = r, U = GPUBufferUsage, built = build(this.plan);
    const buffer = (label: string, data: Float32Array, usage: number) => { const b = device.createBuffer({ label, size: Math.max(64, data.byteLength), usage: usage | U.COPY_DST }); device.queue.writeBuffer(b, 0, data as Float32Array<ArrayBuffer>); return b; };
    this.solid = buffer('station', new Float32Array(built.solid), U.VERTEX); this.glass = buffer('station glass', new Float32Array(built.glass), U.VERTEX);
    this.counts = [built.solid.length / STRIDE, built.glass.length / STRIDE]; this.street = built.street;
    { let vu = 30, vv = 14; for (const t of site.tracks) { for (const p of t.path ?? []) { vu = Math.max(vu, Math.abs(p[0])); vv = Math.max(vv, Math.abs(p[1])); } } this.reach = [Math.min(140, vu + 18), vv + 8]; }
    const nEx = this.plan.exits.length, table = new Float32Array((1 + 2 * nEx) * 4);
    table.set([...site.origin, Math.cos(site.bearing), Math.sin(site.bearing)]);
    this.plan.exits.forEach((e, i) => {
      const [fx, fy] = toWorld(site, e.footUV[0], e.footUV[1]), [hx, hy] = toWorld(site, e.headUV[0], e.headUV[1]);
      table.set([fx - site.origin[0], fy - site.origin[1], hx - site.origin[0], hy - site.origin[1]], (1 + 2 * i) * 4);
      table.set([e.g + .25, 2.3, 0, 0], (2 + 2 * i) * 4);
    });
    this.st = buffer('station frame', table, U.STORAGE);
    this.carBuf = device.createBuffer({ label: 'station cars', size: this.carData.byteLength, usage: U.STORAGE | U.COPY_DST });
    const sheet = atlas(built.signs, site, colours, styleFor(site.codes[0]?.[1] ?? 'NS', site.style));
    this.tex = device.createTexture({ size: [sheet.width, sheet.height], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    device.queue.copyExternalImageToTexture({ source: sheet }, { texture: this.tex }, [sheet.width, sheet.height]);

    const both = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
    const layout = r.layerLayout([{ type: 'read-only-storage' }], both), carLayout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }, { type: 'read-only-storage' }], both);
    const texLayout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} }, { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} }] });
    this.bind = r.layerBind(layout, [this.st]); this.carBind = r.layerBind(carLayout, [this.st, fleet.shapesBuf, this.carBuf]);
    this.signBind = device.createBindGroup({ layout: texLayout, entries: [{ binding: 0, resource: this.tex.createView() }, { binding: 1, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear', maxAnisotropy: 1 }) }] });
    const module = device.createShaderModule({ code: SHADER }), carModule = device.createShaderModule({ code: CARS }), tunnelModule = device.createShaderModule({ code: TUNNEL });
    const attr: GPUVertexBufferLayout = { arrayStride: STRIDE * 4, attributes: (['float32x3', 'float32x3', 'float32x4', 'float32x2', 'float32'] as const).map((format, i) => ({ shaderLocation: i, offset: [0, 12, 24, 40, 48][i]!, format })) };
    const tunnelAttr: GPUVertexBufferLayout = { arrayStride: 40, stepMode: 'vertex', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x4' }] };
    const own = device.createPipelineLayout({ bindGroupLayouts: [layout, texLayout] }), blend: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
    const make = (count: number, fs: string, clear = false) => device.createRenderPipelineAsync({ layout: own, vertex: { module, entryPoint: 'vs', buffers: [attr] },
      fragment: { module, entryPoint: fs, targets: [{ format: r.fmt, ...(clear ? { blend: { color: blend, alpha: blend } } : {}) }] }, primitive: { cullMode: 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: !clear, depthCompare: 'greater-equal' } });
    const car = (count: number) => device.createRenderPipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [carLayout] }), vertex: { module: carModule, entryPoint: 'vs' }, fragment: { module: carModule, entryPoint: 'fs', targets: [{ format: r.fmt }] }, primitive: { cullMode: 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater-equal' } });
    const tunnel = (count: number) => device.createRenderPipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module: tunnelModule, entryPoint: 'vs', buffers: [tunnelAttr] }, fragment: { module: tunnelModule, entryPoint: 'fs', targets: [{ format: r.fmt }] }, primitive: { cullMode: 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater-equal' } });
    const set = async (count: number) => ({ solid: await make(count, 'fs'), glass: await make(count, 'fs', true), down: await make(count, 'fsDown'), cars: await car(count), tunnel: await tunnel(count) });
    void Promise.all([set(1), set(SAMPLES)]).then(([quick, smooth]) => { this.pipes = { quick, smooth }; wake(); }).catch(console.error);
  }

  get ready(): boolean { return !!this.pipes; }
  /** Is the view from inside: over the station's own floor or stairs, not out at a street landing? */
  holds(cam: Camera): boolean {
    if (!this.pipes || !cam.walk) return false;
    const [u, v] = toLocal(this.plan.site, cam.eye[0], cam.eye[1]), z = cam.eye[2] - 1.7, s = this.plan.at(u, v, z);
    if (Number.isNaN(s.z)) return false;
    // a street landing or the top few metres of a way out is still the street
    for (const e of this.plan.exits) {
      const proj = (u - e.headUV[0]) * e.dir[0] + (v - e.headUV[1]) * e.dir[1], lat = Math.abs((u - e.headUV[0]) * -e.dir[1] + (v - e.headUV[1]) * e.dir[0]);
      if (lat < 2.7 && proj > -1.5 && Math.abs(z - e.g) < .6) return false;
    }
    const g = Math.min(...this.plan.exits.map((e) => e.g));
    return z < g + .25 || !!s.ramp || this.plan.site.levels.some((l) => Math.abs(z - l.z) < .8);
  }

  /** Which side(s) of a train at (x, y, z, yaw) have a platform: [left (+y), right (-y)] in the train's frame. */
  doorSides(x: number, y: number, z: number, yaw: number): [boolean, boolean] | null {
    return this.plan.doorSides(x, y, z, yaw);
  }

  /** Gather the trains and bored tunnels that are at the station or near the viewer. */
  prepare(cam: Camera) {
    const { data, count } = this.fleet.cars(), [ex, ey] = cam.eye as [number, number, number]; let n = 0;
    for (let i = 0; i < count && n < 48; i++) {
      const cx = data[i * 12]!, cy = data[i * 12 + 1]!;
      const [u, v] = toLocal(this.plan.site, cx, cy);
      if ((Math.abs(u) > this.reach[0] || Math.abs(v) > this.reach[1]) && Math.hypot(cx - ex, cy - ey) > 200) continue;
      this.carData.set(data.subarray(i * 12, i * 12 + 12), n++ * 12);
    }
    this.cars = n; if (n) this.r.device.queue.writeBuffer(this.carBuf, 0, this.carData, 0, n * 12);
    this.tunnel = this.fleet.tunnels?.(ex, ey) ?? null;
    this.dark = !!this.fleet.inTunnel?.();
  }
  /** Everything, for the view from inside. */
  draw(p: GPURenderPassEncoder, way: Way) {
    const q = this.pipes?.[way === 'quick' ? 'quick' : 'smooth']; if (!q) return;
    p.setBindGroup(0, this.bind);
    if (this.tunnel && this.tunnel.verts > 0) {
      p.setPipeline(q.tunnel); p.setVertexBuffer(0, this.tunnel.buf); p.draw(this.tunnel.verts, 1, 0, 0);
    }
    p.setBindGroup(1, this.signBind); p.setVertexBuffer(0, this.solid); p.setPipeline(q.solid); p.draw(this.counts[0]);
    if (this.cars) { p.setBindGroup(0, this.carBind); p.setPipeline(q.cars); p.draw(this.fleet.maxVerts, this.cars); }
    p.setBindGroup(0, this.bind); p.setBindGroup(1, this.signBind); p.setVertexBuffer(0, this.glass); p.setPipeline(q.glass); p.draw(this.counts[1]);
  }
  /** Only the ways down, among the city. */
  drawStreet(p: GPURenderPassEncoder, way: Way) {
    const q = this.pipes?.[way === 'quick' ? 'quick' : 'smooth']; if (!q) return;
    p.setBindGroup(0, this.bind); p.setBindGroup(1, this.signBind); p.setVertexBuffer(0, this.solid); p.setPipeline(q.down);
    for (const [a, b] of this.street) p.draw(b - a, 1, a);
  }

  destroy() { for (const b of [this.solid, this.glass, this.st, this.carBuf]) b.destroy(); this.tex.destroy(); }
}
