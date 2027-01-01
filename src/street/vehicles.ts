import { LUSTRE } from './bodywork.ts';
import { HANDLING, type Other } from '../drive/car.ts';
import type { Camera } from '../view/camera.ts';
import type { Layer, Renderer, Way } from '../engine/renderer.ts';
import { SIMPLE } from '../engine/simple.ts';
import { type Call, KINDS, TICK, WORDS, type Eye, type You } from './traffic.ts';
import { HOLDS, Near, STAGES } from './near.ts';
import { STYLE, VEHICLE_COLOURS, type VehicleSpec } from './vehicle-spec.ts';
import type { Ask, Step } from './traffic.worker.ts';

// --- shapes. Metres, x forward from midway between the axles, y left, z up. Triangles are in the order they are painted, since at rest
// vehicles are painted over a kept picture of the city without writing depth: a part drawn later may cover an earlier one, never the reverse.
const PAINT = 0, GLASS = 1, DARK = 2, HEAD = 3, TAIL = 4, BOX = 5, SIGN = 6, GREY = 7, SHADOW = 8, BEAM = 9, GLOW = 10, REAR = 11, HIDE = 12, BOARD = 13;
/** Drawn only when seen from ahead, or only from behind. */
const AHEAD = 16, BEHIND = 32;
type P3 = [number, number, number];
class Shape {
  v: number[] = [];
  private put(p: P3, n: P3, role: number) { const b = (k: number) => Math.round(n[k]! * 127) & 255; this.v.push(...p, new Float32Array(Uint32Array.of((b(0) | b(1) << 8 | b(2) << 16 | role << 24) >>> 0).buffer)[0]!); }
  quad(role: number, a: P3, b: P3, c: P3, d: P3) {
    const u = [0, 1, 2].map((k) => c[k]! - a[k]!) as P3, w = [0, 1, 2].map((k) => d[k]! - b[k]!) as P3, n: P3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, m = n.map((q) => q / l) as P3;
    for (const p of [a, b, c, a, c, d]) this.put(p, m, role);
  }
  /** A box that may taper: rear x and front x, half width and foot and top; sides without a role are left out. */
  loft(lo: [number, number, number, number], hi: [number, number, number, number], side: number, top = -1, front = side, back = side, when = 0) {
    const [a, b, w, z] = lo, [c, d, v, y] = hi, q = (r: number, ...p: [P3, P3, P3, P3]) => { if (r >= 0) this.quad(r | when, ...p); };
    q(back, [a, w, z], [a, -w, z], [c, -v, y], [c, v, y]); q(front, [b, -w, z], [b, w, z], [d, v, y], [d, -v, y]);
    q(side, [a, -w, z], [b, -w, z], [d, -v, y], [c, -v, y]); q(side, [b, w, z], [a, w, z], [c, v, y], [d, v, y]); q(top, [c, -v, y], [d, -v, y], [d, v, y], [c, v, y]);
  }
  /** A flat piece on a side: q is the side it faces, 1 for the left. */
  pane(role: number, a: P3, b: P3, c: P3, d: P3, q: number) { if (q > 0) this.quad(role, b, a, d, c); else this.quad(role, a, b, c, d); }
  wheels(xs: number[], w: number, r: number) {
    for (const x of xs) for (const s of [1, -1]) for (let k = 0; k < 4; k++) {   // six sides, as a fan
      const p = (i: number): P3 => [x + r * Math.cos(-s * i * Math.PI / 3), s * w, r + r * Math.sin(-s * i * Math.PI / 3)]; for (const q of [p(0), p(k + 1), p(k + 2)]) this.put(q, [0, s, 0], DARK);
    }
  }
  /** Round lights and ground patches: the corner (-1 to 1) travels in place of the normal. */
  card(role: number, at: (u: number, v: number) => P3) { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) this.put(at(u, v), [u, v, 0], role); }
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lamps = (s: Shape, spec: VehicleSpec, x0: number, x1: number, near: boolean) => {
  const b = spec.body, [fy, fz, fw, fh] = b.lamps.front, [ry, rz, rw, rh] = b.lamps.rear;
  if (near) {
    for (const side of [1, -1]) {
      s.quad(HEAD, [x1 + .015, side * fy - fw, fz - fh], [x1 + .015, side * fy + fw, fz - fh], [x1 + .015, side * fy + fw, fz + fh], [x1 + .015, side * fy - fw, fz + fh]);
      s.quad(TAIL, [x0 - .015, side * ry + rw, rz - rh], [x0 - .015, side * ry - rw, rz - rh], [x0 - .015, side * ry - rw, rz + rh], [x0 - .015, side * ry + rw, rz + rh]);
    }
  }
  for (const [role, x, y, z] of [[GLOW, x1 + .05, fy, fz], [REAR, x0 - .05, ry, rz]] as const) for (const side of near ? [1, -1] : [0]) s.card(role, () => [x, side * y, z + .08]);
};

