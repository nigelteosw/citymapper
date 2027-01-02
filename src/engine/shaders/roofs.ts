/** Roofs, and all parts of modelled landmarks. */
export const ROOFS = /* wgsl */`/** Soft patches from 0 to 1: far cheaper than noise(). */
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

`;
