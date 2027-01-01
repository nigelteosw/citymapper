/** Draws a station built by sg-mrt's kit with this map's renderer: its meshes, light maps and sign pages, among the city from the street and alone from
 * below it. The surface patterns follow sg-mrt's shader. Loaded only near a station. */
import type { Camera } from '../../view/camera.ts';
import { DEPTH, SAMPLES, type Layer, type Renderer, type Way } from '../../engine/renderer.ts';
import { SIMPLE } from '../../engine/simple.ts';
import { Vector3, type Built, type Material, type Object3D } from '../../../vendor/sg-mrt/index.js';
import { Rooms, within } from './space.ts';
import { CAR_WGSL } from '../model.ts';

const HEAD = SIMPLE + /* wgsl */`
struct St { at: vec4f, turn: vec4f, cuts: array<vec4f, 48> }   // origin x, y and ground height, how many cuts; cos, sin, alone; then for each cut: middle and height, half sizes and turn
@group(0) @binding(4) var<uniform> st: St;
fn eye() -> vec3f { return view.camFrac.xyz + vec3f(view.camFloor.xy, 0.0); }
`;
const SHADER = HEAD + /* wgsl */`
struct Zone { box: vec4f, warm: vec4f, floor: vec4f, y: vec4f }   // light map's place; colour and strength; floor colour and whether indoors; floor height and room height
@group(1) @binding(0) var<uniform> zone: Zone;
@group(1) @binding(1) var lit: texture_2d<f32>;
@group(1) @binding(2) var page: texture_2d<f32>;
@group(1) @binding(3) var soft: sampler;
struct V { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) col: vec4f, @location(4) m: vec4u, @location(5) s: vec2u,
  @location(6) i0: vec4f, @location(7) i1: vec4f, @location(8) i2: vec4f }
struct F { @builtin(position) pos: vec4f, @location(0) l: vec3f, @location(1) n: vec3f, @location(2) col: vec3f, @location(3) uv: vec2f, @location(4) @interpolate(flat) m: vec4f, @location(5) @interpolate(flat) s: vec2f, @location(6) rel: vec3f }
fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
/** Station frame (along, up, right) to the map's directions. */
fn out3(v: vec3f) -> vec3f { return vec3f(st.turn.x * v.x - st.turn.y * v.z, -st.turn.y * v.x - st.turn.x * v.z, v.y); }
@vertex fn vs(v: V) -> F {
  let q = vec4f(v.p, 1.0); let l = vec3f(dot(v.i0, q), dot(v.i1, q), dot(v.i2, q));
  let n = vec3f(dot(v.i0.xyz, v.n.xyz), dot(v.i1.xyz, v.n.xyz), dot(v.i2.xyz, v.n.xyz));
  let rel = out3(l) + (st.at.xyz - vec3f(view.camFloor.xy, 0.0)) - view.camFrac.xyz;
  let c = select(v.col.rgb / 12.92, pow((v.col.rgb + 0.055) / 1.055, vec3f(2.4)), v.col.rgb > vec3f(0.04045));
  return F(view.vp * vec4f(rel, 1.0), l, n, c, v.uv, vec4f(vec4u(v.m)) * vec4f(1.0, 1.0 / 255.0, 1.0 / 255.0, 1.0 / 16.0), vec2f(v.s) * 0.01, rel);
}
fn h21(q: vec2f) -> f32 { var p = fract(q * vec2f(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
fn noise(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2f(1, 0)), u.x), mix(h21(i + vec2f(0, 1)), h21(i + vec2f(1, 1)), u.x), u.y); }
/** Share of a pixel that is joint, for joints w wide every s metres; the average far away. */
fn joint(x: f32, s: f32, w: f32, fw: f32) -> f32 { let f = max(fw, 1e-5); let d = abs(fract(x / s + 0.5) - 0.5) * s; return mix(sat((w * 0.5 - d) / f + 0.5) * min(1.0, w / f * 1.2), w / s, sat(f / s * 1.6 - 0.4)); }
fn cross2(p: vec2f, s: vec2f, w: f32, fw: vec2f) -> f32 { return max(joint(p.x, s.x, w, fw.x), joint(p.y, s.y, w, fw.y)); }
fn show(c: vec3f) -> vec3f { let x = c * 0.92; return pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)); }
/** Colour of the surface: joints, speckle, slats and grooves. */
fn surface(k: i32, base: vec3f, p: vec2f, size: vec2f, fw: vec2f) -> vec3f {
  var c = base; let S = max(size, vec2f(0.001)); let id = floor(p / S + 0.0001); let w = max(fw.x, fw.y); let fine = sat(1.0 - w * 40.0); let jointed = size.x > 0.01;
  switch k {
    case 1 { c *= 0.88 + 0.2 * mix(0.5, noise(p * 2.1), fine); if (jointed) { c *= 1.0 - 0.45 * cross2(p, S, 0.012, fw); } }
    case 2, 3, 4, 5, 20 {
      let r = h21(id + 0.5); var j = select(0.004, 0.0025, k == 2 || k == 5); if (k == 20) { j = 0.006; }
      if (k == 2) { c *= mix(1.0, 0.72 + 0.56 * noise(p * 95.0), sat(1.0 - w * 90.0)) * (0.93 + 0.13 * r); }
      else if (k == 3) { c *= mix(1.0, 0.75 + 0.5 * h21(floor(p * 46.0)), sat(1.0 - w * 60.0)); }
      else { c *= select(select(0.95 + 0.08 * r, 0.8 + 0.38 * r, k == 5), 0.82 + 0.3 * r, k == 20); }
      c = mix(c, select(mix(base * 0.42, vec3f(0.2), 0.25), base * 0.35, k == 20), cross2(p, S, j, fw) * select(0.85, 0.6, k == 2));
    }
    case 6 { c *= 0.92 + 0.14 * mix(0.5, noise(p * vec2f(9.0, 700.0)), fine); if (jointed) { c *= 1.0 - 0.7 * cross2(p, S, 0.004, fw); } }
    case 7 { c *= (0.97 + 0.05 * h21(id + 0.5)) * (1.0 - 0.72 * cross2(p, S, 0.01, fw)); }
    case 8 { let g = fract(p * 62.0) - 0.5; c *= 1.0 - 0.62 * mix(0.17, 1.0 - smoothstep(0.2, 0.3, length(g)), sat(1.0 - w * 110.0)); c *= 1.0 - 0.65 * cross2(p, S, 0.008, fw); }
    case 9 { let q = abs(fract(p.x / S.x) - 0.5) * 2.0; c *= mix(1.0, 0.1, mix(smoothstep(0.5, 0.62, q), 0.42, sat(fw.x / S.x * 1.5))); }
    case 11 { let d = length(fract(p / 0.05) - 0.5); c *= mix(0.9, 0.82 + 0.34 * (1.0 - smoothstep(0.24, 0.36, d)), sat(1.0 - w * 35.0)) * (1.0 - 0.35 * cross2(p, vec2f(0.3), 0.004, fw)); }
    case 12 { let g = abs(fract(p.y / 0.075) - 0.5) * 2.0; c *= mix(0.9, 0.82 + 0.3 * (1.0 - smoothstep(0.42, 0.58, g)), sat(1.0 - w * 25.0)) * (1.0 - 0.35 * joint(p.x, 0.3, 0.012, fw.x)); }
    case 13 { let g = abs(fract(p.y / 0.009) - 0.5) * 2.0; c *= mix(0.62, 0.35 + 0.65 * smoothstep(0.35, 0.65, g), sat(1.0 - w * 180.0)); }
    case 14 { let row = floor(p.y / 0.075); let q = p.x + (row - 2.0 * floor(row / 2.0)) * 0.1125; c *= 0.78 + 0.4 * h21(vec2f(floor(q / 0.225), row)); c = mix(c, vec3f(0.42, 0.4, 0.37), 0.8 * max(joint(q, 0.225, 0.01, fw.x), joint(p.y, 0.075, 0.01, fw.y))); }
    case 15, 16, 17 { c *= 0.78 + 0.4 * mix(0.5, noise(p * 23.0), fine); }
    case 18 { let r = h21(vec2f(id.y, 3.0)); c *= 0.82 + 0.26 * mix(0.5, noise(vec2f(p.x * 3.0 + r * 7.0, p.y * 60.0)), fine) + 0.1 * r; c *= 1.0 - 0.6 * joint(p.y, S.y, 0.004, fw.y); }
    case 19 { let q = abs(fract(p.x / S.x) - 0.5) * 2.0; c *= 1.0 - 0.35 * mix(smoothstep(0.9, 0.97, q), 0.06, sat(fw.x / S.x * 2.0)); }
    default {}
  }
  return c;
}
fn glowOf(L: f32, n: vec3f, hy: f32) -> vec3f {   // light from the fittings, held in a small map of the floor plan
  let up = sat(n.y); let dn = sat(-n.y); let sd = 1.0 - abs(n.y); let Lm = mix(L, 1.0, 0.35 + 0.4 * hy); let w = zone.warm.rgb; let f = zone.floor.rgb;
  return (w * (up * L * 1.02 + sd * mix(0.62, 0.8, hy) * Lm * (0.94 + 0.06 * dot(n.xz, vec2f(0.6, 0.8)))) + w * f * (sd * 0.24 * (1.0 - hy) + up * 0.05) + w * mix(vec3f(dot(f, vec3f(0.33))), f, 0.5) * dn * 2.1 * mix(L, 1.0, 0.5)) * zone.warm.a;
}
fn daylight(rel: vec3f, n: vec3f) -> vec3f { return ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0) * sunlight(rel, n) / max(scene.sun.z, 0.02); }
fn paint(v: F, front: bool) -> vec4f {
  let fw = fwidth(v.uv); let L = textureSampleLevel(lit, soft, (v.l.xz - zone.box.xy) / zone.box.zw, 0.0).r;
  var n = normalize(v.n); if (!front) { n = -n; } let N = out3(n); let k = i32(v.m.x + 0.5); let indoors = zone.floor.a > 0.5; let hy = sat((v.l.y - zone.y.x) / max(zone.y.y, 0.1));
  let c = surface(k, v.col, v.uv, v.s, fw); let glows = k == 10 || k == 21 || k == 25;
  let V = -normalize(v.rel); let F0 = mix(vec3f(0.04), c, v.m.z); let fres = F0 + (max(vec3f(1.0 - v.m.y), F0) - F0) * pow(1.0 - sat(dot(N, V)), 5.0); let R = reflect(-V, N);
  if (indoors) {
    if (glows) { return vec4f(show(c * v.m.w), 1.0); }
    let env = zone.warm.rgb * mix(zone.floor.rgb * 0.3, vec3f(0.75), smoothstep(-0.3, 0.5, R.z)) * zone.warm.a;
    return vec4f(show(c * (1.0 - v.m.z) * glowOf(L, n, hy) + env * fres * mix(1.0, 0.55, v.m.y) + c * v.m.w), 1.0);
  }
  if (glows) { return finish(c * v.m.w * mix(0.35, 1.0, scene.night), v.rel); }
  let lamps = vec3f(1.0, 0.96, 0.88) * 0.3 * scene.night;
  return finish(c * (1.0 - v.m.z * 0.5) * (daylight(v.rel, N) + lamps) + mix(scene.ground.rgb, scene.skyLow.rgb, smoothstep(-0.1, 0.2, R.z)) * fres * 0.5 + c * v.m.w * 0.6, v.rel);
}
@fragment fn fsRoom(v: F, @builtin(front_facing) front: bool) -> @location(0) vec4f { let c = paint(v, front); if (holed(v)) { discard; } return c; }
fn holed(v: F) -> bool { if (i32(v.m.x + 0.5) != 22) { return false; } let q = fract(v.uv / max(v.s, vec2f(0.01))) - 0.5; return max(abs(q.x), abs(q.y)) < 0.4 && length(v.rel) < 12.0; }
@fragment fn fsGlass(v: F, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let N = out3(normalize(v.n)); let V = -normalize(v.rel); let f = 0.045 + 0.955 * pow(1.0 - abs(dot(N, V)), 5.0); let a = v.m.y; let indoors = zone.floor.a > 0.5;
  let light = select(scene.skyLow.rgb * 0.6, zone.warm.rgb * 0.6 * zone.warm.a, indoors); let c = show(v.col * light + light * f) ; let cover = min(a + f * (1.0 - a), 0.9); return vec4f(c * cover, cover);
}
@fragment fn fsSign(v: F) -> @location(0) vec4f { return sign(v); }
fn sign(v: F) -> vec4f {
  let t = textureSample(page, soft, v.uv); let L = textureSampleLevel(lit, soft, (v.l.xz - zone.box.xy) / zone.box.zw, 0.0).r; if (t.a < 0.04) { discard; }
  let c = pow(t.rgb / max(t.a, 0.01), vec3f(2.2)) * v.col; let N = out3(normalize(v.n));
  if (zone.floor.a > 0.5) { return vec4f(show(c * (zone.warm.rgb * zone.warm.a * mix(L, 1.0, 0.5) * 0.86 * (1.0 - sat(v.m.w)) + v.m.w)) * t.a, t.a); }
  return vec4f(finish(c * (daylight(v.rel, N) * (1.0 - sat(v.m.w)) + v.m.w * mix(1.0, 0.6, scene.night) + 0.35 * scene.night), v.rel).rgb * t.a, t.a);
}
/** From the street the ground covers what lies under it. A point seen through an opening takes its depth from the opening, so that it shows through the
 * ground but not through what stands in front; a little of its own depth keeps the stairwell in order. */
struct D { @location(0) col: vec4f, @builtin(frag_depth) depth: f32 }
fn through(v: F) -> f32 {
  let at = eye(); let z = at.z + v.rel.z;
  for (var i = 0u; i < u32(st.at.w); i++) {
    let a = st.cuts[2u * i]; let b = st.cuts[2u * i + 1u]; if (z > a.z - 0.02 || at.z < a.z) { continue; }
    let q = v.rel * ((a.z - at.z) / v.rel.z); let d = at.xy + q.xy - a.xy; let u = vec2f(d.x * b.z + d.y * b.w, -d.x * b.w + d.y * b.z);
    if (abs(u.x) > b.x || abs(u.y) > b.y) { continue; }
    let c = view.vp * vec4f(q, 1.0); let top = c.z / c.w; return top * (1.001 + 0.001 * clamp(v.pos.z / top, 0.0, 1.0));
  }
  return v.pos.z;
}
@fragment fn fsDown(v: F, @builtin(front_facing) front: bool) -> D { let c = paint(v, front); return D(c, through(v)); }
@fragment fn fsDownSign(v: F) -> D { let c = sign(v); return D(c, through(v)); }
`;
const CARS = HEAD + /* wgsl */`
@group(0) @binding(5) var<storage, read> shapes: array<vec4u>;
@group(0) @binding(6) var<storage, read> cars: array<CarInst>;
${CAR_WGSL}
struct F { @builtin(position) pos: vec4f, @location(0) col: vec3f }
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> F {
  let car = cars[ii]; if (vi >= u32(car.shape.y)) { return F(vec4f(0.0, 0.0, -1.0, 1.0), vec3f(0.0)); }
  let q = cornerOf(car, vi); let n = q.n; let rel = q.w - eye(); let v = -normalize(rel); let base = pow(q.c, vec3f(1.0 / 2.2)); let edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  // the cabin has its own lamps overhead; the outside is lit by the station's, from above and from the side
  var light = 0.8 + 0.16 * n.z + 0.05 * abs(n.x); if (q.fin == 1u) { light = 0.9 + 0.12 * n.z + 0.04 * n.y; if (!aboard(car, eye())) { light *= 0.82; } }
  var shine = edge * 0.14; if (q.fin == 2u) { shine += 0.05 + 0.1 * smoothstep(0.1, 0.8, reflect(-v, n).z); }
  return F(view.vp * vec4f(rel, 1.0), mix(base * light + shine, base * (1.0 + 0.2 * q.glow), min(q.glow, 1.0)));
}
@fragment fn fsRoom(v: F) -> @location(0) vec4f { return vec4f(v.col, 1.0); }
`;
const TUNNEL = HEAD + /* wgsl */`
struct TIn { @location(0) pos: vec3f, @location(1) nor: vec3f, @location(2) col: vec4f }
struct TF { @builtin(position) pos: vec4f, @location(0) col: vec3f, @location(1) lining: f32, @location(2) @interpolate(flat) kind: f32 }
@vertex fn vs(v: TIn) -> TF {
  let rel = v.pos - eye();
  let d = length(rel);
  let fog = smoothstep(35.0, 240.0, d);
  let glow = select(0.0, 1.0, v.col.a > 0.5 && v.col.a < 1.5); let light = 0.68 + 0.2 * max(v.nor.z, 0.0) + 0.16 * max(-v.nor.z, 0.0) + 0.10 * abs(v.nor.x);
  let srgb = pow(clamp(v.col.rgb, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2));
  let lit = mix(srgb * light, srgb * 1.15, glow);
  let far = mix(vec3f(0.04, 0.045, 0.055), srgb * 0.45, glow * 0.65);
  return TF(view.vp * vec4f(rel, 1.0), mix(lit, far, fog), (v.col.a - 2.0) / 1.4, step(1.9, v.col.a));
}
// the joints between the rings of the lining, 1.4 m apart, until they are too near each other to tell
@fragment fn fsTunnel(v: TF) -> @location(0) vec4f {
  let w = max(fwidth(v.lining), 1e-4); let d = abs(fract(v.lining) - 0.5); let joint = smoothstep(0.5 - 0.014 - w, 0.5 - 0.014 + w, d) * (1.0 - smoothstep(0.12, 0.4, w));
  return vec4f(v.col * (1.0 - 0.4 * joint * v.kind), 1.0);
}
`;