function shape(spec: VehicleSpec, near: boolean): number[] {
  const s = new Shape(), K = spec, b = K.body, x1 = K.base / 2 + K.nose, x0 = x1 - K.long, w = K.half, tall = K.tall, z = b.clearance;
  s.card(SHADOW, (u, v) => [(x0 + x1) / 2 + u * (K.long / 2 + .35), v * (w + .35), tall]);
  s.card(BEAM, (u, v) => [x1 + 9 + u * 9, v * (2.3 + u * 1.3), 0]);
  // the same outline as the bodies close by, in a few flat faces
  const foot = (w: number, lo: number, hi: number) => s.loft([x0 + .1, x1 - .12, w * .95, lo], [x0 + .03, x1 - .03, w, hi], DARK);
  if (K.style === 'car' || K.style === 'van') {
    const [a, bTop, c, d] = b.line!, belt = b.waist, roof = b.roof, van = K.style === 'van', sill = b.sill ?? .27, [cf, ch] = van ? [.95, .86] : [.92, .76], nose = lerp(b.noseZ, belt, .35);
    if (near) {
      foot(w, z, sill); s.loft([x0, x1 - .02, w, sill], [x0 + .03, x1 - .06, w * .99, b.noseZ - .1], PAINT); s.loft([x0 + .03, x1 - .06, w * .99, b.noseZ - .1], [x0 + .1, x1 - .3, w * .92, nose], PAINT, PAINT);
      s.loft([x0 + .1, d + .25, w * .97, nose], [a < x0 + .3 ? x0 + .1 : x0 + .14, d, w * .92, belt], PAINT, PAINT); s.wheels(K.wheel.axles, w + .005, K.wheel.r);
    } else s.loft([x0, x1, w, sill], [x0 + .05, x1 - .2, w * .94, belt - .03], PAINT, PAINT);
    if (van) { const p = b.panel!; s.loft([a, p, w * cf, belt], [bTop, p, w * ch, roof], PAINT, PAINT, -1, near ? GLASS : PAINT); s.loft([p, d, w * cf, belt], [p, c, w * ch, roof], GLASS, PAINT, GLASS, -1); }
    else { const t = .9, at = (q: number, r: number) => lerp(q, r, t); s.loft([a, d, w * cf, belt], [at(a, bTop), at(d, c), w * at(cf, ch), at(belt, roof)], GLASS); s.loft([at(a, bTop), at(d, c), w * at(cf, ch), at(belt, roof)], [bTop, c, w * ch - .05, roof], PAINT, PAINT); }
    if (b.taxi) { const sx = (bTop + c) / 2 + .25; s.loft([sx - .09, sx + .09, .34, roof], [sx - .07, sx + .07, .32, roof + .15], SIGN, SIGN); }
  } else if (K.style === 'truck') {
    const cab = b.cab!, cargo = b.cargo!, cs = b.coach!, [g0, g1, gr, gf] = cs.side1!, cw = w - .03, lean = (q: number) => x1 - .02 - Math.max(0, q - g0) * cab.lean;
    const drawCab = (when: number) => {
      s.loft([cab.back, x1 - .05, cw * .97, z], [cab.back, x1 - .02, cw, z + .3], DARK, -1, DARK, DARK, when); s.loft([cab.back, x1 - .02, cw, z + .3], [cab.back, lean(cab.top - .1), cw * .96, cab.top - .1], PAINT, PAINT, PAINT, PAINT, when);
      for (const q of [1, -1]) s.pane(GLASS | when, [gr, q * (cw + .004), g0], [gf, q * (cw + .004), g0], [gf, q * (cw * .97 + .004), g1], [gr, q * (cw * .97 + .004), g1], q);
      const f = cs.front1![2] * w; s.quad(GLASS | when, [lean(g0) + .012, -f, g0], [lean(g0) + .012, f, g0], [lean(g1) + .012, f * .97, g1], [lean(g1) + .012, -f * .97, g1]);
    };
    drawCab(BEHIND);
    s.loft([cargo.x0, cargo.x1, w, cargo.floor], [cargo.x0, cargo.x1, w, cargo.top], BOX, BOX);
    s.loft([x0 + .05, cab.back, w * .42, cargo.floor - .36], [x0 + .05, cab.back, w * .42, cargo.floor - .04], DARK, DARK);
    if (near) s.wheels(K.wheel.axles, w - .01, K.wheel.r);
    drawCab(AHEAD);
  } else {
    const cs = b.coach!, top = K.tall, h = .16; foot(w, z, z + .3); s.loft([x0 + .01, x1 - .03, w, z + .3], [x0 + .02, x1 - .1, w * .97, top - h], PAINT); s.loft([x0 + .02, x1 - .1, w * .97, top - h], [x0 + .14, x1 - .24, w * .97 - .12, top], PAINT, PAINT);
    const in_ = (q: number) => w * (1 - .03 * (q - z) / (top - z)) + .006;
    for (const g of [cs.side1, cs.side2]) if (g) for (const q of [1, -1]) s.pane(GLASS, [g[2], q * in_(g[0]), g[0]], [g[3], q * in_(g[0]), g[0]], [g[3], q * in_(g[1]), g[1]], [g[2], q * in_(g[1]), g[1]], q);
    const end = (x: number, [lo, hi, f]: readonly number[], q: number) => s.pane(GLASS, [x, -q * f! * w, lo!], [x, q * f! * w, lo!], [x, q * f! * w, hi!], [x, -q * f! * w, hi!], -1);
    const bd = cs.board!; end(x1 - .015, [cs.front1![0] - .07, bd[0] + bd[1] + .05, .95], 1); if (cs.front2) end(x1 - .05, cs.front2, 1); for (const g of [cs.rear1, cs.rear2]) if (g) end(x0 - .005, g, -1);
    if (near) {
      s.pane(BOARD, [x1 + .01, -bd[2] * w, bd[0]], [x1 + .01, bd[2] * w, bd[0]], [x1 + .01, bd[2] * w, bd[0] + bd[1]], [x1 + .01, -bd[2] * w, bd[0] + bd[1]], -1);
      if (b.pod) s.loft([b.pod.x0, b.pod.x1, b.pod.w, b.pod.z0], [b.pod.x0, b.pod.x1, b.pod.w, b.pod.z1], GREY, GREY);
      s.wheels(K.wheel.axles, w + .01, K.wheel.r);
    }
  }
  lamps(s, spec, x0, x1, near);
  return s.v;
}
/** All kinds one after another, each padded to the same length, so that one draw call does for the lot. */
export function vehicleTable(near: boolean): [Float32Array<ArrayBuffer>, number] {
  const all = KINDS.map((k) => shape(k, near)), n = Math.max(...all.map((a) => a.length)) / 4, blank = new Float32Array(Uint32Array.of(HIDE << 24).buffer)[0]!;
  const out = new Float32Array(n * 4 * all.length); all.forEach((a, k) => { out.set(a, k * n * 4); for (let i = a.length; i < n * 4; i += 4) out[k * n * 4 + i + 3] = blank; }); return [out, n];
}
const table = vehicleTable;

