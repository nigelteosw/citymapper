/** The sea round the island, and the sky. */
export const SKY = /* wgsl */`struct Bg { @builtin(position) pos: vec4f, @location(0) p: vec3f }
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
