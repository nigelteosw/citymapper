export const COMMON = /* wgsl */`
struct View {
  vp: mat4x4f, camFloor: vec4f, camFrac: vec4f, planes: array<vec4f, 5>,
  px: f32, ortho: f32, clusters: u32, slot: u32, base: vec4u, base4: u32,
}
struct Scene {
  shadow: array<mat4x4f, 3>, radii: vec4f,
  sun: vec4f, sunCol: vec4f, skyTop: vec4f, skyLow: vec4f, ground: vec4f,
  inv0: vec4f, inv1: vec4f, inv2: vec4f, grid: vec4f, viewport: vec2f, mode: u32, selected: u32, night: f32, eyeZ: f32,
}
struct Cluster { first: u32, info: u32, lod: f32, bbase: u32, lo: vec3f, ox: f32, hi: vec3f, oy: f32 }
struct Building { wall: u32, roof: u32, size: u32, extra: u32 }
fn unXY(p: u32) -> vec2f { return vec2f(f32(p & 0xffffu), f32(p >> 16u)) / 32.0 - 512.0; }
fn unZ(z: u32) -> f32 { return f32(z & 0xffffu) * 0.01 - 60.0; }
`;

export const CULL = COMMON + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> clusters: array<Cluster>;
@group(0) @binding(2) var<storage, read_write> visible: array<u32>;
struct Args { vertices: u32, instances: atomic<u32>, a: u32, b: u32 }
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
  var kind = c.info >> 16u;
  let near = clamp(vec3f(0.0), lo, hi);
  let d = select(max(length(near), 1.0), 1.0, view.ortho > 0.0);
  let size = c.lod * view.px / d;
  // smallest useful size in pixels: walls, roofs, ground, trees
  var limits = array<f32, 4>(0.8, 0.8, 0.45, 2.2);
  if (size < limits[kind]) { return; }
  if (view.ortho > 0.0 && kind == 2u) { return; }
  if (kind == 3u && size < 14.0) { kind = 4u; }
  let base = select(view.base4, view.base[min(kind, 3u)], kind < 4u);
  let n = atomicAdd(&args[view.slot + kind].instances, 1u);
  visible[base + n] = id.x;
}`;

const DRAW = COMMON + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var<storage, read> clusters: array<Cluster>;
@group(0) @binding(3) var<storage, read> visible: array<u32>;
@group(0) @binding(4) var<storage, read> buildings: array<Building>;
@group(1) @binding(0) var<storage, read> prims: array<u32>;

struct V {
  @builtin(position) pos: vec4f,
  @location(0) rel: vec3f,
  @location(1) uv: vec2f,
  @location(2) @interpolate(flat) normal: vec3f,
  @location(3) @interpolate(flat) id: u32,
  @location(4) @interpolate(flat) mat: u32,
  @location(5) @interpolate(flat) len: f32,
}
fn dead() -> V { var o: V; o.pos = vec4f(0.0, 0.0, -1.0, 1.0); return o; }
fn origin(c: Cluster) -> vec3f { return vec3f(vec2f(c.ox, c.oy) - view.camFloor.xy, 0.0) - view.camFrac.xyz; }
const M_WALL = 100u; const M_TREE = 101u;

@vertex fn vsWall(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V {
  let c = clusters[visible[view.base[0] + ii]];
  let q = vi / 6u;
  if (q >= (c.info & 0xffffu)) { return dead(); }
  let w = (c.first + q) * 4u;
  let a = unXY(prims[w]); let b = unXY(prims[w + 1u]); let z = prims[w + 2u];
  let o = origin(c);
  let e = b - a; let len = length(e);
  let n = vec3f(e.y, -e.x, 0.0) / len;
  if (view.ortho == 0.0 && dot(n.xy, a + o.xy) >= 0.0) { return dead(); }
  if (view.ortho > 0.0 && dot(n, scene.sun.xyz) <= 0.0) { return dead(); }
  var corners = array<vec2f, 6>(vec2f(0, 0), vec2f(1, 0), vec2f(1, 1), vec2f(0, 0), vec2f(1, 1), vec2f(0, 1));
  let k = corners[vi % 6u];
  let z0 = unZ(z); let z1 = unZ(z >> 16u);
  var v: V;
  v.rel = vec3f(mix(a, b, k.x), mix(z0, z1, k.y)) + o;
  v.pos = view.vp * vec4f(v.rel, 1.0);
  v.uv = vec2f(k.x * len, mix(z0, z1, k.y));
  v.normal = n; v.id = c.bbase + prims[w + 3u]; v.mat = M_WALL; v.len = len;
  return v;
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
  v.id = c.bbase + prims[w + 5u];
  if (ground) {
    // Layers are coplanar with the terrain: order them with a hair of lift and depth bias.
    v.rel.z += f32(v.mat) * 0.012;
    v.pos = view.vp * vec4f(v.rel, 1.0);
    v.pos.z *= 1.0 + f32(v.mat) * 6e-5;
  } else { v.pos = view.vp * vec4f(v.rel, 1.0); }
  v.uv = vec2f(c.ox, c.oy) - 30000.0 + local.xy;
  return v;
}
@vertex fn vsRoof(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V { return triangle(vi, view.base[1] + ii, false); }
@vertex fn vsGround(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V { return triangle(vi, view.base[2] + ii, true); }

fn hash(p: vec2f) -> f32 { let q = fract(vec3f(p.xyx) * 0.1031); let r = q + dot(q, q.yzx + 33.33); return fract((r.x + r.y) * r.z); }

fn tree(vi: u32, slot: u32, per: u32, full: bool) -> V {
  let c = clusters[visible[slot]];
  let q = vi / per;
  if (q >= (c.info & 0xffffu)) { return dead(); }
  let w = (c.first + q) * 2u;
  let xy = unXY(prims[w]); let zr = prims[w + 1u]; let r = f32(zr >> 16u) / 16.0;
  // Lathe: stacked hexagons, two triangles per side between rings.
  var rings = array<vec2f, 4>(vec2f(0.25, 0.55), vec2f(1.0, 1.25), vec2f(0.72, 2.05), vec2f(0.0, 2.5));
  let t = vi % per; let band = t / 18u; let side = (t % 18u) / 3u; let corner = t % 3u;
  // band triangles: even bands (i,i+1,upper i), odd bands fill the other half
  var ring: u32; var s: u32;
  if (full) {
    let half = band % 2u; let r0 = band / 2u;
    if (half == 0u) { ring = r0 + select(0u, 1u, corner == 2u); s = side + select(0u, 1u, corner == 1u); }
    else { ring = r0 + select(1u, 0u, corner == 0u); s = side + select(0u, 1u, corner < 2u); }
  } else {
    ring = select(1u, select(0u, 3u, band == 1u), corner == 2u); s = side + select(0u, 1u, corner == 1u);
  }
  let g = rings[ring]; let h = hash(xy * 3.7 + vec2f(c.ox, c.oy) * 0.01);
  let ang = (f32(s % 6u) + h * 6.0) * 1.0471976;
  let wob = 0.85 + 0.3 * hash(vec2f(f32(s % 6u) + h * 91.0, f32(ring)));
  let dir = vec2f(cos(ang), sin(ang));
  var v: V;
  let off = vec3f(dir * g.x * r * wob, g.y * r);
  v.rel = vec3f(xy, unZ(zr)) + off + origin(c);
  v.pos = view.vp * vec4f(v.rel, 1.0);
  v.uv = vec2f(h, g.y / 2.5);
  v.normal = vec3f(0.0); v.mat = M_TREE; v.id = 0u; v.len = 0.0;
  return v;
}
@vertex fn vsTree(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V { return tree(vi, view.base[3] + ii, 108u, true); }
@vertex fn vsTreeFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> V { return tree(vi, view.base4 + ii, 36u, false); }
`;