/** What the station takes from the rail layer: the car shapes, underground cars this frame, and bored tunnel geometry. */
export interface Fleet { shapesBuf: GPUBuffer; cars(cam: Camera): { data: Float32Array; count: number }; tunnels?(ex: number, ey: number): { buf: GPUBuffer; verts: number } | null; inTunnel?(): boolean; /** draws the people, in the light of a station */ folk?(p: GPURenderPassEncoder, way: Way): void }
type Sort = 'solid' | 'sign' | 'glass';
interface Draw { sort: Sort; first: number; count: number; base: number; inst: number; n: number; bind: GPUBindGroup; x: number; y: number; z: number; r: number; street: boolean; down: boolean }
/** Bytes in a corner: place, facing, pattern coordinates, colour, material, joint spacing. */
const CORNER = 36, /** how far under the ground a floor may lie and still be meant to be on it, and how far roads and grass are lifted off it (m) */ SINK = .9, PAINT = .2, MOST = 24, CARMAX = 48;

/** Write where one copy of a mesh stands, as three rows of four; a hidden one shrinks to nothing. */
function place(out: Float32Array, at: number, o: Object3D, i: number) {
  const W = o.matrixWorld.elements, I = o.isInstancedMesh ? o.instanceMatrix!.array : null, b = i * 16; let on = true; for (let q: Object3D | null = o; q; q = q.parent) if (!q.visible) { on = false; break; }
  for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) out[at * 12 + row * 4 + k] = !on ? 0 : I ? W[row]! * I[b + k * 4]! + W[4 + row]! * I[b + k * 4 + 1]! + W[8 + row]! * I[b + k * 4 + 2]! + W[12 + row]! * I[b + k * 4 + 3]! : W[k * 4 + row]!;
}

