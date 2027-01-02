import type { Camera } from '../view/camera.ts';
import { DEPTH, SAMPLES, type Layer, type Renderer, type Way } from '../engine/renderer.ts';
import { SHARED, SIMPLE } from '../engine/simple.ts';
import { buildShapes, CAR_WGSL, carLayout, lin, seatColours, type Kind, type Shape, type ShapeTable } from './model.ts';
import { stationShells, type Piece, type Shell } from './stations.ts';
import { LINE_STOCK, STOCK, doorWidth, section, type Stock } from './fleet.ts';
import type { Ground } from './station/open.ts';
import type { Room } from './station/room.ts';
import { bookFile, type Book } from './station/book.ts';
import type { Folk } from './station/folk.ts';
import type { Crowd } from '../street/crowd.ts';
import { arrivalsFor, buildSchedule, trainState, type ArrivalQuery, type RouteBinding, type RouteSchedule, type TrainState } from './schedule.ts';
import type { StationPlan } from '../../vendor/sg-mrt/index.js';
import type { Walker } from '../view/walk.ts';
import { TrainSpace, carLocalToWorld, clampInsideCar, DOOR_OPEN, worldToCarLocal, type CarPose, type TrainView } from './train-space.ts';
import type { TrainFeed } from '../audio/dsp.ts';
import { bogieHalf, buildTrackRuns, nearby, RUN, sampleCarPose, sampleTrack, TRACK_BARS, type CarTrackPose, type TrackCell, type TrackSample } from './track.ts';
import { buildPortals, buildTunnelWindow, type TrackBox } from './tunnels.ts';

/** A stop: metres along the route, the station's place in `stations`, its name, and the side of the train that has a platform: 1 left, 2 right, 3 both. */
export type Stop = [number, number, string, number?];
export interface Route { id: string; line: string; name: string; from_: string; to: string; loop: boolean; len: number; pts: [number, number, number, number][]; stops: Stop[] }
export interface Station { name: string; codes: string[]; lines: string[]; x: number; y: number; exits: [string, number, number, number, number?][]; roofed?: string[]; viaduct?: { z: number; outline: [number, number][]; columns: [number, number][] } }
export interface RailData { v: string; lines: Record<string, { name: string; colour: string }>; routes: Route[]; stations: Station[] }

const CAR_SHADER = SHARED + /* wgsl */`
@group(0) @binding(4) var<storage, read> shapes: array<vec4u>;
@group(0) @binding(5) var<storage, read> cars: array<CarInst>;
${CAR_WGSL}
/** lit: how much of the sun reaches it, below zero where it is under a cabin's own lamps; share: of the picture. */
struct O { @builtin(position) @invariant pos: vec4f, @location(0) @interpolate(flat) c: vec4f, @location(1) n: vec3f, @location(2) rel: vec3f, @location(3) lit: f32, @location(4) @interpolate(flat) kind: vec3f }
@vertex fn vsCar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  var o: O; let car = cars[ii]; if (vi >= u32(car.shape.y)) { o.pos = vec4f(0.0, 0.0, -1.0, 1.0); return o; }
  let q = cornerOf(car, vi); let eye = vec3f(view.camFloor.xy, 0.0) + view.camFrac.xyz; let rel = q.w - eye; o.pos = view.vp * vec4f(rel, 1.0); o.c = vec4f(q.c, q.glow); o.n = q.n; o.rel = rel;
  o.kind = vec3f(f32(q.fin), select(0.0, 1.0, q.fin == 1u && aboard(car, eye)), car.extra.x); if (q.fin != 1u) { o.lit = sunlight(rel, q.n) / max(scene.sun.z, 0.02); } return o;
}
// the paint shines, so its light is worked out at each pixel
@fragment fn fs(o: O) -> @location(0) vec4f {
  let n = normalize(o.n); let v = -normalize(o.rel); var light: vec3f; var shine = vec3f(0.0);
  if (o.kind.x == 1.0) {   // in the cabin: its own lamps, and the day through the windows; from outside it lies behind tinted glass
    light = ambient(vec3f(0.0, 0.0, 1.0)) * (0.42 + 0.1 * n.z) + vec3f(1.0, 0.98, 0.94) * (0.3 + 0.06 * max(n.z, 0.0)) * mix(1.0, 1.7, scene.night);
    if (o.kind.y == 0.0) { light *= 0.5; shine = scene.skyLow.rgb * 0.07; }
  } else {
    light = ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0) * o.lit;
    let r = reflect(-v, n); let edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0); shine = mix(scene.ground.rgb, scene.skyLow.rgb, smoothstep(-0.15, 0.2, r.z)) * mix(0.03, 0.08, step(2.0, o.kind.x)) + scene.skyLow.rgb * edge * 0.35;
    shine += scene.sunCol.rgb * pow(max(dot(r, scene.sun.xyz), 0.0), 90.0) * o.lit * 0.3;
  }
  return vec4f(finish(o.c.rgb * light + shine + o.c.rgb * o.c.a * mix(0.5, 2.2, scene.night), o.rel).rgb, o.kind.z);
}
`;

