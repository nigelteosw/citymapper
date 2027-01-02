import type { Camera } from '../view/camera.ts';
import { AmbientOcclusion } from './ao.ts';
import { Cascades, CASCADES, SHADOW_SIZE } from './cascades.ts';
import { Clouds } from './clouds.ts';
import { Arena, ARGS, Culler, DRAWS, VIEW_BYTES, VIEW_STRIDE } from './cull.ts';
import { SKIN_BYTES, skinTable } from './facades.ts';
import { CLUSTER_SIZE, CLUSTER_WORDS, type Manifest, PRIM_WORDS, type TileData } from './format.ts';
import { light } from './light.ts';
import { clamp, cross, type Mat4, mul, norm, perspective, planes, type Vec3, viewRotation } from './math.ts';
import { COARSE, HALVES, type PlanGrids, type PlanInfo } from '../land/masterplan.ts';
import { LIT, PICK, SHADOW } from './shaders.ts';
import { Weather } from './weather.ts';

/** Views culled on the GPU: the camera, the shadow cascades, the pick ray, and the cockpit mirror. After them comes the camera's once more, for what is drawn first to see what it hides. */
const VIEWS = 1 + CASCADES + 2, PICK_VIEW = 1 + CASCADES, MIRROR_VIEW = VIEWS - 1, FRONT_VIEW = VIEWS;
/** Vertices (for walls, indices) drawn per cluster: wall, roof/deck, ground, near tree, far tree, close-up tree. */
const VERTS = [6, 3, 3, 144, 39, 666].map((v) => v * CLUSTER_SIZE);
export const SAMPLES = 4, DEPTH: GPUTextureFormat = 'depth32float';
/** The Plan struct in shaders.ts: eight numbers, then 64 colours. */
const PLAN_BYTES = 32 + 64 * 16;
export const NONE = 0xffffffff;

export interface Stats { gpuMs: number; clusters: number; tris: number; scale: number }

/** How a layer is drawn: with the moving city, with the city at rest (smoothed), or over a kept picture of the city at rest, whose depth it must leave as it was. */
export type Way = 'quick' | 'smooth' | 'over';
/** Something drawn after the city, with its own pipelines. */
export interface Layer { prepare(cam: Camera, night: number): void; draw(p: GPURenderPassEncoder, way: Way): void; /** Over the kept picture it writes depth, and puts the city's back with `mend`. */ readonly deep?: boolean;
  /** Called once every layer is drawn over the kept picture: where one that others may pass behind puts the city's depth back. */ after?(p: GPURenderPassEncoder): void }

export class Renderer {
  readonly device: GPUDevice;
  readonly canvas: HTMLCanvasElement;
  readonly weather = new Weather();
  sun: Vec3 = [0, 0, 1]; mode = 0; selected = NONE; selectedEnd = 0; /** buildings put away: first | count << 24 */ away = 0; scale = 1;
  /** Smooth edges with four samples a pixel. Costs up to half the frame, so it is dropped while the map moves. */
  smooth = true;
  stats: Stats = { gpuMs: 0, clusters: 0, tris: 0, scale: 1 };
  loaded = 0;
  private cascades = new Cascades();
  /** Shadow maps or clouds still waiting for their turn: draw again soon. */
  pending = false;
  /** Frames handed to the GPU and not finished. */
  inflight = 0;
  /** Milliseconds from handing the last finished frame to the GPU until it was done, waiting its turn included. */
  took = 0;
  onStats?: () => void;
  /** Still things drawn with the city, and moving things. While the view rests, the city is drawn once and kept, and only moving things are drawn over it. */
  /** While the view is inside something, such as a station, only that is drawn: the city above is neither seen nor paid for. */
  indoors: ((cam: Camera) => Layer | null) | null = null; inside = false;
  readonly scenery: Layer[] = []; private moving: Layer[] = []; private held?: GPUTexture; private spare?: GPUTexture; private copied = false; private heldBind?: GPUBindGroup; private fresh = false; private blit?: GPURenderPipeline;
  /** Draw moving things in the same pass as the city, even at rest. For when the view itself never rests, as when driving. */
  whole = false;
  /** Optional post-pass overlay (e.g. round-robin cockpit rear-view mirrors in Drive mode). */
  mirrors: { update(enc: GPUCommandEncoder): void; draw(enc: GPUCommandEncoder, out: GPUTextureView, w: number, h: number): void } | null = null;
  private shadows: GPUTextureView; private shadowSampler: GPUSampler; private night = 0;
  private clouds: Clouds; private ao: AmbientOcclusion;

