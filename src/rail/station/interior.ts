/** Drawing a station from inside, and its ways down from the street. Lit by its own lamps, not the sun. Loaded only near a station. */
import type { Camera } from '../../view/camera.ts';
import { DEPTH, SAMPLES, type Layer, type Renderer, type Way } from '../../engine/renderer.ts';
import { DRAWN } from '../../engine/shaders.ts';
import type { Built } from './build.ts';
import { STRIDE, type Sign } from './parts.ts';
import type { Plan } from './plan.ts';
import { Space } from './space.ts';
import type { Station } from './site.ts';

const COMMON = DRAWN + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(4) var<storage, read> st: array<vec4f>;   // the origin; then two for each way down: its head and uphill direction; its length, half width and opening height
fn eye() -> vec3f { return view.camFrac.xyz + vec3f(view.camFloor.xy, 0.0); }
`;

const SHADER = COMMON + /* wgsl */`
@group(1) @binding(0) var atlas: texture_2d<f32>;
@group(1) @binding(1) var soft: sampler;
struct V { @location(0) p: vec3f, @location(1) n: vec3f, @location(2) col: vec4f, @location(3) uv: vec2f, @location(4) exit: f32 }
struct F { @builtin(position) pos: vec4f, @location(0) col: vec4f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) rel: vec3f, @location(4) local: vec3f, @location(5) @interpolate(flat) exit: f32 }
@vertex fn vs(v: V) -> F {
  let w = vec3f(st[0].xy + v.p.xy, v.p.z);
  let rel = w - eye();
  return F(view.vp * vec4f(rel, 1.0), v.col, v.n, v.uv, rel, v.p, v.exit);
}
fn rand(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(12.99, 78.23))) * 43758.55); }
/** 1 on a joint of a grid of the given size. */
fn joint(q: vec2f, size: vec2f, w: f32) -> f32 { let f = fract(q / size) * size; return select(0.0, 1.0, f.x < w || f.y < w); }
/** How much lighter or darker a patterned surface is at a spot: granite, terrazzo, tile, mosaic, perforated, slats, brushed steel, timber, tactile dots. */
fn surface(kind: i32, q: vec2f, near: f32) -> f32 {
  switch kind {
    case 0: { return (rand(floor(q * 14.0)) - 0.5) * 0.18 * near - 0.12 * joint(q, vec2f(0.9), 0.008) * near; }
    case 1: { return (step(0.86, rand(floor(q * 26.0))) * 0.12 - 0.02) * near - 0.14 * joint(q, vec2f(2.4), 0.008) * near; }
    case 2: { return (rand(floor(q / 0.3)) - 0.5) * 0.05 - 0.2 * joint(q, vec2f(0.3), 0.008) * near; }
    case 3: { return (rand(floor(q / 0.08)) - 0.5) * 0.4 * near - 0.12 * joint(q, vec2f(0.08), 0.008) * near; }
    case 4: { return -0.3 * near * step(length(fract(q / 0.09) - 0.5), 0.22) - 0.1 * joint(q, vec2f(1.2, 0.6), 0.01) * near; }
    case 5: { return mix(-0.08, select(0.04, -0.35, fract(q.y / 0.16 + q.x * 0.0) < 0.25), near); }
    case 6: { return (rand(floor(vec2f(q.x * 3.0, q.y * 220.0))) - 0.5) * 0.09 * near; }
    case 7: { let p = floor(q.x / 0.14); return (rand(vec2f(p, 3.0)) - 0.5) * 0.2 + (rand(floor(vec2f(q.x * 90.0, q.y * 4.0))) - 0.5) * 0.12 * near - 0.2 * joint(q, vec2f(0.14, 40.0), 0.006) * near; }
    default: { return 0.35 * near * step(length(fract(q / 0.06) - 0.5), 0.3); }
  }
}
fn paint(v: F) -> vec4f {
  let size = vec2f(textureDimensions(atlas));
  let t = textureSample(atlas, soft, v.uv * vec2f(1.0, 96.0 / size.y));
  var c = v.col.rgb; var a = min(v.col.a, 1.0); var glow = v.col.a > 1.5 && v.col.a < 2.5;
  if (v.uv.x >= 0.0) { c = t.rgb; }
  if (v.col.a > 2.5) {
    // metres across the surface, whichever way it faces; fine detail fades out before it can shimmer
    let flat_ = abs(v.n.z) > 0.5;
    let q = select(vec2f(v.local.x * v.n.y - v.local.y * v.n.x, v.local.z), v.local.xy, flat_);
    c *= 1.0 + surface(i32(v.col.a - 2.5), q, clamp(1.0 - length(v.rel) / 22.0, 0.0, 1.0));
  }
  var light = 0.7 + 0.24 * max(v.n.z, 0.0) - 0.08 * max(-v.n.z, 0.0) + 0.1 * abs(v.n.x);
  // out in the open the sky lights it, and night dims it
  if (v.exit >= 0.0 && v.local.z > st[u32(v.exit) * 2u + 2u].z) { light *= mix(1.05, 0.55, scene.night); }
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
    let a = st[u32(v.exit) * 2u + 1u]; let e = st[u32(v.exit) * 2u + 2u]; let at = eye();
    if (v.local.z < e.z && at.z > e.z) {
      let q = v.rel * ((e.z - at.z) / v.rel.z); let d = at.xy + q.xy - st[0].xy - a.xy;
      let u = dot(d, a.zw); let across = d.y * a.z - d.x * a.w;
      if (u < -e.x || u > 2.0 || abs(across) > e.y + 0.3) { discard; }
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
  let b = (u32(car.shape.x) + vi) * 3u; let p = shapes[b]; let n = shapes[b + 1u]; let c = shapes[b + 2u];
  let cy = cos(car.at.w); let sy = sin(car.at.w);
  let w = vec3f(car.at.x + cy * p.x - sy * p.y, car.at.y + sy * p.x + cy * p.y, car.at.z + p.z);
  let light = 0.66 + 0.3 * max(n.z, 0.0) + 0.1 * abs(sy * n.x + cy * n.y);
  let srgb = pow(clamp(c.rgb, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2));
  return F(view.vp * vec4f(w - eye(), 1.0), mix(srgb * light, srgb, c.a));
}
@fragment fn fs(v: F) -> @location(0) vec4f { return vec4f(v.col, 1.0); }
`;

/** The sign atlas: one row of 1024 x 96 per sign. */
function atlas(signs: Sign[], station: Station): HTMLCanvasElement {
  const colours = station.colours, c = document.createElement('canvas'); c.width = 1024; c.height = Math.min(8192, Math.max(1, signs.length) * 96); const g = c.getContext('2d')!;
  const font = (px: number) => { g.font = `700 ${px}px 'Hanken Grotesk', Arial, sans-serif`; };
  const chip = (x: number, y: number, text: string, col: string, ink = '#fff', h = 50) => { font(h * .66); const w = g.measureText(text).width + h * .6; g.fillStyle = col; g.beginPath(); g.roundRect(x, y - h / 2, w, h, h / 4); g.fill(); g.fillStyle = ink; g.fillText(text, x + h * .3, y + 2); return x + w + 10; };
  const words = (x: number, y: number, text: string, px: number, max: number, col = '#f4f2ec') => { do font(px--); while (g.measureText(text).width > max && px > 16); g.fillStyle = col; g.fillText(text, x, y); return x + g.measureText(text).width + 24; };
  g.textBaseline = 'middle';
  signs.forEach((s, i) => {
    const y = i * 96, mid = y + 48; g.save(); g.beginPath(); g.rect(0, y, 1024, 96); g.clip();
    g.fillStyle = '#1b2436'; g.fillRect(0, y, 1024, 96);
    if (s.kind === 'exit') {
      g.fillStyle = '#1d4a70'; g.fillRect(0, y, 1024, 96); let x = words(24, mid, 'MRT', 40, 120, '#e8b34a'); x = words(x, mid, s.text[1] || station.name, 58, s.text[1] ? 640 : 420);
      for (const [code, line] of station.codes) if (x < 800) x = chip(x, mid, code, colours[line]!);
      chip(s.text[0]!.length > 2 ? 870 : 920, mid, s.text[0]!, '#f7c51e', '#14171c', 76);
    } else if (s.kind === 'name') {
      // the band over the screen doors: Chinese, Tamil, then the name with this line's code
      const code = station.codes.find((q) => q[1] === s.text[0]) ?? [s.text[0]!, s.text[0]!]; let x = 30;
      if (station.names[0]) x = words(x, mid, station.names[0], 46, 200) + 60;
      if (station.names[1]) x = words(x, mid, station.names[1], 36, 250) + 60;
      x = words(x, mid, station.name, 58, 300); chip(x - 8, mid, code[0], colours[code[1]]!);
      g.fillStyle = colours[s.text[0]!]!; g.fillRect(0, y + 88, 1024, 8);
    } else if (s.kind === 'way') {
      const [letter, line, text] = s.text as [string, string, string]; let x = 24;
      if (line === 'exit') { x = words(x, mid, 'Exit', 46, 200); x = chip(x, mid, letter, '#f7c51e', '#14171c', 68) + 14; }
      else if (colours[line]) { x = chip(x, mid, line, colours[line]!, '#fff', 60); x = chip(x, mid, letter, '#f4f2ec', '#14171c', 60) + 14; }
      words(x, mid, text, 52, 1000 - x, /Exit/.test(text) ? '#f7c51e' : '#f4f2ec');
    } else if (s.kind === 'shop') {
      g.fillStyle = '#2b2a28'; g.fillRect(0, y, 1024, 96); g.textAlign = 'center'; words(512, mid, s.text[0]!, 60, 900, '#f3dcae'); g.textAlign = 'left';
    } else {
      // an artwork in our own stand-in: small ships in blue where the facts speak of ships, else bands in the lines' colours
      let seed = 7; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, ships = /ship|boat/.test(s.text[0]!);
      const tones = ships ? ['#f2c14e', '#e4572e', '#f4f2ec', '#76b041', '#e98ab0', '#8fd3e8'] : [...new Set(station.codes.map((q) => colours[q[1]]!)), '#f4f2ec', '#2c3440'];
      g.fillStyle = ships ? '#3669ae' : '#d8d6cf'; g.fillRect(0, y, 1024, 96);
      if (ships) for (let x = 14; x < 1010; x += 34) for (const row of [30, 70]) {
        const px = x + rnd() * 8 - 4 + (row > 50 ? 16 : 0), py = y + row + rnd() * 10 - 5;
        g.fillStyle = tones[rnd() * 6 | 0]!; g.beginPath(); g.moveTo(px - 13, py); g.lineTo(px + 13, py); g.lineTo(px + 8, py + 9); g.lineTo(px - 9, py + 9); g.fill();
        g.fillStyle = tones[rnd() * 6 | 0]!; g.beginPath(); g.moveTo(px, py - 17); g.lineTo(px + 11, py - 3); g.lineTo(px, py - 3); g.fill(); g.fillRect(px - 1, py - 18, 2, 18);
      } else for (let x = 0; x < 1024; x += 20 + rnd() * 40) { g.fillStyle = tones[rnd() * tones.length | 0]!; g.fillRect(x, y + rnd() * 60, 8 + rnd() * 30, 30 + rnd() * 60); }
    }
    g.restore();
  });
  return c;
}

/** What the station takes from the rail layer: the car shapes, and the cars underground this frame. */
export interface Fleet { shapesBuf: GPUBuffer; maxVerts: number; cars(): { data: Float32Array; count: number } }

export class Interior implements Layer {
  readonly plan: Space;
  private r: Renderer; private fleet: Fleet; private solid: GPUBuffer; private glass: GPUBuffer; private st: GPUBuffer; private carBuf: GPUBuffer; private tex: GPUTexture;
  private counts: [number, number]; private street: [number, number][]; private cars = 0; private carData = new Float32Array(48 * 12);
  private bind!: GPUBindGroup; private signBind!: GPUBindGroup; private carBind!: GPUBindGroup;
  private pipes?: Record<'quick' | 'smooth', { solid: GPURenderPipeline; glass: GPURenderPipeline; down: GPURenderPipeline; cars: GPURenderPipeline }>;
  /** Triangles in all. */
  readonly triangles: number;

  constructor(r: Renderer, built: Built & { plan: Plan }, fleet: Fleet, wake: () => void) {
    this.r = r; this.fleet = fleet; this.plan = new Space(built.plan);
    const { device } = r, U = GPUBufferUsage, station = built.plan.station;
    const buffer = (label: string, data: Float32Array, usage: number) => { const b = device.createBuffer({ label, size: Math.max(64, data.byteLength), usage: usage | U.COPY_DST }); device.queue.writeBuffer(b, 0, data as Float32Array<ArrayBuffer>); return b; };
    this.solid = buffer('station', built.solid, U.VERTEX); this.glass = buffer('station glass', built.glass, U.VERTEX);
    this.counts = [built.solid.length / STRIDE, built.glass.length / STRIDE]; this.street = built.street; this.triangles = (this.counts[0] + this.counts[1]) / 3;
    const table = new Float32Array((1 + 2 * built.plan.ways.length) * 4); table.set(station.origin);
    built.plan.ways.forEach((e, i) => { table.set([...e.head, ...e.d], (i * 2 + 1) * 4); table.set([Math.hypot(e.head[0] - e.foot[0], e.head[1] - e.foot[1]), 2, e.g + .25], (i * 2 + 2) * 4); });
    this.st = buffer('station frame', table, U.STORAGE);
    this.carBuf = device.createBuffer({ label: 'station cars', size: this.carData.byteLength, usage: U.STORAGE | U.COPY_DST });
    const sheet = atlas(built.signs, station);
    this.tex = device.createTexture({ size: [sheet.width, sheet.height], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    device.queue.copyExternalImageToTexture({ source: sheet }, { texture: this.tex }, [sheet.width, sheet.height]);

    const both = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
    const layout = r.layerLayout([{ type: 'read-only-storage' }], both), carLayout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }, { type: 'read-only-storage' }], both);
    const texLayout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} }, { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} }] });
    this.bind = r.layerBind(layout, [this.st]); this.carBind = r.layerBind(carLayout, [this.st, fleet.shapesBuf, this.carBuf]);
    this.signBind = device.createBindGroup({ layout: texLayout, entries: [{ binding: 0, resource: this.tex.createView() }, { binding: 1, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear', maxAnisotropy: 1 }) }] });
    const module = device.createShaderModule({ code: SHADER }), carModule = device.createShaderModule({ code: CARS });
    const attr: GPUVertexBufferLayout = { arrayStride: STRIDE * 4, attributes: (['float32x3', 'float32x3', 'float32x4', 'float32x2', 'float32'] as const).map((format, i) => ({ shaderLocation: i, offset: [0, 12, 24, 40, 48][i]!, format })) };
    const own = device.createPipelineLayout({ bindGroupLayouts: [layout, texLayout] }), blend: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
    const make = (count: number, fs: string, clear = false) => device.createRenderPipelineAsync({ layout: own, vertex: { module, entryPoint: 'vs', buffers: [attr] },
      fragment: { module, entryPoint: fs, targets: [{ format: r.fmt, ...(clear ? { blend: { color: blend, alpha: blend } } : {}) }] }, primitive: { cullMode: 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: !clear, depthCompare: 'greater-equal' } });
    const car = (count: number) => device.createRenderPipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [carLayout] }), vertex: { module: carModule, entryPoint: 'vs' }, fragment: { module: carModule, entryPoint: 'fs', targets: [{ format: r.fmt }] }, primitive: { cullMode: 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater-equal' } });
    const set = async (count: number) => ({ solid: await make(count, 'fs'), glass: await make(count, 'fs', true), down: await make(count, 'fsDown'), cars: await car(count) });
    void Promise.all([set(1), set(SAMPLES)]).then(([quick, smooth]) => { this.pipes = { quick, smooth }; wake(); }).catch(console.error);
  }

  get ready(): boolean { return !!this.pipes; }
  get name(): string { return this.plan.plan.station.name; }
  get origin(): [number, number] { return this.plan.plan.station.origin; }
  /** Is the view from inside: below the street, over the station's floor or stairs? */
  holds(cam: Camera): boolean {
    if (!this.pipes || !cam.walk) return false;
    const s = this.plan.at(cam.eye[0] - this.plan.ox, cam.eye[1] - this.plan.oy, cam.eye[2] - 1.7);
    const g = s.ramp && s.ramp.exit >= 0 ? s.ramp.z1 : Math.min(...this.plan.plan.ways.map((e) => e.g));
    return !Number.isNaN(s.z) && cam.eye[2] < g + .25;
  }

  /** Gather the trains that are at the station. */
  prepare() {
    const { data, count } = this.fleet.cars(), [x, y] = this.origin; let n = 0;
    for (let i = 0; i < count && n < 48; i++) {
      if (Math.hypot(data[i * 12]! - x, data[i * 12 + 1]! - y) > 180) continue;
      this.carData.set(data.subarray(i * 12, i * 12 + 12), n++ * 12);
    }
    this.cars = n; if (n) this.r.device.queue.writeBuffer(this.carBuf, 0, this.carData, 0, n * 12);
  }
  /** Everything, for the view from inside. */
  draw(p: GPURenderPassEncoder, way: Way) {
    const q = this.pipes?.[way === 'quick' ? 'quick' : 'smooth']; if (!q) return;
    p.setBindGroup(0, this.bind); p.setBindGroup(1, this.signBind); p.setVertexBuffer(0, this.solid); p.setPipeline(q.solid); p.draw(this.counts[0]);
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
