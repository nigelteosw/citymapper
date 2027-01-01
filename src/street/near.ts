import { BODY, table } from './bodywork.ts';
import type { Camera } from '../view/camera.ts';
import type { Renderer, Way } from '../engine/renderer.ts';
import { HALF, KINDS, TALL, VEHICLE_COLOURS } from './vehicle-spec.ts';

/**
 * Vehicles near the eye, moving or parked, have the bodies in bodywork.ts: plain ones first, and right beside you the same with rounder wheels
 * and finer parts. Both are painted by one shader, and the simple shapes farther off take their light from it, so what changes on the way in is
 * the outline alone, by less than a pixel or two.
 *
 * A new look fades in over the old one (m: starts, done), and only once it covers that does the old one fade out. Distances are for a picture with
 * EYE pixels to the radian, and grow with the picture, so that the change stays as small on a sharper screen.
 */
export const PLAIN = { comes: [150, 126], goes: [126, 108] } as const, FINE = { comes: [24, 19], goes: [19, 15] } as const, EYE = 830;
/** At most this many of each all round, nearest first (a third or so are in view): in a full car park the plain bodies start nearer. Fewer on a weak device. */
const MOST = [[260, 60], [130, 28]] as const;
/** Is the eye inside a vehicle, or just over its roof? Then it is left out: in the view from behind your car, what queues up behind you would hide everything. */
export const HOLDS = /* wgsl */`
const SPAN = array<vec4f, ${KINDS.length}>(${KINDS.map((K, k) => `vec4f(${[K.base / 2 + K.nose - K.long / 2, K.long / 2 + .4, HALF[k]! + .4, TALL[k]! + 1.4].map((v) => v.toFixed(4)).join(', ')})`).join(', ')});
fn holds(mid: vec3f, f: vec2f, kind: u32) -> bool {
  let s = SPAN[kind]; return abs(dot(mid.xy, f) + s.x) < s.y && abs(dot(mid.xy, vec2f(-f.y, f.x))) < s.z && mid.z < 1.0 && -mid.z < s.w;
}
`;
/** `plain` and `fine` stretch the distances above; 0 while there are none. */
export const STAGES = /* wgsl */`
struct Move { at: f32, range: f32, plain: f32, fine: f32 }
fn comes(d: f32, near: f32, far: f32, by: f32) -> f32 { return select(0.0, 1.0 - smoothstep(near * by, far * by, d), by > 0.0); }
fn plainIn(d: f32, by: f32) -> f32 { return comes(d, ${PLAIN.comes[1]}.0, ${PLAIN.comes[0]}.0, by); }
fn plainOver(d: f32, by: f32) -> f32 { return comes(d, ${PLAIN.goes[1]}.0, ${PLAIN.goes[0]}.0, by); }
fn fineIn(d: f32, by: f32) -> f32 { return comes(d, ${FINE.comes[1]}.0, ${FINE.comes[0]}.0, by); }
fn fineOver(d: f32, by: f32) -> f32 { return comes(d, ${FINE.goes[1]}.0, ${FINE.goes[0]}.0, by); }
`;
const SHADER = (rig: string) => 'diagnostic(off, derivative_uniformity);' + BODY + HOLDS + STAGES + /* wgsl */`
@group(0) @binding(5) var<storage, read> shapes: array<vec4f>;
@group(0) @binding(6) var<uniform> tick: Move;
const COLOURS = array<u32, ${VEHICLE_COLOURS.length}>(${VEHICLE_COLOURS.map((c) => c + 'u').join()});
${rig}
fn corner(r: Rig, vi: u32) -> V { let a = shapes[vi * 2u]; return body(r, a.xyz, bitcast<u32>(a.w), shapes[vi * 2u + 1u].xyz); }
fn stood(ii: u32) -> Rig { var r = rig(ii); let mid = (r.front + r.rear) * 0.5; if (holds(mid, normalize(r.front.xy - r.rear.xy), r.kind)) { r.size = 0.0; } return r; }
// while the old look is still there, the new one is in front of it by a hair
@vertex fn vsPlain(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V { var r = stood(ii); let d = length((r.front + r.rear) * 0.5); r.fade = plainIn(d, tick.plain) * (1.0 - fineOver(d, tick.fine)); r.nearer = select(0.0, 0.01, plainOver(d, tick.plain) < 1.0); return corner(r, vi); }
@vertex fn vsFine(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V { var r = stood(ii); let d = length((r.front + r.rear) * 0.5); r.fade = fineIn(d, tick.fine); r.nearer = select(0.0, 0.01, fineOver(d, tick.fine) < 1.0); return corner(r, vi); }
@vertex fn vsShade(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V { var r = stood(ii); r.fade = plainIn(length((r.front + r.rear) * 0.5), tick.plain); return shade(r, vi); }
`;

/** How far to stretch a reach so that no more than `most` of those at distances `d` are within it. */
export function stretch(d: readonly number[], reach: number, want: number, most: number): number {
  const near = d.filter((v) => v < reach * want); return near.length <= most ? want : near.sort((a, b) => a - b)[most]! / reach;
}