  private ctx: GPUCanvasContext;
  readonly fmt: GPUTextureFormat;
  private m: Manifest;
  /** The city so far: its parts by kind, and the clusters they come in. They grow as tiles arrive. */
  private prims: Arena[]; private clusters: Arena; private buildings: GPUBuffer; private parts = [0, 0, 0, 0]; private full = false; private proven = false;
  readonly culler: Culler; private quads: GPUBuffer; private viewBuf: GPUBuffer; private sceneBuf: GPUBuffer;
  private lit!: GPURenderPipeline[]; private shadow!: (GPURenderPipeline | null)[]; private front!: GPURenderPipeline[]; private pickPipes?: Promise<(GPURenderPipeline | null)[]>; private makePick: () => Promise<(GPURenderPipeline | null)[]>;
  private back!: GPURenderPipeline[];   // sea and sky
  /** The same pipelines at one sample a pixel, once compiled; and whether the frame being drawn uses them. */
  private planQuick?: GPURenderPipeline[]; private quick?: { lit: GPURenderPipeline[]; back: GPURenderPipeline[] }; private rough = false;
  private litBind!: GPUBindGroup; private bindLit: (zones: GPUTexture, far: GPUTexture, plan: GPUBuffer) => GPUBindGroup; private noPlan: readonly [GPUTexture, GPUTexture, GPUBuffer]; private makeLit: (kind: number, samples: number) => GPURenderPipelineDescriptor;
  private makeDay: (kind: number, samples: number) => GPURenderPipelineDescriptor; private day?: Record<'quick' | 'smooth', GPURenderPipeline[]>; private dayAsked = false;
  /** Parts of the lit pass as drawn without an overlay, to go back to; and what the overlay holds on the GPU. */
  private plain!: { lit: GPURenderPipeline[]; quick?: GPURenderPipeline[] }; private overlay?: readonly [GPUTexture, GPUTexture, GPUBuffer]; private planPipes?: Promise<GPURenderPipeline[][]>; private depthBind!: GPUBindGroup; private bindDepth: () => GPUBindGroup; private primL: GPUBindGroupLayout; private primBinds!: GPUBindGroup[];
  /** Compiles what the first frame needs, away from the main thread. */
  private compile: () => Promise<void>;
  private shadowViews: GPUTextureView[];
  private msaa?: GPUTexture; private depth?: GPUTexture; private depth1?: GPUTexture;
  private pickTex: GPUTexture; private pickDepth: GPUTexture; private pickRead: GPUBuffer;
  private ts?: { set: GPUQuerySet; resolve: GPUBuffer; read: GPUBuffer; busy: boolean };
  private statRead: GPUBuffer; private statBusy = false;

  static async create(canvas: HTMLCanvasElement, m: Manifest, heights: Uint16Array): Promise<Renderer> {
    const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('no-webgpu');
    // The city grows into its buffers, so only a phone that is shown all of Singapore up close needs the most. A card that cannot hold that much leaves out what comes last.
    const need = Math.max(...PRIM_WORDS.map((w, k) => (m.totals[k + 1] ?? 0) * w * 4)), { limits } = adapter;
    const timing = adapter.features.has('timestamp-query');
    const device = await adapter.requestDevice({
      requiredFeatures: timing ? ['timestamp-query'] : [],
      requiredLimits: { maxStorageBufferBindingSize: Math.min(limits.maxStorageBufferBindingSize, Math.max(need, 134217728)), maxBufferSize: Math.min(limits.maxBufferSize, Math.max(need, 268435456)) },
    });
    const r = new Renderer(canvas, device, m, heights, timing); await r.compile(); return r;
  }

