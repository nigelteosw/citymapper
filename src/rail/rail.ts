import type { Camera } from '../view/camera.ts';
import { DEPTH, SAMPLES, type Layer, type Renderer, type Way } from '../engine/renderer.ts';
import { SIMPLE } from '../engine/simple.ts';
import { buildShapes, carLayout, lin, type Kind, type Shape, type ShapeTable } from './model.ts';
import { stationShells, type Piece } from './stations.ts';
import { LINE_STOCK, STOCK, type Stock } from './fleet.ts';
import { settle, type Site } from './station/site.ts';
import { layoutStation } from './station/layout.ts';
import type { Interior } from './station/interior.ts';
import type { Walker } from '../view/walk.ts';

export interface Route { id: string; line: string; name: string; from_: string; to: string; loop: boolean; len: number; pts: [number, number, number, number][]; stops: [number, number, string][] }
export interface Tunnel { line: string; pts: [number, number, number][] }
export interface Station { name: string; codes: string[]; lines: string[]; x: number; y: number; exits: [string, number, number, number, number?][]; roofed?: string[]; viaduct?: { z: number; outline: [number, number][]; columns: [number, number][] } }
export interface RailData { v: string; lines: Record<string, { name: string; colour: string }>; routes: Route[]; tunnels: Tunnel[]; stations: Station[] }

const CAR_SHADER = SIMPLE + /* wgsl */`
struct CarInst { at: vec4f, shape: vec4f, extra: vec4f }
@group(0) @binding(4) var<storage, read> shapes: array<vec4f>;
@group(0) @binding(5) var<storage, read> cars: array<CarInst>;
@vertex fn vsCar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let car = cars[ii];
  let count = u32(car.shape.y);
  if (vi >= count) { return none(); }
  let b = (u32(car.shape.x) + vi) * 3u;
  let p = shapes[b]; let n = shapes[b + 1u]; let c = shapes[b + 2u];
  let cy = cos(car.at.w); let sy = sin(car.at.w);
  let w = vec3f(car.at.x + cy * p.x - sy * p.y, car.at.y + sy * p.x + cy * p.y, car.at.z + p.z);
  let rel = w - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz;
  let nw = vec3f(cy * n.x - sy * n.y, sy * n.x + cy * n.y, n.z);
  let lit = sunlight(rel, nw) / max(scene.sun.z, 0.02);
  var o: O; o.pos = view.vp * vec4f(rel, 1.0); o.uv = vec2f(0.0); o.soft = 0.0;
  let em = c.rgb * c.a * mix(0.35, 2.2, scene.night);
  let col = finish(c.rgb * (ambient(nw) + scene.sunCol.rgb * max(dot(nw, scene.sun.xyz), 0.0) * lit) + em, rel);
  o.col = vec4f(col.rgb, car.extra.x);
  return o;
}
@fragment fn fsXray(v: O) -> @location(0) vec4f {
  let a = clamp(v.col.a, 0.0, 1.0);
  let c = v.col.rgb * mix(1.0, 1.12, scene.night);
  return vec4f(c * a, a);
}
`;

const PIN_SHADER = SIMPLE + /* wgsl */`
struct Pin { at: vec4f, col: vec4f }   // xyz world, w radius in pixels; rgb sRGB colour, a opacity
@group(0) @binding(4) var<storage, read> pins: array<Pin>;
const CORNER = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1));
@vertex fn vsPin(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let p = pins[ii];
  let rel = p.at.xyz - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz;
  let d = length(rel);
  let fade = smoothstep(70.0, 170.0, d);
  if (fade <= 0.01) { return none(); }
  let k = CORNER[vi]; let r = p.at.w * d / view.px;
  let at = rel + (normalize(scene.inv0.xyz) * k.x + normalize(scene.inv1.xyz) * k.y) * r;
  var o: O; o.pos = view.vp * vec4f(at, 1.0); o.pos.z *= 1.0002; o.uv = k; o.soft = 0.0; o.col = vec4f(p.col.rgb, p.col.a * fade * p.at.w); return o;
}
@fragment fn fsPin(v: O) -> @location(0) vec4f {
  let r = length(v.uv); let a = clamp((1.0 - r) * 8.0, 0.0, 1.0);
  let ring = smoothstep(0.55, 0.7, r); let c = mix(v.col.rgb, vec3f(1.0), ring * 0.86);
  let alpha = v.col.a * a; return vec4f(c * alpha, alpha);
}
`;

const SIGN_SHADER = SIMPLE + /* wgsl */`
@group(1) @binding(0) var signs: texture_2d<f32>;
@group(1) @binding(1) var soft: sampler;
struct SG { @builtin(position) pos: vec4f, @location(0) uv: vec2f, @location(1) rel: vec3f, @location(2) @interpolate(flat) shade: vec3f }
@vertex fn vsSign(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f) -> SG {
  let rel = p - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz;
  let lit = sunlight(rel, n) / max(scene.sun.z, 0.02);
  let shade = ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0) * lit;
  return SG(view.vp * vec4f(rel, 1.0), uv, rel, shade);
}
@fragment fn fsSign(v: SG) -> @location(0) vec4f {
  let c = pow(textureSample(signs, soft, v.uv).rgb, vec3f(2.2));
  return finish(c * mix(v.shade, vec3f(1.0), 0.45) * mix(1.0, 1.15, scene.night), v.rel);
}
`;

const STATIC_SHADER = SIMPLE + /* wgsl */`
struct SIn { @location(0) pos: vec3f, @location(1) nor: vec3f, @location(2) col: vec4f }
@vertex fn vsStatic(v: SIn) -> O {
  let rel = v.pos - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz;
  let lit = sunlight(rel, v.nor) / max(scene.sun.z, 0.02);
  let c = finish(v.col.rgb * (ambient(v.nor) + scene.sunCol.rgb * max(dot(v.nor, scene.sun.xyz), 0.0) * lit), rel);
  var o: O; o.pos = view.vp * vec4f(rel, 1.0); o.uv = vec2f(0.0); o.soft = 0.0; o.col = vec4f(c.rgb, 1.0); return o;
}
@vertex fn vsXray(v: SIn) -> O {
  let rel = v.pos - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz;
  let g = pow(clamp(v.col.rgb, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)) * mix(0.92, 1.1, scene.night);
  var o: O; o.pos = view.vp * vec4f(rel, 1.0); o.uv = vec2f(0.0); o.soft = 0.0; o.col = vec4f(g, v.col.a); return o;
}
@fragment fn fsXrayStatic(v: O) -> @location(0) vec4f {
  let a = clamp(v.col.a, 0.0, 1.0);
  return vec4f(v.col.rgb * a, a);
}
`;

