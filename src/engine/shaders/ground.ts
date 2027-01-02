/** Ground, roads and their paint, and water. */
import { cityMaterialsWGSL } from '../../decor/street.ts';

export const GROUND = /* wgsl */`/** Wet asphalt darkening, procedural puddles and Fresnel sky/lamp reflections when rain has wet the roads. */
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
`;
