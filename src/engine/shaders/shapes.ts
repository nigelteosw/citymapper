/** From the packed numbers of a wall, a triangle or a tree to its corners. */
import { COMMON, STAGES } from './common.ts';
export const DRAW = COMMON + STAGES + /* wgsl */`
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

export const ENTRY = /* wgsl */`
@vertex fn vsWall(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> WallV { return wallOut(wall(vi, ii)); }
@vertex fn vsRoof(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceV { return faceOut(triangle(vi, view.base[1] + ii, false)); }
@vertex fn vsGround(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceV { return faceOut(triangle(vi, view.base[2] + ii, true)); }
@vertex fn vsTree(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> TreeV { return treeOut(tree(vi, view.base[3] + ii, 144u, 1u)); }
@vertex fn vsTreeFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> TreeV { return treeOut(tree(vi, view.base4 + ii, 39u, 0u)); }
@vertex fn vsTreeFine(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> TreeV { return treeOut(tree(vi, view.base5 + ii, 666u, 2u)); }
`;