class Pile {
  a: number[] = [];
  private push(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: [number, number, number, number]) { this.a.push(x, y, z, nx, ny, nz, c[0], c[1], c[2], c[3]); }
  /** Quad from four corners; the normal is always given. */
  quad(p: number[][], n: number[], c: [number, number, number, number]) {
    const [a, b, d, e] = p as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]];
    for (const q of [a, b, d, a, d, e]) this.push(q[0], q[1], q[2], n[0]!, n[1]!, n[2]!, c);
  }
  /** A box standing on z0, turned by yaw: `along` along the heading, `across` to its left. */
  box(cx: number, cy: number, z0: number, z1: number, yaw: number, along: number, across: number, c: [number, number, number, number]) {
    const fx = Math.cos(yaw), fy = Math.sin(yaw), lx = -fy, ly = fx, la = along / 2, wa = across / 2;
    const P = (u: number, v: number, z: number): [number, number, number] => [cx + fx * u * la + lx * v * wa, cy + fy * u * la + ly * v * wa, z];
    const N = (u: number, v: number, z: number): [number, number, number] => [fx * u + lx * v, fy * u + ly * v, z];
    this.quad([P(1, -1, z0), P(1, 1, z0), P(1, 1, z1), P(1, -1, z1)], N(1, 0, 0), c);
    this.quad([P(-1, 1, z0), P(-1, -1, z0), P(-1, -1, z1), P(-1, 1, z1)], N(-1, 0, 0), c);
    this.quad([P(-1, -1, z0), P(1, -1, z0), P(1, -1, z1), P(-1, -1, z1)], N(0, -1, 0), c);
    this.quad([P(1, 1, z0), P(-1, 1, z0), P(-1, 1, z1), P(1, 1, z1)], N(0, 1, 0), c);
    this.quad([P(-1, -1, z1), P(1, -1, z1), P(1, 1, z1), P(-1, 1, z1)], N(0, 0, 1), c);
    this.quad([P(1, -1, z0), P(-1, -1, z0), P(-1, 1, z0), P(1, 1, z0)], N(0, 0, -1), c);
  }
  done(): Float32Array { return new Float32Array(this.a); }
}

const rgba = (hex: string, alpha = 1): [number, number, number, number] => { const c = lin(hex); return [c[0], c[1], c[2], alpha]; };

/** Quads that carry a cell of the station sign atlas (position, normal, atlas uv). */
class SignPile {
  a: number[] = [];
  private v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) { this.a.push(x, y, z, nx, ny, nz, u, v); }
  private tri(p: [number, number, number], q: [number, number, number], r: [number, number, number], up: [number, number], uq: [number, number], ur: [number, number], n: [number, number, number]) {
    this.v(p[0], p[1], p[2], n[0], n[1], n[2], up[0], up[1]); this.v(q[0], q[1], q[2], n[0], n[1], n[2], uq[0], uq[1]); this.v(r[0], r[1], r[2], n[0], n[1], n[2], ur[0], ur[1]);
  }
  /** A two-sided sign facing along yaw, shifted offset metres along that direction, width in metres, atlas cell by station index. */
  sign(cx: number, cy: number, z0: number, z1: number, yaw: number, offset: number, width: number, cell: number) {
    const cols = 16, rows = 12; if (cell < 0 || cell >= cols * rows) return;
    const col = cell % cols, row = Math.floor(cell / cols), u0 = col / cols, u1 = (col + 1) / cols, v0 = row / rows, v1 = (row + 1) / rows;
    const fx = Math.cos(yaw), fy = Math.sin(yaw), lx = -fy, ly = fx, ox = cx + fx * offset, oy = cy + fy * offset, w = width / 2;
    const BL: [number, number, number] = [ox - lx * w, oy - ly * w, z0];
    const BR: [number, number, number] = [ox + lx * w, oy + ly * w, z0];
    const TR: [number, number, number] = [ox + lx * w, oy + ly * w, z1];
    const TL: [number, number, number] = [ox - lx * w, oy - ly * w, z1];
    const uvBL: [number, number] = [u0, v1];
    const uvBR: [number, number] = [u1, v1];
    const uvTR: [number, number] = [u1, v0];
    const uvTL: [number, number] = [u0, v0];
    this.tri(BL, BR, TR, uvBL, uvBR, uvTR, [fx, fy, 0]); this.tri(BL, TR, TL, uvBL, uvTR, uvTL, [fx, fy, 0]);
    // the same words readable from behind
    this.tri(BR, BL, TL, uvBR, uvBL, uvTL, [-fx, -fy, 0]); this.tri(BR, TL, TR, uvBR, uvTL, uvTR, [-fx, -fy, 0]);
  }
  done(): Float32Array { return new Float32Array(this.a); }
}

/** Where a route point lies, looking forwards, at a distance in metres (wrapping on a loop, extending at the ends otherwise). */
function sample(r: Route, s: number, out: { x: number; y: number; z: number; yaw: number; above: boolean }) {
  const L = r.len, P = r.pts, n = P.length; let d = s;
  if (r.loop) d = ((d % L) + L) % L; else d = Math.max(0, Math.min(L, d));
  const step = L / (n - 1), f = d / step, i = Math.max(0, Math.min(n - 2, Math.floor(f))), t = f - i;
  const a = P[i]!, b = P[i + 1]!;
  out.x = a[0] + (b[0] - a[0]) * t; out.y = a[1] + (b[1] - a[1]) * t; out.z = a[2] + (b[2] - a[2]) * t;
  const lo = Math.max(0, i - 1), hi = Math.min(n - 2, i + 1), ta = P[lo]!, tb = P[hi + 1]!;
  out.yaw = Math.atan2(tb[1] - ta[1], tb[0] - ta[0]); out.above = t < .5 ? a[3] === 1 : b[3] === 1;
}

interface Train { route: Route; stock: Stock; layout: { offset: number; kind: Kind }[]; s: number; v: number; next: number; dwell: number; finished: boolean; cruise: number; accel: number; brake: number; dwellFor: number }

/** MRT and LRT trains, tunnels and station entrance markers. Trains run above ground at the solved track height and underground through a
 * cutaway tunnel layer: both are illustrative, not live and not surveyed. */