const N = KINDS.length;
const f = (v: number) => v.toFixed(4);
const list = (v: number[]) => v.map(f).join(', ');
const vec4 = (v: number[]) => `vec4f(${list(v)})`;

/** What the simple shapes are painted with: one colour for each face, lit as the bodies in bodywork.ts are. `on` is 1 with the lights on, and `brake` with the brakes. */
export const FACE = LUSTRE + /* wgsl */`
const COLOURS = array<u32, ${N * 8}>(${VEHICLE_COLOURS.map((c) => c + 'u').join()});
const STYLE = array<f32, ${N}>(${list(STYLE)});
const CARGO = array<vec4f, ${N}>(${KINDS.map((k) => { const c = k.body.cargo; return vec4(c ? [c.painted ? 1 : 0, c.rib, c.ribFreq, 0] : [0, 0, 0, 0]); }).join(', ')});
fn face(role: u32, kind: u32, colour: u32, n: vec3f, rel: vec3f, lit: f32, on: f32, brake: f32) -> vec3f {
  let paint = hex(COLOURS[kind * 8u + colour % 8u]); var c = paint; var glow = vec3f(0.0); var shine = 0.05; var gloss = 0.0;
  switch role {
    case ${GLASS}u: { c = vec3f(0.013, 0.017, 0.02); shine = 0.1; if (STYLE[kind] > 2.5) { glow = vec3f(0.5, 0.45, 0.33) * on * 0.33; } }
    case ${DARK}u: { c = vec3f(0.02); shine = 0.02; }
    case ${GREY}u: { c = vec3f(0.53, 0.55, 0.55); shine = 0.08; }
    case ${HEAD}u: { c = vec3f(0.4, 0.41, 0.42); shine = 0.12; glow = vec3f(1.3, 1.2, 1.0) * on; }
    case ${TAIL}u: { c = vec3f(0.3, 0.012, 0.01); shine = 0.1; glow = vec3f(0.9, 0.03, 0.02) * max(on * 0.5, brake); }
    case ${SIGN}u: { c = vec3f(0.75, 0.74, 0.6); glow = vec3f(0.3, 0.55, 0.25) * on; }
    case ${BOARD}u: { c = vec3f(0.23, 0.145, 0.03); glow = vec3f(0.28, 0.13, 0.012); shine = 0.03; }
    case ${BOX}u: { let cargo = CARGO[kind]; c = mix(vec3f(0.73, 0.72, 0.68), paint * 0.9, cargo.x) * (1.0 - cargo.y * 0.5); }
    default: {}
  }
  return lustre(c, n, normalize(rel), lit, shine, gloss, 1.0) + glow;
}
`;
const SHADER = (near: number, far: number) => SIMPLE + FACE + HOLDS + STAGES + /* wgsl */`
@group(0) @binding(4) var<storage, read> cars: array<u32>;
@group(0) @binding(5) var<storage, read> shapes: array<vec4f>;
@group(0) @binding(6) var<uniform> tick: Move;
fn axle(w: u32) -> vec3f {
  let a = vec3f(bitcast<f32>(cars[w]), bitcast<f32>(cars[w + 1u]), bitcast<f32>(cars[w + 2u])); let b = vec3f(bitcast<f32>(cars[w + 6u]), bitcast<f32>(cars[w + 7u]), bitcast<f32>(cars[w + 8u]));
  return mix(a, b, tick.at) - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz;
}
/** Where the close-up body is on its way in, this one goes: its shadow and lights as the other's come, the rest once it is covered. */
fn car(vi: u32, ii: u32, first: u32, count: u32) -> O {
  var o = simple(vi, ii, first, count); if (tick.plain <= 0.0) { return o; }
  let w = ii * ${WORDS}u; let d = length((axle(w) + axle(w + 3u)) * 0.5); let role = (bitcast<u32>(shapes[first + (cars[w + 12u] & 15u) * count + vi].w) >> 24u) & 15u;
  let left = 1.0 - select(plainOver(d, tick.plain), plainIn(d, tick.plain), role == ${SHADOW}u || role == ${BEAM}u || role == ${GLOW}u || role == ${REAR}u); if (left <= 0.0) { return none(); }
  o.col *= left; return o;
}
fn simple(vi: u32, ii: u32, first: u32, count: u32) -> O {
  let w = ii * ${WORDS}u; let bits = cars[w + 12u]; let kind = bits & 15u; let m = shapes[first + kind * count + vi]; let tag = bitcast<u32>(m.w); let flags = tag >> 24u; let role = flags & 15u;
  let front = axle(w); let rear = axle(w + 3u); let mid = (front + rear) * 0.5; let d = length(mid);
  let state = (bits >> 8u) & 3u; var size = 1.0 - smoothstep(0.82, 1.0, d / tick.range);
  if (state == 2u) { size *= tick.at; } if (state == 3u) { size *= 1.0 - tick.at; }
  if (size <= 0.0 || role == ${HIDE}u || (role >= ${BEAM}u && role != ${BOARD}u && scene.night <= 0.0)) { return none(); }
  let f = normalize(front - rear); let l = normalize(vec3f(-f.y, f.x, 0.0)); let up = cross(f, l); if (holds(mid, normalize(f.xy), kind)) { return none(); }
  let ahead = dot(f, mid) < 0.0; if (((flags & ${AHEAD}u) != 0u && !ahead) || ((flags & ${BEHIND}u) != 0u && ahead)) { return none(); }
  let n8 = unpack4x8snorm(tag).xyz; var o: O; o.soft = 0.0; o.uv = vec2f(0.0);
  let lit = sunlight(mid + vec3f(0.0, 0.0, 1.0), vec3f(0, 0, 1)) / max(scene.sun.z, 0.02);
  if (role == ${SHADOW}u) {
    let lean = -scene.sun.xy / max(scene.sun.z, 0.35) * m.z * 0.45; let foot = mid + (f * m.x + l * m.y) * size + vec3f(lean * lit * size, 0.03);
    o.pos = onRoad(foot); o.uv = n8.xy; o.soft = 3.0; o.col = vec4f(0.0, 0.0, 0.0, mix(0.3, 0.62, lit) * (1.0 - 0.5 * scene.night)); return o;
  }
  let rel = mid + (f * m.x + l * m.y + up * m.z) * size;
  if (role == ${BEAM}u) { o.pos = onRoad(rel + vec3f(0, 0, 0.04)); o.uv = n8.xy; o.col = vec4f(vec3f(0.46, 0.41, 0.32) * scene.night * (1.0 - smoothstep(500.0, 1500.0, d)), 0.0); return o; }
  if (role == ${GLOW}u || role == ${REAR}u) {
    let seen = dot(f, rel) / length(rel) * select(1.0, -1.0, role == ${GLOW}u); if (seen <= 0.05) { return none(); }
    let brake = f32((bits >> 10u) & 1u); o.pos = flare(rel, n8.xy, select(0.42 + 0.14 * brake, 0.7, role == ${GLOW}u)); o.uv = n8.xy;
    o.col = vec4f(select(vec3f(0.85, 0.07, 0.04) * (0.6 + 0.5 * brake), vec3f(0.95, 0.9, 0.75), role == ${GLOW}u) * smoothstep(0.05, 0.4, seen) * scene.night, 0.0); return o;
  }
  let n = f * n8.x + l * n8.y + up * n8.z;
  o.pos = onRoad(rel); o.col = finish(face(role, kind, (bits >> 4u) & 15u, n, rel, lit, scene.night * select(1.0, step(0.7, abs(n8.y)), role == ${GLASS}u), f32((bits >> 10u) & 1u)), mid); return o;
}
@vertex fn vsNear(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O { return car(vi, ii, 0u, ${near}u); }
@vertex fn vsFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O { return car(vi, ii, ${near * N}u, ${far}u); }
`;