const shared = new WeakMap<GPUDevice, { shapes: GPUBuffer; runs: [number, number][] }>();
function shapesOf(device: GPUDevice) {
  let s = shared.get(device); if (s) return s; const { data, runs } = table(), shapes = device.createBuffer({ label: 'bodies', size: data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(shapes, 0, data); shared.set(device, s = { shapes, runs }); return s;
}

/** The bodies near the eye of one layer's vehicles. `rig` reads one from the layer's own buffer, at binding 4. */
export class Near {
  private dark = false;
  /** How many of each are drawn, and their triangles. */
  plain = 0; fine = 0; triangles = 0;
  /** What the layer's own shader needs, to leave out what is drawn here. */
  readonly by: [plain: number, fine: number] = [0, 0];
  private r: Renderer; private weak: boolean; private bind: GPUBindGroup; private runs: [number, number][]; private pipes?: Record<Way, GPURenderPipeline[]>; private mends?: GPURenderPipeline[];
  private list: { slot: number; kind: number; level: number; d: number }[] = [];
  constructor(r: Renderer, rig: string, own: GPUBuffer, move: GPUBuffer, weak: boolean, wake: () => void) {
    this.r = r; this.weak = weak; const { device } = r, { shapes, runs } = shapesOf(device); this.runs = runs;
    const layout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }, { type: 'uniform' }], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT); this.bind = r.layerBind(layout, [own, shapes, move]);
    const module = device.createShaderModule({ code: SHADER(rig) });
    void Promise.all([r.layerPipes(module, layout, ['vsShade', 'vsPlain', 'vsFine'], false, 0), Promise.all(['vsPlain', 'vsFine'].map((e) => r.mendPipe(module, layout, e, false)))]).then(([p, m]) => { this.pipes = p; this.mends = m; wake(); }).catch(console.error);
  }
  get any() { return this.list.length > 0; }
  /** How far (m) the first of them may be in this picture. */
  reach(cam: Camera) { return PLAIN.comes[0] * this.scale(cam); }
  private scale(cam: Camera) { return Math.min(1.3, Math.max(.7, cam.h * Math.min(devicePixelRatio, 2) / (2 * Math.tan(cam.fov / 2)) / EYE)); }
  /** Choose how each of these is drawn: its slot in the layer's buffer, its kind and the middle of its axles from the eye. */
  choose(cam: Camera, night: number, all: readonly { slot: number; kind: number; x: number; y: number; z: number }[]) {
    this.dark = night > 0; this.list = []; this.plain = this.fine = this.triangles = 0; this.by[0] = this.by[1] = 0; if (!this.pipes || !this.mends) return;
    const [plain, fine] = MOST[+this.weak]!, d = all.map((q) => Math.hypot(q.x, q.y, q.z)), want = this.scale(cam), a = this.by[0] = stretch(d, PLAIN.comes[0], want, plain), b = this.by[1] = Math.min(a, stretch(d, FINE.comes[0], want, fine)), N = KINDS.length;
    all.forEach((q, i) => {
      const at = d[i]!; if (at > PLAIN.comes[0] * a) return; const room = KINDS[q.kind]!.long * .75, seen = !cam.planes.some((p) => p[0]! * q.x + p[1]! * q.y + p[2]! * q.z + p[3]! < -room); if (!seen && (night <= 0 || at > 60)) return;
      const level = (at > FINE.goes[1] * b ? 1 : 0) | (at < FINE.comes[0] * b ? 2 : 0); this.list.push({ slot: q.slot, kind: q.kind, level: seen ? level : 0, d: at });
      if (seen && level & 1) { this.plain++; this.triangles += this.runs[q.kind]![1] / 3; } if (seen && level & 2) { this.fine++; this.triangles += this.runs[q.kind + N]![1] / 3; }
    }); this.list.sort((a, b) => a.d - b.d);   // nearest first: what they hide is then not painted
  }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || !this.list.length) return; const pipes = this.pipes[way === 'over' ? 'smooth' : way]; p.setBindGroup(0, this.bind);
    p.setPipeline(pipes[0]!); for (const q of this.list) p.draw(this.dark ? 12 : 6, 1, 0, q.slot);
    for (const k of [0, 1]) { p.setPipeline(pipes[k + 1]!); this.bodies(p, k); }
    if (this.dark) { p.setPipeline(pipes[0]!); for (const q of this.list) if (q.level) p.draw(24, 1, 12, q.slot); }
  }
  /** Over the kept picture these have written their depth: put the city's back. */
  mend(p: GPURenderPassEncoder) { if (!this.mends || !this.list.length) return; p.setBindGroup(0, this.bind); for (const k of [0, 1]) { this.r.mend(p, this.mends[k]!); this.bodies(p, k); } }
  private bodies(p: GPURenderPassEncoder, k: number) { for (const q of this.list) if (q.level & k + 1) { const [first, n] = this.runs[q.kind + k * KINDS.length]!; p.draw(n, 1, first, q.slot); } }
}