export class Rail implements Layer {
  due = false; drawn = 0;
  private r: Renderer; private data: RailData; private table: ShapeTable; private trains: Train[] = [];
  private shapesBuf: GPUBuffer; private normalBuf: GPUBuffer; private xrayBuf: GPUBuffer; private staticBuf: GPUBuffer; private pinBuf: GPUBuffer; private signBuf!: GPUBuffer;
  private normalBind!: GPUBindGroup; private xrayBind!: GPUBindGroup; private staticBind!: GPUBindGroup; private pinBind!: GPUBindGroup; private signBaseBind!: GPUBindGroup; private signOwnBind!: GPUBindGroup;
  private normalData: Float32Array; private xrayData: Float32Array; private pinData: Float32Array; private stationPins = 0; private pinCount = 0; private signVerts = 0;
  private normalCount = 0; private xrayCount = 0; private normalStat = 0; private xrayStat = 0; private xrayStart = 0;
  private lineRgb: Record<string, [number, number, number]> = {};
  readonly still: Layer = { prepare: () => {}, draw: (p, way) => this.drawStill(p, way) };
  private mendCars?: GPURenderPipeline; private wake: () => void;
  private carPipes?: { normal: Record<Way, GPURenderPipeline[]>; xray: Record<Way, GPURenderPipeline>; statNormal: Record<Way, GPURenderPipeline>; statXray: Record<Way, GPURenderPipeline>; pins: Record<Way, GPURenderPipeline> };
  private signPipes?: Record<Way, GPURenderPipeline>;
  /** Height the tunnel layer and station markers are built for. */
  private defaultLine = '#708270';
  /** The station whose interior is loaded, if the view has come near one; what of the street markers it replaces. */
  inside: Interior | null = null; private loading = false; private gone = false; private hush = false;
  private ranges: { name: string; verts: [number, number]; signs: [number, number] }[] = [];
  private settled = new Set<string>(['Bayfront']);
  private foot?: { walker: Walker; ground(x: number, y: number): number };

