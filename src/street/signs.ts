import type { Camera } from '../view/camera.ts';
import { DEPTH, SAMPLES, type Layer, type Renderer, type Way } from '../engine/renderer.ts';
import { SIMPLE } from '../engine/simple.ts';
import { SIGN_SPEC } from '../decor/street.ts';

/** Middle of the lower edge, heading of the traffic, width, how far to the posts on the left and right (0: hangs from a roof), exit number, places, metres to go. */
export type Sign = [x: number, y: number, z: number, heading: number, wide: number, left: number, right: number, exit: string, places: string[], ahead: number];

/** How many signs have their faces painted at once: the nearest ones, so that a thousand signs take no more memory than these. */
const SLOTS = 40;
const TALL = SIGN_SPEC.tall, FAR = SIGN_SPEC.far, W = SIGN_SPEC.width, H = SIGN_SPEC.height, LEVELS = SIGN_SPEC.levels;

const SHADER = SIMPLE + /* wgsl */`
@group(1) @binding(0) var faces: texture_2d_array<f32>;
@group(1) @binding(1) var soft: sampler;
@group(1) @binding(2) var<uniform> slots: array<vec4i, ${SLOTS / 4}>;      // which sign each layer holds
struct S { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) face: i32, @location(2) rel: vec3f, @location(3) @interpolate(flat) shade: f32 }
@vertex fn vs(@location(0) p: vec3f, @location(1) t: vec4f) -> S {
  var face = i32(t.z); if (face >= 0) { var at = -2; for (var i = 0; i < ${SLOTS}; i++) { if (slots[i / 4][i % 4] == face) { at = i; } } face = at; }
  let rel = vec3f(p.xy - view.camFloor.xy, p.z) - view.camFrac.xyz; return S(view.vp * vec4f(rel, 1.0), t.xy, face, rel, t.w);
}
/** Signs are lit by themselves, as in the tunnels; posts and backs are plain grey. */
@fragment fn fsSign(v: S) -> @location(0) vec4f {
  let c = textureSample(faces, soft, v.uv, max(v.face, 0)).rgb; let grey = vec3f(0.16, 0.17, 0.18) * v.shade * mix(1.0, 0.35, scene.night);
  let blank = vec3f(0.0, 0.14, 0.05) * mix(1.15, 0.8, scene.night);                                       // a sign too far off to be painted yet
  return finish(select(select(pow(c, vec3f(2.2)) * mix(1.15, 0.8, scene.night), grey, v.face == -1), blank, v.face == -2), v.rel);
}
`;

/** What the sign says, painted as Singapore's green expressway signs are: exit number, places, and an arrow or the distance. */
export function paint(s: Sign): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, [, , , , , , , exit, places, ahead] = s, font = (px: number) => { g.font = `700 ${px}px 'Hanken Grotesk', sans-serif`; };
  g.fillStyle = SIGN_SPEC.board; g.fillRect(0, 0, W, H); g.strokeStyle = SIGN_SPEC.ink; g.lineWidth = 5; g.beginPath(); g.roundRect(7, 7, W - 14, H - 14, 12); g.stroke(); g.fillStyle = SIGN_SPEC.ink; g.textBaseline = 'middle';
  if (ahead < 0) {                                                          // before a junction: an arrow and a name to each line, on a board half as tall as it is wide
    g.fillRect(0, 0, 0, 0); const rows = places.slice(0, 3), k = H / (W / 2), step = W / 2 / (rows.length + .25); g.save(); g.scale(1, k); g.textAlign = 'left';
    rows.forEach((t, i) => {
      const y = step * (i + .62); g.save(); g.translate(78, y); g.rotate(t[0] === '<' ? -Math.PI / 2 : t[0] === '>' ? Math.PI / 2 : 0); g.beginPath(); for (const [a, b] of [[0, -44], [32, -8], [11, -8], [11, 42], [-11, 42], [-11, -8], [-32, -8]] as const) g.lineTo(a, b); g.fill(); g.restore();
      let px = rows.length > 2 ? 72 : 84; font(px); while (g.measureText(t.slice(2)).width > W - 170 && px > 30) font(--px); g.fillText(t.slice(2), 138, y + 3);
    }); g.restore(); return c;
  }
  let x = 28;
  if (exit) { g.beginPath(); g.roundRect(20, 20, 128, H - 40, 8); g.fill(); g.fillStyle = SIGN_SPEC.board; g.textAlign = 'center'; font(32); g.fillText('EXIT', 84, 42); font(62); g.fillText(exit, 84, 91); g.fillStyle = SIGN_SPEC.ink; x = 172; }
  g.textAlign = 'left'; const room = W - x - 150, lines = places.slice(0, 2); lines.forEach((t, i) => { let px = lines.length > 1 ? 50 : 66; font(px); while (g.measureText(t).width > room && px > 24) font(--px); g.fillText(t, x, H / 2 + (lines.length > 1 ? (i ? 27 : -27) : 2)); });
  if (ahead) { g.textAlign = 'right'; font(46); g.fillText(`${ahead} m`, W - 24, H / 2 + 2); }
  else { g.save(); g.translate(W - 76, H / 2); g.rotate(-Math.PI / 4); g.beginPath(); for (const [a, b] of [[0, -50], [34, -12], [12, -12], [12, 46], [-12, 46], [-12, -12], [-34, -12]] as const) g.lineTo(a, b); g.fill(); g.restore(); }
  return c;
}