export const SHADOW = DRAW;

export const PICK = DRAW + /* wgsl */`
@fragment fn fsPick(v: V) -> @location(0) u32 {
  if (v.mat != M_WALL && v.mat != 0u) { return 0xffffffffu; }
  return v.id;
}`;

export const LIT = DRAW + /* wgsl */`
@group(0) @binding(5) var shadowMap: texture_depth_2d_array;
@group(0) @binding(6) var shadowSamp: sampler_comparison;
@group(0) @binding(7) var heightMap: texture_2d<f32>;
@group(0) @binding(8) var linSamp: sampler;

fn rgb(c: u32) -> vec3f { let v = vec3f(f32((c >> 16u) & 255u), f32((c >> 8u) & 255u), f32(c & 255u)) / 255.0; return v * v; }
fn hex(c: u32) -> vec3f { return rgb(c); }

fn sunlight(rel: vec3f, n: vec3f) -> f32 {
  let facing = dot(n, scene.sun.xyz);
  if (facing <= 0.0) { return 0.0; }
  for (var i = 0; i < 3; i++) {
    let r = scene.radii[i];
    let q = rel + n * r * 0.0022 * (1.2 - facing);
    let s = (scene.shadow[i] * vec4f(q, 1.0)).xyz;
    if (max(abs(s.x), abs(s.y)) < 0.985 && s.z > 0.0 && s.z < 1.0) {
      let uv = s.xy * vec2f(0.5, -0.5) + 0.5; let t = 0.75 / 2048.0;
      let z = s.z + 0.00035;
      var l = textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(-t, -t * 0.4), i, z) + textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(t * 0.4, -t), i, z)
        + textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(t, t * 0.4), i, z) + textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(-t * 0.4, t), i, z);
      l *= 0.25;
      if (i == 2) { l = mix(l, 1.0, smoothstep(0.8, 0.98, max(abs(s.x), abs(s.y)))); }
      return l * facing;
    }
  }
  return facing;
}
fn sky(d: vec3f) -> vec3f {
  let t = pow(clamp(d.z, 0.0, 1.0), 0.45);
  let glow = pow(max(dot(d, scene.sun.xyz), 0.0), 12.0) * 0.25 + pow(max(dot(d, scene.sun.xyz), 0.0), 900.0) * 3.0;
  return mix(scene.skyLow.rgb, scene.skyTop.rgb, t) + scene.sunCol.rgb * glow * 0.3;
}
fn finish(c: vec3f, rel: vec3f) -> vec4f {
  let d = length(rel);
  let dir = rel / d;
  let fog = 1.0 - exp(-pow(d / max(46000.0, scene.eyeZ * 5.5), 1.3));
  var x = mix(c, sky(vec3f(dir.xy, max(dir.z, 0.0))), fog);
  x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  return vec4f(pow(clamp(x, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)), 1.0);
}
fn ambient(n: vec3f) -> vec3f { return mix(scene.ground.rgb, scene.skyTop.rgb * 0.55 + scene.skyLow.rgb * 0.45, n.z * 0.5 + 0.5) * 0.62; }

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

struct Surf { col: vec3f, glow: vec3f, gloss: f32, shade: f32, bump: f32 }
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
fn facade(v: V, b: Building, fw: vec2f) -> Surf {
  let kind = (b.wall >> 24u) & 15u; let rnd = hash(vec2f(f32(v.id % 4096u), f32(v.id / 4096u))); let rn2 = fract(rnd * 57.31);
  let H = f32(b.size & 0xffffu) * 0.1; let n = f32(max(b.size >> 16u, 1u)); let year = b.extra & 0xffffu;
  let base = (f32(b.extra >> 16u) - 600.0) * 0.1; let y = max(v.uv.y - base, 0.0);
  var s: Surf; s.shade = 1.0;
  let tagged = (b.wall & 0x40000000u) != 0u;
  s.col = select(kindColour(kind, rnd), rgb(b.wall), tagged);
  let plain = v.id == 0u || kind == 13u || (b.wall >> 31u) == 1u || kind == 10u || kind == 9u || y > H - 0.35;
  if (plain && kind == 1u && v.id != 0u && !tagged && y < H + 0.1) {
    var pal = array<u32, 6>(0xb8694au, 0x3f78b0u, 0xd0a24eu, 0x6f9a86u, 0x4f9aa3u, 0x8d8a86u); s.col = mix(s.col, hex(pal[u32(rnd * 5.99)]), 0.8);
  }
  if (plain) { s.col *= mix(0.72, 1.0, smoothstep(0.0, 9.0, y)); return s; }
  let fh = H / n; let floor_ = floor(y / fh); let L = v.len;
  let e = vec2f(-v.normal.y, v.normal.x);
  let dn = max(-dot(v.rel, v.normal), 1e-3); let ray = clamp(vec2f(dot(v.rel.xy, e), v.rel.z) / dn, vec2f(-6.0), vec2f(6.0));
  let sn = max(dot(scene.sun.xyz, v.normal), 0.02); let sun = clamp(vec2f(dot(scene.sun.xy, e), scene.sun.z) / sn, vec2f(-8.0), vec2f(8.0));
  let tower = kind == 3u && H > 45.0; let flats = kind == 1u || (kind == 0u && H > 14.0);
  let ground = floor_ < 1.0; let edge = select(1.0, 0.0, L < 1.2);

  var bay = 3.0; var lo = vec2f(0.7, 0.95); var hi = vec2f(2.3, fh - 0.45); var d = 0.18;
  var glass = hex(0x4c5f6du); var gloss = 0.45; var frame = 0.05; var split = 1.0; var solid = 0.0;   // solid: part of the opening behind a parapet
  var paint = s.col;
  if (kind == 1u) {
    // HDB: painted accents, long common corridors on older slab blocks, window walls elsewhere
    var pal = array<u32, 6>(0xb8694au, 0x3f78b0u, 0xd0a24eu, 0x6f9a86u, 0x4f9aa3u, 0x8d8a86u);
    let accent = hex(pal[u32(rnd * 5.99)]);
    if (!tagged) {   // white walls with painted trim: roofline, a band every eight floors or so, some recessed bays
      paint = mix(paint, hex(0xf3f2eeu), 0.6);
      if (n > 9.0 && floor_ < floor(n * 0.4)) { paint = mix(paint, hex(0xb9bbbdu), 0.3 * step(0.5, rn2)); }
      if (L > 2.0 && L < 5.0 && rn2 > 0.35) { paint = mix(paint, accent, 0.6); }
    }
    bay = 3.4; lo.x = 0.55; hi.x = 2.85; hi.y = fh - 0.5;
    if (L > 34.0 && year > 0u && year < 1992u && v.normal.x + v.normal.y * 0.7 > 0.0) { bay = 7.2; lo = vec2f(0.18, 1.05); hi = vec2f(7.02, fh - 0.3); d = 1.4; glass = mix(paint, hex(0x6a6e70u), 0.45); gloss = 0.0; frame = 0.0; }
  } else if (flats) {
    // condominiums: balconies alternate with windows
    bay = 4.2; let k = floor(v.uv.x / (L / max(round(L / bay), 1.0)));
    if (fract((k + floor(rnd * 3.0)) / 3.0) < 0.3) { lo = vec2f(0.15, 0.2); hi = vec2f(4.05, fh - 0.25); d = 1.3; solid = 1.05; frame = 0.07; split = 2.0; }
    else { lo.x = 0.7; hi.x = 3.5; lo.y = 0.7; split = 2.0; }
  } else if (tower) { bay = 1.5; lo = vec2f(0.05, 0.75); hi = vec2f(1.45, fh - 0.06); d = 0.07; frame = 0.0; gloss = 1.0; glass = mix(hex(0x54758cu), hex(0x64827eu), rnd); split = 0.0; }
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
  hi.y = max(hi.y, lo.y + 0.4);
  let c = vec2f(L / max(round(L / bay), 1.0), fh); let k = c.x / bay; lo.x *= k; hi.x *= k;
  let p = vec2f(v.uv.x, y); let near = 1.0 - smoothstep(0.12, 0.4, max(fw.x / c.x, fw.y / c.y));
  let h = hole(p, c, lo, hi, d, ray, sun, fw);
  let id = floor(p / c); let r3 = hash(id + vec2f(rnd * 311.0, rnd * 97.0));
  // what is seen at the back of the opening
  var inner = glass * mix(1.0, 0.75 + 0.5 * r3, near); var g = gloss;
  if (gloss > 0.0 && !tower && !shop) { inner = mix(inner, hex(0xb9b2a6u), step(0.72, fract(r3 * 7.7)) * 0.55); }        // curtains
  if (gloss == 0.0 && kind == 1u && !ground) {                                                                      // front doors along a corridor
    let u = fract(p.x / (c.x * 0.5)) * c.x * 0.5 + ray.x * d; let door = inbox(vec2f(u, h.q.y), vec2f(0.7, 0.0), vec2f(1.65, 2.1), fw); let win = inbox(vec2f(u, h.q.y), vec2f(2.1, 1.0), vec2f(3.2, 2.0), fw);
    inner = mix(mix(inner, hex(0x6b5646u), door * near), hex(0x4c5f6du), win * near);
  }
  if (frame > 0.0) {
    var bars = 1.0 - inbox(h.q, lo + frame, hi - frame, fw);
    if (split > 0.0) { let sw = (hi.x - lo.x) / (split + 1.0); let m = abs(fract((h.q.x - lo.x) / sw + 0.5) - 0.5) * sw; bars = max(bars, 1.0 - clamp((m - frame * 0.5) / max(fw.x, 1e-3) + 0.5, 0.0, 1.0)); }
    inner = mix(inner, select(hex(0xd9d9d5u), hex(0x45494cu), rn2 > 0.55 || shop), bars * near); g *= 1.0 - bars * near;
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
  else if (tower) { s.col = mix(s.col, inner * 0.8, 0.6 * (1.0 - m)); s.gloss = max(s.gloss, 0.45 * (1.0 - m)); }
  else if (kind == 4u) { s.col *= 1.0 - 0.1 * wall * (1.0 - smoothstep(0.02, 0.05 + fw.x, abs(fract(p.x / 0.6) - 0.5) * 0.6)); }
  if (kind == 1u && !tagged) {
    var pal = array<u32, 6>(0xb8694au, 0x3f78b0u, 0xd0a24eu, 0x6f9a86u, 0x4f9aa3u, 0x8d8a86u);
    let trim = max(smoothstep(H - 1.5, H - 1.4, y), select(0.0, inbox(q, vec2f(-1.0, 0.0), vec2f(99.0, 0.42), fw), n > 9.0 && floor_ == floor(n * 0.4)));
    s.col = mix(s.col, hex(pal[u32(rnd * 5.99)]), 0.8 * trim * (1.0 - m));
  }
  if (d < 0.3 && !tower && !shop) { s.col = mix(s.col, paint * 1.12, near * edge * inbox(q, vec2f(lo.x - 0.12, lo.y - 0.12), vec2f(hi.x + 0.12, lo.y), fw)); }
  if (shop) { var sg = array<u32, 5>(0x9c4a3cu, 0x3f5f7au, 0xc79a4au, 0x4d6b57u, 0x5a5560u); s.col = mix(s.col, hex(sg[u32(r3 * 4.99)]), 0.75 * near * edge * inbox(q, vec2f(lo.x, hi.y + 0.08), vec2f(hi.x, hi.y + 0.62), fw)); }
  s.col *= 1.0 - 0.07 * near * noise(vec2f(p.x * 0.9, p.y * 0.12) + rnd * 50.0) * (1.0 - s.gloss);   // weathering
  let lit = step(0.62, r3);
  let on = select(1.0, 0.0, kind == 11u) * select(1.0, 0.55, d > 1.0);
  s.glow = mix(hex(0xffd29au), hex(0xe8f0ffu), step(0.6, rnd)) * m * h.back * mix(0.38, select(lit, 1.0, d > 1.0 || shop), near) * scene.night * 0.75 * on;
  s.col *= mix(0.78, 1.0, smoothstep(0.0, 7.0, y));
  return s;
}

@fragment fn fsWall(v: V) -> @location(0) vec4f {
  let b = buildings[v.id]; let fw = fwidth(v.uv);
  var s = facade(v, b, fw);
  if (scene.mode != 0u && v.id != 0u && ((b.wall >> 24u) & 15u) != 13u) { s.col = themed(b, s.col) * (0.7 + 0.3 * dot(s.col, vec3f(0.4))); s.gloss = 0.0; }
  if (v.id == scene.selected) { s.col = mix(s.col, hex(0xff7a1au), 0.65); }
  let sun = sunlight(v.rel, v.normal) * s.shade;
  var c = s.col * (ambient(v.normal) * (1.0 - s.bump) + scene.sunCol.rgb * sun);
  let dir = normalize(v.rel); let r = reflect(dir, v.normal);
  let fres = 0.12 + 0.88 * pow(1.0 - abs(dot(dir, v.normal)), 4.0);
  c = mix(c, sky(vec3f(r.xy, abs(r.z))), s.gloss * fres * 0.8);
  return finish(c + s.glow, v.rel);
}

@fragment fn fsRoof(v: V) -> @location(0) vec4f {
  var n = v.normal; if (dot(n, v.rel) > 0.0) { n = -n; }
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
    if (n.z > 0.98) { c *= 1.0 - 0.13 * far * noise(v.uv * 0.35) - 0.06 * far * noise(v.uv * 2.1); }
    else { let e2 = normalize(vec2f(-n.y, n.x) + 1e-5); let t = abs(fract(dot(v.uv, e2) / 0.35) - 0.5) * 2.0; c *= 1.0 - 0.16 * far * far * t; }   // tile courses
    c = themed(b, c);
    if (v.id == scene.selected) { c = mix(c, hex(0xff7a1au), 0.65); }
  } else {
    let s = surface(v.mat, v.uv, v.rel); c = s.col; glow = s.glow;
  }
  let lit = c * (ambient(n) + scene.sunCol.rgb * sunlight(v.rel, n));
  return finish(lit + glow, v.rel);
}

fn noise(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2f(1, 0)), u.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), u.x), u.y);
}
fn surface(m: u32, p: vec2f, rel: vec3f) -> Surf {
  var t = array<u32, 45>(0u, 0xcfcabdu, 0xb9bdaeu, 0xa3b87fu, 0x93b173u, 0x5f8350u, 0xe3d6b2u, 0x9fc07au, 0x8fa07au, 0xc3c1bbu, 0x7fae84u, 0x5f93a8u, 0x7cc7d8u, 0x77797bu, 0x8c8e8eu, 0xd9d4c8u, 0xaaa9a6u, 0x97989au, 0x858789u, 0x77797du, 0x8f8a84u,
    0u, 0u, 0u, 0u, 0u, 0u, 0u, 0u, 0u, 0u, 0u, 0x7b7d81u, 0x898b8du, 0x999a9cu, 0xd3cfc5u, 0x9a958eu, 0xb5b2aau, 0xc9d0cdu, 0x5e6468u, 0xd6d3cbu, 0x7fa3b8u, 0x7d8a86u, 0xb3aea4u, 0x5a7f96u);
  var s: Surf; s.col = hex(t[min(m, 44u)]); s.gloss = 0.0;
  let far = clamp(length(rel) / 6000.0, 0.0, 1.0);
  if (m >= 3u && m <= 8u) { s.col *= 0.86 + 0.28 * mix(noise(p * 0.11), 0.5, far) ; }
  if (scene.mode != 0u) { s.col = mix(s.col, vec3f(dot(s.col, vec3f(0.33))), 0.55); }
  if (scene.night > 0.0) {
    let k = select(0.0, 1.0, m == 19u || m == 32u) + select(0.0, 0.7, m == 18u || m == 33u) + select(0.0, 0.35, m == 17u || m == 34u);
    s.glow = hex(0xffb46au) * k * 0.15 * scene.night;
  }
  return s;
}
fn water(rel: vec3f, p: vec2f) -> vec3f {
  let d = length(rel); let dir = rel / d;
  let a = exp(-d / 2500.0) * 0.05;
  let n = normalize(vec3f((noise(p * 0.21) - 0.5) * a + (noise(p * 0.9 + 7.0) - 0.5) * a, (noise(p * 0.24 + 31.0) - 0.5) * a + (noise(p * 0.8 + 3.0) - 0.5) * a, 1.0));
  let r = reflect(dir, n); let f = 0.03 + 0.97 * pow(1.0 - max(dot(-dir, n), 0.0), 5.0);
  let deep = hex(0x3f7488u) * (ambient(vec3f(0, 0, 1)) + scene.sunCol.rgb * max(scene.sun.z, 0.0) * 0.8);
  return mix(deep, sky(vec3f(r.xy, abs(r.z))), min(f, 0.75)) + scene.sunCol.rgb * pow(max(dot(r, scene.sun.xyz), 0.0), 350.0) * 0.5;
}
@fragment fn fsGround(v: V) -> @location(0) vec4f {
  if (v.mat == 11u) { return finish(water(v.rel, v.uv), v.rel); }
  let g = (v.uv + 30000.0 - scene.grid.xy) / scene.grid.z; let sz = vec2f(textureDimensions(heightMap));
  let e = 1.0 / sz; let t = (g + 0.5) / sz;
  let dx = textureSampleLevel(heightMap, linSamp, t + vec2f(e.x, 0), 0.0).r - textureSampleLevel(heightMap, linSamp, t - vec2f(e.x, 0), 0.0).r;
  let dy = textureSampleLevel(heightMap, linSamp, t + vec2f(0, e.y), 0.0).r - textureSampleLevel(heightMap, linSamp, t - vec2f(0, e.y), 0.0).r;
  let n = normalize(vec3f(-dx, -dy, 2.0 * scene.grid.z * 0.6));
  let s = surface(v.mat, v.uv, v.rel);
  if (v.mat == 2u) {   // neighbouring coast is context only: dissolve it before the data ends
    let q = v.uv + 30000.0; let edge = min(min(q.x - 1000.0, 59000.0 - q.x), 55500.0 - q.y) / 7000.0;
    let land = finish(s.col * (ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0)), v.rel);
    return mix(finish(water(v.rel, v.uv), v.rel), land, smoothstep(0.0, 1.0, edge));
  }
  return finish(s.col * (ambient(n) + scene.sunCol.rgb * sunlight(v.rel, n)) + s.glow, v.rel);
}
@fragment fn fsTree(v: V) -> @location(0) vec4f {
  let fn_ = normalize(cross(dpdx(v.rel), dpdy(v.rel))); var n = select(fn_, -fn_, dot(fn_, v.rel) > 0.0);
  n = normalize(n + vec3f(0, 0, 0.5));
  let c = mix(hex(0x55793fu), hex(0x86a35au), v.uv.x) * mix(0.55, 1.12, v.uv.y);
  return finish(c * (ambient(n) + scene.sunCol.rgb * sunlight(v.rel, n)), v.rel);
}

struct Bg { @builtin(position) pos: vec4f, @location(0) p: vec3f }
@vertex fn vsSea(@builtin(vertex_index) vi: u32) -> Bg {
  var q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1));
  var o: Bg; o.p = vec3f(q[vi] * 150000.0, -scene.eyeZ); o.pos = view.vp * vec4f(o.p, 1.0); return o;
}
@fragment fn fsSea(v: Bg) -> @location(0) vec4f { return finish(water(v.p, v.p.xy + (view.camFloor.xy - 30000.0) + view.camFrac.xy), v.p); }
@vertex fn vsSky(@builtin(vertex_index) vi: u32) -> Bg {
  let c = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u)) * 2.0 - 1.0;
  var o: Bg; o.pos = vec4f(c, 0.0, 1.0); o.p = scene.inv0.xyz * c.x + scene.inv1.xyz * c.y + scene.inv2.xyz; return o;
}
@fragment fn fsSky(v: Bg) -> @location(0) vec4f {
  let d = normalize(v.p); var x = sky(vec3f(d.xy, max(d.z, 0.0)));
  x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  return vec4f(pow(clamp(x, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)), 1.0);
}`;
