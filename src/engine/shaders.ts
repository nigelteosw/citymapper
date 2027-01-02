import { FACADES, SKIN_FIELDS } from './facades.ts';
import { BAY } from './bay.ts';
import { cityMaterialsWGSL } from '../decor/street.ts';
import { advertWGSL } from '../decor/adverts.ts';

export const COMMON = /* wgsl */`
/** camFloor: whole metres of the eye (xy); how much of the detail in buildings and ground (z), and in trees (w), is worth drawing: 1 is all that could show. */
struct View {
  vp: mat4x4f, camFloor: vec4f, camFrac: vec4f, planes: array<vec4f, 5>,
  px: f32, ortho: f32, clusters: u32, slot: u32, base: vec4u, base4: u32, base5: u32,
}
struct Scene {
  shadow: array<mat4x4f, 3>, radii: vec4f,
  sun: vec4f, sunCol: vec4f, skyTop: vec4f, skyLow: vec4f, ground: vec4f,
  inv0: vec4f, inv1: vec4f, inv2: vec4f, grid: vec4f, viewport: vec2f, mode: u32, selected: u32, night: f32, eyeZ: f32, selectedEnd: u32, away: u32,
  haze0: vec4f, haze1: vec4f, haze2: vec4f, weather: vec4f,
  ${SKIN_FIELDS}
}
struct Cluster { first: u32, info: u32, lod: f32, bbase: u32, lo: vec3f, ox: f32, hi: vec3f, oy: f32 }
struct Building { wall: u32, roof: u32, size: u32, extra: u32 }
fn unXY(p: u32) -> vec2f { return vec2f(f32(p & 0xffffu), f32(p >> 16u)) / 32.0 - 512.0; }
fn unZ(z: u32) -> f32 { return f32(z & 0xffffu) * 0.01 - 60.0; }
`;

/** The structs every shader shares, for layers drawn over the city. */
export const DRAWN = COMMON;

/**
 * Trees have three shapes: far, middling and close-up. A tree goes from one to the next while its crown grows from the first to the second of
 * these sizes (pixels of radius), and comes up out of nothing over the first pair. No two trees change at the same moment, and none at a stroke.
 */
const STAGES = /* wgsl */`
const COMES = vec2f(3.0, 4.2); const FILLS = vec2f(13.0, 18.0); const OPENS = vec2f(28.0, 40.0);
`;

export const CULL = COMMON + STAGES + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> clusters: array<Cluster>;
@group(0) @binding(2) var<storage, read_write> visible: array<u32>;
struct Args { vertices: u32, instances: atomic<u32>, a: u32, b: u32, c: u32 }
@group(0) @binding(3) var<storage, read_write> args: array<Args>;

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

const DRAW = COMMON + STAGES + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var<storage, read> clusters: array<Cluster>;
@group(0) @binding(3) var<storage, read> visible: array<u32>;
@group(0) @binding(4) var<storage, read> buildings: array<Building>;
@group(1) @binding(0) var<storage, read> prims: array<u32>;

struct V {
  pos: vec4f, rel: vec3f, uv: vec2f, normal: vec3f, id: u32, mat: u32, len: f32,
  soft: vec3f,      // trees: smooth normal. painted quads: metres across, metres along
  at: vec3f,        // trees: position that leaf noise is pinned to
}
// What travels from vertex to pixel, per kind: every unused number here costs time on each of millions of vertices.
struct WallV { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) normal: vec3f, @location(3) @interpolate(flat) id: u32, @location(4) @interpolate(flat) len: f32 }
struct FaceV { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) normal: vec3f, @location(3) @interpolate(flat) id: u32, @location(4) @interpolate(flat) mat: u32, @location(5) @interpolate(flat) len: f32, @location(6) soft: vec2f }
struct TreeV { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) uv: vec2f, @location(2) soft: vec3f, @location(3) at: vec3f, @location(4) @interpolate(flat) kind: u32, @location(5) @interpolate(flat) foot: vec2f }
fn wallOut(v: V) -> WallV { return WallV(v.pos, v.rel, v.uv, v.normal, v.id, v.len); }
fn faceOut(v: V) -> FaceV { return FaceV(v.pos, v.rel, v.uv, v.normal, v.id, v.mat, v.len, v.soft.xy); }
fn treeOut(v: V) -> TreeV { return TreeV(v.pos, v.rel, v.uv, v.soft, v.at, v.id | (v.mat << 8u), v.normal.xy); }
fn wallIn(w: WallV) -> V { var v: V; v.rel = w.rel; v.uv = w.uv; v.normal = w.normal; v.id = w.id; v.mat = M_WALL; v.len = w.len; return v; }
fn faceIn(f: FaceV) -> V { var v: V; v.rel = f.rel; v.uv = f.uv; v.normal = f.normal; v.id = f.id; v.mat = f.mat; v.len = f.len; v.soft = vec3f(f.soft, 0.0); return v; }
fn treeIn(t: TreeV) -> V { var v: V; v.rel = t.rel; v.uv = t.uv; v.soft = t.soft; v.at = t.at; v.id = t.kind & 255u; v.mat = t.kind >> 8u; v.normal = vec3f(t.foot, 0.0); return v; }
fn dead() -> V { var o: V; o.pos = vec4f(0.0, 0.0, -1.0, 1.0); return o; }
fn origin(c: Cluster) -> vec3f { return vec3f(vec2f(c.ox, c.oy) - view.camFloor.xy, 0.0) - view.camFrac.xyz; }
const M_WALL = 100u; const M_TREE = 101u;

/** Buildings put away while something else is drawn in their place: the first in the low 24 bits, how many above. They still cast their shadow. */
fn away(id: u32) -> bool { return view.ortho == 0.0 && id - (scene.away & 0xffffffu) < (scene.away >> 24u); }

/** Four corners a wall, joined into two triangles by the index buffer. */
fn wall(vi: u32, ii: u32) -> V {
  let c = clusters[visible[view.base[0] + ii]];
  let q = vi / 4u;
  if (q >= (c.info & 0xffffu)) { return dead(); }
  let w = (c.first + q) * 4u;
  let a = unXY(prims[w]); let b = unXY(prims[w + 1u]); let z = prims[w + 2u];
  if (away(c.bbase + prims[w + 3u])) { return dead(); }
  let o = origin(c);
  let e = b - a; let len = length(e);
  let n = vec3f(e.y, -e.x, 0.0) / len;
  if (view.ortho == 0.0 && dot(n.xy, a + o.xy) >= 0.0) { return dead(); }
  if (view.ortho > 0.0 && dot(n, scene.sun.xyz) <= 0.0) { return dead(); }
  var corners = array<vec2f, 4>(vec2f(0, 0), vec2f(1, 0), vec2f(1, 1), vec2f(0, 1));
  let k = corners[vi % 4u];
  let z0 = unZ(z); let z1 = unZ(z >> 16u);
  var v: V;
  v.rel = vec3f(mix(a, b, k.x), mix(z0, z1, k.y)) + o;
  v.pos = view.vp * vec4f(v.rel, 1.0);
  v.uv = vec2f(k.x * len, mix(z0, z1, k.y));
  v.normal = n; v.id = c.bbase + prims[w + 3u]; v.mat = M_WALL; v.len = len;
  return v;
}

/** Stacking order of ground covers. The first twenty are numbered in order; later ones slot in between. */
fn layer(m: u32) -> f32 {
  switch m { case 21u: { return 2.4; } case 22u: { return 10.2; } case 23u: { return 11.4; } case 24u: { return 10.5; } case 25u: { return 21.0; } case 26u: { return 22.0; } case 27u, 28u, 29u, 30u: { return 23.0; } default: { return f32(m); } }
}
fn triangle(vi: u32, slot: u32, ground: bool) -> V {
  let c = clusters[visible[slot]];
  let q = vi / 3u;
  if (q >= (c.info & 0xffffu)) { return dead(); }
  let w = (c.first + q) * 6u;
  let z = prims[w + 3u]; let m = prims[w + 4u];
  var p = array<vec3f, 3>(vec3f(unXY(prims[w]), unZ(z)), vec3f(unXY(prims[w + 1u]), unZ(z >> 16u)), vec3f(unXY(prims[w + 2u]), unZ(m)));
  var v: V;
  v.mat = m >> 16u;
  let local = p[vi % 3u];
  v.rel = local + origin(c);
  v.normal = normalize(cross(p[1] - p[0], p[2] - p[0]));
  let painted = select(v.mat >= 32u && v.mat <= 36u, v.mat >= 25u, ground);
  v.id = prims[w + 5u] + select(0u, c.bbase, v.mat == 0u);
  if (v.mat == 0u && away(v.id)) { return dead(); }
  if (painted) {
    let second = ((v.id >> 26u) & 1u) == 1u; let half = f32((v.id >> 12u) & 255u) / 16.0; let k = vi % 3u;
    v.len = select(length(p[1].xy - p[0].xy), length(p[2].xy - p[1].xy), second);
    let s = select(k > 0u, k == 1u, second); let left = select(k == 2u, k > 0u, second);
    v.soft = vec3f(select(-half, half, left), select(0.0, v.len, s), 0.0);
  }
  if (ground) {
    // Layers are coplanar with the terrain: order them with a hair of lift and depth bias.
    let y = layer(v.mat); v.rel.z += y * 0.012;
    v.pos = view.vp * vec4f(v.rel, 1.0);
    v.pos.z *= 1.0 + y * 6e-5;
  } else { v.pos = view.vp * vec4f(v.rel, 1.0); }
  v.uv = vec2f(c.ox, c.oy) - 30000.0 + local.xy;
  return v;
}

fn hash(p: vec2f) -> f32 { let q = fract(vec3f(p.xyx) * 0.1031); let r = q + dot(q, q.yzx + 33.33); return fract((r.x + r.y) * r.z); }

