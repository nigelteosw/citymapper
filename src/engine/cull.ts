/**
 * What is worth drawing, worked out on the graphics card. Each view sifts the clusters by what it sees and how large they come out; the camera's own view
 * also leaves out whatever stands behind something else. From the street that is nearly all of the city.
 *
 * To know what is hidden, the large walls and roofs that showed in the last frame are drawn again from where the camera is now, depth only and small. From
 * that come ever coarser pictures, each texel the farthest of the four below it, and a cluster whose whole box lies behind the texels it covers is left out.
 * What hides things is always really there, so nothing is lost when the camera turns or jumps: less is left out for one frame, that is all.
 */
import { CLUSTER_WORDS } from './format.ts';
import { HIDE, CULL } from './shaders.ts';

/** Draw kinds: wall, roof or deck, ground, tree, far tree, close-up tree. */
export const DRAWS = 6;
/** Words per indirect draw. */
export const ARGS = 5;
export const VIEW_STRIDE = 256, VIEW_BYTES = 224;
/** What each draw kind is made of: a kind of cluster. Trees of all three shapes come from the same clusters. */
const OF = [0, 1, 2, 3, 3, 3];
/** Coarser pictures of the depth, and what their sides are rounded up to so that each divides evenly into the next. */
const LEVELS = 7, ROUND = 1 << LEVELS - 1;

export class Culler {
  /** Cluster numbers to draw, list after list, and the indirect draws that use them. Both may be replaced as the city loads: bind them again when `version` changes. */
  visible!: GPUBuffer; readonly args: GPUBuffer; version = 0;
  private device: GPUDevice; private views: number; private cap = [0, 0, 0, 0]; private base: number[][] = [];
  private zero: GPUBuffer; private viewBuf: GPUBuffer; private clusters!: GPUBuffer; private verts: number[];
  private pipe: GPUComputePipeline; private bind!: GPUBindGroup;
  private down: GPUComputePipeline[]; private steps: { bind: GPUBindGroup; w: number; h: number }[] = []; private front?: GPUTexture; private far: GPUTexture;
  /** Turned off for measuring, and when the card is asked for something the sums here are not meant for. */
  hide = true;