export class Room implements Layer {
  readonly plan: Rooms;
  /** The city's own drawing of the station, as `Renderer.away` takes it. */
  readonly away: number;
  /** Where the street is open over the stairs, eight numbers each: middle, height, -, half length and width, and which way it runs. */
  readonly openings: Float32Array;
  /** Parts that move by themselves: escalator steps, lifts, gates, doors. Each has a run of `placed`, twelve numbers a copy, which `live` keeps up to date. */
  private movers: { o: Object3D; group: Object3D; first: number; count: number }[] = []; private placed = new Float32Array(0); private clock = 0;
  /** Sign canvases that may redraw themselves (arrival billboards, departure screens), tracked by their Three.js texture version. */
  private liveTexs: { tex: { version: number; image: HTMLCanvasElement }; gpu: GPUTexture; levels: number; version: number }[] = [];
  private doorState = new Map<string, number>();
  private runs: [corners: number, cars: number, from: number, shape: number][] = []; private r: Renderer; private fleet: Fleet; private built: Built; private draws: Draw[] = []; private bufs: GPUBuffer[] = []; private texs: GPUTexture[] = [];
  private corners!: GPUBuffer; private index!: GPUBuffer; private insts!: GPUBuffer; private st!: GPUBuffer; private carBuf!: GPUBuffer;
  private bind!: GPUBindGroup; private carBind!: GPUBindGroup; private carData = new Float32Array(CARMAX * 12); private cars = 0; private at: readonly number[] = [0, 0, 0];
  private tunnel: { buf: GPUBuffer; verts: number } | null = null;
  dark = false;
  private pipes?: Record<'quick' | 'smooth', Record<Sort | 'down' | 'downSign' | 'cars' | 'tunnel', GPURenderPipeline>>;