// Species, as pipeline/ground.py numbers them: 0 forest, 1 rain tree, 2 broadleaf, 3 palm, 4 mangrove, 5 forest emergent.
// Heights are in crown radii: underside of the crown, its widest point, its shoulder, its top.
const CROWN = array<vec4f, 6>(vec4f(0.8, 1.6, 2.35, 2.7), vec4f(0.85, 1.32, 1.8, 2.05), vec4f(0.7, 1.45, 2.15, 2.5), vec4f(4.2, 4.3, 4.5, 4.6), vec4f(0.3, 1.2, 2.1, 2.6), vec4f(3.1, 3.7, 4.3, 4.6));
const M_BARK = 102u;
const QUAD = array<vec2f, 6>(vec2f(0, 0), vec2f(1, 0), vec2f(1, 1), vec2f(0, 0), vec2f(1, 1), vec2f(0, 1));
struct Leaf { p: vec3f, n: vec3f, bark: bool, tone: f32 }
/** Corner of a tapering tube from a to b. */
fn tube(a: vec3f, b: vec3f, ra: f32, rb: f32, sides: u32, tri: u32, corner: u32) -> Leaf {
  let d = normalize(b - a); let u = normalize(cross(d, select(vec3f(0, 0, 1), vec3f(1, 0, 0), abs(d.z) > 0.9))); let w = cross(d, u);
  let k = QUAD[(tri % 2u) * 3u + corner]; let g = (f32(tri / 2u) + k.x) * 6.2831853 / f32(sides); let o = u * cos(g) + w * sin(g);
  return Leaf(mix(a, b, k.y) + o * mix(ra, rb, k.y), o, true, 0.5);
}
/** Corner of a leafy blob: a rough ellipsoid of two rings and two poles, 4 * sides triangles. */
fn blob(o: vec3f, s: vec3f, sides: u32, tri: u32, corner: u32, seed: f32) -> Leaf {
  let side = tri % sides; let part = tri / sides; var lat: u32; var c = side;
  if (part == 0u) { lat = select(1u, 0u, corner == 2u); c += select(0u, 1u, corner == 1u); }
  else if (part == 3u) { lat = select(2u, 3u, corner == 2u); c += select(0u, 1u, corner == 1u); }
  else { let k = QUAD[(part - 1u) * 3u + corner]; lat = 1u + u32(k.y); c += u32(k.x); }
  let e = array<f32, 4>(-1.5707963, -0.42, 0.55, 1.5707963)[lat]; let g = (f32(c % sides) + 0.5 * f32(lat % 2u) + seed) * 6.2831853 / f32(sides);
  let n = vec3f(cos(g) * cos(e), sin(g) * cos(e), sin(e)); let wob = 0.84 + 0.32 * hash(vec2f(f32(c % sides) + seed * 91.0, f32(lat) + seed * 17.0));
  return Leaf(o + n * s * select(wob, 1.0, lat == 0u || lat == 3u), normalize(n / s), false, 0.0);
}
/** Corner of an arching palm frond. */
fn frond(top: vec3f, g: f32, r: f32, lift: f32, segs: u32, tri: u32, corner: u32) -> Leaf {
  let k = QUAD[(tri % 2u) * 3u + corner]; let t = (f32(tri / 2u) + k.y) / f32(segs); let d = vec2f(cos(g), sin(g));
  let w = r * 0.19 * sin(3.1415926 * pow(clamp(t * 0.93 + 0.05, 0.0, 1.0), 0.7)) * (k.x * 2.0 - 1.0); let run = 1.08 * sin(t * 1.35);
  return Leaf(top + vec3f(d * run * r + vec2f(-d.y, d.x) * w, r * (lift * t - (0.75 + lift * 0.5) * t * t) - abs(w) * 0.5), normalize(vec3f(d * 0.35 * t, 1.0)), false, 0.3 + 0.7 * t);
}
/** How far a tree of this size on screen has come into one of its shapes (x) and gone out of it again (y). The next is whole before the last one goes. */
fn stage(size: f32, detail: u32) -> vec2f {
  let worth = size * view.camFloor.w; let fills = smoothstep(FILLS.x, FILLS.y, worth) * 2.0; let opens = smoothstep(OPENS.x, OPENS.y, worth) * 2.0;
  if (detail == 0u) { return vec2f(smoothstep(COMES.x, COMES.y, size), fills - 1.0); }
  if (detail == 1u) { return vec2f(fills, opens - 1.0); }
  return vec2f(opens, 0.0);
}
fn tree(vi: u32, slot: u32, per: u32, detail: u32) -> V {
  let c = clusters[visible[slot]];
  let q = vi / per;
  if (q >= (c.info & 0xffffu)) { return dead(); }
  let w = (c.first + q) * 2u;
  let xy = unXY(prims[w]); let zr = prims[w + 1u]; let r = f32((zr >> 16u) & 255u) / 16.0; let sp = (zr >> 24u) & 7u; let vary = f32(zr >> 27u) / 31.0;
  let foot = vec3f(xy, unZ(zr)) + origin(c); var whole = 1.0; var comes = false;
  if (view.ortho == 0.0) { let s = clamp(stage(c.lod * view.px / max(length(foot), 1.0), detail), vec2f(0.0), vec2f(1.0)); whole = s.x * (1.0 - s.y); comes = s.x < 1.0; if (whole <= 0.0) { return dead(); } }
  let tri = (vi % per) / 3u; let corner = vi % 3u; let h = hash(xy * 3.7 + vec2f(c.ox, c.oy) * 0.01); let turn = h * 6.2831853;
  let tall = 0.8 + 0.2 * vary; let f = CROWN[min(sp, 5u)] * r * tall; let lean = vec3f(cos(turn), sin(turn), 0.0) * r * select(0.1, 0.35, sp == 3u);
  var l: Leaf;
  if (sp == 3u) {
    let top = lean + vec3f(0, 0, f.w * 0.93);
    if (detail == 0u) { let g = turn + f32(tri / 2u) * 1.0471976; if (tri >= 12u) { return dead(); } l = frond(top, g, r, 0.35, 1u, tri % 2u, corner); }
    else {
      let stem = select(12u, 6u, detail == 1u); let segs = select(7u, 3u, detail == 1u); let count = select(14u, 7u, detail == 1u);
      if (tri < stem) { l = tube(vec3f(0.0), top, 0.07 * r + 0.06, 0.05 * r + 0.03, stem / 2u, tri, corner); }
      else {
        let i = (tri - stem) / (segs * 2u); if (i >= count) { return dead(); }
        l = frond(top, turn + f32(i) * 2.399963, r, 0.15 + 0.85 * fract(f32(i) * 0.618 + h), segs, (tri - stem) % (segs * 2u), corner);
      }
    }
  } else if (detail == 0u) {
    var c5: u32; var up = 0u;                                                    // five sides and a lid
    if (tri < 10u) { let k = QUAD[(tri % 2u) * 3u + corner]; c5 = tri / 2u + u32(k.x); up = u32(k.y); } else { c5 = select(0u, tri - 10u + corner, corner > 0u); up = 1u; }
    let g = turn + f32(c5 % 5u) * 1.2566371 + f32(up) * 0.3; let o = vec3f(cos(g), sin(g), 0.0); let wob = 0.86 + 0.28 * hash(vec2f(f32(c5 % 5u) + h * 91.0, f32(up)));
    l = Leaf(o * r * wob * select(0.92, 0.66, up == 1u) + vec3f(0, 0, select(mix(f.x, f.y, 0.35), mix(f.z, f.w, 0.6), up == 1u)), normalize(o + vec3f(0, 0, select(-0.1, 1.1, up == 1u))), false, 0.0);
    l.tone = (l.p.z - f.x) / (f.w - f.x);
  } else if (detail == 1u) {
    if (tri < 6u) { l = tube(vec3f(0.0), vec3f(0.0, 0.0, f.y), 0.075 * r + 0.05, 0.05 * r, 3u, tri, corner); }
    else {                                                                       // one lathed crown of three rings
      let t = tri - 6u; let side = t % 7u; let part = t / 7u; var ring: u32; var s = side;
      if (part == 0u) { ring = select(1u, 0u, corner == 2u); s += select(0u, 1u, corner == 1u); }
      else if (part == 5u) { ring = select(3u, 4u, corner == 2u); s += select(0u, 1u, corner == 1u); }
      else { let k = QUAD[((part - 1u) % 2u) * 3u + corner]; ring = 1u + (part - 1u) / 2u + u32(k.y); s += u32(k.x); }
      let g = turn + (f32(s % 7u) + 0.5 * f32(ring % 2u)) * 0.8975979; let o = vec3f(cos(g), sin(g), 0.0);
      let rad = array<f32, 5>(0.0, 0.84, 1.0, 0.74, 0.0)[ring] * (0.84 + 0.32 * hash(vec2f(f32(s % 7u) + h * 91.0, f32(ring))));
      let z = array<f32, 5>(f.x, mix(f.x, f.y, 0.3), f.y, f.z, f.w)[ring];
      l = Leaf(o * rad * r + vec3f(0, 0, z), normalize(o * (0.15 + rad) + vec3f(0, 0, array<f32, 5>(-1.0, -0.6, 0.25, 0.9, 1.0)[ring])), false, (z - f.x) / (f.w - f.x));
    }
  } else {                                                                       // forked trunk carrying seven clumps of leaves
    let fork = vec3f(0.0, 0.0, mix(f.x * 0.55, f.x, 0.3));
    if (tri < 12u) { l = tube(vec3f(0.0, 0.0, -0.2), fork, 0.085 * r + 0.06, 0.06 * r + 0.04, 6u, tri, corner); }
    else {
      let limb = tri < 54u; let i = select((tri - 54u) / 24u, (tri - 12u) / 6u, limb); let inner = i >= 5u; let j = hash(vec2f(h * 53.0, f32(i)));
      let g = turn + select(f32(i) * 1.2566371, f32(i) * 3.1415926 + 0.6, inner) + (j - 0.5) * 0.7; let out = r * select(0.6, 0.24, inner) * (0.88 + 0.24 * j);
      let deep = f.w - f.x; let size = vec3f(vec2f(r * select(0.47, 0.5, inner)) * (0.85 + 0.3 * j), deep * select(0.36, 0.34, inner));
      let at = vec3f(cos(g) * out, sin(g) * out, select(f.x + deep * (0.36 + 0.14 * j), f.w - size.z * 1.02, inner));
      if (limb) { l = tube(fork, at, 0.045 * r + 0.02, 0.014 * r, 3u, (tri - 12u) % 6u, corner); }
      else { l = blob(at, size, 6u, (tri - 54u) % 24u, corner, fract(j * 7.31)); l.n = normalize(l.n * 0.75 + normalize(l.p - vec3f(0, 0, mix(f.x, f.w, 0.25))) * 0.6); l.tone = clamp((l.p.z - f.x) / deep, 0.0, 1.0); }
    }
  }
  if (whole < 1.0) {                                                             // it grows from inside the shape before it, and shrinks back into the one after
    let axis = lean * l.p.z / (f.w * 0.93) * f32(sp == 3u); let heart = select(vec3f(0.0, 0.0, f.y), lean + vec3f(0.0, 0.0, f.w * 0.93), sp == 3u);
    if (l.bark) { l.p = vec3f(mix(axis.xy, l.p.xy, whole), l.p.z); } else { l.p = mix(heart, l.p, select(0.3 + 0.7 * whole, whole, sp == 3u || (detail == 0u && comes))); }
  }
  var v: V;
  v.rel = foot + l.p;
  v.pos = view.vp * vec4f(v.rel, 1.0);
  v.uv = vec2f(h, l.tone); v.soft = l.n; v.at = l.p + vec3f(xy, 0.0);
  v.normal = vec3f(v.rel.xy - l.p.xy, 0.0);                                      // where it stands: a crown takes one zone, the one it grows in
  v.mat = select(M_TREE, M_BARK, l.bark); v.id = sp; v.len = 0.0;
  return v;
}
`;

const ENTRY = /* wgsl */`
@vertex fn vsWall(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> WallV { return wallOut(wall(vi, ii)); }
@vertex fn vsRoof(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceV { return faceOut(triangle(vi, view.base[1] + ii, false)); }
@vertex fn vsGround(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceV { return faceOut(triangle(vi, view.base[2] + ii, true)); }
@vertex fn vsTree(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> TreeV { return treeOut(tree(vi, view.base[3] + ii, 144u, 1u)); }
@vertex fn vsTreeFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> TreeV { return treeOut(tree(vi, view.base4 + ii, 39u, 0u)); }
@vertex fn vsTreeFine(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> TreeV { return treeOut(tree(vi, view.base5 + ii, 666u, 2u)); }
`;

/** Shadow maps need positions only. */
export const SHADOW = DRAW + /* wgsl */`
@vertex fn vsWall(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return wall(vi, ii).pos; }
@vertex fn vsRoof(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return triangle(vi, view.base[1] + ii, false).pos; }
@vertex fn vsTree(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return tree(vi, view.base[3] + ii, 144u, 1u).pos; }
@vertex fn vsTreeFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return tree(vi, view.base4 + ii, 39u, 0u).pos; }
`;

export const PICK = DRAW + ENTRY + /* wgsl */`
@fragment fn fsPickWall(v: WallV) -> @location(0) u32 { return v.id; }
@fragment fn fsPick(v: FaceV) -> @location(0) u32 { return select(0xffffffffu, v.id, v.mat == 0u); }`;

/** Sunlight, sky, haze and tone. Needs `view`, `scene`, `shadowMap` and `shadowSamp`. */
export const LIGHT = /* wgsl */`
fn rgb(c: u32) -> vec3f { let v = vec3f(f32((c >> 16u) & 255u), f32((c >> 8u) & 255u), f32(c & 255u)) / 255.0; return v * v; }
fn hex(c: u32) -> vec3f { return rgb(c); }

fn vogel(i: u32, n: f32, phi: f32) -> vec2f {
  let r = sqrt((f32(i) + 0.5) / n);
  let a = f32(i) * 2.3999632 + phi;
  return vec2f(cos(a), sin(a)) * r;
}

fn sunlight(rel: vec3f, n: vec3f) -> f32 {
  let facing = dot(n, scene.sun.xyz);
  if (facing <= 0.0) { return 0.0; }
  for (var i = 0; i < 3; i++) {
    let r = scene.radii[i];
    let q = rel + n * r * 0.0022 * (1.2 - facing);
    let s = (scene.shadow[i] * vec4f(q, 1.0)).xyz;
    if (max(abs(s.x), abs(s.y)) < 0.985 && s.z > 0.0 && s.z < 1.0) {
      let uv = s.xy * vec2f(0.5, -0.5) + 0.5;
      let tex = 1.0 / 2048.0;
      let z = s.z + 0.00035;
      var l = 0.0;
      if (i == 0) {
        // Estimate blocker height above the receiver to soften tall-object penumbras while keeping kerbs crisp.
        let metre = 1.0 / (2.0 * (r + 700.0));
        var far1 = 0.0; var far2 = 0.0;
        for (var b = 0u; b < 3u; b++) {
          let o = vogel(b, 3.0, 0.6) * tex * 5.0;
          far1 += 1.0 - textureSampleCompareLevel(shadowMap, shadowSamp, uv + o, 0, z + 2.5 * metre);
          far2 += 1.0 - textureSampleCompareLevel(shadowMap, shadowSamp, uv + o, 0, z + 8.0 * metre);
        }
        let rad = tex * (0.75 + far1 * 0.45 + far2 * 0.85);
        for (var k = 0u; k < 7u; k++) {
          l += textureSampleCompareLevel(shadowMap, shadowSamp, uv + vogel(k, 7.0, 0.35) * rad, 0, z);
        }
        l *= (1.0 / 7.0);
      } else {
        let t = 0.75 * tex;
        l = (textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(-t, -t * 0.4), i, z) + textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(t * 0.4, -t), i, z)
          + textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(t, t * 0.4), i, z) + textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(-t * 0.4, t), i, z)) * 0.25;
      }
      if (i == 2) { l = mix(l, 1.0, smoothstep(0.8, 0.98, max(abs(s.x), abs(s.y)))); }
      return l * facing;
    }
  }
  return facing;
}
fn hazeColor(d: vec3f) -> vec3f {
  let s = dot(d, scene.sun.xyz) * 0.5 + 0.5;
  let s2 = s * s; let s6 = s2 * s2 * s2;
  return mix(mix(scene.haze0.rgb, scene.haze1.rgb, s6 * (0.55 + 0.45 * s6)), scene.haze2.rgb, scene.haze2.w * smoothstep(0.0, 0.26, max(d.z, 0.0)));
}
fn sky(d: vec3f) -> vec3f {
  let t = pow(clamp(d.z, 0.0, 1.0), 0.45);
  let sunVis = 1.0 - scene.weather.z * 0.85;
  let glow = (pow(max(dot(d, scene.sun.xyz), 0.0), 12.0) * 0.25 + pow(max(dot(d, scene.sun.xyz), 0.0), 900.0) * 3.0) * sunVis;
  let base = mix(scene.skyLow.rgb, scene.skyTop.rgb, t) + scene.sunCol.rgb * glow * 0.3;
  // Blend horizon smoothly into the aerial haze colour so distant terrain disappears seamlessly.
  return mix(hazeColor(vec3f(d.xy, max(d.z, 0.0))), base, smoothstep(0.0, 0.14 + 0.12 * scene.weather.z, max(d.z, 0.0)));
}
/** Uchimura-style filmic tone curve with gentle olive shift on saturated greens so tropical foliage stays natural. */
fn tone(col: vec3f) -> vec3f {
  let lum = dot(col, vec3f(0.3, 0.55, 0.15));
  var x = mix(vec3f(lum), col, 0.94);
  let green = clamp((x.g - max(x.r, x.b)) / max(x.g, 1e-3), 0.0, 1.0);
  x = mix(x, vec3f(lum) * vec3f(0.98, 1.04, 0.82), green * 0.28);
  x = max(x, vec3f(0.0));
  let l = dot(x, vec3f(0.3, 0.55, 0.15));
  x = mix(x, vec3f(l), 0.04 + 0.16 * exp(-l * 13.0));
  let toe = 0.22 * pow(max(x / 0.22, vec3f(0.0)), vec3f(1.28));
  let sh = 1.0 - 0.468 * exp(-2.1368 * max(x - 0.532, vec3f(0.0)));
  let w0 = 1.0 - smoothstep(vec3f(0.0), vec3f(0.22), x);
  let w2 = step(vec3f(0.532), x);
  let c = clamp(toe * w0 + x * (1.0 - w0 - w2) + sh * w2, vec3f(0.0), vec3f(1.0));
  return mix(c * 12.92, 1.055 * pow(max(c, vec3f(1e-5)), vec3f(1.0 / 2.4)) - 0.055, step(vec3f(0.0031308), c));
}
fn finish(c: vec3f, rel: vec3f) -> vec4f {
  let d = length(rel);
  let dir = rel / max(d, 1e-3);
  let k = scene.haze1.w;
  let kz = k * rel.z;
  let f = select((1.0 - exp(-kz)) / kz, 1.0, abs(kz) < 1e-3);
  let od = scene.haze0.w * max(d - 25.0, 0.0) * f * exp(-k * max(scene.eyeZ, 0.0));
  let T = exp(-od * vec3f(0.88, 1.0, 1.16));
  let x = c * T + hazeColor(dir) * (1.0 - T);
  return vec4f(tone(x), 1.0);
}
/** Light from the sky and off the ground. After dark a lit city is never black: its own lights come back off the haze above it. */
fn ambient(n: vec3f) -> vec3f { return mix(scene.ground.rgb, scene.skyTop.rgb * 0.55 + scene.skyLow.rgb * 0.45, n.z * 0.5 + 0.5) * 0.62 + vec3f(0.049, 0.051, 0.068) * (0.8 + 0.2 * n.z) * scene.night; }

