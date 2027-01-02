/** What every lit surface goes by: the shadow maps, the land use laid over the map, and the colours of the map's other views. */
import { BAY } from '../bay.ts';
import { LIGHT } from './light.ts';
export const SURFACE = /* wgsl */`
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
`;