  constructor(device: GPUDevice, viewBuf: GPUBuffer, views: number, verts: number[]) {
    this.device = device; this.viewBuf = viewBuf; this.views = views; this.verts = verts; const U = GPUBufferUsage, lists = (views * DRAWS + 2), C = GPUShaderStage.COMPUTE;
    this.args = device.createBuffer({ label: 'args', size: lists * ARGS * 4, usage: U.STORAGE | U.INDIRECT | U.COPY_DST | U.COPY_SRC });
    this.zero = device.createBuffer({ label: 'argsZero', size: lists * ARGS * 4, usage: U.COPY_SRC | U.COPY_DST });
    const z = new Uint32Array(lists * ARGS); for (let i = 0; i < lists; i++) z[i * ARGS] = verts[i % DRAWS]!; device.queue.writeBuffer(this.zero, 0, z); device.queue.writeBuffer(this.args, 0, z);
    const bgl = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: C, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: VIEW_BYTES } }, { binding: 1, visibility: C, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: C, buffer: { type: 'storage' } }, { binding: 3, visibility: C, buffer: { type: 'storage' } }, { binding: 4, visibility: C, texture: { sampleType: 'unfilterable-float' } }] });
    this.pipe = device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [bgl] }), compute: { module: device.createShaderModule({ code: CULL }), entryPoint: 'main' } });
    const m = device.createShaderModule({ code: HIDE }); this.down = ['first', 'next'].map((entryPoint) => device.createComputePipeline({ layout: 'auto', compute: { module: m, entryPoint } }));
    this.far = this.picture(ROUND, ROUND);
  }
  private picture(w: number, h: number) { return this.device.createTexture({ label: 'far depth', size: [w, h], mipLevelCount: LEVELS, format: 'r32float', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING }); }

  /** Room for so many clusters of each kind. Lists only ever grow, and by half again, so that this is seldom asked. */
  room(clusters: GPUBuffer, used: readonly number[]) {
    const grow = used.some((n, k) => n > this.cap[k]!) || !this.visible; if (!grow && clusters === this.clusters) return; this.clusters = clusters;
    if (grow) {
      this.cap = used.map((n, k) => n > this.cap[k]! ? Math.ceil(Math.max(n * 1.5, 1024)) : Math.max(this.cap[k]!, 1024)); let at = 0;
      this.base = Array.from({ length: this.views }, () => OF.map((k) => { const b = at; at += this.cap[k]!; return b; })); this.base.push([0, 1].map((k) => { const b = at; at += this.cap[k]!; return b; }));
      this.visible?.destroy(); this.visible = this.device.createBuffer({ label: 'visible', size: at * 4, usage: GPUBufferUsage.STORAGE });
      this.device.queue.writeBuffer(this.args, this.views * DRAWS * ARGS * 4, new Uint32Array([this.verts[0]!, 0, 0, 0, 0, this.verts[1]!, 0, 0, 0, 0]));   // what hid things was listed in the old one
    }
    this.version++; this.rebind();
  }
  private rebind() {
    this.bind = this.device.createBindGroup({ layout: this.pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.viewBuf, size: VIEW_BYTES } }, ...[this.clusters, this.visible, this.args].map((buffer, i) => ({ binding: 1 + i, resource: { buffer } })), { binding: 4, resource: this.far.createView() }] });
  }
  /** Where the lists of a view start, as words 47 to 55 of its uniform: its first draw, its six lists, and the two of what may hide things in the next frame. */
  lists(u: Uint32Array, view: number, hides: boolean) {
    u[47] = view * DRAWS; this.base[view]!.forEach((b, k) => { u[48 + k] = b; }); const front = this.base[this.views]!;
    // the view that draws the hiders again reads them as its own walls and roofs; the camera's view writes them
    if (hides) { u[54] = front[0]!; u[55] = front[1]!; }
  }
  get frontArgs() { return this.views * DRAWS * ARGS * 4; }
  get frontLists() { return this.base[this.views]!; }

  /** Draw what hides things, as `draw` does with the pass it is given, and make the coarser pictures of it. `w` and `h` are the screen's. */
  before(enc: GPUCommandEncoder, w: number, h: number, draw: (p: GPURenderPassEncoder) => void) {
    const W = Math.ceil(w / 4 / ROUND) * ROUND, H = Math.ceil(h / 4 / ROUND) * ROUND;
    if (!this.front || this.far.width !== W || this.far.height !== H) {
      this.front?.destroy(); this.far.destroy(); this.far = this.picture(W, H); this.front = this.device.createTexture({ label: 'front depth', size: [W * 2, H * 2], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const mip = (i: number) => this.far.createView({ baseMipLevel: i, mipLevelCount: 1 });
      this.steps = Array.from({ length: LEVELS }, (_, i) => ({ w: W >> i, h: H >> i, bind: this.device.createBindGroup({ layout: this.down[i ? 1 : 0]!.getBindGroupLayout(0), entries: [{ binding: i ? 2 : 0, resource: i ? mip(i - 1) : this.front!.createView() }, { binding: 1, resource: mip(i) }] }) })); this.rebind();
    }
    const p = enc.beginRenderPass({ label: 'front', colorAttachments: [], depthStencilAttachment: { view: this.front.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } }); draw(p); p.end();
    const c = enc.beginComputePass({ label: 'far' }); this.steps.forEach((s, i) => { c.setPipeline(this.down[i ? 1 : 0]!); c.setBindGroup(0, s.bind); c.dispatchWorkgroups(Math.ceil(s.w / 8), Math.ceil(s.h / 8)); }); c.end();
  }
  /** Sift `count` clusters for these views. The camera's own, 0, also lists what may hide things in the next frame. */
  run(enc: GPUCommandEncoder, views: readonly number[], count: number, timestampWrites?: GPUComputePassTimestampWrites) {
    const row = DRAWS * ARGS * 4; for (const v of views) enc.copyBufferToBuffer(this.zero, v * row, this.args, v * row, row);
    if (views.includes(0)) enc.copyBufferToBuffer(this.zero, this.frontArgs, this.args, this.frontArgs, 2 * ARGS * 4);
    const p = enc.beginComputePass({ label: 'cull', ...timestampWrites ? { timestampWrites } : {} }); p.setPipeline(this.pipe);
    if (count) for (const v of views) { p.setBindGroup(0, this.bind, [v * VIEW_STRIDE]); p.dispatchWorkgroups(Math.ceil(count / 64)); } p.end();
  }
}

/** A buffer that grows with what is put in it, half again each time, up to `most` bytes. */
export class Arena {
  buffer: GPUBuffer; used = 0; private device: GPUDevice; private label: string; private most: number;
  constructor(device: GPUDevice, label: string, first: number, most: number) { this.device = device; this.label = label; this.most = Math.max(16, Math.ceil(most / 4) * 4); this.buffer = this.make(Math.min(first, this.most)); }
  private make(size: number) { return this.device.createBuffer({ label: this.label, size: Math.max(16, Math.ceil(size / 4) * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC }); }
  /** Have room up to this byte. True if the buffer is a new one. */
  reach(end: number): boolean {
    if (end <= this.buffer.size) return false; const old = this.buffer, size = Math.max(end, Math.min(this.most, old.size * 1.5)); this.buffer = this.make(size);
    const enc = this.device.createCommandEncoder(); enc.copyBufferToBuffer(old, 0, this.buffer, 0, old.size); this.device.queue.submit([enc.finish()]); old.destroy(); return true;
  }
  /** Add to the end. True if the buffer is a new one. */
  add(data: Uint32Array): boolean { const at = this.used; this.used += data.byteLength; const moved = this.reach(this.used); if (data.length) this.device.queue.writeBuffer(this.buffer, at, data as Uint32Array<ArrayBuffer>); return moved; }
}
export const clusterBytes = CLUSTER_WORDS * 4;