`;

export const LIT = DRAW + ENTRY + /* wgsl */`
@group(0) @binding(5) var shadowMap: texture_depth_2d_array;
@group(0) @binding(6) var shadowSamp: sampler_comparison;
@group(0) @binding(7) var heightMap: texture_2d<f32>;
@group(0) @binding(8) var linSamp: sampler;
// Master Plan overlay: zone numbers up close, averaged colours far away. Pipelines are built without it until it is switched on.
override OVERLAY: bool = false;
/** False in the set of pipelines used by day, which leaves all this out: see Renderer.byDay(). */
override NIGHT: bool = true;
struct Plan { origin: vec2f, cell: f32, half: f32, size: vec2f, coarse: f32, mute: f32, colours: array<vec4f, 64> }
@group(0) @binding(9) var planZones: texture_2d_array<u32>;
@group(0) @binding(10) var planFar: texture_2d<f32>;
@group(0) @binding(11) var<uniform> plan: Plan;
@group(0) @binding(12) var planSamp: sampler;

` + LIGHT + BAY + /* wgsl */`
/** Tint a surface by the zone under it. back is how far (m) to look behind a wall, so its own parcel is read, not the road's; walls and trees take the nearest cell as it is. */
fn zoned(base: vec3f, rel: vec3f, back: vec2f, strength: f32, nearest: bool) -> vec3f {
  if (!OVERLAY) { return base; }
  let q = (rel.xy + view.camFrac.xy + (view.camFloor.xy - plan.origin) + back) * vec2f(1.0, -1.0) / plan.cell;      // cells from the north-west corner
  let px = length(rel) / view.px / plan.cell;                                                                        // cells a pixel spans
  let far = smoothstep(0.8, 2.0, px); var c = vec4f(0.0);
  if (far > 0.0) { let t = textureSampleLevel(planFar, linSamp, q / plan.size, max(0.0, log2(px / plan.coarse) + 0.5)); c = t * far; }
  if (far < 1.0) {
    // One fetch gives the four nearest cells. Mostly they agree; at an edge the zone with most say wins, which rounds off the grid's steps.
    let side = step(plan.half, q.x); let at = vec2f(q.x - side * plan.half, q.y); let f = fract(at - 0.5);
    var near: vec4f;
    if (nearest) { near = plan.colours[textureLoad(planZones, clamp(vec2i(at), vec2i(0), vec2i(vec2f(plan.half, plan.size.y)) - 1), i32(side), 0).r]; }
    else {
    let z = textureGather(0, planZones, planSamp, at / vec2f(plan.half, plan.size.y), i32(side));   // south-west, south-east, north-east, north-west
    near = plan.colours[z.x];
    if (any(z != z.xxxx)) {
      let w = vec4f((1.0 - f.x) * f.y, f.x * f.y, f.x * (1.0 - f.y), (1.0 - f.x) * (1.0 - f.y));
      let votes = vec4f(dot(w, vec4f(z == z.xxxx)), dot(w, vec4f(z == z.yyyy)), dot(w, vec4f(z == z.zzzz)), dot(w, vec4f(z == z.wwww)));
      let all = mat4x4f(near, plan.colours[z.y], plan.colours[z.z], plan.colours[z.w]); let mean = all * w;
      let top = max(max(votes.x, votes.y), max(votes.z, votes.w)); near = all[select(select(select(3, 2, votes.z == top), 1, votes.y == top), 0, votes.x == top)];
      near = mix((mean - near * top) / max(1.0 - top, 1e-3), near, clamp(0.5 + (2.0 * top - 1.0) / max(px * 2.0, 0.02), 0.0, 1.0));
    }
    }
    c += near * (1.0 - far);
  }
  // over grey, so that a red roof in a blue zone does not come out purple
  let grey = vec3f(dot(base, vec3f(0.3, 0.55, 0.15)));
  // with only some zones chosen, everything else goes grey and a little darker, so that even white zones stand out
  return mix(mix(mix(base, grey, c.a * 0.85), grey * 0.55 + 0.09, plan.mute), c.rgb / max(c.a, 1e-4), c.a * strength);
}
fn ramp(t: f32) -> vec3f {
  var s = array<u32, 6>(0x2b3a67u, 0x2f6f8fu, 0x3fa38au, 0xa9c25au, 0xf0b44cu, 0xe4572eu);
  let x = clamp(t, 0.0, 1.0) * 4.999; let i = u32(x);
  return mix(hex(s[i]), hex(s[i + 1u]), fract(x));
}
fn kindColour(k: u32, h: f32) -> vec3f {
  var p = array<u32, 14>(0xe6dfd3u, 0xefebe2u, 0xe0d3c2u, 0xcfd4d8u, 0xc9ccccu, 0xe2d9c9u, 0xe9dfc8u, 0xd3d7d9u, 0xcfcdc6u, 0xb9c2c4u, 0xe4e4e0u, 0xd9b98au, 0xdcd5cau, 0xb9b6afu);
  return hex(p[min(k, 13u)]) * (0.88 + 0.2 * h);
}
fn themed(b: Building, base: vec3f) -> vec3f {
  switch scene.mode {
    case 1u: { return ramp(pow(f32(b.size & 0xffffu) / 2800.0, 0.55)); }
    case 2u: { let y = b.extra & 0xffffu; if (y == 0u) { return vec3f(0.42); } return ramp((f32(y) - 1960.0) / 66.0); }
    case 3u: { var p = array<u32, 5>(0x2f7f79u, 0x3b6fb6u, 0x7fb069u, 0xe0a83au, 0xb8b2a9u); return hex(p[min((b.roof >> 24u) & 15u, 4u)]); }
    default: { return base; }
  }
}
/** Box-filtered stripe: coverage of [a,b] within a unit cell, for filter width w. */
fn band(x: f32, a: f32, b: f32, w: f32) -> f32 {
  let f = fract(x); let hw = max(w, 1e-4) * 0.5;
  let c = clamp((min(f + hw, b) - max(f - hw, a)) / (2.0 * hw), 0.0, 1.0);
  return mix(c, b - a, smoothstep(0.35, 0.9, w));
}