const RIG = /* wgsl */`
@group(0) @binding(4) var<storage, read> cars: array<u32>;
fn axle(w: u32) -> vec3f { let a = vec3f(bitcast<f32>(cars[w]), bitcast<f32>(cars[w + 1u]), bitcast<f32>(cars[w + 2u])); let b = vec3f(bitcast<f32>(cars[w + 6u]), bitcast<f32>(cars[w + 7u]), bitcast<f32>(cars[w + 8u])); return mix(a, b, tick.at) - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz; }
fn rig(ii: u32) -> Rig {
  let w = ii * ${WORDS}u; let bits = cars[w + 12u]; var r: Rig; r.kind = bits & 15u; r.front = axle(w); r.rear = axle(w + 3u); r.paint = COLOURS[r.kind * 8u + ((bits >> 4u) & 15u) % 8u]; r.braking = f32((bits >> 10u) & 1u); r.size = 1.0;
  let state = (bits >> 8u) & 3u; if (state == 2u) { r.size = tick.at; } if (state == 3u) { r.size = 1.0 - tick.at; }
  r.spin = dot(r.front.xy + view.camFloor.xy % vec2f(512.0) + view.camFrac.xy, normalize(r.front.xy - r.rear.xy)) / ROUND[r.kind]; return r;   // rolled as far as it has come
}
`;

