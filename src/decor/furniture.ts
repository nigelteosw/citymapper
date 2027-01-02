import type { Camera } from '../view/camera.ts';
import type { Layer, Renderer, Way } from '../engine/renderer.ts';
import { columns } from '../engine/columns.ts';
import { SIMPLE } from '../engine/simple.ts';
import { COLOURS, KINDS, THINGS, VARIED, packed } from './shapes.ts';
import { DECOR, colourHex } from './street.ts';

const MAGIC = 0x314e5246, CELL = 250, WORDS = 4, N = KINDS.length, SPEC = DECOR.city.furniture;
/** How much nearer things change shape and go on a phone, as the other layers do. */
const WEAK = .7, REACH = 190;                 // a cell's middle is at most so far from its corners
const MIX = Object.values(VARIED), linear = (v: string) => { const c = colourHex(v); return [c >> 16, c >> 8 & 255, c & 255].map((e) => ((e / 255) ** 2.2).toFixed(4)).join(', '); };

const SHADER = (seen: number[]) => SIMPLE + /* wgsl */`
@group(0) @binding(4) var<storage, read> lots: array<vec4u>;
@group(0) @binding(5) var<storage, read> shapes: array<vec4u>;
@group(0) @binding(6) var<storage, read> picks: array<u32>;
const TINT = array<vec3f, ${COLOURS.length}>(${Object.values(SPEC.colours).map((c) => `vec3f(${linear(c)})`).join(', ')});
const MIXED = array<vec3f, ${MIX.length * 4}>(${MIX.flat().map((c) => `vec3f(${linear(c)})`).join(', ')});
const SEEN = array<f32, ${N}>(${seen.map((v) => v.toFixed(1)).join(', ')});
const FOOT = array<vec3f, ${N}>(${KINDS.map((k) => `vec3f(${THINGS[k].foot.map((v) => v.toFixed(2)).join(', ')}, ${THINGS[k].tall.toFixed(2)})`).join(', ')});
/** Bits: turn 8, kind 6, look 4, half the extra width in 1/8 m 9. The picks say which to draw, and with which of its looks. */
struct Piece { foot: vec3f, f: vec3f, l: vec3f, kind: u32, look: u32, wide: f32, size: f32 }
fn piece(ii: u32) -> Piece {
  let w = lots[picks[ii]]; let g = f32(w.w & 255u) / 128.0 * 3.14159265; var p: Piece; p.f = vec3f(cos(g), sin(g), 0.0); p.l = vec3f(-p.f.y, p.f.x, 0.0); p.kind = (w.w >> 8u) & 63u; p.look = (w.w >> 14u) & 15u; p.wide = f32(w.w >> 18u) * 0.125;
  p.foot = vec3f(vec2f(bitcast<f32>(w.x), bitcast<f32>(w.y)) - view.camFloor.xy, bitcast<f32>(w.z)) - view.camFrac.xyz; let far = SEEN[p.kind]; p.size = 1.0 - smoothstep(far * 0.85, far, length(p.foot)); return p;
}
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let p = piece(ii); if (p.size <= 0.0) { return none(); } let m = shapes[vi]; var at = bitcast<vec3f>(m.xyz); let tag = m.w >> 24u; if ((tag & 128u) != 0u) { at.y += sign(at.y) * p.wide; }
  let rel = p.foot + (p.f * at.x + p.l * at.y + vec3f(0.0, 0.0, at.z)) * p.size; let n8 = unpack4x8snorm(m.w).xyz; let n = p.f * n8.x + p.l * n8.y + vec3f(0.0, 0.0, n8.z); if (dot(n, rel) >= 0.0) { return none(); }
  let c = tag & 127u; var base = vec3f(0.0); if (c < 64u) { base = TINT[c]; } else { base = MIXED[(c - 64u) * 4u + ((p.look + c) & 3u)]; }
  let lit = sunlight(p.foot + vec3f(0.0, 0.0, 1.2), vec3f(0, 0, 1)) / max(scene.sun.z, 0.02); var o: O; o.pos = view.vp * vec4f(rel, 1.0); o.soft = 0.0; o.uv = vec2f(0.0);
  var light = ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0) * lit; if (c == ${COLOURS.indexOf('amber')}u) { light = vec3f(1.6); }
  o.col = vec4f(finish(base * light, rel).rgb, 1.0); return o;
}
/** A soft patch on the ground, leaning away from the sun as a shadow does. */
@vertex fn vsShadow(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let p = piece(ii); let d = length(p.foot); let near = 1.0 - smoothstep(120.0, 170.0, d); if (near * p.size <= 0.0) { return none(); } var foot = FOOT[p.kind]; foot.y += p.wide;
  const Q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1)); let q = Q[vi]; let lit = sunlight(p.foot + vec3f(0.0, 0.0, 1.0), vec3f(0, 0, 1)) / max(scene.sun.z, 0.02);
  let lean = -scene.sun.xy / max(scene.sun.z, 0.4) * foot.z * 0.3; let rel = p.foot + p.f * q.x * (foot.x + 0.25) + p.l * q.y * (foot.y + 0.25) + vec3f(lean * lit, 0.05);
  var o: O; o.pos = onRoad(rel); o.uv = q; o.soft = 2.0; o.col = vec4f(0.0, 0.0, 0.0, mix(0.22, 0.42, lit) * (1.0 - 0.5 * scene.night) * near); return o;
}
`;

