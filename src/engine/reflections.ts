import { DRAWN, LIGHT } from './shaders.ts';
import type { Camera } from '../view/camera.ts';
import type { Layer, Renderer, Way } from './renderer.ts';

/**
 * The skyline by Marina Bay mirrored in the water after dark: one flat sheet over the bay, drawn over the finished picture, so that the ground's own shader pays
 * nothing for it. The sea and the reservoir mark their pixels with alpha 0 (shaders.ts), and the sheet only adds light there, so land, bridges, buildings and
 * boats get none, whatever its height. The Singapore River above the bay is marked too, and shows them, though it lies 3 to 8 m up in the terrain.
 */
const palette = [[1.0, .82, .55], [.62, .78, 1.0], [.95, .95, 1.0], [.55, .35, 1.0], [.3, .85, .8], [1.0, .62, .25], [.95, .35, .7]] as const;
/** What the water mirrors: metres east and north of (30000, 30000), height, half width, palette entry. */
const MIRRORED: [number, number, number, number, number][] = [
  [990, -543, 200, 38, 0], [1046, -442, 200, 38, 0], [1078, -344, 200, 34, 0], [886, -168, 60, 42, 6], [853, -394, 28, 150, 2],
  [433, 198, 36, 50, 5], [473, 291, 36, 50, 5], [1488, -338, 38, 60, 0], [1640, -412, 58, 45, 0], [1420, -610, 48, 55, 3],
  [197, -150, 30, 50, 5], [299, -198, 14, 45, 0], [-28, -315, 283, 24, 2], [-120, -233, 280, 24, 0], [-46, -500, 280, 26, 1], [71, -481, 242, 28, 4],
  [93, -673, 245, 26, 2], [177, -699, 245, 24, 1], [325, -819, 245, 28, 4], [283, -885, 245, 28, 1], [393, -872, 245, 24, 2], [433, -876, 245, 22, 0],
  [161, -688, 240, 24, 5], [7, -948, 230, 28, 1], [236, 632, 226, 24, 0], [1003, 558, 223, 28, 1], [-132, -400, 280, 26, 4], [656, 170, 22, 40, 5],
];
/** The Flyer, mirrored as a wheel rather than a column: where it stands, and east and north along the wheel's plane, as buildings/landmarks/singapore_flyer.py builds it. */
const FLYER = { x: 1317, y: 202, e: 0.788, n: 0.616 };
/** Metres from (30000, 30000): west, south, east, north. */
const BOX = [-900, -1500, 2100, 1000] as const;
/** Where the reflections are worked out: the reservoir and the sea are both at 0 in the terrain. */
const HEIGHT = 0.6;
/** The 62 m grid lifts water towards its shores, by up to 12 m. So the sheet's depth is that of the same line of sight at this height, which still lets buildings in front hide it. */
const LIFT = 14;
/** Metres from the eye at which the reflections are gone. */
const FAR = 9000;
const n = (v: number) => v.toFixed(4);

const hue = (i: number) => `vec3f(${palette[i]!.map((v, k) => n(v + ([1, 0.7, 0.38][k]! - v) * 0.3)).join(', ')})`;