/** Where in the new step to start drawing: afresh after an empty view, or carrying over any lateness. */
export const nextAt = (at: number, had: boolean) => had && at >= 1 ? (at < 2 ? at - 1 : 0) : 0;
/** Moving traffic: simple shapes in two calls, and the bodies of those near the eye. It exists only while switched on. */
export class Vehicles implements Layer {
  count = 0; near = 0; range = 0;
  /** Milliseconds the last step took in the worker. */
  ms = 0;
  /** The traffic's own time (s) as of its last step, by which its lights change. */
  private time = 0;
  /** Buses standing at stops as of its last step. */
  calls: readonly Call[] = [];
  get clock() { return this.time + (this.at - 1) * TICK; }
  readonly triangles: [number, number];
  private r: Renderer; private worker: Worker; private most: number; private bind: GPUBindGroup; private cars: GPUBuffer; private move: GPUBuffer; private shapes: GPUBuffer; private pipes?: Record<Way, GPURenderPipeline[]>; private verts: [number, number];
  /** Place between the last step and the next, 0 to 1; the step to come, once the worker has it; and whether one has been asked for. */
  private at = 1; private coming?: Step;
  /** The bodies of those near the eye, and the near ones as last heard of. */
  readonly bodies: Near; private seen = new Float32Array(0);
  private asked = false; private spare?: ArrayBuffer; private last = 0; private wake: () => void;

