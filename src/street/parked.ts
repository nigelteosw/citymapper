import type { Camera } from '../view/camera.ts';
import type { Layer, Renderer, Way } from '../engine/renderer.ts';
import { columns } from '../engine/columns.ts';
import { SIMPLE } from '../engine/simple.ts';
import { KINDS } from './traffic.ts';
import { VEHICLE_COLOURS, vehicleTable } from './vehicles.ts';

const MAGIC = 0x314b5250, CELL = 500, WORDS = 4;
const NEAR = 420, FAR = 1400;
const GLASS = 1, DARK = 2, HEAD = 3, TAIL = 4, BOX = 5, SIGN = 6, GREY = 7, SHADOW = 8, BEAM = 9, HIDE = 12;
const AHEAD = 16, BEHIND = 32;
const N = KINDS.length;
const f = (v: number) => v.toFixed(4);
const list = (v: number[]) => v.map(f).join(', ');
const vec4 = (v: number[]) => `vec4f(${list(v)})`;
/** Offset from axle midpoint to geometric length centre, so each vehicle sits centred in its bay. */
const MID = KINDS.map((K) => K.base / 2 + K.nose - K.long / 2);

const SHADER = (near: number, far: number) => SIMPLE + /* wgsl */`
@group(0) @binding(4) var<storage, read> lots: array<u32>;
@group(0) @binding(5) var<storage, read> shapes: array<vec4f>;
const COLOURS = array<u32, ${N * 8}>(${VEHICLE_COLOURS.map((c) => c + 'u').join()});
const MID = array<f32, ${N}>(${list(MID)});
const CARGO = array<vec4f, ${N}>(${KINDS.map((k) => { const c = k.body.cargo; return vec4(c ? [c.painted ? 1 : 0, c.rib, c.ribFreq, 0] : [0, 0, 0, 0]); }).join(', ')});
struct ParkedCar { mid: vec3f, f: vec3f, l: vec3f, kind: u32, col: u32 }
fn loadCar(ii: u32) -> ParkedCar {
  let w = ii * ${WORDS}u; let bits = lots[w + 3u];
  let x = bitcast<f32>(lots[w]); let y = bitcast<f32>(lots[w + 1u]); let z = bitcast<f32>(lots[w + 2u]);
  let ang = f32(bits & 255u) / 128.0 * 3.14159265; let f = vec3f(cos(ang), sin(ang), 0.0); let l = vec3f(-f.y, f.x, 0.0);
  return ParkedCar(vec3f(x - view.camFloor.x, y - view.camFloor.y, z) - view.camFrac.xyz, f, l, (bits >> 8u) & 15u, (bits >> 12u) & 7u);
}
@vertex fn vsShadow(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let c = loadCar(ii); let d = length(c.mid); let size = 1.0 - smoothstep(${FAR * .82}.0, ${FAR}.0, d); if (size <= 0.0) { return none(); }
  let m = shapes[c.kind * ${near}u + vi]; let tag = bitcast<u32>(m.w); let role = (tag >> 24u) & 15u; if (role != ${SHADOW}u) { return none(); }
  let n8 = unpack4x8snorm(tag).xyz; let lit = sunlight(c.mid + vec3f(0.0, 0.0, 1.0), vec3f(0, 0, 1)) / max(scene.sun.z, 0.02);
  let lean = -scene.sun.xy / max(scene.sun.z, 0.35) * m.z * 0.45;
  let foot = c.mid + (c.f * (m.x - MID[c.kind]) + c.l * m.y) * size + vec3f(lean * lit * size, 0.05);
  var o: O; o.pos = onRoad(foot); o.uv = n8.xy; o.soft = 3.0; o.col = vec4f(0.0, 0.0, 0.0, mix(0.3, 0.62, lit) * (1.0 - 0.5 * scene.night)); return o;
}
fn body(vi: u32, ii: u32, first: u32, count: u32) -> O {
  let c = loadCar(ii); let d = length(c.mid); let size = 1.0 - smoothstep(${FAR * .82}.0, ${FAR}.0, d); if (size <= 0.0) { return none(); }
  let m = shapes[first + c.kind * count + vi]; let tag = bitcast<u32>(m.w); let flags = tag >> 24u; let role = flags & 15u;
  if (role == ${HIDE}u || role == ${SHADOW}u || role >= ${BEAM}u) { return none(); }
  let ahead = dot(c.f, c.mid) < 0.0; if (((flags & ${AHEAD}u) != 0u && !ahead) || ((flags & ${BEHIND}u) != 0u && ahead)) { return none(); }
  let n8 = unpack4x8snorm(tag).xyz; let up = vec3f(0.0, 0.0, 1.0);
  let rel = c.mid + (c.f * (m.x - MID[c.kind]) + c.l * m.y + up * m.z) * size;
  let n = c.f * n8.x + c.l * n8.y + up * n8.z;
  let lit = sunlight(c.mid + vec3f(0.0, 0.0, 1.0), up) / max(scene.sun.z, 0.02);
  let paint = hex(COLOURS[c.kind * 8u + c.col]); var col = paint;
  switch role {
    case ${GLASS}u: { col = hex(0x2a3238u) + scene.skyLow.rgb * 0.10; }
    case ${DARK}u: { col = hex(0x26282au); }
    case ${GREY}u: { col = hex(0xc9cccbu); }
    case ${HEAD}u: { col = hex(0xe8e8e0u); }
    case ${TAIL}u: { col = hex(0x8e2420u); }
    case ${SIGN}u: { col = hex(0xdad8ccu); }
    case ${BOX}u: { let cargo = CARGO[c.kind]; col = mix(hex(0xe4e3deu), paint * 0.9, cargo.x); }
    default: {}
  }
  var o: O; o.soft = 0.0; o.uv = vec2f(0.0); o.pos = onRoad(rel);
  o.col = finish(col * (ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0) * lit), c.mid); return o;
}
@vertex fn vsNear(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O { return body(vi, ii, 0u, ${near}u); }
@vertex fn vsFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O { return body(vi, ii, ${near * N}u, ${far}u); }
`;