const CODE = DRAWN + /* wgsl */`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
` + LIGHT + /* wgsl */`
fn hash(p: vec2f) -> f32 { let q = fract(vec3f(p.xyx) * 0.1031); let r = q + dot(q, q.yzx + 33.33); return fract((r.x + r.y) * r.z); }
fn noise(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2f(1, 0)), u.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), u.x), u.y);
}
fn noise3(p: vec3f) -> f32 { let k = floor(p.z); let f = fract(p.z); return mix(noise(p.xy + k * 17.3), noise(p.xy + (k + 1.0) * 17.3), f * f * (3.0 - 2.0 * f)); }
const MIRRORED = array<vec4f, ${MIRRORED.length}>(${MIRRORED.map((m) => `vec4f(${m.slice(0, 4).map((v) => n(v)).join(', ')})`).join(', ')});
/** Reflections are a little warmer than their lights. */
const MIRROR_HUE = array<vec3f, ${MIRRORED.length}>(${MIRRORED.map((m) => hue(m[4])).join(', ')});
const MIRROR_HUE_FLYER = ${hue(3)};
/** The skyline in the water: each light a column towards the eye as wide as what it mirrors, brightest near its own shore, broken into level dashes by ripples. */
fn mirrored(p: vec2f, rel: vec3f) -> vec3f {
  let flat = length(rel.xy); let ahead = rel.xy / max(flat, 0.1); let steep = -rel.z / max(flat, 0.1); let across = vec2f(-ahead.y, ahead.x);
  // ripples are laid out by bearing and distance from the eye, so their crests lie level on the screen; px: metres of water in one pixel, along the view
  let px = length(rel) * 0.0006 / max(steep, 0.05);
  let small = 1.0 - smoothstep(0.7, 1.8, px); let big = 1.0 - smoothstep(3.0, 8.0, px);
  let n1 = noise3(vec3f(ahead * 45.0, flat * 0.4)); let n2 = noise3(vec3f(ahead * 22.0 + 50.0, flat * 0.11));
  let wob = (n2 - 0.5) * 0.015 * big + (n1 - 0.5) * 0.009 * small;
  // a source \`on\` metres ahead shows here what it has at a height of on * steep
  var sum = vec3f(0.0);
  for (var i = 0; i < ${MIRRORED.length}; i++) {
    let m = MIRRORED[i]; let to = m.xy - p; let on = dot(to, ahead); if (on <= 0.0) { continue; }
    let miss = abs(dot(to, across) / on + wob); let half = max(m.w / on, 0.006); let high = m.z / on;
    if (miss >= half * 1.7 || steep >= high * 1.8) { continue; }   // most sources miss most water, and the sheet lies over low land too
    sum += MIRROR_HUE[i] * (1.0 - smoothstep(half * 0.3, half * 1.7, miss)) * (1.0 - smoothstep(high * 0.8, high * 1.8, steep)) * (0.4 + 1.5 * exp(-on / 320.0));
  }
  // the Flyer: its rim 74 m about a hub 90 m up, narrowed as the wheel is turned from the eye, with its spokes' faint fill and its legs
  let to = vec2f(${n(FLYER.x)}, ${n(FLYER.y)}) - p; let on = dot(to, ahead);
  if (on > 0.0 && steep * on < 182.0 && abs(dot(to, across)) < 95.0 + 0.04 * on) {
    let turn = max(abs(dot(ahead, vec2f(${n(-FLYER.n)}, ${n(FLYER.e)}))), 0.2);
    // a thin shape, so it takes more to look like water than a column does: its outline shaken three times as much, its rim soft,
    let at = vec2f((dot(to, across) + 3.0 * wob * on) / turn, on * steep - 90.0); let r = length(at);
    let rim = 1.0 - smoothstep(2.0, 16.0, abs(r - 74.0));
    let legs = (1.0 - smoothstep(1.0, 12.0, abs(abs(at.x) + at.y * 0.12))) * step(at.y, 0.0) * step(-90.0, at.y);
    // cut into long level dashes, and fading from its foot by the shore to its top
    let dash = mix(1.0, 0.3 + 1.4 * smoothstep(0.38, 0.62, noise3(vec3f(ahead * 12.0, flat * 0.12))), big);
    let fade = mix(1.0, 0.35, clamp((at.y + 90.0) / 164.0, 0.0, 1.0));
    sum += MIRROR_HUE_FLYER * (max(rim, legs * 0.8) + 0.12 * (1.0 - smoothstep(66.0, 80.0, r))) * dash * fade * (0.4 + 1.5 * exp(-on / 320.0)) * 1.6;
  }
  let chop = mix(1.0, 0.25 + 1.5 * smoothstep(0.3, 0.7, n2), 0.8 * big) * mix(1.0, 0.35 + 1.3 * smoothstep(0.3, 0.7, n1), small);
  // close to the eye the ripples are large on the screen: a little less of them, and of the light
  let near = smoothstep(100.0, 400.0, length(rel));
  return sum * mix(1.0, chop, 0.6 + 0.4 * near) * (0.115 + 0.045 * near) * scene.night;
}
struct O { @builtin(position) pos: vec4f, @location(0) p: vec2f, @location(1) rel: vec3f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> O {
  var o: O; let c = vec2f(f32((0x1au >> i) & 1u), f32((0x34u >> i) & 1u));
  o.p = mix(vec2f(${n(BOX[0])}, ${n(BOX[1])}), vec2f(${n(BOX[2])}, ${n(BOX[3])}), c);
  o.rel = vec3f(o.p - view.camFrac.xy - (view.camFloor.xy - 30000.0), ${n(HEIGHT)} - view.camFrac.z);
  o.pos = view.vp * vec4f(o.rel, 1.0);
  // Depth is near / distance, the same number in every corner: that of the line of sight at LIFT. It stays under half the eye's height over the sheet, or the
  // corners' clipping would eat into the water below a low eye.
  let up = -o.rel.z; o.pos.z = up * min(o.pos.z / max(up - ${n(LIFT - HEIGHT)}, 0.001), 0.5);
  return o;
}
/**
 * The picture under it is already tone mapped. So the water's colour is worked out again here (flat water, the sea's tint: see water() in shaders.ts), and tone
 * mapped with and without the town's light: the difference is added, where the picture's alpha says water.
 */
@fragment fn fs(v: O) -> @location(0) vec4f {
  // 1 well inside the box, easing to 0 at its edges, so the water shows no line there; and gone far off
  let w = smoothstep(0.0, 350.0, min(min(v.p.x - ${n(BOX[0])}, ${n(BOX[2])} - v.p.x), min(v.p.y - ${n(BOX[1])}, ${n(BOX[3])} - v.p.y))) * (1.0 - smoothstep(${n(FAR * 2 / 3)}, ${n(FAR)}, length(v.rel)));
  if (w <= 0.0) { return vec4f(0.0); }
  let lights = mirrored(v.p, v.rel) * w; if (all(lights == vec3f(0.0))) { return vec4f(0.0); }
  let dir = normalize(v.rel); let f = min(0.03 + 0.97 * pow(1.0 - max(-dir.z, 0.0), 5.0), 0.75);
  let deep = vec3f(0.061, 0.207, 0.284) * (ambient(vec3f(0, 0, 1)) + scene.sunCol.rgb * max(scene.sun.z, 0.0) * 0.8);
  let water = mix(deep, sky(vec3f(dir.xy, abs(dir.z))), f);
  return vec4f(max(finish(water + lights * (1.0 - f), v.rel).rgb - finish(water, v.rel).rgb, vec3f(0.0)), 0.0);
}
`;

