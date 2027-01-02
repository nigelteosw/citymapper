/** What is worth drawing: see cull.ts. */
import { COMMON, STAGES } from './common.ts';

export const CULL = COMMON + STAGES + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> clusters: array<Cluster>;
@group(0) @binding(2) var<storage, read_write> visible: array<u32>;
struct Args { vertices: u32, instances: atomic<u32>, a: u32, b: u32, c: u32 }
@group(0) @binding(3) var<storage, read_write> args: array<Args>;
@group(0) @binding(4) var far: texture_2d<f32>;

/** Walls and roofs at least so large (pixels) are drawn first in the next frame, to see what they hide. */
const HIDER = 10.0;
/** Does a box lie wholly behind what was drawn first? Depth is 1 at the eye and 0 far away. Whoever reaches past the eye's plane or spans most of the screen is let through. */
fn hidden(lo: vec3f, hi: vec3f) -> bool {
  var a = vec2f(1e9); var b = vec2f(-1e9); var z = 0.0;
  for (var i = 0u; i < 8u; i++) {
    let p = view.vp * vec4f(select(lo, hi, vec3<bool>((i & 1u) != 0u, (i & 2u) != 0u, (i & 4u) != 0u)), 1.0);
    if (p.w < 0.5) { return false; }
    let q = p.xyz / p.w; a = min(a, q.xy); b = max(b, q.xy); z = max(z, q.z);
  }
  let size = vec2f(textureDimensions(far, 0)); let top = i32(textureNumLevels(far)) - 1;
  // half a texel wider on every side: a texel is two by two samples, and edges fall between samples
  let p0 = clamp(vec2f(a.x, -b.y) * 0.5 * size + 0.5 * size - 0.5, vec2f(0.0), size - 1.0); let p1 = clamp(vec2f(b.x, -a.y) * 0.5 * size + 0.5 * size + 0.5, vec2f(0.0), size - 1.0);
  let wide = max(p1.x - p0.x, p1.y - p0.y); let level = i32(ceil(log2(max(wide * 0.5, 1.0)))); if (level > top) { return false; }
  let q0 = vec2i(p0) >> vec2u(u32(level)); let q1 = vec2i(p1) >> vec2u(u32(level)); var least = 1.0;
  for (var y = q0.y; y <= q1.y; y++) { for (var x = q0.x; x <= q1.x; x++) { least = min(least, textureLoad(far, vec2i(x, y), level).r); } }
  return z < least * 0.999;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= view.clusters) { return; }
  let c = clusters[id.x];
  let cam = vec3f(view.camFloor.xy, 0.0);
  let lo = c.lo - cam - view.camFrac.xyz; let hi = c.hi - cam - view.camFrac.xyz;
  let mid = (lo + hi) * 0.5; let ext = (hi - lo) * 0.5;
  for (var i = 0; i < 5; i++) {
    let p = view.planes[i];
    if (dot(p.xyz, mid) + dot(abs(p.xyz), ext) + p.w < 0.0) { return; }
  }
  let kind = c.info >> 16u;
  let near = clamp(vec3f(0.0), lo, hi);
  let d = select(max(length(near), 1.0), 1.0, view.ortho > 0.0);
  let size = c.lod * view.px / d;                                                // on screen, in pixels
  // smallest useful size in pixels: walls, roofs, ground, trees
  var limits = array<f32, 4>(1.5, 1.5, 0.6, 3.0);
  if (view.ortho > 0.0) { limits = array<f32, 4>(1.5, 1.5, 9.0, 4.0); }
  if (size * select(view.camFloor.z, 1.0, kind == 3u) < limits[kind]) { return; }
  if (view.ortho > 0.0 && kind == 2u) { return; }
  if (view.camFrac.w > 0.0) {
    if (hidden(lo, hi)) { return; }
    if (kind < 2u && size > HIDER) { let n = atomicAdd(&args[arrayLength(&args) - 2u + kind].instances, 1u); visible[select(view.front0, view.front1, kind == 1u) + n] = id.x; }
  }
  if (kind == 3u && view.ortho == 0.0) {                                         // to every shape that some tree in it may have: tree() sorts out which
    let least = c.lod * view.px / max(length(max(abs(lo), abs(hi))), 1.0);
    let a = least * view.camFloor.w; let b = size * view.camFloor.w;
    if (a < FILLS.y) { show(4u, view.base4, id.x); }
    if (b > FILLS.x && a < OPENS.y) { show(3u, view.base[3], id.x); }
    if (b > OPENS.x) { show(5u, view.base5, id.x); }
    return;
  }
  if (kind == 3u && size < 14.0) { show(4u, view.base4, id.x); return; }
  show(kind, view.base[kind], id.x);
}
fn show(kind: u32, base: u32, id: u32) { let n = atomicAdd(&args[view.slot + kind].instances, 1u); visible[base + n] = id; }`;

/** From the depth of what was drawn first to ever coarser pictures: each texel the farthest of the four below it. */
export const HIDE = /* wgsl */`
@group(0) @binding(0) var front: texture_depth_2d;
@group(0) @binding(1) var into: texture_storage_2d<r32float, write>;
@group(0) @binding(2) var finer: texture_2d<f32>;
@compute @workgroup_size(8, 8) fn first(@builtin(global_invocation_id) id: vec3u) {
  let p = id.xy * 2u; if (any(id.xy >= textureDimensions(into))) { return; }
  textureStore(into, id.xy, vec4f(min(min(textureLoad(front, p, 0), textureLoad(front, p + vec2u(1, 0), 0)), min(textureLoad(front, p + vec2u(0, 1), 0), textureLoad(front, p + vec2u(1, 1), 0))), 0.0, 0.0, 1.0));
}
@compute @workgroup_size(8, 8) fn next(@builtin(global_invocation_id) id: vec3u) {
  let p = id.xy * 2u; if (any(id.xy >= textureDimensions(into))) { return; }
  textureStore(into, id.xy, vec4f(min(min(textureLoad(finer, p, 0).r, textureLoad(finer, p + vec2u(1, 0), 0).r), min(textureLoad(finer, p + vec2u(0, 1), 0).r, textureLoad(finer, p + vec2u(1, 1), 0).r)), 0.0, 0.0, 1.0));
}`;