const SEA = vec3f(0.061, 0.207, 0.284); const POND = vec3f(0.075, 0.245, 0.205);
struct Surf { col: vec3f, glow: vec3f, gloss: f32, shade: f32, bump: f32 }
${advertWGSL()}
/** Coverage of the box lo..hi at p, softened by the pixel footprint w. */
fn inbox(p: vec2f, lo: vec2f, hi: vec2f, w: vec2f) -> f32 {
  let q = clamp((min(p - lo, hi - p)) / max(w, vec2f(1e-3)) + 0.5, vec2f(0.0), vec2f(1.0)); return q.x * q.y;
}
struct Hole { open: f32, back: f32, sun: f32, q: vec2f }
/** An opening lo..hi (metres within a cell of size c) sunk d metres into the wall. ray and sun are offsets per metre of depth. */
fn hole(p: vec2f, c: vec2f, lo: vec2f, hi: vec2f, d: f32, ray: vec2f, sun: vec2f, w: vec2f) -> Hole {
  var h: Hole;
  h.open = band(p.x / c.x, lo.x / c.x, hi.x / c.x, w.x / c.x) * band(p.y / c.y, lo.y / c.y, hi.y / c.y, w.y / c.y);
  h.q = fract(p / c) * c + ray * d;
  let keep = 1.0 - smoothstep(0.12, 0.4, max(w.x / c.x, w.y / c.y));      // too small to resolve: average it
  let size = max(hi - lo, vec2f(0.01));
  let vis = clamp(1.0 - abs(ray * d) / size, vec2f(0.0), vec2f(1.0)); let lit = clamp(1.0 - abs(sun * d) / size, vec2f(0.0), vec2f(1.0));
  h.back = mix(vis.x * vis.y, inbox(h.q, lo, hi, w), keep);
  h.sun = mix(lit.x * lit.y, inbox(h.q + sun * d, lo, hi, w + 0.03), keep);
  return h;
}
${FACADES}
fn facade(v: V, b: Building, fw: vec2f) -> Surf {
  let kind = (b.wall >> 24u) & 15u; let rnd = hash(vec2f(f32(v.id % 4096u), f32(v.id / 4096u))); let rn2 = fract(rnd * 57.31);
  let H = f32(b.size & 0xffffu) * 0.1; let n = f32(max((b.size >> 16u) & 255u, 1u)); let year = b.extra & 0xffffu;
  let base = (f32(b.extra >> 16u) - 600.0) * 0.1; let y = max(v.uv.y - base, 0.0);
  var s: Surf; s.shade = 1.0;
  let tagged = (b.wall & 0x40000000u) != 0u;
  s.col = select(kindColour(kind, rnd), rgb(b.wall), tagged);
  if (NIGHT && scene.mode == 0u && v.id != 0u) { let at = placed(v.rel); if (byBay(at)) { s.glow = washed(at, y, H, fract(rnd * 17.77), select(0.3, 1.0, kind == 3u && H > 45.0)) * scene.night; } }
  let plain = v.id == 0u || kind == 13u || (b.wall >> 31u) == 1u || kind == 10u || kind == 9u || y > H - 0.35;
  if (plain && kind == 1u && v.id != 0u && !tagged && y < H + 0.1) {
    s.col = mix(s.col, hdb(rnd), 0.8);
  }
  if (plain) { s.col *= mix(0.72, 1.0, smoothstep(0.0, 9.0, y)); return s; }
  let fh = H / n; let floor_ = floor(y / fh); let L = v.len;
  let e = vec2f(-v.normal.y, v.normal.x);
  let dn = max(-dot(v.rel, v.normal), 1e-3); let ray = clamp(vec2f(dot(v.rel.xy, e), v.rel.z) / dn, vec2f(-6.0), vec2f(6.0));
  let sn = max(dot(scene.sun.xyz, v.normal), 0.02); let sun = clamp(vec2f(dot(scene.sun.xy, e), scene.sun.z) / sn, vec2f(-8.0), vec2f(8.0));
  if (((b.size >> 24u) & 15u) == 10u) { return shophouse(vec2f(v.uv.x, y), L, H, n, rnd, ray, sun, fw); }
  let masonry = kind == 3u && ((b.wall >> 29u) & 1u) == 1u; let skin = (b.size >> 24u) & 15u; let tower = kind == 3u && H > 45.0 && !masonry && skin == 0u; let flats = kind == 1u || (kind == 0u && H > 14.0);
  let ground = floor_ < 1.0; let edge = select(1.0, 0.0, L < 1.2);

  var bay = 3.0; var lo = vec2f(0.7, 0.95); var hi = vec2f(2.3, fh - 0.45); var d = 0.18;
  var glass = hex(0x4c5f6du); var gloss = 0.45; var frame = 0.05; var split = 1.0; var solid = 0.0;   // solid: part of the opening behind a parapet
  var paint = s.col;
  if (kind == 1u) {
    // HDB: painted accents, long common corridors on older slab blocks, window walls elsewhere
    let accent = hdb(rnd);
    if (!tagged) {   // white walls with painted trim: roofline, a band every eight floors or so, some recessed bays
      paint = mix(paint, hex(0xf3f2eeu), 0.6);
      if (n > 9.0 && floor_ < floor(n * 0.4)) { paint = mix(paint, hex(0xb9bbbdu), 0.3 * step(0.5, rn2)); }
      if (L > 2.0 && L < 5.0 && rn2 > 0.35) { paint = mix(paint, accent, 0.6); }
      else if (L > 14.0 && rn2 > 0.3 && fract(floor(v.uv.x / (L / max(round(L / 3.4), 1.0))) * 0.2 + rnd * 5.0) < 0.19) { paint = mix(paint, mix(accent, hdb(fract(rnd * 31.7)), step(0.75, rn2)), 0.5); }      // a painted bay in every five or so
    }
    bay = 3.4; lo.x = 0.55; hi.x = 2.85; hi.y = fh - 0.5;
    if (L > 34.0 && year > 0u && year < 1992u && v.normal.x + v.normal.y * 0.7 > 0.0) { bay = 7.2; lo = vec2f(0.18, 1.05); hi = vec2f(7.02, fh - 0.3); d = 1.4; glass = mix(paint, hex(0x6a6e70u), 0.45); gloss = 0.0; frame = 0.0; }
  } else if (flats) {
    // condominiums: balconies alternate with windows
    if (!tagged) { paint = mix(hex(CONDO[u32(rnd * 7.99)]), hdb(rn2), 0.55 * step(0.8, fract(floor(v.uv.x / 8.4) * 0.38 + rnd)) * step(0.45, rn2)); s.col = paint; }
    bay = 4.2; let k = floor(v.uv.x / (L / max(round(L / bay), 1.0)));
    if (fract((k + floor(rnd * 3.0)) / 3.0) < 0.3) { lo = vec2f(0.15, 0.2); hi = vec2f(4.05, fh - 0.25); d = 1.3; solid = 1.05; frame = 0.07; split = 2.0; }
    else { lo.x = 0.7; hi.x = 3.5; lo.y = 0.7; split = 2.0; }
  } else if (tower) { bay = 1.5; lo = vec2f(0.05, 0.75); hi = vec2f(1.45, fh - 0.06); d = 0.07; frame = 0.0; gloss = 1.0; glass = mix(hex(0x54758cu), hex(0x64827eu), rnd); split = 0.0; }
  else if (masonry && H > 20.0) { bay = 3.0; lo = vec2f(0.75, 1.0); hi = vec2f(2.25, fh - 0.75); split = 0.0; gloss = 0.6; }
  else if (kind == 3u) { bay = select(3.6, 7.5, rn2 > 0.5); lo = vec2f(0.25, 1.0); hi = vec2f(bay - 0.25, fh - 0.5); split = 2.0; gloss = 0.6; }
  else if (kind == 4u) { bay = 6.0; lo = vec2f(0.3, 1.5); hi = vec2f(5.7, fh - 0.6); split = 3.0; }
  else if (kind == 8u) { bay = 8.0; lo = vec2f(0.2, 1.1); hi = vec2f(7.8, fh - 0.35); d = 5.0; glass = hex(0x3a3c3fu); gloss = 0.0; frame = 0.0; split = 0.0; }
  else if (kind == 11u) { bay = 4.0; lo = vec2f(0.25, 0.1); hi = vec2f(3.75, fh - 0.3); d = 2.5; glass = hex(0x55504au); gloss = 0.0; frame = 0.0; split = 0.0; }
  else if (kind == 2u || kind == 12u) { bay = 3.2; lo = vec2f(0.75, 0.85); hi = vec2f(2.45, fh - 0.5); split = 1.0; }
  var shop = false;
  if (ground) {
    if (kind == 1u && fh > 2.0) { bay = 6.6; lo = vec2f(0.45, -0.1); hi = vec2f(6.15, fh - 0.4); d = 4.5; glass = hex(0x8d877du); gloss = 0.0; frame = 0.0; split = 0.0; solid = 0.0; }   // void deck
    else if (kind == 3u || (kind == 5u && H > 12.0)) { shop = true; bay = 5.0; lo = vec2f(0.2, 0.25); hi = vec2f(4.8, fh - 0.75); d = 0.35; glass = hex(0x53626au); gloss = 0.7; frame = 0.05; split = 2.0; solid = 0.0; }
  }
  var seam = select(0.0, 0.6, tower);
  if (skin != 0u) {
    let at = select(skin - 1u, 9u, ground) * 3u; let u = scene.skins[at]; let w = scene.skins[at + 1u]; let z = scene.skins[at + 2u];
    lo = u.xy; hi = vec2f(u.z, fh - u.w); bay = w.x; d = w.y; gloss = w.z; frame = w.w; split = z.x; solid = z.y; seam = z.z; glass = scene.tints[b.size >> 28u].rgb; shop = false;
  }
  hi.y = max(hi.y, lo.y + 0.4);
  let c = vec2f(L / max(round(L / bay), 1.0), fh); let k = c.x / bay; lo.x *= k; hi.x *= k;
  let p = vec2f(v.uv.x, y); let near = 1.0 - smoothstep(0.12, 0.4, max(fw.x / c.x, fw.y / c.y));
  let h = hole(p, c, lo, hi, d, ray, sun, fw);
  let id = floor(p / c); let r3 = hash(id + vec2f(rnd * 311.0, rnd * 97.0));
  // what is seen at the back of the opening
  var inner = glass * mix(1.0, 0.75 + 0.5 * r3, near); var g = gloss;
  if (skin != 0u) { inner = skinGlass(skin, inner, fract(p / c) * c, id, rnd, fw.y, near); }
  if (gloss > 0.0 && !tower && !shop && (skin == 0u || skin == 6u)) { inner = mix(inner, hex(0xb9b2a6u), step(0.72, fract(r3 * 7.7)) * 0.55); }        // curtains
  if (near > 0.0 && gloss == 0.0 && kind == 1u && !ground) {                                                                      // front doors along a corridor
    let u = fract(p.x / (c.x * 0.5)) * c.x * 0.5 + ray.x * d; let door = inbox(vec2f(u, h.q.y), vec2f(0.7, 0.0), vec2f(1.65, 2.1), fw); let win = inbox(vec2f(u, h.q.y), vec2f(2.1, 1.0), vec2f(3.2, 2.0), fw);
    inner = mix(mix(inner, hex(0x6b5646u), door * near), hex(0x4c5f6du), win * near);
    inner *= mix(0.62, 1.05, clamp(1.0 - (h.q.y - 1.05) / max(fh - 1.4, 0.5), 0.0, 1.0)); inner = mix(inner, hex(0x3f6b4cu), inbox(vec2f(u, h.q.y), vec2f(1.72, 0.9), vec2f(2.02, 1.35), fw) * near * step(0.6, fract(r3 * 5.3)));       // the ceiling in shade, and a plant by some doors
  }
  if (frame > 0.0 && near > 0.0) {
    var bars = 1.0 - inbox(h.q, lo + frame, hi - frame, fw);
    if (split > 0.0) { let sw = (hi.x - lo.x) / (split + 1.0); let m = abs(fract((h.q.x - lo.x) / sw + 0.5) - 0.5) * sw; bars = max(bars, 1.0 - clamp((m - frame * 0.5) / max(fw.x, 1e-3) + 0.5, 0.0, 1.0)); }
    inner = mix(inner, select(hex(0xd9d9d5u), hex(0x45494cu), rn2 > 0.55 || shop), bars * near); g *= 1.0 - bars * near;
  }
  if (shop && near > 0.0 && fract(r3 * 3.7) < mix(0.16, 0.45, scene.night)) {                                                        // a roller shutter let down
    let slats = 0.84 + 0.16 * mix(1.0, smoothstep(0.1, 0.5, abs(fract(h.q.y / 0.11) - 0.5) * 2.0), 1.0 - smoothstep(0.03, 0.09, fw.y)); inner = mix(inner, hex(0xa9aeb0u) * slats, near); g *= 1.0 - near;
  }
  if (ground && kind == 1u && d > 4.0) {   // void deck: pale walls, with pillars standing inside
    let u = abs(fract(h.q.x / 3.3) - 0.5) * 3.3; inner = mix(paint * 0.8, paint * 0.5, clamp((u - 0.35) / max(fw.x * 2.0, 0.02), 0.0, 1.0) * near);
  }
  let reveal = paint * 0.62;
  let m = h.open * edge;
  s.col = mix(paint, mix(reveal, inner, h.back), m);
  s.gloss = m * h.back * g;
  s.shade = mix(1.0, h.sun, m);
  s.bump = m * clamp(d * 0.35, 0.0, 0.45);                                  // deeper openings get less sky light
  if (solid > 0.0) {                                                         // glass balustrade in the wall plane
    let q = fract(p / c) * c; let bal = inbox(q, vec2f(lo.x, 0.0), vec2f(hi.x, solid), fw) * edge * near;
    let rail = inbox(q, vec2f(lo.x, solid - 0.07), vec2f(hi.x, solid), fw) * edge * near;
    s.col = mix(mix(s.col, hex(0x9fb4b8u), bal * 0.45), hex(0x6d7173u), rail); s.gloss = mix(s.gloss, 0.5, bal); s.shade = mix(s.shade, 1.0, bal * 0.5);
  }
  // slab lines, sills and signboards on the wall itself
  let q = fract(p / c) * c; let wall = (1.0 - m) * near;
  if (kind == 1u || flats) { s.col *= 1.0 - 0.13 * wall * inbox(q, vec2f(-1.0, 0.0), vec2f(99.0, 0.12), fw); }
  else if (seam > 0.0) { s.col = mix(s.col, inner * 0.8, seam * (1.0 - m)); s.gloss = max(s.gloss, 0.75 * seam * (1.0 - m)); }
  else if (kind == 4u) { s.col *= 1.0 - 0.1 * wall * (1.0 - smoothstep(0.02, 0.05 + fw.x, abs(fract(p.x / 0.6) - 0.5) * 0.6)); }
  if (kind == 1u && !tagged) {
    let trim = max(smoothstep(H - 1.5, H - 1.4, y), select(0.0, inbox(q, vec2f(-1.0, 0.0), vec2f(99.0, 0.42), fw), n > 9.0 && floor_ == floor(n * 0.4)));
    s.col = mix(s.col, hdb(rnd), 0.8 * trim * (1.0 - m));
  }
  if (d < 0.3 && !tower && !shop && (skin == 0u || skin == 4u)) { s.col = mix(s.col, paint * 1.12, near * edge * inbox(q, vec2f(lo.x - 0.12, lo.y - 0.12), vec2f(hi.x + 0.12, lo.y), fw)); }
  if (shop) { var sg = array<u32, 5>(0x9c4a3cu, 0x3f5f7au, 0xc79a4au, 0x4d6b57u, 0x5a5560u); s.col = mix(s.col, hex(sg[u32(r3 * 4.99)]), 0.75 * near * edge * inbox(q, vec2f(lo.x, hi.y + 0.08), vec2f(hi.x, hi.y + 0.62), fw)); }
  if (near > 0.0) { s.col *= 1.0 - 0.07 * near * noise(vec2f(p.x * 0.9, p.y * 0.12) + rnd * 50.0) * (1.0 - s.gloss); }   // weathering
  let lit = step(0.62, r3);
  let on = select(1.0, 0.0, kind == 11u) * select(1.0, 0.55, d > 1.0);
  if (NIGHT && scene.night > 0.0) {
    // windows too small to draw leave one average light: less of it for walls that are nearly all glass, and on tall ones broken into storeys and runs (rooms() in bay.ts), so they are not one block
    let open = (hi.x - lo.x) * (hi.y - lo.y) / (c.x * c.y); var one = 1.0; var many = 1.0;
    if (H > 45.0) {
      let bayside = byBay(placed(v.rel)); let tone = select(1.0, 0.68, bayside && ((b.wall >> 28u) & 1u) == 1u);
      if (bayside) { one = rooms(id.x, floor_, c, rnd, fw, vec3f(0.45, 1.35, 0.55)) * tone; many = one; }
      if (open > 0.6) { many = rooms(id.x, floor_, c, rnd, fw, vec3f(0.29, 2.67, 0.3)) / 0.924 * tone; }   // 0.924: what rooms() averages beyond its runs
    }
    s.glow += mix(hex(0xffd29au), hex(0xe8f0ffu), f32((b.wall >> 28u) & 1u)) * m * h.back * mix(mix(0.38, 0.15, smoothstep(0.6, 0.9, open)) * many, select(lit, 1.0, d > 1.0 || shop) * one, near) * scene.night * 0.75 * on;
  }
  s.col *= mix(0.78, 1.0, smoothstep(0.0, 7.0, y));
  return s;
}

