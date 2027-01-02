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