  constructor(r: Renderer, data: RailData, wake: () => void, foot?: { walker: Walker; ground(x: number, y: number): number }) {
    this.r = r; this.data = data; this.table = buildShapes(); this.foot = foot; this.wake = wake; settle(data);
    const { device } = r, U = GPUBufferUsage;
    this.shapesBuf = device.createBuffer({ label: 'rail shapes', size: Math.max(16, this.table.shapes.byteLength), usage: U.STORAGE | U.COPY_DST });
    device.queue.writeBuffer(this.shapesBuf, 0, this.table.shapes as Float32Array<ArrayBuffer>);

    // Trains: one model per stock, assigned to a route from the list for its line; several trains per route, evenly spread.
    for (const route of data.routes) {
      const stocks = LINE_STOCK[route.line] ?? LINE_STOCK.NS!;
      const isLrt = stocks.some((id) => STOCK[id]?.lrt);
      const n = Math.max(1, Math.round(route.len / (isLrt ? 5200 : route.line === 'SE' ? 3000 : 13500)));
      const seed = [...route.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
      for (let i = 0; i < n; i++) {
        const stock = STOCK[stocks[(i + seed) % stocks.length]!]!;
        const layout = carLayout(stock).map((c) => ({ offset: c.offset, kind: c.kind }));
        const stops = route.stops, run = !route.loop && stops.length ? stops[stops.length - 1]![0] : route.len;
        const s = route.loop ? (i + .37) / n * route.len : (i + .2) / n * run;
        let next = stops.findIndex((q) => q[0] > s + 2); if (next < 0) next = route.loop ? 0 : stops.length;
        this.trains.push({ route, stock, layout, s, v: stock.lrt ? 6 : 10, next, dwell: 0, finished: false,
          cruise: stock.lrt ? 9.5 : route.line === 'SE' ? 7 : 17, accel: 1.1, brake: 1.05, dwellFor: stock.lrt ? 8 : 13 });
      }
    }
    const maxCars = this.trains.reduce((a, t) => a + t.layout.length, 0);
    this.normalData = new Float32Array(Math.max(1, maxCars) * 12); this.xrayData = new Float32Array(Math.max(1, maxCars) * 12);
    this.normalBuf = device.createBuffer({ label: 'rail cars', size: this.normalData.byteLength, usage: U.STORAGE | U.COPY_DST });
    this.xrayBuf = device.createBuffer({ label: 'rail tunnels cars', size: this.xrayData.byteLength, usage: U.STORAGE | U.COPY_DST });
    for (const [k, v] of Object.entries(data.lines)) { const n = parseInt(v.colour.slice(1), 16); this.lineRgb[k] = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
    // Screen-space pins at station centres and on every train, so both can be found at city scale and fade out when the 3D model is close.
    const stationPins: number[] = [];
    for (const s of data.stations) {
      if (!s.lines.length || !s.exits.length) continue;
      const c = this.lineRgb[s.lines[0]!] ?? this.lineRgb.SK ?? [.5, .5, .5], z = s.exits.reduce((a, e) => a + e[3], 0) / s.exits.length + 2.2;
      stationPins.push(s.x, s.y, z, 3.4, c[0]!, c[1]!, c[2]!, .96);
    }
    this.stationPins = stationPins.length / 8;
    this.pinData = new Float32Array(stationPins.length + Math.max(1, maxCars) * 8); this.pinData.set(stationPins);
    this.pinBuf = device.createBuffer({ label: 'rail pins', size: Math.max(16, this.pinData.byteLength), usage: U.STORAGE | U.COPY_DST });

    // Static geometry: station shells, entrances, signs and tunnel portals are drawn normally; tunnel tubes are drawn as a cutaway.
    const normal = new Pile(), xray = new Pile(), signPile = new SignPile();
    this.stationShells(normal, signPile);
    this.stationMarkers(normal, signPile);
    this.tunnelTubes(xray);
    this.portals(normal);
    const nv = normal.a.length / 10, xv = xray.a.length / 10;
    this.normalStat = nv; this.xrayStat = xv; this.xrayStart = nv;
    const both = new Float32Array(normal.a.length + xray.a.length);
    both.set(normal.a, 0); both.set(xray.a, normal.a.length);
    this.staticBuf = device.createBuffer({ label: 'rail static', size: Math.max(40, both.byteLength), usage: U.VERTEX | U.COPY_DST });
    device.queue.writeBuffer(this.staticBuf, 0, both);
    const sd = signPile.done(); this.signVerts = sd.length / 8;
    this.signBuf = device.createBuffer({ label: 'rail signs', size: Math.max(32, sd.byteLength), usage: U.VERTEX | U.COPY_DST });
    device.queue.writeBuffer(this.signBuf, 0, sd);

    const carLayoutG = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    this.normalBind = r.layerBind(carLayoutG, [this.shapesBuf, this.normalBuf]);
    this.xrayBind = r.layerBind(carLayoutG, [this.shapesBuf, this.xrayBuf]);
    const statLayout = r.layerLayout([], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    this.staticBind = r.layerBind(statLayout, []);
    const pinLayout = r.layerLayout([{ type: 'read-only-storage' }], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    this.pinBind = r.layerBind(pinLayout, [this.pinBuf]);
    const signLayout = r.layerLayout([], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    this.signBaseBind = r.layerBind(signLayout, []);
    const signTex = this.signTexture();
    const signOwnLayout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} }, { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} }] });
    this.signOwnBind = device.createBindGroup({ layout: signOwnLayout, entries: [{ binding: 0, resource: signTex.createView() }, { binding: 1, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 }) }] });
    const signPipeLayout = device.createPipelineLayout({ bindGroupLayouts: [signLayout, signOwnLayout] });

    const carModule = device.createShaderModule({ code: CAR_SHADER }), statModule = device.createShaderModule({ code: STATIC_SHADER }), pinModule = device.createShaderModule({ code: PIN_SHADER });
    const signModule = device.createShaderModule({ code: SIGN_SHADER });
    const signAttr: GPUVertexBufferLayout = { arrayStride: 32, stepMode: 'vertex', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x2' }] };
    const makeSign = (count: number, write: boolean) => device.createRenderPipelineAsync({ layout: signPipeLayout, vertex: { module: signModule, entryPoint: 'vsSign', buffers: [signAttr] },
      fragment: { module: signModule, entryPoint: 'fsSign', targets: [{ format: r.fmt }] }, primitive: { cullMode: 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: write, depthCompare: 'greater-equal' } });
    const blend: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
    const attr: GPUVertexBufferLayout = { arrayStride: 40, stepMode: 'vertex', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x4' }] };
    const make = (module: GPUShaderModule, layout: GPUBindGroupLayout, vs: string, fs: string, count: number, depth: GPUCompareFunction, write: boolean, buffers: GPUVertexBufferLayout[]) =>
      device.createRenderPipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module, entryPoint: vs, buffers },
        fragment: { module, entryPoint: fs, targets: [{ format: r.fmt, blend: { color: blend, alpha: blend } }] }, primitive: { cullMode: 'none' },
        multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: write, depthCompare: depth } });

    void (async () => {
      this.mendCars = await r.mendPipe(carModule, carLayoutG, 'vsCar', false);
      const normalCarPipes = await r.layerPipes(carModule, carLayoutG, ['vsCar'], false);
      const [nq, ns, no] = await Promise.all([make(carModule, carLayoutG, 'vsCar', 'fsXray', 1, 'always', false, []), make(carModule, carLayoutG, 'vsCar', 'fsXray', SAMPLES, 'always', false, []), make(carModule, carLayoutG, 'vsCar', 'fsXray', SAMPLES, 'always', false, [])]);
      const sn = { quick: await make(statModule, statLayout, 'vsStatic', 'fs', 1, 'greater-equal', true, [attr]), smooth: await make(statModule, statLayout, 'vsStatic', 'fs', SAMPLES, 'greater-equal', true, [attr]), over: await make(statModule, statLayout, 'vsStatic', 'fs', SAMPLES, 'greater-equal', false, [attr]) };
      const sx = { quick: await make(statModule, statLayout, 'vsXray', 'fsXrayStatic', 1, 'always', false, [attr]), smooth: await make(statModule, statLayout, 'vsXray', 'fsXrayStatic', SAMPLES, 'always', false, [attr]), over: await make(statModule, statLayout, 'vsXray', 'fsXrayStatic', SAMPLES, 'always', false, [attr]) };
      const pp = { quick: await make(pinModule, pinLayout, 'vsPin', 'fsPin', 1, 'always', false, []), smooth: await make(pinModule, pinLayout, 'vsPin', 'fsPin', SAMPLES, 'always', false, []), over: await make(pinModule, pinLayout, 'vsPin', 'fsPin', SAMPLES, 'always', false, []) };
      const sp = { quick: await makeSign(1, true), smooth: await makeSign(SAMPLES, true), over: await makeSign(SAMPLES, false) };
      this.carPipes = { normal: normalCarPipes, xray: { quick: nq, smooth: ns, over: no }, statNormal: sn, statXray: sx, pins: pp }; this.signPipes = sp; wake();
    })().catch(console.error);
  }

  /** An atlas of station name boards: line-code capsules, the station name, and a line-colour stripe. */
  private signTexture(): GPUTexture {
    const W = 4096, H = 1152, CW = 256, CH = 96, COLS = 16, ROWS = 12, LEVELS = 6;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
    g.fillStyle = '#17191a'; g.fillRect(0, 0, W, H);
    const PREFIX: Record<string, string> = { NS: 'NS', EW: 'EW', NE: 'NE', CC: 'CC', CE: 'CC', DT: 'DT', TE: 'TE', BP: 'BP', SW: 'SK', SE: 'SK', ST: 'SK', PW: 'PG', PE: 'PG', PT: 'PG' };
    this.data.stations.forEach((s, i) => {
      if (i >= COLS * ROWS) return; const x = (i % COLS) * CW, y = Math.floor(i / COLS) * CH;
      g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip();
      g.fillStyle = '#24251f'; g.fillRect(x, y, CW, CH);
      g.strokeStyle = '#d8d8cf'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, CW - 6, CH - 6);
      let tx = x + 10;
      for (const code of s.codes.slice(0, 2)) {
        const pre = (code.match(/^[A-Z]+/) || [''])[0], line = PREFIX[pre] ?? s.lines[0] ?? 'SK', col = this.data.lines[line]?.colour ?? this.defaultLine;
        const n = parseInt(col.slice(1), 16), lum = (((n >> 16) & 255) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) / 255;
        g.font = "700 17px 'Hanken Grotesk', Arial, sans-serif"; const tw = Math.ceil(g.measureText(code).width), w = Math.min(70, tw + 16);
        if (tx + w > x + CW - 8) break;
        g.fillStyle = col; g.beginPath(); g.roundRect(tx, y + 9, w, 24, 12); g.fill();
        g.fillStyle = lum > .62 ? '#24251f' : '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(code, tx + w / 2, y + 22); tx += w + 5;
      }
      let px = 29; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#f5f3ec';
      const name = s.name.length > 26 ? s.name.slice(0, 25) + '…' : s.name;
      do { g.font = `700 ${px}px 'Hanken Grotesk', Arial, sans-serif`; px--; } while (g.measureText(name).width > CW - 20 && px > 14);
      g.fillText(name, x + 10, y + 72);
      const col = this.data.lines[s.lines[0] ?? '']?.colour ?? this.defaultLine; g.fillStyle = col; g.fillRect(x + 4, y + CH - 8, CW - 8, 4);
      g.restore();
    });
    const tex = this.r.device.createTexture({ size: [W, H], format: 'rgba8unorm', mipLevelCount: LEVELS, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    let src: HTMLCanvasElement = c;
    for (let k = 0; k < LEVELS; k++) {
      const w = Math.max(1, W >> k), h = Math.max(1, H >> k);
      if (k) { const q = document.createElement('canvas'); q.width = w; q.height = h; const qg = q.getContext('2d')!; qg.imageSmoothingQuality = 'high'; qg.drawImage(src, 0, 0, w, h); src = q; }
      this.r.device.queue.copyExternalImageToTexture({ source: src }, { texture: tex, mipLevel: k }, [w, h]);
    }
    return tex;
  }

  /** Platforms, roof and name boards at stations whose line runs above ground. Where the map's own building roofs a station, only the platforms. */
  private stationShells(p: Pile, signs: SignPile) {
    const concrete = rgba('#b7bab6'), yellow = rgba('#e2b52a'), roofCol = rgba('#d8dde0'), steel = rgba('#8d9497');
    // Reference roofs of the East-West line: white concrete vaulted ribs east of the city, and Eunos' pitched terracotta tile roof.
    const VAULT = new Set(['Tampines', 'Simei', 'Bedok', 'Kembangan', 'Tanah Merah', 'Pasir Ris', 'Paya Lebar', 'Aljunied', 'Kallang']);
    const PITCH = new Set(['Eunos', 'Admiralty', 'Sembawang', 'Canberra', 'Yishun', 'Khatib']);
    for (const sh of stationShells(this.data)) {
      const col = rgba(this.data.lines[sh.line]?.colour ?? this.defaultLine), name = this.data.stations[sh.station]?.name ?? '';
      const box = (q: Piece, ac: number, z0: number, z1: number, along: number, across: number, c: [number, number, number, number]) => p.box(q.x - Math.sin(q.yaw) * ac, q.y + Math.cos(q.yaw) * ac, z0, z1, q.yaw, along, across, c);
      sh.platforms.forEach((q, i) => {
        const top = q.z + 1.1;
        box(q, 0, top - .55, top, q.len + .1, q.width, concrete);
        for (const side of [-1, 1]) box(q, side * (q.width / 2 - .2), top, top + .03, q.len + .1, .24, yellow);
        if (!sh.roofed && i % 4 === 1) box(q, 0, top, q.z + 5.7, .42, .42, steel);
      });
      const vault = VAULT.has(name), pitched = PITCH.has(name);
      if (sh.roofed) continue;
      if (vault || pitched) {
        const cream = rgba('#e9e6de'), rib = rgba('#f7f5ee'), tile = rgba('#9a573e'), ridgeC = rgba('#5c3d2f'), eave = rgba('#eee6d6');
        for (const q of sh.roof) {
          const c = Math.cos(q.yaw), s2 = Math.sin(q.yaw), P = (al: number, ac: number, dz: number): [number, number, number] => [q.x + c * al - s2 * ac, q.y + s2 * al + c * ac, q.z + dz];
          const addQ = (a: [number, number, number], b: [number, number, number], c2: [number, number, number], d: [number, number, number], cc: [number, number, number, number]) => {
            const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
            p.quad([a, b, c2, d], [nx, ny, nz], cc);
          };
          const half = q.width / 2 + .35, len = q.len + .08, h0 = -len / 2;
          if (vault) {
            const eaveZ = 4.15, rise = 2.15, N = 8;
            for (let i = 0; i < N; i++) {
              const ta = i / N, tb = (i + 1) / N, ac0 = -half + 2 * half * ta, ac1 = -half + 2 * half * tb;
              const z0 = eaveZ + rise * Math.pow(Math.sin(Math.PI * ta), .72), z1 = eaveZ + rise * Math.pow(Math.sin(Math.PI * tb), .72);
              for (const [a0, a1, cc] of [[h0, h0 + .42, rib], [h0 + .42, h0 + len, cream]] as [number, number, [number, number, number, number]][]) {
                addQ(P(a0, ac0, z0), P(a1, ac0, z0), P(a1, ac1, z1), P(a0, ac1, z1), cc);
              }
            }
            // eave beams: line-coloured fascia under the white vault, terracotta brown at Tampines as in photos
            const fascia = name === 'Tampines' ? tile : col;
            for (const side of [-1, 1]) {
              box(q, side * (half - .12), q.z + eaveZ - .42, q.z + eaveZ - .02, len, .24, fascia);
              box(q, side * (half - .12), q.z + eaveZ - .48, q.z + eaveZ - .42, len, .1, eave);
            }
            // deep terracotta beam over the platform edge (Tampines)
            if (name === 'Tampines') box(q, 0, q.z + 4.55, q.z + 4.95, len, q.width * .55, tile);
          } else {
            const eaveZ = 4.15, ridgeZ = 6.05, ridge = eaveZ + (ridgeZ - eaveZ) * 1.05;
            for (const side of [-1, 1]) {
              addQ(P(h0, 0, ridge), P(h0 + len, 0, ridge), P(h0 + len, side * half, eaveZ), P(h0, side * half, eaveZ), tile);
              // pale timber eave fascia and dark ridge cap
              box(q, side * (half - .12), q.z + eaveZ - .32, q.z + eaveZ - .03, len, .22, eave);
            }
            box(q, 0, q.z + ridge - .05, q.z + ridge + .1, len, .28, ridgeC);
            box(q, 0, q.z + 4.45, q.z + 4.7, len, q.width * .25, col);
          }
        }
      } else {
        for (const q of sh.roof) {
          const z = q.z + 5.7;
          box(q, 0, z, z + .32, q.len + .1, q.width, roofCol);
          for (const side of [-1, 1]) box(q, side * (q.width / 2 - .1), z - .06, z + .44, q.len + .1, .22, col);
        }
      }
      const q = sh.roof[sh.roof.length >> 1];
      if (q) for (const side of [-1, 1]) signs.sign(q.x, q.y, q.z + 4.28, q.z + 5.58, q.yaw + side * Math.PI / 2, q.width / 2 + .14, 3.45, sh.station);
    }
  }

  /** Station entrances at every LTA exit: a small canopy, line-colour fascia, posts, railings and a name board. */
  private stationMarkers(p: Pile, signs: SignPile) {
    const grey = rgba('#8e9496'), roofCol = rgba('#dfe3e4'), rail = rgba('#8d9a9f'), dark = rgba('#25282a');
    for (let si = 0; si < this.data.stations.length; si++) {
      const s = this.data.stations[si]!; if (!s.lines.length || !s.exits.length) continue;
      const v0 = p.a.length / 10, s0 = signs.a.length / 8;
      const bands = s.lines.slice(0, 2).map((l) => rgba(this.data.lines[l]?.colour ?? this.defaultLine));
      for (const [, x, y, z, indoors] of s.exits) {
        if (indoors) continue;                       // the way out is inside a building, which the map already draws
        const yaw = Math.atan2(y - s.y, x - s.x), fx = Math.cos(yaw), fy = Math.sin(yaw), lx = -fy, ly = fx;
        const at = (al: number, ac: number): [number, number] => [x + fx * al + lx * ac, y + fy * al + ly * ac];
        const box = (al: number, ac: number, z0: number, z1: number, along: number, across: number, c: [number, number, number, number]) => { const [bx, by] = at(al, ac); p.box(bx, by, z0, z1, yaw, along, across, c); };
        // canopy roof, fascia and posts
        box(1.1, 0, z + 3.0, z + 3.22, 3.6, 3.0, roofCol);
        for (const side of [-1, 1]) box(1.1, side * 1.46, z + 2.78, z + 3.02, 3.7, .16, bands[0]!);
        for (const al of [-.55, 2.75]) for (const side of [-1, 1]) box(al, side * 1.35, z, z + 3.0, .14, .14, grey);
        for (const side of [-1, 1]) box(1.1, side * 1.42, z + .85, z + 1.25, 2.7, .07, rail);
        // station name board across the outer end
        signs.sign(x, y, z + 1.86, z + 2.88, yaw, 2.96, 2.72, si);
        // small line-colour post to the side of the entrance
        const [px, py] = at(.3, -1.9);
        p.box(px, py, z, z + 2.1, yaw, .15, .15, grey);
        for (let i = 0; i < bands.length; i++) p.box(px, py, z + 1.62 + i * .23, z + 1.83 + i * .23, yaw, .19, .95, bands[i]!);
        p.box(px, py, z + 2.1, z + 2.22, yaw, .21, 1.0, dark);
      }
      this.ranges.push({ name: s.name, verts: [v0, p.a.length / 10], signs: [s0, signs.a.length / 8] });
    }
  }

  /** Tunnel portals where an underground route meets the open air. */
  private portals(p: Pile) {
    const concrete = rgba('#a7abad');
    for (const route of this.data.routes) {
      const pts = route.pts;
      for (let i = 0; i + 1 < pts.length; i++) {
        if (pts[i]![3] === pts[i + 1]![3]) continue;
        const a = pts[i]!, b = pts[i + 1]!, p0 = a[3] === 1 ? a : b;
        const dx = b[0] - a[0], dy = b[1] - a[1], yaw = Math.atan2(dy, dx) + (a[3] === 1 ? 0 : Math.PI), lx = -Math.sin(yaw), ly = Math.cos(yaw);
        for (const lat of [-2.55, 2.55]) p.box(p0[0] + lx * lat, p0[1] + ly * lat, p0[2] - .3, p0[2] + 4.4, yaw, .9, .75, concrete);
        p.box(p0[0], p0[1], p0[2] + 4.05, p0[2] + 4.8, yaw, 1.0, 5.85, concrete);
      }
    }
  }

  /** Tunnel tubes in pale blue with the line colour down the middle, for the cutaway view underground. */
  private tunnelTubes(p: Pile) {
    // faint: it lies over everything, streets and trees included
    const wall = rgba('#a8c6df', .07), roof = rgba('#86a4bf', 0), edge = rgba('#e2f0ff', .12), darkEdge = rgba('#c3d8ec', .08);
    for (const t of this.data.tunnels) {
      const pts = t.pts, hex = this.data.lines[t.line]?.colour ?? this.defaultLine, line = rgba(hex, .5), soft = rgba(hex, .08), half = 2.3, height = 4.6;
      if (pts.length < 2) continue;
      const P = (q: [number, number, number], nx: number, ny: number, side: number, up: number): [number, number, number] => [q[0] + nx * side, q[1] + ny * side, q[2] + up];
      for (let i = 0; i + 1 < pts.length; i += 2) {
        const a = pts[i]!, b = pts[Math.min(pts.length - 1, i + 2)]!;
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        const Q = (q: [number, number, number], side: number, up: number) => P(q, nx, ny, side, up);
        const La = Q(a, -half, -.25), Ra = Q(a, half, -.25), Lb = Q(b, -half, -.25), Rb = Q(b, half, -.25), Lta = Q(a, -half, height), Rta = Q(a, half, height), Ltb = Q(b, -half, height), Rtb = Q(b, half, height);
        p.quad([La, Lb, Ltb, Lta], [-nx, -ny, 0], wall);
        p.quad([Ra, Rb, Rtb, Rta], [nx, ny, 0], wall);
        p.quad([Lta, Ltb, Rtb, Rta], [0, 0, 1], roof);
        // bright roof edges, a coloured route band, and the two rails
        const e = .18;
        p.quad([Q(a, -half, height), Q(b, -half, height), Q(b, -half + e, height), Q(a, -half + e, height)], [0, 0, 1], edge);
        p.quad([Q(a, half - e, height), Q(b, half - e, height), Q(b, half, height), Q(a, half, height)], [0, 0, 1], edge);
        p.quad([Q(a, -half, .05), Q(b, -half, .05), Q(b, -half + .14, .05), Q(a, -half + .14, .05)], [0, 0, 1], darkEdge);
        p.quad([Q(a, half - .14, .05), Q(b, half - .14, .05), Q(b, half, .05), Q(a, half, .05)], [0, 0, 1], darkEdge);
        p.quad([Q(a, -.34, .07), Q(b, -.34, .07), Q(b, .34, .07), Q(a, .34, .07)], [0, 0, 1], soft);
        p.quad([Q(a, -.8, .08), Q(b, -.8, .08), Q(b, -.66, .08), Q(a, -.66, .08)], [0, 0, 1], line);
        p.quad([Q(a, .66, .08), Q(b, .66, .08), Q(b, .8, .08), Q(a, .8, .08)], [0, 0, 1], line);
      }
      // close the two ends with a cross-section outline so a cut tunnel reads as a tube
      for (const e of [0, pts.length - 1]) {
        const q = pts[e]!, nb = pts[Math.min(pts.length - 1, 2)]!, pa = pts[Math.max(0, pts.length - 3)]!;
        const dx = nb[0] - pa[0], dy = nb[1] - pa[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = .18;
        const at = (side: number, up: number): [number, number, number] => [q[0] + nx * side, q[1] + ny * side, q[2] + up];
        for (const side of [-half, half]) {
          const x = side, ix = side > 0 ? side - w : side + w;
          p.quad([at(x, -.25), at(ix, -.25), at(ix, height), at(x, height)], [0, 0, side > 0 ? 1 : -1], edge);
        }
        p.quad([at(-half, height), at(half, height), at(half - w, height - w), at(-half + w, height - w)], [0, 0, 1], edge);
      }
    }
  }

  private calls?: { route: Route; stop: number; wait: number }[];
  /** Trains come far apart in the city. While someone is down in a station, one is brought up from out of sight whenever a platform has gone without for long. */
  private serve(dt: number) {
    const si = this.data.stations.findIndex((s) => s.name === this.inside!.plan.site.name);
    this.calls ??= this.data.routes.flatMap((route) => route.stops.some((q) => q[1] === si) ? [{ route, stop: route.stops.findIndex((q) => q[1] === si), wait: 0 }] : []).map((c, i) => ({ ...c, wait: i * 7 }));
    for (const c of this.calls) {
      const L = c.route.len, at = c.route.stops[c.stop]![0], mine = this.trains.filter((t) => t.route === c.route), ahead = (t: Train) => (at - t.s + L) % L;
      if (mine.some((t) => (t.next === c.stop && ahead(t) < 400) || Math.abs(t.s - at) < 90)) { c.wait = 25; continue; }
      if ((c.wait -= dt) > 0) continue;
      const t = mine.sort((a, b) => ahead(b) - ahead(a))[0]; if (t) Object.assign(t, { s: (at - 200 + L) % L, next: c.stop, v: t.cruise, dwell: 0, finished: false });
    }
  }

  /** Move every train along its route, slowing and stopping at stations. */
  advance(dt: number): boolean {
    if (this.inside && this.r.inside) this.serve(dt);
    for (const t of this.trains) this.step(t, dt);
    this.due = true; return true;
  }
  private step(t: Train, dt: number) {
    const L = t.route.len, stops = t.route.stops;
    if (t.dwell > 0) { t.dwell -= dt; if (t.dwell > 0) return; if (t.finished) { t.finished = false; t.s = 0; t.next = 0; t.v = 0; } }
    if (!stops.length) { t.s += t.cruise * dt; if (t.s >= L) t.s = t.route.loop ? t.s % L : 0; return; }
    let stopD: number, isEnd = false;
    if (t.next >= stops.length) { stopD = L; isEnd = true; } else stopD = stops[t.next]![0];
    let target = stopD; if (target < t.s - 1e-4) target += L;
    const dist = Math.max(0, target - t.s);
    const vmax = Math.min(t.cruise, Math.sqrt(2 * t.brake * Math.max(0, dist - .8)) + .15);
    t.v = t.v < vmax ? Math.min(vmax, t.v + t.accel * dt) : Math.max(vmax, t.v - t.brake * dt);
    if (dist < 1 && t.v < 1.2) {
      t.s = target >= L && t.route.loop ? target - L : Math.min(target, L); t.v = 0; t.dwell = t.dwellFor;
      if (isEnd) { if (t.route.loop) t.next = 0; else t.finished = true; } else { t.next++; if (t.next >= stops.length) { if (t.route.loop) t.next = 0; else t.finished = true; } }
      return;
    }
    t.s += t.v * dt;
    if (t.s >= target - .01) {
      t.s = target >= L && t.route.loop ? target - L : Math.min(target, L); t.v = 0; t.dwell = t.dwellFor;
      if (isEnd) { if (t.route.loop) t.next = 0; else t.finished = true; }
      else { t.next++; if (t.next >= stops.length) { if (t.route.loop) t.next = 0; else t.finished = true; } }
    } else if (t.s >= L) { if (t.route.loop) t.s -= L; else { t.s = L; t.v = 0; t.dwell = t.dwellFor; t.finished = true; } }
  }

  prepare(cam?: Camera) {
    this.due = false; if (!this.carPipes) return;
    if (cam) this.look(cam);
    let nn = 0, nx = 0, np = this.stationPins; const pos = { x: 0, y: 0, z: 0, yaw: 0, above: true };
    for (const t of this.trains) {
      const shapes = this.table.offsets, route = t.route, col = this.lineRgb[route.line] ?? [.5, .5, .5];
      for (const c of t.layout) {
        sample(route, t.s + c.offset, pos);
        const sh = shapes.get(t.stock.id + ':' + c.kind) as Shape | undefined; if (!sh) continue;
        const above = pos.above, data = above ? this.normalData : this.xrayData;
        const k = (above ? nn++ : nx++) * 12; if (k + 12 > data.length) { if (above) nn--; else nx--; continue; }
        data[k] = pos.x; data[k + 1] = pos.y; data[k + 2] = pos.z; data[k + 3] = pos.yaw;
        data[k + 4] = sh.first; data[k + 5] = sh.count; data[k + 6] = 0; data[k + 7] = 0;
        data[k + 8] = above ? 1 : .9; data[k + 9] = data[k + 10] = data[k + 11] = 0;
        const p = np++ * 8; if (p + 8 <= this.pinData.length) {
          this.pinData[p] = pos.x; this.pinData[p + 1] = pos.y; this.pinData[p + 2] = pos.z + 2.2; this.pinData[p + 3] = t.stock.lrt ? 2.5 : 2.2;
          this.pinData[p + 4] = col[0]; this.pinData[p + 5] = col[1]; this.pinData[p + 6] = col[2]; this.pinData[p + 7] = above ? .95 : .82;
        }
      }
    }
    this.normalCount = nn; this.xrayCount = nx; this.pinCount = np; this.drawn = nn + nx; const q = this.r.device.queue;
    if (nn) q.writeBuffer(this.normalBuf, 0, this.normalData, 0, nn * 12);
    if (nx) q.writeBuffer(this.xrayBuf, 0, this.xrayData, 0, nx * 12);
    if (np) q.writeBuffer(this.pinBuf, 0, this.pinData, 0, np * 8);
  }

  /** Fetch the nearest station's interior when someone on foot, or the view from close by, comes to it. */
  private look(cam: Camera) {
    const near = (s: Site, d: number) => Math.abs(cam.eye[0] - s.origin[0]) < d && Math.abs(cam.eye[1] - s.origin[1]) < d;
    this.hush = !!this.inside && cam.walk && near(this.inside.plan.site, 220);
    // one station at a time: let it go when the view has moved well away (never while someone is inside it)
    if (this.inside && !cam.walk) {
      const s = this.inside.plan.site, far = Math.hypot(cam.eye[0] - s.origin[0], cam.eye[1] - s.origin[1]) > 700;
      if (far) {
        this.r.indoors = null; this.r.inside = false; this.foot && (this.foot.walker.space = null);
        const old = this.inside; this.inside = null; this.hush = false;
        setTimeout(() => old.destroy(), 1200);   // let the last frames using its buffers finish first
      }
    }
    if (this.inside || this.loading || !this.foot || !(cam.walk || cam.cur.dist < 500)) return;
    // nearest station that has a line and mapped exits, within reach
    let best: { si: number; site: Site } | null = null, bd = 260;
    for (let si = 0; si < this.data.stations.length; si++) {
      const st = this.data.stations[si]!; if (!st.lines.length || !st.exits.length) continue;
      const d = Math.hypot(cam.eye[0] - st.x, cam.eye[1] - st.y); if (d >= bd) continue;
      const lr = layoutStation(this.data, si); if (!lr.site) continue;
      best = { si, site: lr.site }; bd = d;
    }
    if (!best) return;
    const { si, site } = best, at = this.data.stations[si]!;
    if (!this.settled.has(site.name)) { settle(this.data, [site]); this.settled.add(site.name); this.calls = undefined; }
    this.loading = true;
    void import('./station/interior.ts').then(({ Interior }) => {
      if (this.gone) { this.loading = false; return; }
      const colours = Object.fromEntries(Object.entries(this.data.lines).map(([k, v]) => [k, v.colour]));
      const room = new Interior(this.r, site, at.exits, this.foot!.ground, colours, { shapesBuf: this.shapesBuf, maxVerts: this.table.maxVerts, cars: () => { this.prepare(); return { data: this.xrayData, count: this.xrayCount }; } }, this.wake);
      this.loading = false; this.inside = room; this.foot!.walker.space = room.plan; this.r.indoors = (c) => (room.holds(c) ? room : null); this.wake();
    }).catch((e) => { console.error(e); this.loading = false; setTimeout(() => { this.loading = false; }, 30_000); });
  }

  draw(p: GPURenderPassEncoder, way: Way) {
    const pipes = this.carPipes; if (!pipes) return;
    // above-ground trains, hidden by what stands in front of them. Over the kept picture they write depth to hide their own far side, then put the city's depth back.
    if (this.normalCount) {
      p.setBindGroup(0, this.normalBind); p.setPipeline(pipes.normal[way === 'over' ? 'smooth' : way]![0]!); p.draw(this.table.maxVerts, this.normalCount, 0, 0);
      if (way === 'over') { this.r.mend(p, this.mendCars!); p.draw(this.table.maxVerts, this.normalCount, 0, 0); }
    }
    // cutaway: tunnel tubes, then trains inside them; put away on foot at a station, where it would lie over the stairs
    if (this.hush) return;
    p.setBindGroup(0, this.staticBind); p.setVertexBuffer(0, this.staticBuf);
    p.setPipeline(pipes.statXray[way]!);
    if (this.xrayStat) p.draw(this.xrayStat, 1, this.xrayStart);
    if (this.xrayCount) { p.setBindGroup(0, this.xrayBind); p.setPipeline(pipes.xray[way]!); p.draw(this.table.maxVerts, this.xrayCount, 0, 0); }
    if (this.pinCount) { p.setBindGroup(0, this.pinBind); p.setPipeline(pipes.pins[way]!); p.draw(6, this.pinCount, 0, 0); }
  }

  get deep() { return this.normalCount > 0 && !!this.mendCars; }

  /** Stations, entrances, signs and portals. They never move, so they are drawn with the city and hide one another as it does. */
  private drawStill(p: GPURenderPassEncoder, way: Way) {
    if (!this.carPipes) return;
    p.setBindGroup(0, this.staticBind); p.setVertexBuffer(0, this.staticBuf); p.setPipeline(this.carPipes.statNormal[way]!);
    // a station with its interior loaded draws its own entrances instead of the street markers
    const skip = this.inside?.ready ? this.ranges.find((q) => q.name === this.inside!.plan.site.name) : undefined;
    const shown = (all: number, range: [number, number] | undefined) => {
      if (!range) { p.draw(all, 1, 0, 0); return; }
      const [a, b] = range; if (a) p.draw(a, 1, 0, 0); if (all > b) p.draw(all - b, 1, b, 0);
    };
    if (this.normalStat) shown(this.normalStat, skip?.verts);
    if (this.signVerts && this.signPipes) { p.setBindGroup(0, this.signBaseBind); p.setBindGroup(1, this.signOwnBind); p.setVertexBuffer(0, this.signBuf); p.setPipeline(this.signPipes[way]!); shown(this.signVerts, skip?.signs); }
    this.inside?.drawStreet(p, way);
  }

  destroy() {
    this.gone = true; if (this.inside) { this.r.indoors = null; this.r.inside = false; if (this.foot) this.foot.walker.space = null; this.inside.destroy(); this.inside = null; }
    for (const b of [this.shapesBuf, this.normalBuf, this.xrayBuf, this.staticBuf, this.pinBuf, this.signBuf]) b.destroy();
    this.trains = [];
  }
}