/** Light added by how far the alpha under it is from 1, leaving that alpha as it was. */
const ON_WATER: GPUBlendState = { color: { srcFactor: 'one-minus-dst-alpha', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } };

export class Reflections implements Layer {
  private pipes?: Record<Way, GPURenderPipeline[]>;
  private bind: GPUBindGroup;
  private show = false;

  constructor(r: Renderer, ready: () => void) {
    const layout = r.layerLayout([], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    this.bind = r.layerBind(layout, []);
    void r.layerPipes(r.device.createShaderModule({ code: CODE }), layout, ['vs'], false, 0, ON_WATER).then((p) => { this.pipes = p; ready(); }).catch(console.error);
  }
  prepare(cam: Camera, night: number) {
    const [ex, ey, ez] = cam.eye, [w, s, e, north] = BOX.map((v) => v + 30000) as [number, number, number, number];
    const corners = [[w, s], [e, s], [w, north], [e, north]].map(([x, y]) => [x! - ex, y! - ey, HEIGHT - ez]);
    this.show = night > 0 && ez > HEIGHT && Math.hypot(Math.max(w - ex, 0, ex - e), Math.max(s - ey, 0, ey - north), ez) < FAR
      && !cam.planes.some((p) => corners.every(([x, y, z]) => p[0]! * x! + p[1]! * y! + p[2]! * z! + p[3]! < 0));
  }
  draw(p: GPURenderPassEncoder, way: Way) {
    if (!this.pipes || !this.show) return;
    p.setBindGroup(0, this.bind); p.setPipeline(this.pipes[way][0]!); p.draw(6);
  }
}