/** Corners of one kind of track that are drawn for each stretch: three faces of each of its bars. */
const TRACK_VERTS = 54, vec4s = (v: number[]) => `vec4f(${v.map((q) => q.toFixed(5)).join()})`;
/** Tracks: every stretch is one instance, whose bars are laid out here from its two ends. */
const TRACK_SHADER = SIMPLE + /* wgsl */`
const BAR = array<vec4f, 9>(${[0, 1, 2].flatMap((k) => [0, 1, 2].map((i) => { const q = TRACK_BARS[k]![i]; return vec4s(q ? [q.lat, q.half, q.z0, q.z1] : [0, 0, 0, 0]); })).join()});
const TINT = array<vec4f, 18>(${[0, 1, 2].flatMap((k) => [0, 1, 2].flatMap((i) => { const q = TRACK_BARS[k]![i]; return [vec4s(q ? q.top : [0, 0, 0, 0]), vec4s(q ? q.side : [0, 0, 0, 0])]; })).join()});
@vertex fn vsTrack(@builtin(vertex_index) vi: u32, @location(0) a: vec4f, @location(1) b: vec4f) -> O {
  let bar = vi / 18u; let face = vi % 18u / 6u; let q = BAR[bar]; let c = array<u32, 6>(0u, 1u, 2u, 0u, 2u, 3u)[vi % 6u]; let far = c == 1u || c == 2u; let up = c >= 2u;
  // the face on top runs from its right edge to its left; those at the sides from bottom to top
  let side = select(select(1.0, -1.0, face == 2u), select(-1.0, 1.0, up), face == 0u); let z = select(select(q.z, q.w, up), q.w, face == 0u); let end = select(a, b, far); let left = vec2f(-sin(end.w), cos(end.w));
  // a rail thinner than a pixel is drawn a pixel wide and as faint as it is thin, or it would break up into dots as the view moves; its sides then add nothing
  let mid2 = end.xyz - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz; let pixel = length(mid2) / view.px; let cover = min(1.0, 2.0 * q.y / pixel); if (cover < 0.999 && face != 0u) { return none(); }
  let w = end.xyz + vec3f(left * (q.x + side * max(q.y, 0.5 * pixel)), z); let mid = normalize(vec2f(-sin(a.w) - sin(b.w), cos(a.w) + cos(b.w))); let nw = select(vec3f(mid * side, 0.0), vec3f(0.0, 0.0, 1.0), face == 0u);
  let rel = w - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz; let tint = TINT[bar * 2u + min(face, 1u)].rgb;
  let lit = sunlight(rel, nw) / max(scene.sun.z, 0.02); var o: O; o.pos = view.vp * vec4f(rel, 1.0); o.uv = vec2f(0.0); o.soft = 0.0;
  o.col = finish(tint * (ambient(nw) + scene.sunCol.rgb * max(dot(nw, scene.sun.xyz), 0.0) * lit), rel) * cover * smoothstep(0.15, 0.3, cover); return o;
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
  let fade = smoothstep(70.0, 170.0, d) * smoothstep(0.05, 0.14, -rel.z / d);      // they are for finding one's way from above: seen from near the ground they would lie in a row along the horizon, over whatever stands in front
  if (fade <= 0.01) { return none(); }
  let k = CORNER[vi]; let r = p.at.w * d / view.px;
  let at = rel + (normalize(scene.inv0.xyz) * k.x + normalize(scene.inv1.xyz) * k.y) * r;
  var o: O; o.pos = view.vp * vec4f(at, 1.0); o.pos.z *= 1.0002; o.uv = k; o.soft = 0.0; o.col = vec4f(p.col.rgb, p.col.a * fade); return o;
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

/** How near (m) a train is drawn with its insides, which show through its windows. */
const PLAIN = matchMedia('(pointer: coarse)').matches ? 45 : 75;
/** Pixels that a metre covers at one metre from the eye. */
const lensOf = (cam: Camera) => cam.h / (2 * Math.tan(cam.fov / 2)) * Math.min(devicePixelRatio, 2);
/** Where a route point lies, looking forwards, at a distance in metres (wrapping on a loop, extending at the ends otherwise). */
function sample(r: Route, s: number, out: TrackSample) {
  sampleTrack(r, s, out);
}

interface Train { route: Route; sched: RouteSchedule; phase: number; index: number; stock: Stock; layout: { offset: number; kind: Kind; key: string; seats: [number, number]; sh?: Shape }[]; s: number; v: number; doors: number; hide: boolean; doorLeft: number; doorRight: number; sides: [boolean, boolean] }

/** What the rail layer is told of the rest of the map: the ground, whoever walks there, and the lives of the people on it. */
export interface Around extends Ground {
  walker: Walker; /** the lines people follow in a station; null where there are none */ book(file: string): Promise<Book | null>; /** are people to be shown, and those on the pavements, if they are */ peopled(): boolean; crowd(): Crowd | null; /** 0 to 24, and how wet it is */ mood(): { hour: number; rain: number }; touch: boolean;
}

/** MRT and LRT trains, tunnel mouths and station entrance markers. Trains run at the solved track height, and are illustrative, not
 * live. Those below the ground are drawn only for someone down in a station: see station/room.ts. */
export class Rail implements Layer {
  due = false; drawn = 0; carried = false;
  private r: Renderer; private data: RailData; private table: ShapeTable; private trains: Train[] = []; private schedules = new Map<Route, RouteSchedule>(); private simTime = 0; private above = new WeakMap<Route, boolean>();
  private shapesBuf: GPUBuffer; private normalBuf: GPUBuffer; private staticBuf: GPUBuffer; private trackBuf!: GPUBuffer; private portalBuf!: GPUBuffer; private tunnelBuf?: GPUBuffer; private pinBuf: GPUBuffer; private signBuf!: GPUBuffer;
  private normalBind!: GPUBindGroup; private staticBind!: GPUBindGroup; private pinBind!: GPUBindGroup; private signBaseBind!: GPUBindGroup; private signOwnBind!: GPUBindGroup;
  private normalData: Float32Array; private belowData: Float32Array; private pinData: Float32Array; private stationPins = 0; private pinCount = 0; private signVerts = 0;
  private normalCount = 0; private belowCount = 0; private normalStat = 0; private tracks: TrackCell[] = []; private laid = ''; private planes: readonly number[][] = []; private portalVerts = 0; private tunnelVerts = 0; private tunnelAt: [number, number] = [NaN, NaN];
  private lineRgb: Record<string, [number, number, number]> = {};
  readonly still: Layer = { prepare: (cam) => { this.planes = cam.planes; this.eye = cam.eye; this.lens = lensOf(cam); }, draw: (p, way) => this.drawStill(p, way) };
  private lens = 1000; /** Cars in view by shape, and the draws they make: corners each, how many, and the first. */ private bins = new Map<Shape, number[]>(); private runs: [number, number, number][] = [];
  private eye: readonly number[] = [0, 0, 0]; /** pixels the most visible train has moved since the last picture */ private crept = 0;
  private mendCars?: GPURenderPipeline; private wake: () => void;
  private carPipes?: { normal: Record<Way, GPURenderPipeline[]>; statNormal: Record<Way, GPURenderPipeline>; track: Record<Way, GPURenderPipeline>; pins: Record<Way, GPURenderPipeline> };
  private signPipes?: Record<Way, GPURenderPipeline>;
  /** Height the tunnel layer and station markers are built for. */
  private defaultLine = '#708270';
  /** The station whose interior is loaded, if the view has come near one; what of the street markers it replaces. */
  inside: Room | null = null; private at = -1; private none = new Set<number>(); private loading = false; private gone = false; private hush = false;
  private ranges: { station: number; verts: [number, number]; signs: [number, number] }[] = [];
  private foot?: Around; /** the people at the stations and aboard, once a station has been near */ folk: Folk | null = null; private peopling = 0;
  private shells: Shell[] = [];
  readonly trainSpace: TrainSpace;
  /** Settled once the trains have their cabins. */
  readonly detailed: Promise<void>;
  private riding: { train: Train; carIdx: number; lx: number; ly: number; lastYaw: number } | null = null;
  get isRiding(): boolean { return !!this.riding; }

  constructor(r: Renderer, data: RailData, wake: () => void, foot?: Around) {
    this.r = r; this.data = data; this.table = buildShapes(true); this.foot = foot; this.wake = wake;
    this.shells = stationShells(data);
    this.trainSpace = new TrainSpace(null, () => this.nearbyTrains(), () => this.lockedTrainView());
    if (foot) foot.walker.space = this.trainSpace;
    const { device } = r, U = GPUBufferUsage;
    this.shapesBuf = this.shapesBuffer();

    // Trains: one model per stock, assigned to a route from the list for its line; placed on a deterministic headway schedule.
    for (const route of data.routes) {
      const stocks = LINE_STOCK[route.line] ?? LINE_STOCK.NS!;
      const sched = buildSchedule(route);
      this.schedules.set(route, sched);
      const seed = [...route.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
      const st: TrainState = { s: 0, v: 0, doors: 0, hide: false, stopIdx: -1 };
      sched.phases.forEach((phase, i) => {
        const stock = STOCK[stocks[(i + seed) % stocks.length]!]!;
        const seats = seatColours(stock), layout = carLayout(stock).map((c, i, all) => { const key = stock.id + ':' + (stock.look.wire && all.length === 6 && (i === 1 || i === 4) ? 'wire' : c.kind); return { offset: c.offset, kind: c.kind, key, seats: seats[i]!, sh: this.table.offsets.get(key) }; });
        trainState(sched, phase, this.simTime, st);
        this.trains.push({ route, sched, phase, index: i, stock, layout, s: st.s, v: st.v, doors: st.doors, hide: st.hide, doorLeft: 0, doorRight: 0, sides: [true, true] });
      });
    }
    const maxCars = this.trains.reduce((a, t) => a + t.layout.length, 0);
    this.normalData = new Float32Array(Math.max(1, maxCars) * 12); this.belowData = new Float32Array(Math.max(1, maxCars) * 12);
    this.normalBuf = device.createBuffer({ label: 'rail cars', size: this.normalData.byteLength, usage: U.STORAGE | U.COPY_DST });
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

    // Static geometry: station shells, entrances, signs, 3D tracks and tunnel portals.
    const normal = new Pile(), signPile = new SignPile();
    this.stationShells(normal, signPile);
    this.stationMarkers(normal, signPile);
    const still = normal.done(); this.normalStat = still.length / 10;
    this.staticBuf = device.createBuffer({ label: 'rail static', size: Math.max(40, still.byteLength), usage: U.VERTEX | U.COPY_DST });
    device.queue.writeBuffer(this.staticBuf, 0, still as Float32Array<ArrayBuffer>);
    this.rebuildTracks();
    const sd = signPile.done(); this.signVerts = sd.length / 8;
    this.signBuf = device.createBuffer({ label: 'rail signs', size: Math.max(32, sd.byteLength), usage: U.VERTEX | U.COPY_DST });
    device.queue.writeBuffer(this.signBuf, 0, sd);

    const carLayoutG = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    this.normalBind = r.layerBind(carLayoutG, [this.shapesBuf, this.normalBuf]);
    // the trains with their cabins take a while to build: until they come, all are drawn as from a distance
    this.detailed = new Promise((done) => {
      const w = new Worker(new URL('./shapes.worker.ts', import.meta.url), { type: 'module' }); w.onerror = (e) => { console.error('trains', e.message); done(); };
      w.onmessage = (e: MessageEvent<ShapeTable>) => { w.terminate(); done(); if (this.gone) return; const old = this.shapesBuf; this.table = e.data; this.shapesBuf = this.shapesBuffer(); this.normalBind = r.layerBind(carLayoutG, [this.shapesBuf, this.normalBuf]); for (const t of this.trains) for (const c of t.layout) c.sh = this.table.offsets.get(c.key); setTimeout(() => old.destroy(), 1200); this.due = true; wake(); };
    });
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
      const sn = { quick: await make(statModule, statLayout, 'vsStatic', 'fs', 1, 'greater-equal', true, [attr]), smooth: await make(statModule, statLayout, 'vsStatic', 'fs', SAMPLES, 'greater-equal', true, [attr]), over: await make(statModule, statLayout, 'vsStatic', 'fs', SAMPLES, 'greater-equal', false, [attr]) };
      const trackModule = device.createShaderModule({ code: TRACK_SHADER }), ends: GPUVertexBufferLayout = { arrayStride: RUN * 4, stepMode: 'instance', attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x4' }, { shaderLocation: 1, offset: 16, format: 'float32x4' }] };
      const [tq, ts] = await Promise.all([1, SAMPLES].map((n) => make(trackModule, statLayout, 'vsTrack', 'fs', n, 'greater-equal', true, [ends]))), tp = { quick: tq!, smooth: ts!, over: ts! };
      const pp = { quick: await make(pinModule, pinLayout, 'vsPin', 'fsPin', 1, 'always', false, []), smooth: await make(pinModule, pinLayout, 'vsPin', 'fsPin', SAMPLES, 'always', false, []), over: await make(pinModule, pinLayout, 'vsPin', 'fsPin', SAMPLES, 'always', false, []) };
      const sp = { quick: await makeSign(1, true), smooth: await makeSign(SAMPLES, true), over: await makeSign(SAMPLES, false) };
      this.carPipes = { normal: normalCarPipes, statNormal: sn, track: tp, pins: pp }; this.signPipes = sp; wake();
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

  /** Platforms, a plain roof and name boards for the Sentosa Express. Every other station's outside is part of the city: see pipeline/station_exteriors.py. */
  private stationShells(p: Pile, signs: SignPile) {
    const concrete = rgba('#b7bab6'), yellow = rgba('#e2b52a'), roofCol = rgba('#d8dde0'), steel = rgba('#8d9497');
    for (const sh of stationShells(this.data)) {
      if (sh.line !== 'SE') continue; const col = rgba(this.data.lines[sh.line]?.colour ?? this.defaultLine);
      const box = (q: Piece, ac: number, z0: number, z1: number, along: number, across: number, c: [number, number, number, number]) => p.box(q.x - Math.sin(q.yaw) * ac, q.y + Math.cos(q.yaw) * ac, z0, z1, q.yaw, along, across, c);
      sh.platforms.forEach((q, i) => {
        const top = q.z + 1.1;
        box(q, 0, top - .55, top, q.len + .1, q.width, concrete);
        for (const side of [-1, 1]) box(q, side * (q.width / 2 - .2), top, top + .03, q.len + .1, .24, yellow);
        if (!sh.roofed && i % 4 === 1) box(q, 0, top, q.z + 5.7, .42, .42, steel);
      });
      if (sh.roofed) continue;
      for (const q of sh.roof) {
        const z = q.z + 5.7;
        box(q, 0, z, z + .32, q.len + .1, q.width, roofCol);
        for (const side of [-1, 1]) box(q, side * (q.width / 2 - .1), z - .06, z + .44, q.len + .1, .22, col);
      }
      const q = sh.roof[sh.roof.length >> 1];
      if (q) for (const side of [-1, 1]) signs.sign(q.x, q.y, q.z + 4.28, q.z + 5.58, q.yaw + side * Math.PI / 2, q.width / 2 + .14, 3.45, sh.station);
    }
  }

  /** Station entrances at every LTA exit: a small canopy, line-colour fascia, posts, railings and a name board. */
  private stationMarkers(p: Pile, signs: SignPile) {
    const grey = rgba('#8e9496'), roofCol = rgba('#dfe3e4'), rail = rgba('#8d9a9f'), dark = rgba('#25282a');
    for (let si = 0; si < this.data.stations.length; si++) {
      const s = this.data.stations[si]!; if (!s.lines.length || !s.exits.length || !s.lines.includes('SE')) continue;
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
      this.ranges.push({ station: si, verts: [v0, p.a.length / 10], signs: [s0, signs.a.length / 8] });
    }
  }

  /** Rebuild schedules for routes whose track/stops were adjusted by settle(), and return the live arrival lookup for this station's boards. */
  /** Where the open station draws the track itself. */
  private troughs: TrackBox[] = [];
  private syncSettled(plan: StationPlan, station: number, bindings: RouteBinding[]): (q: ArrivalQuery) => number[] | null {
    const touched = new Set(bindings.map((b) => b.route));
    const st: TrainState = { s: 0, v: 0, doors: 0, hide: false, stopIdx: -1 };
    for (const route of touched) {
      const next = buildSchedule(route, this.schedules.get(route));
      this.schedules.set(route, next);
      for (const t of this.trains) {
        if (t.route !== route) continue;
        t.sched = next; t.phase = next.phases[Math.min(t.index, next.phases.length - 1)] ?? 0;
        trainState(t.sched, t.phase, this.simTime, st);
        t.s = st.s; t.v = st.v; t.doors = st.doors; t.hide = st.hide;
      }
    }
    return (q: ArrivalQuery) => arrivalsFor(q, plan, station, this.schedules, bindings, this.simTime);
  }

  private shapesBuffer(): GPUBuffer { const b = this.r.device.createBuffer({ label: 'rail shapes', size: Math.max(16, this.table.shapes.byteLength), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); this.r.device.queue.writeBuffer(b, 0, this.table.shapes); return b; }

  /** Which side(s) of a dwelling train have a platform: [left (+y), right (-y)]. */
  private platformSides(t: Train, pos: { x: number; y: number; z: number; yaw: number }): [boolean, boolean] {
    const fromRoom = this.inside?.doorSides(pos.x, pos.y, pos.z, pos.yaw);
    if (fromRoom) return fromRoom;
    const lx = -Math.sin(pos.yaw), ly = Math.cos(pos.yaw);
    let left = false, right = false, hit = false;
    for (const sh of this.shells) {
      if (sh.line !== t.route.line || Math.hypot(sh.x - pos.x, sh.y - pos.y) > 90 || Math.abs(sh.z - pos.z) > 4) continue;
      for (const p of sh.platforms) {
        if (Math.hypot(p.x - pos.x, p.y - pos.y) > 16 || Math.abs(p.z - pos.z) > 3) continue;
        hit = true;
        if ((p.x - pos.x) * lx + (p.y - pos.y) * ly >= 0) left = true; else right = true;
      }
    }
    const known = hit ? 0 : t.route.stops.find((s) => Math.abs(s[0] - t.s) < 8)?.[3]; if (known) return [!!(known & 1), !!(known & 2)];
    return hit ? [left, right] : [true, true];
  }

  /** Build (or rebuild after a station settles its tracks) the 3D rail track and tunnel portal buffers from the exact route splines. */
  private rebuildTracks() {
    // Settling an underground station moves no track that is seen from the street, so most of the time there is nothing to do.
    let sum = 0, some = 0; for (const q of this.data.routes) for (let i = 0; i < q.pts.length; i++) { const p = q.pts[i]!; if (p[3] === 1 || q.pts[i + 1]?.[3] === 1 || q.pts[i - 1]?.[3] === 1) { sum = (sum * 31 + Math.round(p[0] * 100) * 7 + Math.round(p[1] * 100) * 13 + Math.round(p[2] * 100) * 17) % 4294967291; some++; } }
    this.tunnelAt = [NaN, NaN]; const laid = `${some} ${sum}`; if (laid === this.laid) return; this.laid = laid;
    const { runs, cells } = buildTrackRuns(this.data); this.tracks = cells;
    const oldTrack = this.trackBuf;
    this.trackBuf = this.r.device.createBuffer({ label: 'rail tracks', size: Math.max(RUN * 4, runs.byteLength), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    if (runs.byteLength) this.r.device.queue.writeBuffer(this.trackBuf, 0, runs);
    if (oldTrack) setTimeout(() => oldTrack.destroy(), 1200);

    const pgeom = buildPortals(this.data);
    this.portalVerts = pgeom.length / 10;
    const oldPortal = this.portalBuf;
    this.portalBuf = this.r.device.createBuffer({ label: 'rail portals', size: Math.max(40, pgeom.byteLength), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
    if (pgeom.byteLength) this.r.device.queue.writeBuffer(this.portalBuf, 0, pgeom as Float32Array<ArrayBuffer>);
    if (oldPortal) setTimeout(() => oldPortal.destroy(), 1200);
  }

  /** Streamed bored-tunnel interior geometry within 450 m of `(ex, ey)`, rebuilt only when the viewer moves > 180 m. */
  private tunnels(ex: number, ey: number): { buf: GPUBuffer; verts: number } | null {
    if (!this.tunnelBuf || Number.isNaN(this.tunnelAt[0]) || Math.hypot(ex - this.tunnelAt[0], ey - this.tunnelAt[1]) > 180) {
      this.tunnelAt = [ex, ey];
      const geom = buildTunnelWindow(this.data, ex, ey, 450, this.troughs);
      this.tunnelVerts = geom.length / 10;
      const need = Math.max(40, geom.byteLength);
      if (!this.tunnelBuf || this.tunnelBuf.size < need) {
        const old = this.tunnelBuf;
        this.tunnelBuf = this.r.device.createBuffer({ label: 'rail tunnels', size: Math.ceil(need * 1.25 / 4) * 4, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
        if (old) setTimeout(() => old.destroy(), 1200);
      }
      if (geom.byteLength) this.r.device.queue.writeBuffer(this.tunnelBuf, 0, geom as Float32Array<ArrayBuffer>);
    }
    return this.tunnelVerts > 0 && this.tunnelBuf ? { buf: this.tunnelBuf, verts: this.tunnelVerts } : null;
  }

  /** Build a `TrainView` with exact two-bogie car poses matching what is rendered. */
  private trainView(t: Train): TrainView & { ref: Train } {
    const b = bogieHalf(t.stock);
    const cars: CarPose[] = t.layout.map((c) => {
      const p: CarTrackPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0 };
      sampleCarPose(t.route, t.s + c.offset, b, p);
      return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, kind: c.kind, offset: c.offset };
    });
    return { ref: t, stock: t.stock, cars, doorLeft: t.doorLeft, doorRight: t.doorRight, moving: t.v > 1e-3 };
  }

  /** The train the walker is currently locked inside (while moving or with doors closed), or null. */
  private lockedTrainView(): TrainView | null {
    if (!this.riding) return null;
    const t = this.riding.train;
    if (t.v > 1e-3 || (t.doorLeft <= DOOR_OPEN && t.doorRight <= DOOR_OPEN)) return this.trainView(t);
    return null;
  }

  /** Walkable train views near the walker (plus the currently ridden train, if any). */
  private nearbyTrains(): (TrainView & { ref: Train })[] {
    const out: (TrainView & { ref: Train })[] = [];
    const [ex, ey] = this.eye as [number, number];
    const at: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
    for (const t of this.trains) {
      const ridden = this.riding?.train === t, q = nearby(t.route, t.s); if (!ridden && Math.abs(q[0] - ex) + Math.abs(q[1] - ey) > 400) continue;
      sample(t.route, t.s, at);
      if (!ridden && Math.hypot(at.x - ex, at.y - ey) > 170) continue;
      out.push(this.trainView(t));
    }
    return out;
  }

  /** True when the walker is currently riding an underground train. */
  private ridingUnder(): boolean {
    if (!this.riding) return false;
    const { train, carIdx, lx } = this.riding;
    const car = train.layout[carIdx] ?? train.layout[0]!;
    const at: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
    sample(train.route, train.s + car.offset + lx, at);
    return !at.above;
  }

  /** Nearest audible train for procedural Web Audio (riding or within 165 m). */
  nearestAudio(eye: readonly number[], right: readonly number[]): TrainFeed | null {
    const at: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
    if (this.riding) {
      const { train, carIdx, lx } = this.riding;
      const car = train.layout[carIdx] ?? train.layout[0]!;
      sample(train.route, train.s + car.offset + lx, at);
      return {
        dist: 0,
        pan: 0,
        speed: train.v,
        doors: Math.max(train.doorLeft, train.doorRight),
        riding: true,
        under: !at.above,
        lrt: train.stock.lrt,
      };
    }
    const ex = eye[0]!, ey = eye[1]!, ez = eye[2]!;
    let best: TrainFeed | null = null;
    let bestD = 165;
    for (const t of this.trains) {
      const q = nearby(t.route, t.s); if (t.hide || Math.abs(q[0] - ex) + Math.abs(q[1] - ey) > 400) continue;
      sample(t.route, t.s, at);
      const dx = at.x - ex, dy = at.y - ey, dz = at.z - ez;
      if (Math.abs(dx) > bestD || Math.abs(dy) > bestD) continue;
      const d = Math.hypot(dx, dy, dz);
      if (d >= bestD) continue;
      bestD = d;
      const pan = d < 0.5 ? 0 : (dx * right[0]! + dy * right[1]!) / d;
      best = {
        dist: d,
        pan,
        speed: t.v,
        doors: Math.max(t.doorLeft, t.doorRight),
        riding: false,
        under: !at.above,
        lrt: t.stock.lrt,
      };
    }
    return best;
  }

  /** Move every train along its route, slowing and stopping at stations, animating doors and carrying anyone inside. */
  advance(dt: number, cam: Camera): boolean {
    this.carried = false;
    this.eye = cam.eye;
    const at: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
    const carPos: CarTrackPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0 };

    // Before moving trains, record the walker's local position in the rigid car frame
    if (cam.walk && !cam.mount && this.foot && !Number.isNaN(this.foot.walker.feet)) {
      const g = cam.goal, feet = this.foot.walker.feet;
      const hit = this.trainSpace.probe(g.x, g.y, feet, true);
      if (hit && hit.inside) {
        const tr = (hit.train as TrainView & { ref: Train }).ref;
        this.riding = { train: tr, carIdx: hit.carIdx, lx: hit.lx, ly: hit.ly, lastYaw: hit.car.yaw };
      } else if (hit && hit.inOpenDoor) {
        const tr = (hit.train as TrainView & { ref: Train }).ref;
        if (this.riding && this.riding.train === tr) {
          this.riding = { train: tr, carIdx: hit.carIdx, lx: hit.lx, ly: hit.ly, lastYaw: hit.car.yaw };
        }
      } else if (this.riding) {
        const tr = this.riding.train;
        const canExit = tr.v <= 1e-3 && (tr.doorLeft > DOOR_OPEN || tr.doorRight > DOOR_OPEN);
        const onPlatform = canExit && !!this.trainSpace.base && !Number.isNaN(this.trainSpace.base.floor(g.x, g.y, feet));
        if (onPlatform) this.riding = null;
      }
    } else {
      this.riding = null;
    }

    let doorsMoved = false;
    this.simTime += dt;
    const st: TrainState = { s: 0, v: 0, doors: 0, hide: false, stopIdx: -1 };
    for (const t of this.trains) {
      trainState(t.sched, t.phase, this.simTime, st);
      t.s = st.s; t.v = st.v; t.doors = st.doors; t.hide = st.hide;
      const open = st.doors;
      if (open > 0 && t.doorLeft === 0 && t.doorRight === 0) {
        sample(t.route, t.s, at);
        t.sides = this.platformSides(t, at);
      }
      const nl = t.sides[0] ? open : 0, nr = t.sides[1] ? open : 0;
      if (Math.abs(nl - t.doorLeft) > 1e-4 || Math.abs(nr - t.doorRight) > 1e-4) doorsMoved = true;
      t.doorLeft = nl; t.doorRight = nr;
    }

    // Carry the walker rigidly with their car, keeping them strictly inside when moving or doors are closed
    if (this.riding && this.foot && cam.walk && !cam.mount) {
      const { train, carIdx, lastYaw } = this.riding;
      const car = train.layout[carIdx] ?? train.layout[0]!;
      sampleCarPose(train.route, train.s + car.offset, bogieHalf(train.stock), carPos);
      const locked = train.v > 1e-3 || (train.doorLeft <= DOOR_OPEN && train.doorRight <= DOOR_OPEN);
      let { lx, ly } = this.riding;
      if (locked) [lx, ly] = clampInsideCar(train.stock, car.kind, lx, ly);
      this.riding.lx = lx; this.riding.ly = ly;
      const floorZ = section(train.stock).floor;
      const pose: CarPose = { x: carPos.x, y: carPos.y, z: carPos.z, yaw: carPos.yaw, pitch: carPos.pitch, kind: car.kind, offset: car.offset };
      const [nx, ny, nz] = carLocalToWorld(pose, lx, ly, floorZ);
      const dx = nx - cam.goal.x, dy = ny - cam.goal.y;
      const dyaw = Math.atan2(Math.sin(carPos.yaw - lastYaw), Math.cos(carPos.yaw - lastYaw));
      if (Math.hypot(dx, dy) > 1e-6 || Math.abs(dyaw) > 1e-6 || Math.abs(nz - this.foot.walker.feet) > 1e-5) {
        cam.goal.x = nx; cam.goal.y = ny;
        cam.cur.x += dx; cam.cur.y += dy;
        cam.goal.yaw -= dyaw; cam.cur.yaw -= dyaw;
        this.foot.walker.feet = nz;
        cam.lift = cam.rise = nz - this.foot.bare(nx, ny);
        this.carried = true;
        this.due = true;
      }
      // Prevent the eased camera position (cam.cur) from cutting corners through the car walls
      if (locked) {
        const [clx, cly] = worldToCarLocal(pose, cam.cur.x, cam.cur.y, floorZ);
        const [klx, kly] = clampInsideCar(train.stock, car.kind, clx, cly);
        if (Math.hypot(klx - clx, kly - cly) > 1e-4) {
          const [wx, wy] = carLocalToWorld(pose, klx, kly, floorZ);
          cam.cur.x = wx; cam.cur.y = wy;
        }
      }
      this.riding.lastYaw = carPos.yaw;
    }

    // only a train in view keeps the picture moving, and a new one is due once the train that shows it most has gone half a pixel
    const [ex, ey, ez] = cam.eye as unknown as [number, number, number], px = cam.h * Math.min(devicePixelRatio, 2) / (2 * Math.tan(cam.fov / 2)); let seen = !!this.riding, fast = 0;
    for (const t of this.trains) {
      if (t.hide) continue;
      if (!this.r.inside && !this.routeAbove(t.route)) continue;
      const q = nearby(t.route, t.s), qx = q[0] - ex, qy = q[1] - ey, qz = q[2] - ez; if (cam.planes.some((p) => p[0]! * qx + p[1]! * qy + p[2]! * qz + p[3]! < -160)) continue;   // most trains are nowhere near
      sample(t.route, t.s, at); if (!at.above && !this.r.inside && !this.out(t)) continue; const x = at.x - ex, y = at.y - ey, z = at.z - ez; if (cam.planes.some((p) => p[0]! * x + p[1]! * y + p[2]! * z + p[3]! < -90)) continue;
      seen = true; fast = Math.max(fast, t.v * px / Math.max(1, Math.hypot(x, y, z) - 90));
    }
    if (this.folk) { const foot = this.foot!; if ((cam.walk || cam.cur.dist < 900) && this.folk.advance(this.simTime, cam, this.r.inside, foot.mood(), foot.crowd(), this.riding?.train)) { seen = true; this.due = true; } }
    this.crept += fast * dt; if (this.crept > .5 || (doorsMoved && seen)) this.due = true;
    // escalators, lifts, doors and arrival billboards move while someone is in the station
    const doorsChanged = this.inside ? this.inside.berth(this.trains.flatMap((t) => {
      if (t.hide || (t.doorLeft <= 0 && t.doorRight <= 0)) return [];
      sample(t.route, t.s, at);
      return [[at.x, at.y, at.z, Math.max(t.doorLeft, t.doorRight)] as const];
    })) : false;
    const live = this.inside?.live(dt, cam);
    if (live && (live.moved || live.screen) && this.r.inside) { this.due = true; return true; }
    if (!this.r.inside && (live?.screen || doorsChanged) && cam.walk && this.foot && this.inside?.plan.owns(cam.eye[0]!, cam.eye[1]!, this.foot.walker.feet)) {
      this.wake();
    }
    return seen;
  }
  private routeAbove(route: Route) { let v = this.above.get(route); if (v === undefined) this.above.set(route, v = route.pts.some((p) => p[3] === 1)); return v; }
  /** The place of a train's front. */
  where(t: Train) { const at: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true }; sample(t.route, t.s, at); return at; }
  /** Is any car of a train above ground? */
  private out(t: Train) { const at: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true }; return t.layout.some((c) => { sample(t.route, t.s + c.offset, at); return at.above; }); }
  prepare(cam?: Camera) {
    this.due = false; this.crept = 0; if (!this.carPipes) return;
    if (cam) { this.eye = cam.eye; this.planes = cam.planes; this.lens = lensOf(cam); this.look(cam); }
    this.folk?.prepare();
    let nx = 0, np = this.stationPins; const [ex, ey, ez] = this.eye as [number, number, number], bins = this.bins, planes = this.planes, far2 = (this.lens * 2.5) ** 2, near2 = PLAIN * PLAIN; for (const l of bins.values()) l.length = 0;
    const pos: CarTrackPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0 }, mine = this.riding?.train;
    for (const t of this.trains) {
      if (t.hide) continue;
      // most trains are nowhere near: passed over whole, unless someone rides them or is in a station they may come into
      if (t !== mine) { const [px, py, pz, out] = nearby(t.route, t.s), x = px - ex, y = py - ey, z = pz - ez, d = Math.hypot(x, y); if (d > 900 && !out && !nearby(t.route, t.s + t.layout.at(-1)!.offset)[3] && !nearby(t.route, t.s + t.layout[0]!.offset)[3]) continue; if (d > (this.r.inside ? 900 : 300) && planes.some((q) => q[0]! * x + q[1]! * y + q[2]! * z + q[3]! < -200)) continue; }
      const route = t.route, col = this.lineRgb[route.line] ?? [.5, .5, .5], slide = doorWidth(t.stock) / 2 - .02;
      const dl = t.doorLeft * slide, dr = t.doorRight * slide, b = bogieHalf(t.stock);
      for (const c of t.layout) {
        const sh = c.sh; if (!sh) continue;
        sampleCarPose(route, t.s + c.offset, b, pos);
        // the last car is the first one turned round: its left is then its right, and its lamps are red
        const x = pos.x - ex, y = pos.y - ey, z = pos.z + 2 - ez, d2 = x * x + y * y + z * z, use = d2 < near2 || t === mine ? sh : sh.far ?? sh, turn = !!sh.turned, yaw = turn ? pos.yaw + Math.PI : pos.yaw, pitch = turn ? -pos.pitch : pos.pitch, [l, r] = turn ? [dr, dl] : [dl, dr], seat = turn ? -c.seats[0] : c.seats[0];
        if (!pos.above) {
          const k = nx * 12, data = this.belowData; if (k + 12 > data.length) continue; nx++;
          data[k] = pos.x; data[k + 1] = pos.y; data[k + 2] = pos.z; data[k + 3] = yaw; data[k + 4] = use.first; data[k + 5] = use.count; data[k + 6] = l; data[k + 7] = r; data[k + 8] = .9; data[k + 9] = pitch; data[k + 10] = seat; data[k + 11] = c.seats[1]; continue;
        }
        // only cars in view and wider than a pixel are handed over, and those far off without their insides
        if (d2 < far2 && !planes.some((q) => q[0]! * x + q[1]! * y + q[2]! * z + q[3]! < -14)) { let q = bins.get(use); if (!q) bins.set(use, q = []); q.push(pos.x, pos.y, pos.z, yaw, use.first, use.count, l, r, 1, pitch, seat, c.seats[1]); }
        const p = np++ * 8; if (p + 8 <= this.pinData.length) {
          this.pinData[p] = pos.x; this.pinData[p + 1] = pos.y; this.pinData[p + 2] = pos.z + 2.2; this.pinData[p + 3] = t.stock.lrt ? 2.5 : 2.2;
          this.pinData[p + 4] = col[0]; this.pinData[p + 5] = col[1]; this.pinData[p + 6] = col[2]; this.pinData[p + 7] = .95;
        }
      }
    }
    let nn = 0; this.runs.length = 0; for (const [sh, l] of bins) if (l.length) { this.normalData.set(l, nn * 12); this.runs.push([sh.count, l.length / 12, nn]); nn += l.length / 12; }
    this.normalCount = nn; this.belowCount = nx; this.pinCount = np; this.drawn = nn; const q = this.r.device.queue;
    if (nn) q.writeBuffer(this.normalBuf, 0, this.normalData, 0, nn * 12);
    if (np) q.writeBuffer(this.pinBuf, 0, this.pinData, 0, np * 8);
  }
  private look(cam: Camera) {
    const [ex, ey] = cam.walk ? cam.eye as unknown as [number, number] : [cam.cur.x, cam.cur.y], foot = this.foot; if (!foot) return;
    const origin = this.inside?.plan.m.origin, held = origin ? Math.hypot(ex - origin[0], ey - origin[1]) : 0;
    this.hush = !!this.inside && cam.walk && held < 260;
    const stops = this.riding ? new Set(this.riding.train.route.stops.map((s) => s[1])) : null;
    const near = (most: number) => { let si = -1, best = most * most; for (let i = 0; i < this.data.stations.length; i++) { const s = this.data.stations[i]!; if (!s.lines.length || this.none.has(i) || (stops && !stops.has(i))) continue; const dx = ex - s.x, dy = ey - s.y, d2 = dx * dx + dy * dy; if (d2 < best) { best = d2; si = i; } } return si; };
    const under = this.ridingUnder();
    const next = this.inside && (!cam.walk && cam.cur.dist < 900 || !!this.riding) && held > 120 ? near(held * .6) : -1;   // clearly nearer, so that two do not take turns
    // While riding underground, keep the current room alive until the next station finishes loading so the train never vanishes between stations.
    if (this.inside && !under && (!this.r.inside || !!this.riding && next >= 0 && next !== this.at) && (held > (cam.walk ? 420 : 900) || next >= 0 && next !== this.at) && !this.inside.plan.owns(cam.goal.x, cam.goal.y, foot.walker.feet)) this.leave();
    if (this.loading || !(cam.walk || cam.cur.dist < 900)) return;
    const si = this.inside ? (under && next >= 0 && next !== this.at ? next : -1) : near(cam.walk ? 320 : 600);
    if (si < 0) return; this.loading = true; let opened: TrackBox[] = [], bound: RouteBinding[] = [], slug = '';
    void Promise.all([import('./station/open.ts'), this.detailed]).then(([{ openStation }]) => openStation(this.r, this.data, si, foot, { shapesBuf: this.shapesBuf, cars: (c) => { this.prepare(c); return { data: this.belowData, count: this.belowCount }; }, tunnels: (x, y) => this.tunnels(x, y), inTunnel: () => this.ridingUnder(), folk: (p, way) => this.folk?.draw(p, way, true) }, this.wake, (plan, bindings, boxes) => { opened = boxes; bound = bindings; slug = plan.slug; return this.syncSettled(plan, si, bindings); })).then((room) => {
      this.loading = false; if (!room) { this.none.add(si); return; } if (this.gone) { room.destroy(); return; }
      const old = this.inside;
      this.inside = room; this.troughs = opened; this.tunnelAt = [NaN, NaN]; this.at = si; this.trainSpace.base = room.plan; this.r.indoors = (c) => (room.holds(c) || this.ridingUnder() ? room : null);
      setTimeout(() => { if (!this.gone) { this.rebuildTracks(); this.wake(); } }, 60);      // in a frame of its own: together the two would hold up the picture
      if (old) setTimeout(() => old.destroy(), 1200);
      void this.populate(room, si, slug, bound); this.wake();
    }).catch((e) => { console.error(e); this.none.add(si); this.loading = false; setTimeout(() => this.none.delete(si), 30_000); });
  }
  /** Fill a station that has opened, and the trains that call there, with people. */
  private async populate(room: Room, si: number, slug: string, bound: RouteBinding[]) {
    this.settledAt = { room, si, slug, list: bound }; const foot = this.foot!, turn = ++this.peopling; this.folk?.enter(null); if (!foot.peopled()) return;
    const [book, { Folk }] = await Promise.all([foot.book(bookFile(slug.replace(/[^a-z0-9]/g, ''))), import('./station/folk.ts')]); if (turn !== this.peopling || this.inside !== room || this.gone || !foot.peopled()) return;
    this.folk ??= new Folk(this.r, this.trains, foot.bare, foot.touch, this.wake); if (book) this.folk.enter(room, book, bound, this.data.stations[si]!.lines.length, (x, y) => foot.street(x, y, foot.bare(x, y) + 1)); this.wake();
  }
  private settledAt: { room: Room; si: number; slug: string; list: RouteBinding[] } | null = null;
  /** People were switched on or off. */
  people(on: boolean) { if (!on) { this.peopling++; this.folk?.destroy(); this.folk = null; this.wake(); } else if (this.inside && this.settledAt) { const q = this.settledAt; if (q.room === this.inside) void this.populate(q.room, q.si, q.slug, q.list); } }
  private leave() {
    const old = this.inside; if (!old) return; this.peopling++; this.folk?.enter(null); this.inside = null; this.troughs = []; this.at = -1; this.hush = false; this.r.indoors = null; this.r.inside = false; this.r.away = 0; this.trainSpace.base = null; this.wake();
    if (this.gone) old.destroy(); else setTimeout(() => old.destroy(), 1200);   // let the last frames using its buffers finish first
  }

  draw(p: GPURenderPassEncoder, way: Way) {
    const pipes = this.carPipes; if (!pipes) return;
    // above-ground trains, hidden by what stands in front of them. Over the kept picture they write depth to hide their own far side, then put the city's depth back.
    if (this.normalCount) { p.setBindGroup(0, this.normalBind); p.setPipeline(pipes.normal[way === 'over' ? 'smooth' : way]![0]!); for (const [v, n, at] of this.runs) p.draw(v, n, 0, at); }
    this.folk?.draw(p, way); if (way === 'over') this.folk?.mend(p);
    if (this.normalCount) {
      if (way === 'over') { p.setBindGroup(0, this.normalBind); this.r.mend(p, this.mendCars!); for (const [v, n, at] of this.runs) p.draw(v, n, 0, at); }
    }
    if (this.hush) return;   // on foot at a station the dots would lie over the stairs
    if (this.pinCount) { p.setBindGroup(0, this.pinBind); p.setPipeline(pipes.pins[way]!); p.draw(6, this.pinCount, 0, 0); }
  }

  get deep() { return (this.normalCount > 0 || !!this.folk?.ready) && !!this.mendCars; }

  /** Stations, entrances, signs, portals and 3D rail tracks. They never move, so they are drawn with the city and hide one another as it does. */
  private drawStill(p: GPURenderPassEncoder, way: Way) {
    if (!this.carPipes) return;
    p.setBindGroup(0, this.staticBind); p.setVertexBuffer(0, this.staticBuf); p.setPipeline(this.carPipes.statNormal[way]!);
    // a loaded station draws its own entrances and platforms instead of the simple ones
    const skip = this.inside?.ready ? this.ranges.filter((q) => q.station === this.at) : [];
    const shown = (all: number, gaps: [number, number][]) => { let from = 0; for (const [a, b] of [...gaps, [all, all] as const]) { if (a > from) p.draw(a - from, 1, from, 0); from = b; } };
    if (this.normalStat) shown(this.normalStat, skip.map((q) => q.verts));
    if (this.portalVerts) { p.setVertexBuffer(0, this.portalBuf); p.draw(this.portalVerts, 1, 0, 0); }
    if (this.signVerts && this.signPipes) { p.setBindGroup(0, this.signBaseBind); p.setBindGroup(1, this.signOwnBind); p.setVertexBuffer(0, this.signBuf); p.setPipeline(this.signPipes[way]!); shown(this.signVerts, skip.map((q) => q.signs)); }
    // rails thinner than a sixth of a pixel are left out
    const far = [.15, .4, .8].map((wide) => Math.min(9000, wide * this.lens * 6)), [ex, ey, ez] = this.eye as [number, number, number]; let set = false;
    for (const c of this.tracks) {
      const x = c.x - ex, y = c.y - ey, z = c.z - ez; if (Math.hypot(x, y, z) - c.r > far[c.kind]! || this.planes.some((q) => q[0]! * x + q[1]! * y + q[2]! * z + q[3]! < -c.r)) continue;
      if (!set) { set = true; p.setBindGroup(0, this.staticBind); p.setVertexBuffer(0, this.trackBuf); p.setPipeline(this.carPipes.track[way]!); }
      p.draw(TRACK_BARS[c.kind]!.length * 18, c.n, c.kind * TRACK_VERTS, c.at);
    }
    this.inside?.drawStreet(p, way, this.eye);
  }

  destroy() {
    this.gone = true; this.leave(); this.folk?.destroy();
    for (const b of [this.shapesBuf, this.normalBuf, this.staticBuf, this.trackBuf, this.portalBuf, this.tunnelBuf, this.pinBuf, this.signBuf]) b?.destroy();
    this.trains = [];
  }
}