  private constructor(canvas: HTMLCanvasElement, device: GPUDevice, m: Manifest, heights: Uint16Array, timing: boolean) {
    this.canvas = canvas; this.device = device; this.m = m;
    this.ctx = canvas.getContext('webgpu')!; this.fmt = navigator.gpu.getPreferredCanvasFormat();
    this.ctx.configure({ device, format: this.fmt, alphaMode: 'opaque' });
    const U = GPUBufferUsage, buf = (label: string, size: number, usage: number) => device.createBuffer({ label, size: Math.max(16, Math.ceil(size / 4) * 4), usage });
    const [nB, nW, nR, nG, nT, nC] = m.totals as [number, number, number, number, number, number], most = Math.min(device.limits.maxStorageBufferBindingSize, device.limits.maxBufferSize);
    const arena = (label: string, size: number) => new Arena(device, label, Math.max(size / 6, 2 ** 20), Math.min(size, most));
    this.prims = [nW, nR, nG, nT].map((n, k) => arena('prims' + k, n * PRIM_WORDS[k]! * 4)); this.clusters = arena('clusters', nC * CLUSTER_WORDS * 4);
    this.buildings = buf('buildings', nB * 16, U.STORAGE | U.COPY_DST);
    this.quads = buf('quads', VERTS[0]! * 2, U.INDEX | U.COPY_DST);
    device.queue.writeBuffer(this.quads, 0, Uint16Array.from({ length: VERTS[0]! }, (_, i) => Math.floor(i / 6) * 4 + [0, 1, 2, 0, 2, 3][i % 6]!));
    this.viewBuf = buf('views', (VIEWS + 1) * VIEW_STRIDE, U.UNIFORM | U.COPY_DST); this.culler = new Culler(device, this.viewBuf, VIEWS, VERTS); this.culler.room(this.clusters.buffer, this.parts);
    this.sceneBuf = buf('scene', 448 + SKIN_BYTES, U.UNIFORM | U.COPY_DST); this.device.queue.writeBuffer(this.sceneBuf, 448, skinTable());
    this.statRead = buf('statRead', DRAWS * ARGS * 4, U.MAP_READ | U.COPY_DST);
    this.pickRead = buf('pickRead', 256, U.MAP_READ | U.COPY_DST);

    const hm = device.createTexture({ size: [m.gw, m.gh], format: 'r16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    device.queue.writeTexture({ texture: hm }, toHalf(heights), { bytesPerRow: m.gw * 2 }, [m.gw, m.gh]);
    const sm = device.createTexture({ size: [SHADOW_SIZE, SHADOW_SIZE, CASCADES], format: DEPTH, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.shadows = sm.createView({ dimension: '2d-array' }); this.shadowSampler = device.createSampler({ compare: 'greater-equal', magFilter: 'linear', minFilter: 'linear' });
    this.shadowViews = Array.from({ length: CASCADES }, (_, i) => sm.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }));

    const VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, F = GPUShaderStage.FRAGMENT, V = GPUShaderStage.VERTEX;
    const base: GPUBindGroupLayoutEntry[] = [
      { binding: 0, visibility: VF, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: VIEW_BYTES } }, { binding: 1, visibility: VF, buffer: { type: 'uniform' } },
      { binding: 2, visibility: V, buffer: { type: 'read-only-storage' } }, { binding: 3, visibility: V, buffer: { type: 'read-only-storage' } }, { binding: 4, visibility: VF, buffer: { type: 'read-only-storage' } }];
    const depthL = device.createBindGroupLayout({ entries: base });
    const litL = device.createBindGroupLayout({ entries: [...base, { binding: 5, visibility: F, texture: { sampleType: 'depth', viewDimension: '2d-array' } }, { binding: 6, visibility: F, sampler: { type: 'comparison' } }, { binding: 7, visibility: F, texture: {} }, { binding: 8, visibility: F, sampler: {} },
      { binding: 9, visibility: F, texture: { sampleType: 'uint', viewDimension: '2d-array' } }, { binding: 10, visibility: F, texture: {} }, { binding: 11, visibility: F, buffer: { type: 'uniform' } }, { binding: 12, visibility: F, sampler: { type: 'non-filtering' } }] });
    const primL = this.primL = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: V, buffer: { type: 'read-only-storage' } }] });
    const baseE = (): GPUBindGroupEntry[] => [
      { binding: 0, resource: { buffer: this.viewBuf, size: VIEW_BYTES } }, { binding: 1, resource: { buffer: this.sceneBuf } }, { binding: 2, resource: { buffer: this.clusters.buffer } },
      { binding: 3, resource: { buffer: this.culler.visible } }, { binding: 4, resource: { buffer: this.buildings } }];
    this.bindDepth = () => device.createBindGroup({ layout: depthL, entries: baseE() });
    const litE: GPUBindGroupEntry[] = [{ binding: 5, resource: this.shadows }, { binding: 6, resource: this.shadowSampler },
      { binding: 7, resource: hm.createView() }, { binding: 8, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' }) }];
    const nearest = device.createSampler();
    this.bindLit = (zones, far, plan) => device.createBindGroup({ layout: litL, entries: [...baseE(), ...litE, { binding: 9, resource: zones.createView({ dimension: '2d-array' }) }, { binding: 10, resource: far.createView() }, { binding: 11, resource: { buffer: plan } }, { binding: 12, resource: nearest }] });
    const none = (format: GPUTextureFormat) => device.createTexture({ size: [1, 1], format, usage: GPUTextureUsage.TEXTURE_BINDING });
    this.noPlan = [none('r8uint'), none('rgba8unorm'), buf('noPlan', PLAN_BYTES, U.UNIFORM)]; this.bind();

    const VS = ['vsWall', 'vsRoof', 'vsGround', 'vsTree', 'vsTreeFar', 'vsTreeFine'], FS = ['fsWall', 'fsRoof', 'fsGround', 'fsTree', 'fsTree', 'fsTreeFine'];
    const mod = (code: string) => device.createShaderModule({ code });
    const lit = mod(LIT), sh = mod(SHADOW), pk = mod(PICK);
    const litP = device.createPipelineLayout({ bindGroupLayouts: [litL, primL] }), depP = device.createPipelineLayout({ bindGroupLayouts: [depthL, primL] });
    const desc = (vs: string, fs: string, depthWrite = true, overlay = false, count = SAMPLES, night = true): GPURenderPipelineDescriptor => ({
      layout: litP, vertex: { module: lit, entryPoint: vs === 'vsRoof' ? 'vsRoofLit' : vs }, fragment: { module: lit, entryPoint: fs, constants: { ...(overlay ? { OVERLAY: 1 } : {}), ...(night ? {} : { NIGHT: 0 }) }, targets: [{ format: this.fmt }] },
      multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: depthWrite, depthCompare: 'greater-equal' } });
    this.makeLit = (k, samples) => desc(VS[k]!, FS[k]!, true, true, samples);
    this.makeDay = (k, samples) => desc(VS[k]!, FS[k]!, true, false, samples, false);
    const later = (vs: string, fs: string, samples = SAMPLES, depthWrite = true) => device.createRenderPipelineAsync(desc(vs, fs, depthWrite, false, samples)), all = (samples: number) => Promise.all([...VS.map((v, i) => later(v, FS[i]!, samples)), later('vsSea', 'fsSea', samples), later('vsSky', 'fsSky', samples, false)]);
    const deep = (entryPoint: string, more: Partial<GPUDepthStencilState> = {}) => device.createRenderPipelineAsync({ layout: depP, vertex: { module: sh, entryPoint }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater', ...more } });
    this.compile = async () => {
      const [lit, shadow, front] = await Promise.all([all(SAMPLES), Promise.all(VS.map((v, i) => i === 2 || i === 5 ? null : deep(v, { depthBias: -2, depthBiasSlopeScale: -2 }))), Promise.all(VS.slice(0, 2).map((v) => deep(v)))]);
      this.lit = lit.slice(0, DRAWS); this.back = lit.slice(DRAWS); this.plain = { lit: this.lit }; this.shadow = shadow; this.front = front;
      // Built once the first are done; until they are ready, moving frames are smoothed too.
      void all(1).then((p) => { const lit = p.slice(0, DRAWS); this.plain.quick = lit; this.quick = { lit: this.planQuick ?? lit, back: p.slice(DRAWS) }; }).catch(() => {});
    };
    this.makePick = () => Promise.all(VS.map((v, i) => i > 2 ? null : device.createRenderPipelineAsync({ layout: depP, vertex: { module: pk, entryPoint: v }, fragment: { module: pk, entryPoint: i ? 'fsPick' : 'fsPickWall', targets: [{ format: 'r32uint' }] }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater-equal' } })));
    this.pickTex = device.createTexture({ size: [1, 1], format: 'r32uint', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    this.pickDepth = device.createTexture({ size: [1, 1], format: DEPTH, usage: GPUTextureUsage.RENDER_ATTACHMENT });

    if (timing) this.ts = { set: device.createQuerySet({ type: 'timestamp', count: 2 }), resolve: buf('tsR', 16, U.QUERY_RESOLVE | U.COPY_SRC), read: buf('tsM', 16, U.MAP_READ | U.COPY_DST), busy: false };
    this.clouds = new Clouds(device, this.fmt, this.viewBuf, this.sceneBuf, this.shadows, this.shadowSampler);
    this.ao = new AmbientOcclusion(device, this.fmt);
  }

  // --- layers
  /** Bindings 0 to 3 are the view, the scene, the shadow maps and their sampler; a layer's own buffers follow. */
  layerLayout(own: GPUBufferBindingLayout[], visibility: number = GPUShaderStage.VERTEX): GPUBindGroupLayout {
    return this.device.createBindGroupLayout({ entries: [{ binding: 0, visibility, buffer: { type: 'uniform', minBindingSize: VIEW_BYTES } }, { binding: 1, visibility, buffer: { type: 'uniform' } },
      { binding: 2, visibility, texture: { sampleType: 'depth', viewDimension: '2d-array' } }, { binding: 3, visibility, sampler: { type: 'comparison' } }, ...own.map((buffer, i) => ({ binding: 4 + i, visibility, buffer }))] });
  }
  layerBind(layout: GPUBindGroupLayout, own: GPUBuffer[]): GPUBindGroup {
    return this.device.createBindGroup({ layout, entries: [{ binding: 0, resource: { buffer: this.viewBuf, size: VIEW_BYTES } }, { binding: 1, resource: { buffer: this.sceneBuf } }, { binding: 2, resource: this.shadows }, { binding: 3, resource: this.shadowSampler }, ...own.map((buffer, i) => ({ binding: 4 + i, resource: { buffer } }))] });
  }
  /** One pipeline for each vertex function and way of drawing. Unless `blend` says otherwise, colours are premultiplied and those without cover add light. `light` is the entry that is only light, and so hides nothing. */
  async layerPipes(module: GPUShaderModule, layout: GPUBindGroupLayout, entries: string[], cull: boolean, light = -1, blend?: GPUBlendState): Promise<Record<Way, GPURenderPipeline[]>> {
    const over: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, pipes = (count: number, depthWrite = true) => Promise.all(entries.map((entryPoint, i) => this.device.createRenderPipelineAsync({
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module, entryPoint }, fragment: { module, entryPoint: 'fs', targets: [{ format: this.fmt, blend: blend ?? { color: over, alpha: over } }] },
      primitive: { cullMode: cull ? 'back' : 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: depthWrite && i !== light, depthCompare: 'greater-equal' } })));
    const [quick, smooth, kept] = await Promise.all([pipes(1), pipes(SAMPLES), pipes(SAMPLES, false)]); return { quick, smooth, over: kept };
  }
  /** What a layer drawn over the kept picture needs to put the city's depth back: draw the same corners again with this. The cost is only the pixels it covers. */
  mendPipe(module: GPUShaderModule, layout: GPUBindGroupLayout, entryPoint: string, cull: boolean): Promise<GPURenderPipeline> {
    const fs = this.device.createShaderModule({ code: `@group(1) @binding(0) var kept: texture_depth_multisampled_2d;
      struct F { @location(0) none: vec4f, @builtin(frag_depth) depth: f32 }   // Safari refuses a shader that leaves the colour out, though none is written
      @fragment fn fs(@builtin(position) p: vec4f, @builtin(sample_index) s: u32) -> F { return F(vec4f(0.0), textureLoad(kept, vec2u(p.xy), s)); }` });
    return this.device.createRenderPipelineAsync({
      layout: this.device.createPipelineLayout({ bindGroupLayouts: [layout, this.mendLayout] }), vertex: { module, entryPoint }, fragment: { module: fs, entryPoint: 'fs', targets: [{ format: this.fmt, writeMask: 0 }] },
      primitive: { cullMode: cull ? 'back' : 'none' }, multisample: { count: SAMPLES }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'always' } });
  }
  private mender?: GPUBindGroupLayout; private mendBind?: GPUBindGroup;
  private get mendLayout() { return this.mender ??= this.device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth', multisampled: true } }] }); }
  mend(p: GPURenderPassEncoder, pipe: GPURenderPipeline) { p.setPipeline(pipe); p.setBindGroup(1, this.mendBind!); }
  /** Draw these layers every frame, or with none, stop and free what that needed. */
  setMoving(...layers: Layer[]) { this.moving = layers; this.fresh = false; if (!layers.length) { this.held?.destroy(); this.held = undefined; } if (!layers.some((l) => 'deep' in l)) { this.spare?.destroy(); this.spare = undefined; } }

  /** Everything that names the city's buffers, which are new ones whenever they have grown. */
  private bind() {
    this.depthBind = this.bindDepth(); this.litBind = this.bindLit(...this.overlay ?? this.noPlan);
    this.primBinds = [0, 1, 2, 3, 3, 3].map((k) => this.device.createBindGroup({ layout: this.primL, entries: [{ binding: 0, resource: { buffer: this.prims[k]!.buffer } }] }));
  }
  /** Append one level of a tile to the arenas. b0 is the tile's first global building id, the same for all its levels. */
  addTile(t: TileData, b0: number) {
    const most = Math.min(this.device.limits.maxStorageBufferBindingSize, this.device.limits.maxBufferSize); this.loaded++;
    if (this.full || t.prims.some((p, k) => this.prims[k]!.used + p.byteLength > most)) { if (!this.full) console.warn('This GPU is full: what comes now is left out.'); this.full = true; return; }
    const c = t.clusters, at = this.prims.map((a, k) => a.used / 4 / PRIM_WORDS[k]!), lists = this.culler.version; let moved = false;
    for (let i = 0; i < c.length; i += CLUSTER_WORDS) { const k = c[i + 1]! >>> 16; c[i]! += at[k]!; c[i + 3] = b0; this.parts[k]!++; }
    t.prims.forEach((p, k) => { moved = this.prims[k]!.add(p) || moved; }); moved = this.clusters.add(c) || moved;
    this.device.queue.writeBuffer(this.buildings, b0 * 16, t.buildings as Uint32Array<ArrayBuffer>);
    this.culler.room(this.clusters.buffer, this.parts); if (moved || lists !== this.culler.version) this.bind();
  }

  /**
   * Build walls, roofs and ground again without their night work, which costs a little by day even when it adds nothing. Ask once the first view is complete;
   * until these are ready, and whenever any of the night shows, the pipelines from startup do, being right at any hour.
   */
  byDay() {
    const lit = this.plain.lit, quick = this.plain.quick; if (this.dayAsked || !quick) return; this.dayAsked = true;
    void Promise.all([SAMPLES, 1].map((n) => Promise.all([0, 1, 2].map((k) => this.device.createRenderPipelineAsync(this.makeDay(k, n))))))
      .then(([s, q]) => { this.day = { smooth: [...s!, ...lit.slice(3)], quick: [...q!, ...quick.slice(3)] }; }).catch(console.error);
  }
  /** Drape land use zones over the map, or take them off again and free their memory. */
  async setPlan(plan: { info: PlanInfo; grids: PlanGrids } | null): Promise<void> {
    if (!plan) { this.lit = this.plain.lit; this.planQuick = undefined; if (this.quick) this.quick.lit = this.plain.quick!; const old = this.overlay; this.overlay = undefined; this.bind(); old?.forEach((o) => o.destroy()); return; }
    const { device } = this, { info: m, grids: g } = plan, hw = m.w / HALVES, usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST;
    const [pipes, quick] = await (this.planPipes ??= Promise.all([SAMPLES, 1].map((n) => Promise.all(this.plain.lit.map((_, k) => device.createRenderPipelineAsync(this.makeLit(k, n)))))));
    const zones = device.createTexture({ size: [hw, m.h, HALVES], format: 'r8uint', usage });
    device.queue.writeTexture({ texture: zones }, g.zones as Uint8Array<ArrayBuffer>, { bytesPerRow: hw, rowsPerImage: m.h }, [hw, m.h, HALVES]);
    const far = device.createTexture({ size: [g.lw, g.lh], format: 'rgba8unorm-srgb', usage, mipLevelCount: g.levels.length });
    const table = device.createBuffer({ size: PLAN_BYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const old = this.overlay; this.overlay = [zones, far, table]; this.shadePlan(m, g.levels, []); this.bind(); old?.forEach((o) => o.destroy());
    this.lit = pipes!; this.planQuick = quick; if (this.quick) this.quick.lit = quick!;
  }
  /** Colour only some zones (by number, from 1) and grey the rest of the map; or colour them all, if none are given. */
  shadePlan(m: PlanInfo, levels: Uint8Array[], only: number[]) {
    if (!this.overlay) return; const [, far, table] = this.overlay, q = this.device.queue;
    levels.forEach((l, i) => { const w = far.width >> i; q.writeTexture({ texture: far, mipLevel: i }, l as Uint8Array<ArrayBuffer>, { bytesPerRow: w * 4 }, [w, far.height >> i]); });
    const f = new Float32Array(PLAN_BYTES / 4); f.set([m.x, m.y, m.cell, m.w / HALVES, m.w, m.h, COARSE, only.length ? 1 : 0]);
    m.zones.forEach(([, c], i) => { if (!only.length || only.includes(i + 1)) f.set([...[1, 3, 5].map((k) => (parseInt(c.slice(k, k + 2), 16) / 255) ** 2), 1], 8 + (i + 1) * 4); });
    q.writeBuffer(table, 0, f);
  }

  private resize(cam: Camera) {
    const dpr = Math.min(devicePixelRatio, 2) * this.scale;
    const w = Math.max(1, Math.round(cam.w * dpr)), h = Math.max(1, Math.round(cam.h * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.rough = !this.smooth && !!this.quick;
    // Each kind of frame keeps its own targets, so that stopping and starting does not allocate.
    const fits = (t?: GPUTexture) => t?.width === w && t.height === h, usage = GPUTextureUsage.RENDER_ATTACHMENT;
    if (this.rough) { if (!fits(this.depth1)) { this.depth1?.destroy(); this.depth1 = this.device.createTexture({ size: [w, h], format: DEPTH, usage }); } return; }
    if (this.moving.length && !this.whole && !fits(this.held)) {
      this.held?.destroy(); this.held = this.device.createTexture({ label: 'held', size: [w, h], format: this.fmt, usage: usage | GPUTextureUsage.TEXTURE_BINDING });
      this.blit ??= this.makeBlit(); this.heldBind = this.device.createBindGroup({ layout: this.blit.getBindGroupLayout(0), entries: [{ binding: 0, resource: this.held.createView() }] });
    }
    const o = { size: [w, h], sampleCount: SAMPLES };
    if (!fits(this.msaa)) { this.msaa?.destroy(); this.depth?.destroy(); this.msaa = this.device.createTexture({ ...o, format: this.fmt, usage }); this.depth = this.device.createTexture({ ...o, format: DEPTH, usage: usage | GPUTextureUsage.COPY_SRC | GPUTextureUsage.TEXTURE_BINDING }); }
  }

  private makeBlit() {
    const module = this.device.createShaderModule({ code: `@group(0) @binding(0) var held: texture_2d<f32>;
      @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0); }
      @fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f { return textureLoad(held, vec2u(p.xy), 0); }` });
    return this.device.createRenderPipeline({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format: this.fmt }] }, multisample: { count: SAMPLES }, depthStencil: { format: DEPTH, depthWriteEnabled: false, depthCompare: 'always' } });
  }

  private sceneData = new Float32Array(112); private viewData = new Float32Array(56);
  private writeView(i: number, vp: Mat4, eye: Vec3, pl: number[][], px: number, isOrtho: boolean, detail = 1, hides = false) {
    const f = this.viewData, u = new Uint32Array(f.buffer), fx = Math.floor(eye[0]), fy = Math.floor(eye[1]), put = (k: number) => this.device.queue.writeBuffer(this.viewBuf, k * VIEW_STRIDE, f);
    f.set(vp, 0); f.set([fx, fy, detail, (1 + detail) / 2, eye[0] - fx, eye[1] - fy, eye[2], hides ? 1 : 0], 16); pl.forEach((p, k) => f.set(p, 24 + k * 4));
    f[44] = px; f[45] = isOrtho ? 1 : 0; u[46] = this.clusters.used / 4 / CLUSTER_WORDS; this.culler.lists(u, i, hides); put(i);
    if (hides) { u.set(this.culler.frontLists, 48); put(FRONT_VIEW); }
  }

  private setup(cam: Camera) {
    const h = this.canvas.height, eye = cam.eye, f = this.sceneData, u = new Uint32Array(f.buffer), m = this.weather.mood, L = light(this.sun, m);
    // From a car, nearer things hide most of what is small and far: there, sizes are judged in the page's pixels rather than the screen's finer ones.
    this.writeView(0, cam.vp, eye, cam.planes, h / (2 * Math.tan(cam.fov / 2)), false, this.whole ? clamp(cam.h / h, .5, 1) : 1, this.culler.hide);
    this.cascades.update(cam, L.key, this.loaded).forEach(({ vp, r, texel }, i) => { f.set(vp, i * 16); f[48 + i] = r; this.writeView(1 + i, vp, eye, planes(vp), 1 / texel, true); });
    this.pending = this.cascades.waiting; this.night = L.night;
    f.set([...L.key, 0, ...L.sun, 0, ...L.top, 0, ...L.low, 0, ...L.ground, 0], 52);
    const t = Math.tan(cam.fov / 2), a = t * cam.w / cam.h;
    f.set([...cam.right.map((v) => v * a), 0, ...cam.up.map((v) => v * t), 0, ...cam.fwd, 0], 72);
    f.set([this.m.x0, this.m.y0, this.m.cell, 0, this.canvas.width, h], 84);
    u[90] = this.mode; u[91] = this.selected; f[92] = L.night; f[93] = eye[2]; u[94] = this.selectedEnd; u[95] = this.away;
    // aerial haze: colour away from the sun, toward it, a tint of the upper sky, and the state of the weather
    f.set([...L.low, m.haze, ...L.warm, 1 / m.hazeTall, ...L.top, 0.35 * (1 - m.dull * .6), m.rain, this.weather.wet, m.cover, this.weather.time], 96);
    this.device.queue.writeBuffer(this.sceneBuf, 0, f);
  }

  /** All draws of a view, by kind: those kinds that have a pipeline. */
  private drawAll(p: GPURenderPassEncoder, pipes: (GPURenderPipeline | null)[], bind: GPUBindGroup, view: number) {
    const { args } = this.culler;
    p.setBindGroup(0, bind, [view * VIEW_STRIDE]); p.setIndexBuffer(this.quads, 'uint16');
    pipes.forEach((pipe, k) => { if (!pipe) return; p.setPipeline(pipe); p.setBindGroup(1, this.primBinds[k]!); const at = (view * DRAWS + k) * ARGS * 4; if (k) p.drawIndirect(args, at); else p.drawIndexedIndirect(args, at); });
  }

  render(cam: Camera) {
    this.resize(cam); this.setup(cam);
    const room = this.indoors?.(cam); this.inside = !!room; if (room) return this.within(cam, room);
    // a browser that will not run the sums for what is hidden says so the first time; it then draws the lot
    const proof = !this.proven && this.culler.hide && this.clusters.used > 0; if (proof) this.device.pushErrorScope('validation');
    const enc = this.device.createCommandEncoder(), ts = this.ts, time = !!ts && !ts.busy;
    this.clouds.update(enc, this.weather, this.sun);
    this.pending = this.pending || this.clouds.busy;
    const stale = this.cascades.stale; if (this.culler.hide) this.culler.before(enc, this.canvas.width, this.canvas.height, (p) => this.drawAll(p, this.front, this.depthBind, FRONT_VIEW));
    this.culler.run(enc, [0, ...stale.map((i) => i + 1)], this.clusters.used / 4 / CLUSTER_WORDS, time ? { querySet: ts!.set, beginningOfPassWriteIndex: 0 } : undefined);
    for (const i of stale) {
      const view = this.shadowViews[i]!, p = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } });
      this.drawAll(p, this.shadow, this.depthBind, 1 + i); p.end();
    }
    const rough = this.rough, keep = !rough && this.moving.length > 0 && !this.whole, ao = rough ? 0 : clamp((230 - cam.eye[2]) / 70, 0, 1), doAo = ao > 0;
    const out = keep ? this.held!.createView() : this.ctx.getCurrentTexture().createView(), clear = { loadOp: 'clear' as const, clearValue: [0, 0, 0, 1] };
    const p = enc.beginRenderPass({
      colorAttachments: [rough ? { ...clear, view: out, storeOp: 'store' } : { ...clear, view: this.msaa!.createView(), resolveTarget: out, storeOp: 'discard' }],
      depthStencilAttachment: { view: (rough ? this.depth1 : this.depth)!.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: (keep || doAo) ? 'store' : 'discard' },
      ...(time && !keep ? { timestampWrites: { querySet: ts!.set, endOfPassWriteIndex: 1 } } : {}),
    });
    // the day set has no zones drawn over it, so it stands in only while the plan is off
    const day = this.night === 0 && this.lit === this.plain.lit ? this.day?.[rough ? 'quick' : 'smooth'] : undefined;
    const lit = day ?? (rough ? this.quick!.lit : this.lit), back = rough ? this.quick!.back : this.back;
    const way = rough ? 'quick' : 'smooth';
    this.drawAll(p, lit, this.litBind, 0);
    p.setPipeline(back[0]!); p.draw(12); p.setPipeline(back[1]!); p.draw(3);
    this.clouds.draw(p, way);
    for (const l of this.scenery) { l.prepare(cam, this.night); l.draw(p, way); }
    if (!keep) for (const l of this.moving) { l.prepare(cam, this.night); l.draw(p, way); } p.end();
    if (doAo) this.ao.apply(enc, this.depth!, out, cam.fov, cam.w / cam.h, cam.near, ao);
    if (this.mirrors) {
      this.mirrors.update(enc);
      this.mirrors.draw(enc, out, this.canvas.width, this.canvas.height);
    }
    this.fresh = keep; if (keep) this.over(enc, cam, time);
    this.send(enc, time, true);
    if (proof) { this.proven = this.pending = true; void this.device.popErrorScope().then((e) => { if (e) { console.warn('Hidden buildings are drawn too:', e.message); this.culler.hide = false; } }).catch(() => {}); }
  }
  /** Render a lightweight 1-sample rear-view mirror (no shadows, no AO, no clouds) into `target`. */
  renderMirror(enc: GPUCommandEncoder, vp: Mat4, eye: Vec3, fov: number, target: GPUTextureView, depth: GPUTextureView, height: number) {
    if (!this.quick) return;
    this.writeView(MIRROR_VIEW, vp, eye, planes(vp), height / (2 * Math.tan(fov / 2)), false, 0.55);
    this.culler.run(enc, [MIRROR_VIEW], this.clusters.used / 4 / CLUSTER_WORDS);
    const p = enc.beginRenderPass({
      colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }],
      depthStencilAttachment: { view: depth, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' },
    });
    const day = this.night === 0 && this.lit === this.plain.lit ? this.day?.quick : undefined;
    this.drawAll(p, day ?? this.quick.lit, this.litBind, MIRROR_VIEW);
    p.setPipeline(this.quick.back[0]!); p.draw(12);
    p.setPipeline(this.quick.back[1]!); p.draw(3);
    p.end();
  }
  private within(cam: Camera, room: Layer) {
    room.prepare(cam, this.night);
    const enc = this.device.createCommandEncoder(), rough = this.rough, out = this.ctx.getCurrentTexture().createView(), dark = this.night > .5 || !!(room as { dark?: boolean }).dark;
    const clear = { loadOp: 'clear' as const, clearValue: dark ? [.04, .045, .055, 1] : [.55, .7, .86, 1] };   // dark tunnel depth, or sky up the stairwells
    const p = enc.beginRenderPass({ colorAttachments: [rough ? { ...clear, view: out, storeOp: 'store' } : { ...clear, view: this.msaa!.createView(), resolveTarget: out, storeOp: 'discard' }],
      depthStencilAttachment: { view: (rough ? this.depth1 : this.depth)!.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } });
    room.draw(p, rough ? 'quick' : 'smooth'); p.end(); this.fresh = false; this.send(enc, false, false);
  }
  /** Only what moves has changed since the last frame, which was of the city at rest: draw that over the kept picture. */
  animate(cam: Camera) {
    if (!this.fresh || this.indoors?.(cam)) return this.render(cam);
    const enc = this.device.createCommandEncoder(), time = !!this.ts && !this.ts.busy; this.over(enc, cam, time, true); this.send(enc, time, false);
  }
  private over(enc: GPUCommandEncoder, cam: Camera, time: boolean, alone = false) {
    for (const l of this.moving) l.prepare(cam, this.night);
    if (!alone) this.copied = false;
    if (!this.copied && this.moving.some((l) => l.deep)) {                  // the city's depth, to be put back where such a layer has written over it
      const { width, height } = this.depth!; if (this.spare?.width !== width || this.spare.height !== height) {
        this.spare?.destroy(); this.spare = this.device.createTexture({ label: 'spare depth', size: [width, height], sampleCount: SAMPLES, format: DEPTH, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });   // the last is asked of every texture with several samples
        this.mendBind = this.device.createBindGroup({ layout: this.mendLayout, entries: [{ binding: 0, resource: this.spare.createView() }] });
      }
      enc.copyTextureToTexture({ texture: this.depth! }, { texture: this.spare }, [width, height]); this.copied = true;
    }
    const p = enc.beginRenderPass({
      colorAttachments: [{ view: this.msaa!.createView(), resolveTarget: this.ctx.getCurrentTexture().createView(), loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'discard' }], depthStencilAttachment: { view: this.depth!.createView(), depthLoadOp: 'load', depthStoreOp: 'store' },
      ...(time ? { timestampWrites: { querySet: this.ts!.set, ...(alone ? { beginningOfPassWriteIndex: 0 } : {}), endOfPassWriteIndex: 1 } } : {}) });
    p.setPipeline(this.blit!); p.setBindGroup(0, this.heldBind!); p.draw(3); for (const l of this.moving) l.draw(p, 'over'); for (const l of this.moving) l.after?.(p); p.end();
  }
  /** Hand a frame to the GPU, and read back how long it took and what it drew. */
  private send(enc: GPUCommandEncoder, time: boolean, whole: boolean) {
    const ts = this.ts;
    if (time) { enc.resolveQuerySet(ts!.set, 0, 2, ts!.resolve, 0); enc.copyBufferToBuffer(ts!.resolve, 0, ts!.read, 0, 16); }
    const stat = whole && !this.statBusy; if (stat) enc.copyBufferToBuffer(this.culler.args, 0, this.statRead, 0, DRAWS * ARGS * 4);
    const t0 = performance.now(), alone = this.inflight === 0; this.device.queue.submit([enc.finish()]); this.inflight++;
    void this.device.queue.onSubmittedWorkDone().catch(() => {}).then(() => { this.inflight--; this.took = performance.now() - t0; if (!ts && alone) { this.stats.gpuMs = performance.now() - t0; } });
    this.stats.scale = this.scale;
    if (time) { ts!.busy = true; void ts!.read.mapAsync(GPUMapMode.READ).then(() => { const t = new BigUint64Array(ts!.read.getMappedRange()); const ms = Number(t[1]! - t[0]!) / 1e6; ts!.read.unmap(); ts!.busy = false; if (ms > 0 && ms < 1000) this.stats.gpuMs = ms; this.onStats?.(); }).catch(() => {}); }
    if (stat) { this.statBusy = true; void this.statRead.mapAsync(GPUMapMode.READ).then(() => { const a = new Uint32Array(this.statRead.getMappedRange()); let c = 0, t = 0; for (let k = 0; k < DRAWS; k++) { c += a[k * ARGS + 1]!; t += a[k * ARGS + 1]! * VERTS[k]! / 3; } this.statRead.unmap(); this.statBusy = false; this.stats.clusters = c; this.stats.tris = t; }).catch(() => {}); }
  }

  /** Global building id under a CSS pixel, or NONE. Renders a single pixel through the same GPU culling. */
  private picking: Promise<number> = Promise.resolve(NONE);
  pick(cam: Camera, px: number, py: number): Promise<number> {
    return this.picking = this.picking.catch(() => NONE).then(async () => {
      const f = cam.ray(px, py), r = norm(cross(f, cam.up)), up = cross(r, f), ang = cam.fov / cam.h * .5;
      const vp = mul(perspective(ang, 1, .5), viewRotation(r, up, f));
      const eye: Vec3 = [...cam.eye], px1 = cam.h / (2 * Math.tan(cam.fov / 2)) * Math.min(devicePixelRatio, 2);   // as they are now: the pipelines may still have to be made
      const pipes = await (this.pickPipes ??= this.makePick()); this.writeView(PICK_VIEW, vp, eye, planes(vp), px1, false);
      const enc = this.device.createCommandEncoder(); this.culler.run(enc, [PICK_VIEW], this.clusters.used / 4 / CLUSTER_WORDS);
      const p = enc.beginRenderPass({ colorAttachments: [{ view: this.pickTex.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [NONE, 0, 0, 0] }], depthStencilAttachment: { view: this.pickDepth.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } });
      this.drawAll(p, pipes, this.depthBind, PICK_VIEW); p.end();
      enc.copyTextureToBuffer({ texture: this.pickTex }, { buffer: this.pickRead, bytesPerRow: 256 }, [1, 1]);
      this.device.queue.submit([enc.finish()]);
      await this.pickRead.mapAsync(GPUMapMode.READ, 0, 4);
      const id = new Uint32Array(this.pickRead.getMappedRange(0, 4))[0]!; this.pickRead.unmap();
      return id;
    });
  }
}

/** Heights (cm above -60 m) to half floats in metres. */
function toHalf(h: Uint16Array): Uint16Array<ArrayBuffer> {
  const o = new Uint16Array(h.length), f = new Float32Array(1), i = new Uint32Array(f.buffer);
  for (let k = 0; k < h.length; k++) {
    f[0] = h[k]! / 100 - 60; const v = i[0]!, e = ((v >> 23) & 255) - 112;
    o[k] = e <= 0 ? 0 : (v >>> 16 & 0x8000) | e << 10 | (v >> 13 & 1023);
  }
  return o;
}
