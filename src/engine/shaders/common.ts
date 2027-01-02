/** The structs that every shader shares. */
import { SKIN_FIELDS } from '../facades.ts';

export const COMMON = /* wgsl */`
/** camFrac: the rest of the eye's place, and whether what stands behind something else is left out (w). front: where to list what may hide things in the next frame.
 * camFloor: whole metres of the eye (xy); how much of the detail in buildings and ground (z), and in trees (w), is worth drawing: 1 is all that could show. */
struct View {
  vp: mat4x4f, camFloor: vec4f, camFrac: vec4f, planes: array<vec4f, 5>,
  px: f32, ortho: f32, clusters: u32, slot: u32, base: vec4u, base4: u32, base5: u32, front0: u32, front1: u32,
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

/**
 * Trees have three shapes: far, middling and close-up. A tree goes from one to the next while its crown grows from the first to the second of
 * these sizes (pixels of radius), and comes up out of nothing over the first pair. No two trees change at the same moment, and none at a stroke.
 */
export const STAGES = /* wgsl */`
const COMES = vec2f(3.0, 4.2); const FILLS = vec2f(13.0, 18.0); const OPENS = vec2f(28.0, 40.0);
`;
