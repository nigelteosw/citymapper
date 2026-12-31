import { DRAWN, LIGHT } from './shaders.ts';

/** What every layer binds, and the light of the day. */
export const SHARED = DRAWN + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
` + LIGHT;

/** What vehicles and lamps share: everything is worked out at the corners, so a pixel costs one multiplication. */
export const SIMPLE = SHARED + /* wgsl */`
struct O { @builtin(position) @invariant pos: vec4f, @location(0) @interpolate(flat) col: vec4f, @location(1) @interpolate(flat) soft: f32, @location(2) uv: vec2f }
fn none() -> O { var o: O; o.pos = vec4f(0.0, 0.0, -1.0, 1.0); return o; }
/** Lights are added to what is behind them, so they carry no cover of their own. soft 0: round and fading out; more: a patch with an edge that wide. */
@fragment fn fs(v: O) -> @location(0) vec4f {
  let r = clamp(1.0 - dot(v.uv, v.uv), 0.0, 1.0); let q = 1.0 - max(abs(v.uv.x), abs(v.uv.y));
  return v.col * select(clamp(q * v.soft, 0.0, 1.0), r * r, v.soft == 0.0);
}
/** Sits on the road, which is itself lifted a hair and drawn nearer: see layer(). */
fn onRoad(rel: vec3f) -> vec4f { var p = view.vp * vec4f(rel, 1.0); p.z *= 1.0021; return p; }
/** Corner of a light seen face on, never smaller than a pixel or so. */
fn flare(at: vec3f, corner: vec2f, size: f32) -> vec4f {
  let d = length(at); let s = max(size, 1.4 * d / view.px); return onRoad(at + (normalize(scene.inv0.xyz) * corner.x + normalize(scene.inv1.xyz) * corner.y) * s);
}
`;