/** Street and park furniture: every piece on the island is 16 bytes, each kind has one near and one far shape, and what is in view goes out as one draw for each.
 * They stand still, so they are drawn with the city and cost nothing while the view rests. */
export class Furniture implements Layer {
  readonly count: number; drawn = 0; corners = 0;
  private r: Renderer; private raw: Float32Array; private bits: Uint32Array; private bind: GPUBindGroup; private picks: GPUBuffer; private list = new Uint32Array(MOST); private pipes?: Record<Way, GPURenderPipeline[]>;
  private cells: { x: number; y: number; z: number; a: number; b: number }[] = []; private first: number[] = []; private runs: [shape: number, a: number, n: number][] = []; private seen: number[]; private near: number;

  constructor(r: Renderer, raw: Uint8Array, weak: boolean, wake: () => void) {
    this.r = r; const h = new Uint32Array(raw.slice(0, 8).buffer); if (h[0] !== MAGIC) throw new Error('not furniture');
    const n = this.count = h[1]!, [x, y, z, turn, kind, look, wide] = columns(raw, 8, Array<number>(7).fill(n)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array], k = weak ? WEAK : 1;
    this.near = SPEC.distances.near * k; this.seen = KINDS.map((e) => THINGS[e].seen * k);
    const cell = (i: number) => Math.floor(y[i]! / 8 / CELL) * 1000 + Math.floor(x[i]! / 8 / CELL), order = Array.from({ length: n }, (_, i) => i).sort((a, b) => cell(a) - cell(b) || kind[a]! - kind[b]!);
    const f = this.raw = new Float32Array(Math.max(1, n) * WORDS), u = this.bits = new Uint32Array(f.buffer); let last = -1;
    order.forEach((i, j) => {
      const o = j * WORDS; f[o] = x[i]! / 8; f[o + 1] = y[i]! / 8; f[o + 2] = z[i]! / 50 - 60; u[o + 3] = ((turn[i]! & 255) | (kind[i]! & 63) << 8 | (look[i]! & 15) << 14 | (wide[i]! & 511) << 18) >>> 0;
      const c = cell(i); if (c !== last) { last = c; this.cells.push({ x: (c % 1000 + .5) * CELL, y: (Math.floor(c / 1000) + .5) * CELL, z: f[o + 2]!, a: j, b: j }); } this.cells.at(-1)!.b = j + 1;
    });
    const shapes = KINDS.flatMap((e) => [packed(THINGS[e].near()), packed(THINGS[e].far())]); let at = 0; for (const s of shapes) { this.first.push(at); at += s.length / 4; } this.first.push(at);
    const d = r.device, U = GPUBufferUsage, fill = (label: string, v: Uint32Array<ArrayBuffer>) => { const b = d.createBuffer({ label, size: v.byteLength, usage: U.STORAGE | U.COPY_DST }); d.queue.writeBuffer(b, 0, v); return b; }, all = new Uint32Array(at * 4); shapes.forEach((s, i) => all.set(s, this.first[i]! * 4));
    this.picks = d.createBuffer({ label: 'furniture picks', size: MOST * 4, usage: U.STORAGE | U.COPY_DST }); const layout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }, { type: 'read-only-storage' }]);
    this.bind = r.layerBind(layout, [fill('furniture', u as Uint32Array<ArrayBuffer>), fill('furniture shapes', all), this.picks]);
    void r.layerPipes(d.createShaderModule({ code: SHADER(this.seen) }), layout, ['vsShadow', 'vs'], false, 0).then((p) => { this.pipes = p; wake(); }).catch(console.error);
  }
  prepare(cam: Camera) {
    this.runs = []; this.drawn = this.corners = 0; const [ex, ey, ez] = cam.eye, most = Math.max(...this.seen); if (!this.count) return;
    const by: number[][] = Array.from({ length: N * 2 }, () => []); let n = 0;
    for (const c of this.cells) {
      const cx = c.x - ex, cy = c.y - ey, cz = c.z - ez; if (Math.hypot(cx, cy, cz) > most + REACH || cam.planes.some((p) => p[0]! * cx + p[1]! * cy + p[2]! * cz + p[3]! < -REACH - 20)) continue;
      for (let i = c.a; i < c.b && n < MOST; i++) {
        const o = i * WORDS, x = this.raw[o]! - ex, y = this.raw[o + 1]! - ey, z = this.raw[o + 2]! - ez, k = this.bits[o + 3]! >> 8 & 63, far = Math.hypot(x, y, z); if (far > this.seen[k]! || cam.planes.some((p) => p[0]! * x + p[1]! * y + p[2]! * z + p[3]! < -12)) continue;
        by[k * 2 + (far < this.near || far < this.seen[k]! * .16 ? 0 : 1)]!.push(i); n++;
      }
    }
    let a = 0; by.forEach((v, s) => { if (!v.length) return; this.list.set(v, a); this.runs.push([s, a, v.length]); a += v.length; this.corners += v.length * (this.first[s + 1]! - this.first[s]!); }); this.drawn = a;
    if (a) this.r.device.queue.writeBuffer(this.picks, 0, this.list, 0, a);
  }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || !this.runs.length) return; const [shade, solid] = this.pipes[way]; p.setBindGroup(0, this.bind); p.setPipeline(shade!); for (const [, a, n] of this.runs) p.draw(6, n, 0, a);
    p.setPipeline(solid!); for (const [s, a, n] of this.runs) p.draw(this.first[s + 1]! - this.first[s]!, n, this.first[s]!, a);
  }
}
const MOST = 12000;