/** Static parked vehicles in open-air carparks, bus depots and heavy-vehicle parks. Drawn with the city so they cost nothing at rest. */
export class Parked implements Layer {
  readonly count: number; drawn = 0;
  private bind: GPUBindGroup; private pipes?: Record<Way, GPURenderPipeline[]>;
  private verts: [number, number];
  private cells: { x: number; y: number; z: number; a: number; b: number }[] = [];
  private runs: [number, number, boolean][] = [];

  constructor(r: Renderer, raw: Uint8Array, wake: () => void) {
    const h = new Uint32Array(raw.slice(0, 8).buffer); if (h[0] !== MAGIC) throw new Error('not parked vehicles');
    const n = this.count = h[1]!;
    const [near, nv] = vehicleTable(true), [far, fv] = vehicleTable(false); this.verts = [nv, fv];
    const [x, y, z, turn, kind, col] = n ? columns(raw, 8, Array<number>(6).fill(n)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array] : [new Int32Array(0), new Int32Array(0), new Int32Array(0), new Int32Array(0), new Int32Array(0), new Int32Array(0)];
    const at = (i: number) => Math.floor(y[i]! / 8 / CELL) * 1000 + Math.floor(x[i]! / 8 / CELL);
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => at(a) - at(b));
    const buf = new Float32Array(Math.max(1, n) * WORDS), u = new Uint32Array(buf.buffer);
    let last = -1;
    order.forEach((i, k) => {
      const zi = z[i]! / 20 - 60;
      buf[k * WORDS] = x[i]! / 8; buf[k * WORDS + 1] = y[i]! / 8; buf[k * WORDS + 2] = zi;
      u[k * WORDS + 3] = (turn[i]! & 255) | (kind[i]! & 15) << 8 | (col[i]! & 7) << 12;
      const c = at(i);
      if (c !== last) { last = c; this.cells.push({ x: (c % 1000 + .5) * CELL, y: (Math.floor(c / 1000) + .5) * CELL, z: zi, a: k, b: k }); }
      const q = this.cells.at(-1)!; q.b = k + 1; q.z = Math.max(q.z, zi);
    });
    const { device } = r, U = GPUBufferUsage;
    const lots = device.createBuffer({ label: 'parked', size: buf.byteLength, usage: U.STORAGE | U.COPY_DST }); device.queue.writeBuffer(lots, 0, buf);
    const shapes = device.createBuffer({ label: 'parked-shapes', size: near.byteLength + far.byteLength, usage: U.STORAGE | U.COPY_DST });
    device.queue.writeBuffer(shapes, 0, near); device.queue.writeBuffer(shapes, near.byteLength, far);
    const layout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }]);
    this.bind = r.layerBind(layout, [lots, shapes]);
    void r.layerPipes(device.createShaderModule({ code: SHADER(nv, fv) }), layout, ['vsShadow', 'vsNear', 'vsFar'], true, 0).then((p) => { this.pipes = p; wake(); }).catch(console.error);
  }
  prepare(cam: Camera) {
    this.runs = []; this.drawn = 0; if (!this.count) return;
    const [ex, ey, ez] = cam.eye; if (ez > FAR + 250) return;
    const limit = FAR + 380, limit2 = limit * limit;
    for (const c of this.cells) {
      const x = c.x - ex, y = c.y - ey, z = c.z - ez, d2 = x * x + y * y + z * z; if (d2 > limit2) continue;
      if (cam.planes.some((p) => p[0]! * x + p[1]! * y + p[2]! * z + p[3]! < -390)) continue;
      const near = Math.sqrt(d2) - 380 < NEAR, q = this.runs.at(-1);
      if (q && q[1] === c.a && q[2] === near) q[1] = c.b; else this.runs.push([c.a, c.b, near]);
      this.drawn += c.b - c.a;
    }
  }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || !this.runs.length) return;
    const [shadow, near, far] = this.pipes[way]; p.setBindGroup(0, this.bind);
    p.setPipeline(shadow!); for (const [a, b] of this.runs) p.draw(6, b - a, 0, a);
    for (const [a, b, close] of this.runs) { p.setPipeline(close ? near! : far!); p.draw(close ? this.verts[0] : this.verts[1], b - a, 0, a); }
  }
}