  constructor(r: Renderer, built: Built, plan: Rooms, bare: (x: number, y: number) => number, fleet: Fleet, away: number, wake: () => void) {
    this.away = away; this.r = r; this.fleet = fleet; this.built = built; this.plan = plan; const { device } = r, U = GPUBufferUsage, m = plan.m;
    const buffer = (label: string, data: ArrayBufferView<ArrayBuffer>, usage: number) => { const b = device.createBuffer({ label, size: Math.max(64, Math.ceil(data.byteLength / 4) * 4), usage: usage | U.COPY_DST }); device.queue.writeBuffer(b, 0, data.buffer, data.byteOffset, data.byteLength & ~3); this.bufs.push(b); return b; };
    const both = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, uni = { type: 'uniform' as const }, sto = { type: 'read-only-storage' as const };
    // --- openings in the street
    const cuts = plan.plan.cuts.slice(0, MOST), table = new Float32Array(8 + 4 * 48), c = Math.cos(plan.plan.frame.yaw), n = Math.sin(plan.plan.frame.yaw);
    table.set([...m.origin, m.ground, cuts.length, c, n]);
    const holes = cuts.map(({ ring }, i) => {
      const P = ring.map((q) => m.out(q[0], q[1])), [a, b, d] = [P[0]!, P[1]!, P[2]!], mx = P.reduce((s, q) => s + q[0], 0) / P.length, my = P.reduce((s, q) => s + q[1], 0) / P.length, w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = Math.hypot(d[0] - b[0], d[1] - b[1]);
      // the highest pavement round the opening, so that no edge of the ground stands over the stairs
      const z = Math.max(...P.map((q) => bare(q[0], q[1]))) + .05; table.set([mx, my, z, 0, w / 2 + .05, h / 2 + .05, (b[0] - a[0]) / w, (b[1] - a[1]) / w], 8 + 8 * i); return [mx, my, z, Math.hypot(w, h) / 2] as const;
    });
    this.openings = table.slice(8, 8 + 8 * cuts.length); this.st = buffer('station', table, U.UNIFORM);
    // --- meshes
    const texLayout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: uni }, { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: {} }, { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} }, { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: {} }] });
    const smp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 }), white = this.flat(new Uint8Array([255, 255, 255, 255]), 1, 1, 'rgba8unorm', 4), pages = new Map<unknown, GPUTexture>(), lights = new Map<unknown, { buf: GPUBuffer; tex: GPUTexture }>(), binds = new Map<string, GPUBindGroup>(), ids = new Map<unknown, number>(), id = (o: unknown) => { if (!ids.has(o)) ids.set(o, ids.size); return ids.get(o)!; };
    const lightOf = (mat: Material) => {
      const u = mat.uniforms, key = u['uLitBox']!.value; let l = lights.get(key); if (l) return l;
      const box = u['uLitBox']!.value, warm = u['uWarm']!.value, floor = u['uFloorC']!.value, y = u['uLitY']!.value, img = u['uLit']!.value.image, inside = u['uIn']!.value;
      l = { buf: buffer('room', new Float32Array([box.x, box.y, box.z, box.w, warm.r, warm.g, warm.b, u['uLevel']!.value, floor.r, floor.g, floor.b, inside, y.x, y.y, 0, 0]), U.UNIFORM), tex: inside && img.data instanceof Uint16Array ? this.flat(img.data, img.width, img.height, 'r16float', 2) : white }; lights.set(key, l); return l;
    };
    const meshes: { o: Object3D; count: number }[] = []; let nv = 0, ni = 0, nn = 0; const geos = new Map<unknown, { first: number; count: number; base: number }>();
    this.turn(0, null);   // the first turn puts every moving part in its place
    const groups = new Map<Object3D, Object3D>(); for (const { g } of built.kit.dyn) g.traverse((o) => groups.set(o, g));
    built.root.updateMatrixWorld(true); built.root.traverse((o) => { if (!o.isMesh || !o.geometry!.index.count) return; meshes.push({ o, count: o.isInstancedMesh ? o.count! : 1 }); nn += o.isInstancedMesh ? o.count! : 1; if (!geos.has(o.geometry)) { geos.set(o.geometry, { first: ni, count: o.geometry!.index.count, base: nv }); ni += o.geometry!.index.count; nv += o.geometry!.attributes['position']!.count; } });
    const vb = new ArrayBuffer(nv * CORNER), vf = new Float32Array(vb), vs = new Int8Array(vb), v8 = new Uint8Array(vb), v16 = new Uint16Array(vb), ib = new Uint32Array(ni), inst = new Float32Array(nn * 12);
    // a floor a little under this map's ground would have grass showing through it: lay it on the ground, except in a stairwell
    const flatOnes = new Set(meshes.filter((q) => !q.o.isInstancedMesh && q.o.matrixWorld.elements.every((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) < 1e-6)).map((q) => q.o.geometry));
    const onto = (s: number, y: number, t: number) => { if (y > 3 || y < -9) return y; const [px, py] = m.out(s, t), z = bare(px, py) - m.ground; return y > z + PAINT || y < z - SINK || cuts.some((c) => within(c.ring, s, t)) ? y : z + PAINT; };
    for (const [g, at] of geos as Map<NonNullable<Object3D['geometry']>, { first: number; count: number; base: number }>) {
      const A = g.attributes, [p, q, uv, col, mt, sz] = ['position', 'normal', 'uv', 'aCol', 'aM', 'aS'].map((k) => A[k]!.array) as [Float32Array, Int8Array, Float32Array, Uint8Array, Uint8Array, Uint16Array], N = A['position']!.count; ib.set(g.index.array, at.first);
      for (let i = 0; i < N; i++) { const o = (at.base + i) * CORNER, w = o / 4; for (let k = 0; k < 3; k++) { vf[w + k] = p[i * 3 + k]!; vs[o + 12 + k] = q[i * 4 + k]!; } vf[w + 4] = uv[i * 2]!; vf[w + 5] = uv[i * 2 + 1]!; if (flatOnes.has(g) && q[i * 4 + 1]! > 120) vf[w + 1] = onto(vf[w]!, vf[w + 1]!, vf[w + 2]!); for (let k = 0; k < 4; k++) { v8[o + 24 + k] = col[i * 4 + k]!; v8[o + 28 + k] = mt[i * 4 + k]!; } v16[o / 2 + 16] = sz[i * 2]!; v16[o / 2 + 17] = sz[i * 2 + 1]!; }
    }
    this.placed = inst; let at = 0;
    for (const { o, count } of meshes) {
      const first = at, group = groups.get(o); if (group) this.movers.push({ o, group, first, count }); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const s = o.geometry!.boundingSphere;
      for (let i = 0; i < count; i++, at++) {
        place(inst, at, o, i);
        for (let row = 0; row < 3; row++) { const b = at * 12 + row * 4, v = inst[b]! * s.center.x + inst[b + 1]! * s.center.y + inst[b + 2]! * s.center.z + inst[b + 3]!; lo[row] = Math.min(lo[row]!, v); hi[row] = Math.max(hi[row]!, v); }
      }
      const mat = o.material!, tex = mat.uniforms['uTex']?.value, sort: Sort = tex ? 'sign' : mat.transparent ? 'glass' : 'solid', light = lightOf(mat), key = id(light) + ':' + (tex ? id(tex) : '');
      let page = white; if (tex) { let hit = pages.get(tex); if (!hit) { const { gpu, levels } = this.picture(tex.image as HTMLCanvasElement); hit = gpu; pages.set(tex, hit); this.liveTexs.push({ tex, gpu, levels, version: tex.version }); } page = hit; }
      let bind = binds.get(key); if (!bind) binds.set(key, bind = device.createBindGroup({ layout: texLayout, entries: [{ binding: 0, resource: { buffer: light.buf } }, { binding: 1, resource: light.tex.createView() }, { binding: 2, resource: page.createView() }, { binding: 3, resource: smp }] }));
      const mid = lo.map((v, k) => (v + hi[k]!) / 2), rad = Math.hypot(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) / 2 + s.radius, [x, y] = m.out(mid[0]!, mid[2]!), z = mid[1]! + m.ground, g = geos.get(o.geometry)!;
      const below = lo[1]! - s.radius + m.ground, near = holes.some((h) => Math.hypot(h[0] - x, h[1] - y) < h[3] + rad + 4 && below < h[2] - .3), above = hi[1]! + s.radius + m.ground > Math.min(bare(x, y), ...holes.map((h) => h[2])) - .5;
      this.draws.push({ sort, ...g, inst: first, n: count, bind, x, y, z, r: rad, street: near || above, down: near });
    }
    const order: Record<Sort, number> = { solid: 0, sign: 1, glass: 2 }; this.draws.sort((a, b) => order[a.sort] - order[b.sort]);
    this.corners = buffer('station corners', new Uint8Array(vb), U.VERTEX); this.index = buffer('station index', ib, U.INDEX); this.insts = buffer('station parts', inst, U.VERTEX); this.carBuf = buffer('station cars', this.carData, U.STORAGE);
    // --- pipelines
    const layout = r.layerLayout([uni], both), carLayout = r.layerLayout([uni, sto, sto], both); this.bind = r.layerBind(layout, [this.st]); this.carBind = r.layerBind(carLayout, [this.st, fleet.shapesBuf, this.carBuf]);
    const module = device.createShaderModule({ code: SHADER }), carModule = device.createShaderModule({ code: CARS }), tunnelModule = device.createShaderModule({ code: TUNNEL }), own = device.createPipelineLayout({ bindGroupLayouts: [layout, texLayout] }), over: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
    const attrs: GPUVertexBufferLayout[] = [{ arrayStride: CORNER, attributes: (['float32x3', 'snorm8x4', 'float32x2', 'unorm8x4', 'uint8x4', 'uint16x2'] as const).map((format, i) => ({ shaderLocation: i, offset: [0, 12, 16, 24, 28, 32][i]!, format })) }, { arrayStride: 48, stepMode: 'instance', attributes: [0, 1, 2].map((i) => ({ shaderLocation: 6 + i, offset: i * 16, format: 'float32x4' as const })) }];
    const tunnelAttr: GPUVertexBufferLayout = { arrayStride: 40, stepMode: 'vertex', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x4' }] };
    const make = (count: number, entryPoint: string, blend: boolean, cull: boolean, write = true, bias = 0) => device.createRenderPipelineAsync({ layout: own, vertex: { module, entryPoint: 'vs', buffers: attrs }, fragment: { module, entryPoint, targets: [{ format: r.fmt, ...(blend ? { blend: { color: over, alpha: over } } : {}) }] },
      primitive: { cullMode: cull ? 'back' : 'none', frontFace: 'ccw' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: write, depthCompare: 'greater-equal', depthBias: bias, depthBiasSlopeScale: bias ? 2 : 0 } });
    const set = async (count: number) => { const [solid, sign, glass, down, downSign, cars, tunnel] = await Promise.all([make(count, 'fsRoom', false, true), make(count, 'fsSign', true, true, true, 2), make(count, 'fsGlass', true, false, false), make(count, 'fsDown', false, true), make(count, 'fsDownSign', true, true, true, 2),
      device.createRenderPipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [carLayout] }), vertex: { module: carModule, entryPoint: 'vs' }, fragment: { module: carModule, entryPoint: 'fsRoom', targets: [{ format: r.fmt }] }, primitive: { cullMode: 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater-equal' } }),
      device.createRenderPipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module: tunnelModule, entryPoint: 'vs', buffers: [tunnelAttr] }, fragment: { module: tunnelModule, entryPoint: 'fsTunnel', targets: [{ format: r.fmt }] }, primitive: { cullMode: 'none' }, multisample: { count }, depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater-equal' } })]); return { solid, sign, glass, down, downSign, cars, tunnel }; };
    void Promise.all([set(1), set(SAMPLES)]).then(([quick, smooth]) => { this.pipes = { quick, smooth }; r.away = away; wake(); }).catch(console.error);
  }
  private flat(data: Uint8Array | Uint16Array, w: number, h: number, format: GPUTextureFormat, bytes: number): GPUTexture {
    const t = this.r.device.createTexture({ size: [w, h], format, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }); this.r.device.queue.writeTexture({ texture: t }, data as Uint8Array<ArrayBuffer>, { bytesPerRow: w * bytes }, [w, h]); this.texs.push(t); return t;
  }
  /** A page of drawn signs, with smaller copies for reading from afar. */
  private picture(src: HTMLCanvasElement): { gpu: GPUTexture; levels: number } {
    const { device } = this.r, levels = Math.min(6, Math.floor(Math.log2(Math.max(1, Math.min(src.width, src.height)))) + 1);
    const gpu = device.createTexture({ size: [src.width, src.height], mipLevelCount: levels, format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    this.upload(gpu, src, levels);
    this.texs.push(gpu); return { gpu, levels };
  }
  private upload(t: GPUTexture, src: HTMLCanvasElement, levels: number) {
    const { device } = this.r; let c = src;
    for (let k = 0; k < levels; k++) { const w = Math.max(1, src.width >> k), h = Math.max(1, src.height >> k); if (k) { const q = document.createElement('canvas'); q.width = w; q.height = h; const g = q.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); c = q; } device.queue.copyExternalImageToTexture({ source: c }, { texture: t, mipLevel: k, premultipliedAlpha: true }, [w, h]); }
  }

  /** Let time pass for the moving parts: `eye` in the station's own frame, so that those far away can rest; null moves all. */
  private turn(dt: number, eye: Vector3 | null) { this.clock += dt; for (const f of this.built.kit.ticks) f(dt, this.clock, { eye }); }
  /** Open the platform doors where a train stands, and shut the others. `trains` holds the middle of each standing train and how far its doors are open, 0 to 1. Returns true if any door changed. */
  berth(trains: readonly (readonly [x: number, y: number, z: number, open: number])[]): boolean {
    const { m } = this.plan, here = trains.map(([x, y, z, open]) => { const [s, t] = m.in(x, y); return { s, t, y: z - m.ground, open }; });
    let changed = false;
    for (const p of this.plan.plan.platforms) for (const q of p.tracks) {
      const c = Math.cos(p.yaw), n = Math.sin(p.yaw), v = q.edge[12]![1] + q.side * 1.6, s = p.s + c * q.stop - n * v, t = p.t + n * q.stop + c * v;
      const open = Math.max(0, ...here.map((e) => Math.hypot(e.s - s, e.t - t) < 5 && Math.abs(e.y - p.y) < 3 ? e.open : 0));
      const key = p.id + '|' + q.side;
      if (Math.abs((this.doorState.get(key) ?? 0) - open) > 1e-3) { this.doorState.set(key, open); changed = true; }
      this.built.doors(p.id, q.side, open);
    }
    return changed;
  }
  /** Which side(s) of a train at (x, y, z, yaw) have a platform: [left (+y), right (-y)] in the train's frame. */
  doorSides(x: number, y: number, z: number, yaw: number): [boolean, boolean] | null {
    const { m } = this.plan, [es, et] = m.in(x, y), ey = z - m.ground, lx = -Math.sin(yaw), ly = Math.cos(yaw);
    let left = false, right = false, hit = false;
    for (const p of this.plan.plan.platforms) for (const q of p.tracks) {
      const c = Math.cos(p.yaw), n = Math.sin(p.yaw), v = q.edge[12]![1] + q.side * 1.6, s = p.s + c * q.stop - n * v, t = p.t + n * q.stop + c * v;
      if (Math.hypot(es - s, et - t) < 6 && Math.abs(ey - p.y) < 3) {
        hit = true;
        const [px, py] = m.out(p.s, p.t);
        if ((px - x) * lx + (py - y) * ly >= 0) left = true; else right = true;
      }
    }
    return hit ? [left, right] : null;
  }
  /** Move escalators, lifts, gates, doors and live arrival billboards on. Reports whether any nearby mesh moved and whether any billboard canvas redrew. */
  live(dt: number, cam: Camera): { moved: boolean; screen: boolean } {
    if (!this.pipes) return { moved: false, screen: false }; const { m } = this.plan, [s, t] = m.in(cam.eye[0]!, cam.eye[1]!), y = cam.eye[2]! - m.ground; this.turn(dt, new Vector3(s, y, t)); let moved = false, screen = false; const was = new Float32Array(12);
    for (const { o, group, first, count } of this.movers) {
      const e = group.matrix.elements; if (Math.hypot(e[12]! - s, e[13]! - y, e[14]! - t) > 60) continue; group.updateMatrixWorld(true); let dirty = false;
      for (let i = 0; i < count; i++) { const k = (first + i) * 12; was.set(this.placed.subarray(k, k + 12)); place(this.placed, first + i, o, i); if (!dirty) for (let j = 0; j < 12; j++) if (was[j] !== this.placed[k + j]) { dirty = true; break; } }
      if (dirty) { moved = true; this.r.device.queue.writeBuffer(this.insts, first * 48, this.placed.buffer as ArrayBuffer, first * 48, count * 48); }
    }
    for (const lt of this.liveTexs) {
      if (lt.tex.version === lt.version) continue;
      lt.version = lt.tex.version;
      this.upload(lt.gpu, lt.tex.image, lt.levels);
      screen = true;
    }
    return { moved, screen };
  }
  /** Someone walks up to a lane of a row of gates, from the side where fares are paid or the other, and it opens. */
  gate(row: number, lane: number, paid: boolean) { this.built.kit.gateLines?.[row]?.open(lane, { from: paid ? 'paid' : 'free' }); }
  get ready(): boolean { return !!this.pipes; }
  /** Is the view from below the street, where only the station can be seen? */
  holds(cam: Camera): boolean { return !!this.pipes && cam.walk && this.plan.under(cam.eye[0]!, cam.eye[1]!, cam.eye[2]! - 1.7); }
  /** Gather the trains and bored tunnels that are at the station or near the viewer. */
  prepare(cam: Camera) {
    this.at = cam.eye; const { data, count } = this.fleet.cars(cam), [ox, oy] = this.plan.m.origin, [ex, ey] = cam.eye as [number, number, number]; let n = 0; const ez = cam.eye[2]!, seen: number[] = [];
    for (let i = 0; i < count && seen.length < CARMAX; i++) {
      const cx = data[i * 12]!, cy = data[i * 12 + 1]!, x = cx - ex, y = cy - ey, z = data[i * 12 + 2]! + 2 - ez;
      if ((Math.hypot(cx - ox, cy - oy) < 260 || Math.hypot(x, y) < 200) && !cam.planes.some((q) => q[0]! * x + q[1]! * y + q[2]! * z + q[3]! < -14)) seen.push(i);
    }
    // cars of one shape go together, each kind drawn with just its own corners
    seen.sort((a, b) => data[a * 12 + 4]! - data[b * 12 + 4]!); this.runs = [];
    for (const i of seen) { const v = data[i * 12 + 5]!, first = data[i * 12 + 4]!, q = this.runs.at(-1); if (q && q[3] === first) q[1]++; else this.runs.push([v, 1, n, first]); this.carData.set(data.subarray(i * 12, i * 12 + 12), n++ * 12); }
    this.cars = n; if (n) this.r.device.queue.writeBuffer(this.carBuf, 0, this.carData, 0, n * 12);
    this.tunnel = this.fleet.tunnels?.(ex, ey) ?? null;
    this.dark = !!this.fleet.inTunnel?.();
  }
  private run(p: GPURenderPassEncoder, way: Way, street: boolean) {
    const q = this.pipes?.[way === 'quick' ? 'quick' : 'smooth']; if (!q) return; const [ex, ey, ez] = this.at as [number, number, number]; let pipe: GPURenderPipeline | undefined, bind: GPUBindGroup | undefined;
    p.setBindGroup(0, this.bind);
    if (!street && this.tunnel && this.tunnel.verts > 0) {
      p.setPipeline(q.tunnel); p.setVertexBuffer(0, this.tunnel.buf); p.draw(this.tunnel.verts, 1, 0, 0);
    }
    p.setVertexBuffer(0, this.corners); p.setVertexBuffer(1, this.insts); p.setIndexBuffer(this.index, 'uint32');
    let carsDue = !street;
    for (const d of this.draws) {
      if (street && !d.street) continue; const far = Math.hypot(d.x - ex, d.y - ey, d.z - ez); if (far > d.r && d.r / far < .006) continue;
      if (carsDue && d.sort === 'glass') { carsDue = false; if (this.cars) { p.setBindGroup(0, this.carBind); p.setPipeline(q.cars); for (const [v, k, at] of this.runs) p.draw(v, k, 0, at); } this.fleet.folk?.(p, way); p.setBindGroup(0, this.bind); pipe = undefined; bind = undefined; }
      const use = street && d.down && d.sort !== 'glass' ? d.sort === 'sign' ? q.downSign : q.down : q[d.sort]; if (use !== pipe) p.setPipeline(pipe = use); if (d.bind !== bind) p.setBindGroup(1, bind = d.bind);
      p.drawIndexed(d.count, d.n, d.first, d.base, d.inst);
    }
    if (carsDue) { if (this.cars) { p.setBindGroup(0, this.carBind); p.setPipeline(q.cars); for (const [v, k, at] of this.runs) p.draw(v, k, 0, at); } this.fleet.folk?.(p, way); }
  }
  /** Everything, for the view from inside. */
  draw(p: GPURenderPassEncoder, way: Way) { this.run(p, way, false); }
  /** What shows from the street: entrances, open halls and platforms, and the stairs down. */
  drawStreet(p: GPURenderPassEncoder, way: Way, eye: readonly number[]) { this.at = eye; this.run(p, way, true); }
  destroy() { for (const b of this.bufs) b.destroy(); for (const t of this.texs) t.destroy(); this.built.dispose(); }
}
