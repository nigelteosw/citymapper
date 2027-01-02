/** Leaves and bark. */
export const TREES = /* wgsl */`fn noise3(p: vec3f) -> f32 { let k = floor(p.z); let f = fract(p.z); return mix(noise(p.xy + k * 17.3), noise(p.xy + (k + 1.0) * 17.3), f * f * (3.0 - 2.0 * f)); }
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

`;