@fragment fn fsWall(w: WallV) -> @location(0) vec4f {
  let v = wallIn(w);
  let b = buildings[v.id]; let fw = fwidth(v.uv);
  var s = facade(v, b, fw);
  if (scene.mode != 0u && v.id != 0u && ((b.wall >> 24u) & 15u) != 13u) { s.col = themed(b, s.col) * (0.7 + 0.3 * dot(s.col, vec3f(0.4))); s.gloss = 0.0; }
  if (scene.mode == 0u) { s.col = zoned(s.col, v.rel, -2.5 * v.normal.xy, 0.4, true); }
  if (v.id >= scene.selected && v.id < scene.selectedEnd) { s.col = mix(s.col, hex(0xff7a1au), 0.65); }
  let sun = sunlight(v.rel, v.normal) * s.shade;
  var c = s.col * (ambient(v.normal) * (1.0 - s.bump) + scene.sunCol.rgb * sun);
  let dir = normalize(v.rel); let r = reflect(dir, v.normal);
  let fres = 0.12 + 0.88 * pow(1.0 - abs(dot(dir, v.normal)), 4.0);
  c = mix(c, sky(vec3f(r.xy, abs(r.z))), s.gloss * fres * 0.8);
  return finish(c + s.glow, v.rel);
}

/** Soft patches from 0 to 1: far cheaper than noise(). */
fn dapple(p: vec3f) -> f32 { return 0.5 + 0.25 * sin(p.x * 2.1 + 1.7 * sin(p.y * 1.3 + p.z)) + 0.25 * sin(p.y * 2.3 + 1.9 * sin(p.z * 1.7 - p.x * 0.8)); }
// The Supertrees at Gardens by the Bay, known by the colours buildings/landmarks/supertrees.py gives their parts: planted trunk, lit bowl, purple branches set with small lamps.
const TRUNK = 0x5f7043u; const BOWL = 0x7a5566u; const BRANCH = 0xa06f86u;
/** From one Supertree to the next, how far their colours lean from the first towards the second. */
fn lean(p: vec2f) -> f32 { return smoothstep(0.25, 0.75, dapple(vec3f(p * 0.045, 3.0))); }
/** Light on a Supertree after dark. up: from 0 at its foot to 1 at its top. */
fn treelight(part: u32, p: vec2f, up: f32, z: f32) -> vec3f {
  let hue = lean(p);
  if (part == TRUNK) { return mix(mix(vec3f(0.07, 0.24, 0.06), vec3f(0.04, 0.17, 0.20), hue), vec3f(0.24, 0.10, 0.40), smoothstep(0.5, 0.75, up)) * (0.2 + 1.2 * dapple(vec3f(p, z) * 0.9)); }
  if (part == BOWL) { return mix(vec3f(0.75, 0.95, 1.15), vec3f(0.95, 0.70, 1.25), hue) * mix(1.4, 0.6, smoothstep(0.74, 0.9, up)); }
  return mix(vec3f(0.62, 0.07, 0.50), vec3f(0.24, 0.12, 0.85), hue) * mix(0.9, 0.55, smoothstep(0.8, 1.0, up));
}
/** Roofs, and all parts of modelled landmarks. Their light after dark is worked out here, a corner at a time, and travels in soft and len, which roofs have no other use for: in fsRoof it would slow every roof in Singapore. */
@vertex fn vsRoofLit(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceV {
  var v = triangle(vi, view.base[1] + ii, false);
  if (v.mat == 0u) {
    var glow = vec3f(0.0);
    if (byBay(v.uv) && scene.mode == 0u) {                                       // the Supertrees stand by the bay too
      let b = buildings[v.id]; let kind = (b.wall >> 24u) & 15u;
      if (kind == 12u || kind == 13u) {
        let part = b.roof & 0xffffffu; let up = v.rel.z + scene.eyeZ - (f32(b.extra >> 16u) - 600.0) * 0.1; let n = select(v.normal, -v.normal, dot(v.normal, v.rel) > 0.0);
        if (part == TRUNK || part == BOWL || part == BRANCH) { glow = treelight(part, v.uv, clamp(up / (f32(b.size & 0xffffu) * 0.1), 0.0, 1.0), v.rel.z + scene.eyeZ); }
        else { glow = landmark(part, v.uv, up, n); }
      }
    }
    v.soft = vec3f(glow.rg, 0.0) * scene.night; v.len = glow.b * scene.night;
  }
  return faceOut(v);
}
@fragment fn fsRoof(f: FaceV) -> @location(0) vec4f {
  let v = faceIn(f);
  let fw = fwidth(v.soft.xy); var n = v.normal; if (dot(n, v.rel) > 0.0) { n = -n; }
  var c = vec3f(0.0); var glow = vec3f(0.0);
  if (v.mat == 0u) {
    let b = buildings[v.id]; let kind = (b.wall >> 24u) & 15u;
    let rnd = hash(vec2f(f32(v.id % 4096u), f32(v.id / 4096u)));
    var tint = mix(hex(0xc9c5bdu), hex(0xb4b6b6u), rnd);
    if (kind == 2u || (kind == 12u && (b.size & 0xffffu) < 140u)) { tint = mix(hex(0xb5745au), hex(0xa89c90u), smoothstep(0.35, 0.6, rnd)); }
    if (kind == 1u) { tint = hex(0xd5d2cau); }
    if (kind == 4u) { tint = mix(hex(0xc3c9cbu), hex(0xa9b7bdu), rnd); }
    if (kind == 11u) { tint = hex(0xc9a677u); }
    if (kind == 10u) { tint = hex(0xe8e8e4u); }
    c = select(tint, rgb(b.roof), (b.roof & 0x40000000u) != 0u);
    let far = 1.0 - smoothstep(150.0, 900.0, length(v.rel));
    if (n.z > 0.98) { if (far > 0.0) { c *= 1.0 - 0.13 * far * noise(v.uv * 0.35) - 0.06 * far * noise(v.uv * 2.1); } }
    else if (kind != 13u && abs(n.z) > 0.2) { let e2 = normalize(vec2f(-n.y, n.x) + 1e-5); let t = abs(fract(dot(v.uv, e2) / 0.35) - 0.5) * 2.0; c *= 1.0 - 0.16 * far * far * t; }   // tile courses
    if (scene.mode == 0u && (kind == 12u || kind == 13u)) {
      let part = b.roof & 0xffffffu; if (NIGHT) { glow = vec3f(v.soft.xy, v.len); }
      if (part == TRUNK) { c = mix(hex(0x5f7f3cu), hex(0xa9583fu), smoothstep(0.55, 0.8, dapple(vec3f(v.uv, v.rel.z + scene.eyeZ) * 0.45)) * 0.55); }   // ferns, bromeliads and vines, in patches
      if (part == BOWL) { c = hex(0x8a5a86u); }
      if (part == BRANCH) { c = mix(hex(0xa8477fu), hex(0x8a4aa0u), lean(v.uv)); }
    }
    c = themed(b, c); if (scene.mode == 0u) { c = zoned(c, v.rel, vec2f(0.0), 0.6, false); }
    if (v.id >= scene.selected && v.id < scene.selectedEnd) { c = mix(c, hex(0xff7a1au), 0.65); }
  } else {
    var s = surface(v.mat, v.uv, v.rel); if (v.mat >= 32u && v.mat <= 36u && v.id != 0u) { s = paint(s, v, fw); }
    if (v.mat == 41u) { s = advertSurface(v.uv + 30000.0, v.rel.z + scene.eyeZ, n); }
    c = s.col; glow = s.glow;
  }
  if (v.mat >= 46u || (v.mat >= 32u && v.mat <= 36u && (v.id & 0x8000000u) != 0u)) {      // inside a tunnel no daylight counts, only its own lamps
    if (v.mat == 47u) {                      // pale panels, a joint every 1.5 m, washed by the lamps above
      let e2 = normalize(vec2f(-n.y, n.x) + 1e-5); let w = dot(v.uv, e2) / 1.5; let f = max(length(fw) / 1.5, 0.004); c = hex(0xeeebe2u) * (1.0 - 0.22 * (1.0 - smoothstep(0.0, f + 0.012, abs(fract(w + 0.5) - 0.5))) * (1.0 - smoothstep(0.1, 0.5, f)));
    }
    if (v.mat == 46u) { c = hex(0x2c2c2eu); } if (v.mat == 50u) { c = hex(0x85878au); }
    return finish(c * select(vec3f(0.62, 0.60, 0.55), vec3f(2.6), v.mat == 49u), v.rel);
  }
  var lit = c * (ambient(n) + scene.sunCol.rgb * sunlight(v.rel, n)) + glow;
  if (scene.weather.y > 0.005 && v.mat >= 32u && v.mat <= 36u) { lit = wetRoad(lit, v.rel, v.uv, n); }
  return finish(lit, v.rel);
}

/** Wet asphalt darkening, procedural puddles and Fresnel sky/lamp reflections when rain has wet the roads. */
fn wetRoad(lit: vec3f, rel: vec3f, p: vec2f, n: vec3f) -> vec3f {
  let wet = scene.weather.y;
  let d = length(rel);
  let fade = 1.0 - smoothstep(180.0, 900.0, d);
  if (fade <= 0.0) { return lit * (1.0 - 0.25 * wet); }
  let pud = smoothstep(0.32, 0.72, noise(p * 0.09) * 0.65 + noise(p * 0.31 + 13.7) * 0.35);
  let gloss = wet * mix(0.28, 0.92, pud) * fade;
  let dir = rel / max(d, 1e-3);
  let rip = scene.weather.x * 0.025;
  let w = vec2f(noise(p * 2.7 + scene.weather.w * vec2f(1.4, 0.9)) - 0.5, noise(p * 2.7 + 19.3 - scene.weather.w * vec2f(0.8, 1.3)) - 0.5) * (0.015 + rip);
  let wn = normalize(n + vec3f(w.x, w.y, 0.0));
  let refl = reflect(dir, wn);
  let fres = clamp(0.03 + 0.97 * pow(1.0 - max(dot(-dir, wn), 0.0), 5.0), 0.0, 1.0);
  var env = sky(vec3f(refl.xy, max(refl.z, 0.0)));
  if (NIGHT && scene.night > 0.0) { env += hex(0xffb46au) * (0.16 + 0.22 * pud) * scene.night; }
  return mix(lit * (1.0 - 0.34 * wet), env, clamp(gloss * fres * 1.15, 0.0, 0.78));
}

fn noise(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2f(1, 0)), u.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), u.x), u.y);
}
/** Lamplight on a road. It takes over from the separate pools of light as those grow too small to see. */
fn streetlight(rel: vec3f) -> f32 { if (!NIGHT) { return 0.0; } return mix(0.055, 0.2, smoothstep(600.0, 3500.0, length(rel))) * scene.night; }
fn surface(m: u32, p: vec2f, rel: vec3f) -> Surf {
  var t = ${cityMaterialsWGSL()};
  var s: Surf; s.col = hex(t[min(m, 49u)]); s.gloss = 0.0;
  let far = clamp(length(rel) / 6000.0, 0.0, 1.0);
  if (m == 24u) { s.col = mix(hex(0x9a8f70u), hex(0x66794au), smoothstep(0.35, 0.65, mix(noise(p * 0.045), 0.5, far * 0.6))); s.gloss = 0.35; }
  if ((m >= 16u && m <= 19u) || (m >= 25u && m <= 34u)) { let k = clamp(far * 12.0, 0.0, 1.0); if (m != 16u && m != 26u && m != 30u && m != 31u) { s.col = mix(hex(0x65686cu), s.col, k); }      // one asphalt up close; the classes tell apart from afar
    var g = 0.5; if (k < 1.0) { g = mix(noise(p * 0.8), 0.5, k); } s.col *= 0.93 + 0.14 * g; }
  if (m == 5u && far > 0.2) { s.col *= mix(1.0, 0.45 + 0.6 * noise(p * 0.07) * (0.6 + 0.8 * noise(p * 0.017)), smoothstep(0.2, 0.5, far)); }        // the canopy, once single trees are too small to draw
  if (m == 22u) {                                                            // the soft floor of a playground: pools of colour that run into one another
    let w = noise(p * 0.19) + 0.35 * noise(p * 0.47 + 7.0); let c = array<vec3f, 4>(hex(0xb5624cu), hex(0x4f86a8u), hex(0xd1a04au), hex(0x6f9a63u)); let first = u32(hash(floor(p / 90.0)) * 3.99); let k = smoothstep(0.66, 0.69, w); let j = smoothstep(0.42, 0.4, w);
    s.col = mix(mix(c[first], c[(first + 1u) % 4u], k), c[(first + 2u) % 4u], j) * (0.94 + 0.12 * hash(floor(p * 30.0))); s.col = mix(s.col, c[first], far);
  }
  if ((m >= 3u && m <= 8u) || m == 21u) { var g = 0.5; if (far < 1.0) { g = mix(noise(p * 0.11), 0.5, far); } s.col *= 0.86 + 0.28 * g; }
  if (scene.mode != 0u) { s.col = mix(s.col, vec3f(dot(s.col, vec3f(0.33))), 0.55); }
  if (NIGHT && scene.night > 0.0) {
    let k = select(0.0, 1.0, m == 19u || m == 32u) + select(0.0, 0.7, m == 18u || m == 33u) + select(0.0, 0.35, m == 17u || m == 34u);
    s.glow = hex(0xffb46au) * k * streetlight(rel);
    // from afar, where windows and lanes are too small to draw, built-up land keeps their light: brighter in some blocks than in others
    if (m == 1u && far > 0.25) { s.glow += hex(0xffc285u) * smoothstep(0.25, 1.0, far) * (0.01 + 0.06 * pow(noise(p * 0.006), 2.0) + 0.05 * pow(noise(p * 0.021 + 9.0), 3.0)) * scene.night; }
  }
  return s;
}
/** Road paint, rails and crossings, drawn from the few numbers each quad carries (see info() in pipeline/ground.py). */
fn lanes_(q: u32) -> u32 { return (q >> 8u) & 15u; }
fn paint(base: Surf, v: V, fw: vec2f) -> Surf {
  var s = base; let q = v.id; let half = f32((q >> 12u) & 255u) / 16.0; let lanes = f32((q >> 8u) & 15u); let style = (q >> 20u) & 15u;
  let a = v.soft.x; let y = v.soft.y; let fa = max(fw.x, 1e-3); let fy = max(fw.y, 1e-3); let run = y + f32(q & 255u) * 12.0 / 256.0;
  let white = hex(0xf1f1ecu); let yellow = hex(0xe3b83au);
  var w = 0.0; var ye = 0.0;
  if (style == 7u) {                                                             // a surveyed line: solid, or (painted, cycle) metres
    var cut = array<vec2f, 9>(vec2f(1, 1), vec2f(2, 6), vec2f(2, 12), vec2f(4, 6), vec2f(1, 2), vec2f(0.2, 0.5), vec2f(0.375, 0.75), vec2f(3, 6), vec2f(1, 4)); let d = cut[min(lanes_(q), 8u)];
    let wide = f32(q >> 28u) * 0.05; var on = 0.0;
    if (((q >> 25u) & 1u) != 0u) { on = line(abs(a), wide, wide, fa); } else { on = line(a, 0.0, wide, fa); }
    if (d.x < d.y) { on *= band(run / d.y, 0.0, d.x / d.y, fy / d.y); }
    s.col = mix(s.col, select(white, yellow, ((q >> 24u) & 1u) != 0u), on * 0.88);
    if (scene.mode != 0u) { s.col = mix(s.col, vec3f(dot(s.col, vec3f(0.33))), 0.55); }
    if (NIGHT) { s.glow = hex(0xffb46au) * 0.045 * scene.night; } return s;
  }
  // guessed lines give way to surveyed ones as far out as those are drawn: see LAYER_LOD in pipeline/bake.py and limits in the culling above
  let guess = select(1.0, smoothstep(0.75, 1.1, 0.6 / max(0.15 * view.px / max(length(v.rel), 1.0), 1e-4)), v.mat < 32u && (q & 0x8000000u) != 0u);
  if (style == 4u) {                                                             // rail: ballast, sleepers, two steel rails
    s.col = mix(hex(0x8b847bu), hex(0xb9b4aau), 0.8 * band(run / 0.6, 0.0, 0.42, fy / 0.6) * line(a, 0.0, 2.4, fa));
    s.col = mix(s.col, hex(0x5b5552u), line(abs(a), 0.7175, 0.09, fa)); return s;
  }
  if (style == 5u) { w = band(run, 0.0, 0.5, fy); }                               // zebra
  else if (style == 6u) { w = line(abs(a), 1.45, 0.16, fa) * band(run / 0.9, 0.0, 0.55, fy / 0.9); }
  else if (style < 3u && lanes > 0.0) {
    let edge = select(0.35, 0.9, style == 2u); let lw = (half - edge) * 2.0 / lanes; let u = (a + half - edge) / lw; let near = round(u);
    let dash = band(run / 12.0, 0.0, select(0.4, 0.33, style == 2u), fy / 12.0); let inner = near > 0.5 && near < lanes - 0.5;
    let mid = style == 1u && abs(near - floor(lanes * 0.5)) < 0.5;
    if (inner && mid && lanes > 3.0) { w = max(line(a, (near * lw - half + edge) - 0.14, 0.12, fa), line(a, (near * lw - half + edge) + 0.14, 0.12, fa)); }
    else if (inner) { w = line(u * lw, near * lw, 0.14, fa) * dash; }
    if (style == 2u) { w = max(w, line(abs(a), half - edge + 0.1, 0.18, fa)); }
    else if (lanes > 1.5) { ye = line(abs(a), half - 0.28, 0.11, fa); }
    let stops = (q >> 24u) & 3u; let mine = style != 1u || a > 0.0; let theirs = style == 1u && a < 0.0;
    if ((stops & 2u) != 0u && mine) { w = max(w, line(y, v.len - 0.5, 0.35, fy)); }
    if ((stops & 1u) != 0u && theirs) { w = max(w, line(y, 0.5, 0.35, fy)); }
    // tyre-polished tracks along each lane
    s.col *= 1.0 - 0.07 * (1.0 - smoothstep(0.2, 0.9, fa)) * cos(fract(u) * 12.566);
    // raised concrete kerbstone & dark gutter along urban road edges
    if (style < 2u && v.mat < 32u) {
      let kerb = line(abs(a), half - 0.09, 0.18, fa);
      let gutter = line(abs(a), half - 0.21, 0.07, fa);
      s.col = mix(s.col, s.col * 0.72, gutter * 0.7);
      s.col = mix(s.col, hex(0xbebbb4u) * (0.92 + 0.08 * band(run / 1.0, 0.0, 0.92, fy)), kerb * 0.92);
    }
  }
  s.col = mix(mix(s.col, yellow, ye * 0.85 * guess), white, w * 0.9 * guess);
  if (scene.mode != 0u) { s.col = mix(s.col, vec3f(dot(s.col, vec3f(0.33))), 0.55); }
  if (NIGHT && style < 4u) { s.glow = hex(0xffb46au) * select(0.7, 1.0, style == 2u) * streetlight(v.rel); }
  return s;
}
/** Coverage of a line w wide centred on c. */
fn line(x: f32, c: f32, w: f32, f: f32) -> f32 { return clamp((min(x + f * 0.5, c + w * 0.5) - max(x - f * 0.5, c - w * 0.5)) / f, 0.0, 1.0); }
fn water(rel: vec3f, p: vec2f, tint: vec3f) -> vec3f {
  let d = length(rel); let dir = rel / d;
  let a = exp(-d / 2500.0) * 0.05;
  let n = normalize(vec3f((noise(p * 0.21) - 0.5) * a + (noise(p * 0.9 + 7.0) - 0.5) * a, (noise(p * 0.24 + 31.0) - 0.5) * a + (noise(p * 0.8 + 3.0) - 0.5) * a, 1.0));
  let r = reflect(dir, n); let f = 0.03 + 0.97 * pow(1.0 - max(dot(-dir, n), 0.0), 5.0);
  let deep = tint * (ambient(vec3f(0, 0, 1)) + scene.sunCol.rgb * max(scene.sun.z, 0.0) * 0.8);
  return mix(deep, sky(vec3f(r.xy, abs(r.z))), min(f, 0.75)) + scene.sunCol.rgb * pow(max(dot(r, scene.sun.xyz), 0.0), 350.0) * 0.5;
}
@fragment fn fsGround(f: FaceV) -> @location(0) vec4f {
  let v = faceIn(f);
  let fw = fwidth(v.soft.xy);
  if (v.mat == 11u) { return vec4f(finish(water(v.rel, v.uv, SEA), v.rel).rgb, 0.0); }   // alpha 0 marks water, for the reflections (reflections.ts)
  if (v.mat == 23u) { return finish(water(v.rel, v.uv, POND), v.rel); }
  let g = (v.uv + 30000.0 - scene.grid.xy) / scene.grid.z; let sz = vec2f(textureDimensions(heightMap));
  let e = 1.0 / sz; let t = (g + 0.5) / sz;
  let dx = textureSampleLevel(heightMap, linSamp, t + vec2f(e.x, 0), 0.0).r - textureSampleLevel(heightMap, linSamp, t - vec2f(e.x, 0), 0.0).r;
  let dy = textureSampleLevel(heightMap, linSamp, t + vec2f(0, e.y), 0.0).r - textureSampleLevel(heightMap, linSamp, t - vec2f(0, e.y), 0.0).r;
  let n = normalize(vec3f(-dx, -dy, 2.0 * scene.grid.z * 0.6));
  var s = surface(v.mat, v.uv, v.rel); if (v.mat >= 25u) { s = paint(s, v, fw); }
  if ((v.mat >= 3u && v.mat <= 6u) || v.mat == 21u) {                              // bare granite where it is too steep for soil: quarry walls
    let steep = length(vec2f(dx, dy)) / (2.0 * scene.grid.z); s.col = mix(s.col, hex(0xa39b90u) * (0.75 + 0.4 * noise(vec2f(v.uv.x + v.uv.y, (v.rel.z + scene.eyeZ) * 2.0) * 0.25)), smoothstep(0.34, 0.55, steep));
  }
  s.col = zoned(s.col, v.rel, vec2f(0.0), 0.78, false);
  if (v.mat == 2u) {   // neighbouring coast is context only: dissolve it before the data ends
    let q = v.uv + 30000.0; let edge = min(min(q.x - 1000.0, 59000.0 - q.x), 55500.0 - q.y) / 7000.0;
    let land = finish(s.col * (ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0)), v.rel);
    return mix(finish(water(v.rel, v.uv, SEA), v.rel), land, smoothstep(0.0, 1.0, edge));
  }
  var lit = s.col * (ambient(n) + scene.sunCol.rgb * sunlight(v.rel, n)) + s.glow;
  if (scene.weather.y > 0.005 && ((v.mat >= 16u && v.mat <= 19u) || v.mat >= 25u)) { lit = wetRoad(lit, v.rel, v.uv, n); }
  return finish(lit, v.rel);
}
fn noise3(p: vec3f) -> f32 { let k = floor(p.z); let f = fract(p.z); return mix(noise(p.xy + k * 17.3), noise(p.xy + (k + 1.0) * 17.3), f * f * (3.0 - 2.0 * f)); }
fn leaves(v: V, fine: bool) -> vec4f {
  let lo = array<u32, 6>(0x31502au, 0x41602fu, 0x38602eu, 0x4e7036u, 0x445c34u, 0x3c5b2fu); let hi = array<u32, 6>(0x57773du, 0x6b8544u, 0x648642u, 0x76924cu, 0x5f7443u, 0x6b844bu);
  let sp = min(v.id, 5u); var n = normalize(v.soft); let d = length(v.rel); let near = 1.0 - smoothstep(60.0, 420.0, d);
  if (v.mat == M_BARK) { let c = hex(select(0x7d7264u, 0x968c7eu, sp == 3u)) * (0.8 + 0.3 * noise(v.at.xy * 6.0 + v.at.z * 1.5)); return finish(c * (ambient(n) * 0.8 + scene.sunCol.rgb * sunlight(v.rel, n)), v.rel); }
  if (dot(n, v.rel) > 0.0 && sp == 3u) { n = -n; }
  let grain = max(near, 0.25 * (1.0 - smoothstep(600.0, 1200.0, d))); var g = 0.5; var g2 = 0.5;                    // far crowns are a few pixels: no leaf noise
  if (grain > 0.0) { g = noise3(v.at * 1.15 + v.uv.x * 40.0); g2 = noise3(v.at * 3.7); }
  let clump = mix(0.5, g * 0.6 + g2 * 0.4, grain);
  if (fine) {                                                                    // ragged, leafy outline
    let view_ = abs(dot(n, v.rel)) / d; let k = noise3(v.at * 5.5);
    if (sp == 3u) { if (fract(v.uv.y * 26.0) < 0.3 && d < 160.0) { discard; } } else if (k > 0.42 + view_ * 1.5) { discard; }
  }
  var rough = vec3f(0.0); if (near > 0.0) { rough = (vec3f(g, noise3(v.at * 1.15 + 9.0), g2) - 0.5) * 0.9 * near; }
  n = normalize(n + rough + vec3f(0, 0, 0.35));
  let leaf = zoned(mix(hex(lo[sp]), hex(hi[sp]), clamp(v.uv.x * 0.55 + clump * 0.65 - 0.1, 0.0, 1.0)), vec3f(v.normal.xy, v.rel.z), vec2f(0.0), 0.72, true);
  let c = leaf * mix(0.5, 1.12, v.uv.y) * mix(1.0, 0.62 + 0.76 * clump, near);
  return finish(c * (ambient(n) + scene.sunCol.rgb * sunlight(v.rel, n)), v.rel);
}
@fragment fn fsTree(t: TreeV) -> @location(0) vec4f { return leaves(treeIn(t), false); }
@fragment fn fsTreeFine(t: TreeV) -> @location(0) vec4f { return leaves(treeIn(t), true); }