/** Exit signs in the expressway tunnels. They stand still, so they are drawn with the city. */
export class Signs implements Layer {
  readonly list: Sign[]; private near: number[] = []; private held = new Int32Array(SLOTS).fill(-1); private used = new Float64Array(SLOTS); private table: GPUBuffer; private faces: GPUTexture; private ready = false; private wake: () => void; private r: Renderer; private vertices: GPUBuffer; private runs: [number, number][] = []; private bind: GPUBindGroup; private own: GPUBindGroup; private pipes?: Record<'quick' | 'smooth', GPURenderPipeline>;

  constructor(r: Renderer, list: Sign[], wake: () => void) {
    this.list = list; this.r = r; this.wake = wake;
    const v: number[] = [], d = r.device;
    list.forEach((s, n) => {
      const [x, y, z, a, wide, left, right, , , ahead] = s, tall = ahead < 0 ? wide / 2 : TALL, first = v.length / 7, fx = Math.cos(a), fy = Math.sin(a), at = (l: number, h: number, back: number): [number, number, number] => [x - fy * l + fx * back, y + fx * l + fy * back, z + h];
      const quad = (l0: number, l1: number, h0: number, h1: number, back: number, face: number, shade: number) => { const p = [[l0, h0, 0, 1], [l1, h0, 1, 1], [l1, h1, 1, 0], [l0, h0, 0, 1], [l1, h1, 1, 0], [l0, h1, 0, 0]]; for (const [l, h, tx, ty] of p) v.push(...at(l!, h!, back), tx!, ty!, face, shade); };
      const bar = (l0: number, l1: number, h0: number, h1: number) => { quad(l0, l1, h0, h1, .06, -1, 1); quad(l0, l1, h0, h1, .22, -1, .7); };
      quad(wide / 2, -wide / 2, 0, tall, 0, n, 1); quad(wide / 2, -wide / 2, 0, tall, .05, -1, .6);
      if (ahead < 0) { for (const l of [-wide * .32, wide * .32]) bar(l + .06, l - .06, -2.6, tall); }
      else if (left) { bar(left, left - SIGN_SPEC.post, -5.6, TALL); bar(-right + SIGN_SPEC.post, -right, -5.6, TALL); bar(left, -right, .35, .6); bar(left, -right, .85, 1.1); }
      else for (const l of [-wide * .35, wide * .35]) bar(l + SIGN_SPEC.postWidth, l - SIGN_SPEC.postWidth, TALL, TALL + .4);
      this.runs.push([first, v.length / 7 - first]);
    });
    const f = new Float32Array(v); this.vertices = d.createBuffer({ label: 'signs', size: Math.max(28, f.byteLength), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }); d.queue.writeBuffer(this.vertices, 0, f);
    const faces = this.faces = d.createTexture({ label: 'signs', size: [W, H, SLOTS], mipLevelCount: LEVELS, format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    const all = r.layerLayout([], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT), mine = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { viewDimension: '2d-array' } }, { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} }, { binding: 2, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } }] });
    this.table = d.createBuffer({ label: 'sign slots', size: SLOTS * 4, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); d.queue.writeBuffer(this.table, 0, this.held);
    this.bind = r.layerBind(all, []); this.own = d.createBindGroup({ layout: mine, entries: [{ binding: 0, resource: faces.createView({ dimension: '2d-array' }) }, { binding: 1, resource: d.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 }) }, { binding: 2, resource: { buffer: this.table } }] });
    const module = d.createShaderModule({ code: SHADER }), layout = d.createPipelineLayout({ bindGroupLayouts: [all, mine] });
    const pipe = (count: number) => d.createRenderPipelineAsync({ layout, vertex: { module, entryPoint: 'vs', buffers: [{ arrayStride: 28, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x4' }] }] }, fragment: { module, entryPoint: 'fsSign', targets: [{ format: r.fmt }] },
      primitive: { cullMode: 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater-equal' } });
    void (async () => {
      await document.fonts.load("700 40px 'Hanken Grotesk'").catch(() => 0); this.ready = true;
      const [quick, smooth] = await Promise.all([pipe(1), pipe(SAMPLES)]); this.pipes = { quick, smooth }; wake();
    })().catch(console.error);
  }
  /** Paints sign n into a slot, every size of it. */
  private face(n: number, slot: number) {
    let c = paint(this.list[n]!); const d = this.r.device; for (let k = 0, w = W, h = H; k < LEVELS; k++, w >>= 1, h >>= 1) { if (k) { const q = document.createElement('canvas'); q.width = w; q.height = h; const g = q.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); c = q; } d.queue.copyExternalImageToTexture({ source: c }, { texture: this.faces, mipLevel: k, origin: [0, 0, slot] }, [w, h]); }
    this.held[slot] = n; d.queue.writeBuffer(this.table, 0, this.held);
  }
  prepare(cam: Camera) {
    this.near = []; const [ex, ey, ez] = cam.eye, far2 = FAR * FAR, want: [number, number][] = [];
    this.list.forEach(([sx, sy, sz, a], i) => {
      const x = sx - ex, y = sy - ey, z = sz - ez, d2 = x * x + y * y + z * z; if (d2 >= far2 || cam.planes.some((p) => p[0]! * x + p[1]! * y + p[2]! * z + p[3]! < -16)) return; this.near.push(i);
      if (d2 < 450 * 450 && x * Math.cos(a) + y * Math.sin(a) > 0) want.push([d2, i]);      // only those that face the eye, and can be read or nearly
    });
    if (!this.ready || !want.length) return; want.sort((p, q) => p[0] - q[0]); const now = performance.now(), top = want.slice(0, SLOTS).map((w) => w[1]); let painted = 0, left = false;
    for (const n of top) { const k = this.held.indexOf(n); if (k >= 0) this.used[k] = now; }
    for (const n of top) if (!this.held.includes(n)) { if (painted++ >= 2) { left = true; break; } let k = 0; for (let i = 1; i < SLOTS; i++) if (this.used[i]! < this.used[k]!) k = i; this.face(n, k); this.used[k] = now; }      // two a frame, in the slots that were not wanted for longest
    if (left) this.wake();
  }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || !this.near.length) return; p.setPipeline(this.pipes[way === 'quick' ? way : 'smooth']); p.setBindGroup(0, this.bind); p.setBindGroup(1, this.own); p.setVertexBuffer(0, this.vertices); for (const i of this.near) p.draw(this.runs[i]![1], 1, this.runs[i]![0]);
  }
}