  constructor(r: Renderer, url: string, life: string | undefined, most: number, weak: boolean, wake: () => void, fail: (why: string) => void) {
    this.r = r; this.most = most; this.wake = wake; const { device } = r, U = GPUBufferUsage, [near, n] = table(true), [far, f] = table(false); this.verts = [n, f]; this.triangles = [n / 3, f / 3];
    this.cars = device.createBuffer({ label: 'cars', size: most * WORDS * 4, usage: U.STORAGE | U.COPY_DST }); this.move = device.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
    this.shapes = device.createBuffer({ size: near.byteLength + far.byteLength, usage: U.STORAGE | U.COPY_DST }); device.queue.writeBuffer(this.shapes, 0, near); device.queue.writeBuffer(this.shapes, near.byteLength, far);
    const layout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }, { type: 'uniform' }]); this.bind = r.layerBind(layout, [this.cars, this.shapes, this.move]);
    const module = device.createShaderModule({ code: SHADER(n, f) }); void r.layerPipes(module, layout, ['vsFar', 'vsNear'], true).then((p) => { this.pipes = p; wake(); }).catch((e) => fail(String(e)));
    this.bodies = new Near(r, RIG, this.cars, this.move, weak, wake);
    this.worker = new Worker(new URL('./traffic.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<Step>) => { this.asked = false; if (e.data.error) { fail(e.data.error); return; } this.coming = e.data; if (e.data.count) this.wake(); };
    this.worker.onerror = (e) => fail(e.message);
    this.worker.postMessage({ url, life, most } satisfies Ask);
  }
  /** Move on to time `now` (ms). True while there is anything to see. */
  advance(now: number, eye: Eye, you?: You): boolean {
    this.at += Math.min(.1, Math.max(0, now - this.last) / 1000) / TICK; this.last = now;
    if ((this.at >= 1 || !this.count) && this.coming) {   // an empty road is not worth waiting on
      const s = this.coming, had = this.count > 0; this.coming = undefined; this.at = nextAt(this.at, had); this.count = s.count; this.near = s.near; this.range = s.range; this.ms = s.ms; this.time = s.time; this.calls = s.calls;
      if (s.count) this.r.device.queue.writeBuffer(this.cars, 0, s.buffer, 0, s.count * WORDS * 4);
      this.seen = new Float32Array(s.buffer, 0, s.count * WORDS).slice((s.count - s.near) * WORDS);
      this.spare = s.buffer;
    }
    this.at = Math.max(0, Math.min(this.at, 1));
    if (!this.asked && !this.coming) { this.asked = true; const spare = this.spare; this.spare = undefined; this.worker.postMessage({ most: this.most, eye, close: Math.max(220, 4.5 * eye.px / 26), you, spare } satisfies Ask, spare ? [spare] : []); }
    return !!this.pipes && (this.count > 0 || !!this.coming?.count);
  }
  /** Vehicles within r metres, where they are now. */
  around(x: number, y: number, r: number): Other[] {
    const out: Other[] = [], w = this.seen, bits = new Uint32Array(w.buffer, w.byteOffset, w.length), t = this.at;
    for (let i = 0; i < w.length; i += WORDS) {
      if (Math.abs(w[i]! - x) > r + 40 || Math.abs(w[i + 1]! - y) > r + 40) continue;
      const kind = bits[i + 12]! & 15, state = bits[i + 12]! >> 8 & 3, K = KINDS[kind]!, m = (k: number) => w[i + k]! + (w[i + k + 6]! - w[i + k]!) * t, fx = m(0), fy = m(1), dx = (fx - m(3)) / K.base, dy = (fy - m(4)) / K.base, to = K.nose - K.long / 2, px = fx + dx * to, py = fy + dy * to; if (state === 3 || Math.hypot(px - x, py - y) > r) continue;
      out.push({ x: px, y: py, z: m(2), dx, dy, long: K.long / 2, wide: HANDLING[kind]!.wide, v: ((w[i + 6]! - w[i]!) * dx + (w[i + 7]! - w[i + 1]!) * dy) / TICK });
    }
    return out;
  }
  prepare(cam: Camera, night: number) {
    if (!this.count) return; const w = this.seen, bits = new Uint32Array(w.buffer, w.byteOffset, w.length), t = this.at, first = this.count - w.length / WORDS, [ex, ey, ez] = cam.eye, all = [];
    for (let o = 0; o < w.length; o += WORDS) { const m = (k: number) => (w[o + k]! + w[o + k + 3]!) / 2 * (1 - t) + (w[o + k + 6]! + w[o + k + 9]!) / 2 * t; all.push({ slot: first + o / WORDS, kind: bits[o + 12]! & 15, x: m(0) - ex, y: m(1) - ey, z: m(2) - ez }); }
    this.bodies.choose(cam, night, all); this.r.device.queue.writeBuffer(this.move, 0, Float32Array.of(this.at, Math.max(1, this.range), ...this.bodies.by));
  }
  get deep() { return this.bodies.any; }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.count || !this.pipes) return; const [far, near] = this.pipes[way], k = this.count - this.near; p.setBindGroup(0, this.bind);
    if (k) { p.setPipeline(far!); p.draw(this.verts[1], k); } if (this.near) { p.setPipeline(near!); p.draw(this.verts[0], this.near, 0, k); }
    this.bodies.draw(p, way);
  }
  after(p: GPURenderPassEncoder) { if (this.count) this.bodies.mend(p); }
  destroy() { this.worker.terminate(); this.count = 0; void this.r.device.queue.onSubmittedWorkDone().then(() => { this.cars.destroy(); this.shapes.destroy(); this.move.destroy(); }); }
}