struct Bg { @builtin(position) pos: vec4f, @location(0) p: vec3f }
struct Sea { @builtin(position) pos: vec4f, @location(0) p: vec3f, @location(1) @interpolate(flat) deep: u32 }
/** The sea, twice over: at its own level off the coast, and far down under the land, where it must not flood the roads and tunnels dug below it. */
@vertex fn vsSea(@builtin(vertex_index) vi: u32) -> Sea {
  var q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1));
  var o: Sea; o.deep = vi / 6u; o.p = vec3f(q[vi % 6u] * 150000.0, -scene.eyeZ - f32(o.deep) * 30.0); o.pos = view.vp * vec4f(o.p, 1.0); return o;
}
@fragment fn fsSea(v: Sea) -> @location(0) vec4f {
  let p = select(v.p, v.p * scene.eyeZ / (scene.eyeZ + 30.0), v.deep == 1u && scene.eyeZ > 0.0);       // where the line of sight meets sea level
  let at = p.xy + view.camFloor.xy + view.camFrac.xy; let t = ((at - scene.grid.xy) / scene.grid.z + 0.5) / vec2f(textureDimensions(heightMap));
  if ((textureSampleLevel(heightMap, linSamp, t, 0.0).r > 0.3) != (v.deep == 1u)) { discard; }
  return vec4f(finish(water(p, at - 30000.0, SEA), p).rgb, 0.0);   // water, as in fsGround
}
@vertex fn vsSky(@builtin(vertex_index) vi: u32) -> Bg {
  let c = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u)) * 2.0 - 1.0;
  var o: Bg; o.pos = vec4f(c, 0.0, 1.0); o.p = scene.inv0.xyz * c.x + scene.inv1.xyz * c.y + scene.inv2.xyz; return o;
}
@fragment fn fsSky(v: Bg) -> @location(0) vec4f {
  let d = normalize(v.p);
  return vec4f(tone(sky(vec3f(d.xy, max(d.z, 0.0)))), 1.0);
}`;
