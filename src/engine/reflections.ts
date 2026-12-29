import { DRAWN, LIGHT } from './shaders.ts';
import type { Camera } from '../view/camera.ts';
import type { Layer, Renderer, Way } from './renderer.ts';

/**
 * The skyline by Marina Bay mirrored in the water after dark: one flat sheet at the water's height over the bay, drawn over the finished ground, so that the
 * ground's own shader pays nothing for it. Land, bridges and buildings stand above the sheet and hide it. The Singapore River above the bay lies higher in the
 * terrain (3 to 8 m), so the sheet passes under it and it shows no reflections.
 */
const palette = [[1.0, .82, .55], [.62, .78, 1.0], [.95, .95, 1.0], [.55, .35, 1.0], [.3, .85, .8], [1.0, .62, .25], [.95, .35, .7]] as const;
/** What the water mirrors: metres east and north of (30000, 30000), height, half width, palette entry. */
const MIRRORED: [number, number, number, number, number][] = [
  [990, -543, 200, 38, 0], [1046, -442, 200, 38, 0], [1078, -344, 200, 34, 0], [886, -168, 60, 42, 6], [853, -394, 28, 150, 2],
  [1317, 202, 165, 60, 3], [433, 198, 36, 50, 5], [473, 291, 36, 50, 5], [1488, -338, 38, 60, 0], [1640, -412, 58, 45, 0], [1420, -610, 48, 55, 3],
  [197, -150, 30, 50, 5], [299, -198, 14, 45, 0], [-28, -315, 283, 24, 2], [-120, -233, 280, 24, 0], [-46, -500, 280, 26, 1], [71, -481, 242, 28, 4],
  [93, -673, 245, 26, 2], [177, -699, 245, 24, 1], [325, -819, 245, 28, 4], [283, -885, 245, 28, 1], [393, -872, 245, 24, 2], [433, -876, 245, 22, 0],
  [161, -688, 240, 24, 5], [7, -948, 230, 28, 1], [236, 632, 226, 24, 0], [1003, 558, 223, 28, 1], [-132, -400, 280, 26, 4], [656, 170, 22, 40, 5],
];
/** Metres from (30000, 30000): west, south, east, north. */
const BOX = [-900, -1500, 2100, 1000] as const;
/** The reservoir and the sea are both at 0 in the terrain. The sheet is a little higher, to cover water that the 62 m grid lifts towards its shores. */
const HEIGHT = 0.6;
/** Metres from the eye at which the reflections are gone. */
const FAR = 9000;
const n = (v: number) => v.toFixed(4);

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
const MIRROR_HUE = array<vec3f, ${MIRRORED.length}>(${MIRRORED.map((m) => `vec3f(${palette[m[4]]!.map((v, k) => n(v + ([1, 0.7, 0.38][k]! - v) * 0.3)).join(', ')})`).join(', ')});
/** The skyline in the water: each light a narrow streak towards the eye, brightest near its own shore, broken into level dashes by ripples. */
fn mirrored(p: vec2f, rel: vec3f) -> vec3f {
  let flat = length(rel.xy); let ahead = rel.xy / max(flat, 0.1); let steep = -rel.z / max(flat, 0.1); let across = vec2f(-ahead.y, ahead.x);
  // ripples are laid out by bearing and distance from the eye, so their crests lie level on the screen; px: metres of water in one pixel, along the view
  let px = length(rel) * 0.0006 / max(steep, 0.05);
  let small = 1.0 - smoothstep(0.7, 1.8, px); let big = 1.0 - smoothstep(3.0, 8.0, px);
  let n1 = noise3(vec3f(ahead * 45.0, flat * 0.4)); let n2 = noise3(vec3f(ahead * 22.0 + 50.0, flat * 0.11));
  let wob = (n2 - 0.5) * 0.022 * big + (n1 - 0.5) * 0.012 * small;
  var sum = vec3f(0.0);
  for (var i = 0; i < ${MIRRORED.length}; i++) {
    let m = MIRRORED[i]; let to = m.xy - p; let on = dot(to, ahead); if (on <= 0.0) { continue; }
    let miss = abs(dot(to, across) / on + wob); let wide = 0.6 * m.w / on + 0.007; let high = m.z / on;
    sum += MIRROR_HUE[i] * exp(-miss * miss / (wide * wide)) * (1.0 - smoothstep(high * 0.6, high * 2.8, steep)) * (0.4 + 1.5 * exp(-on / 320.0));
  }
  let chop = mix(1.0, 0.25 + 1.5 * smoothstep(0.3, 0.7, n2), 0.8 * big) * mix(1.0, 0.35 + 1.3 * smoothstep(0.3, 0.7, n1), small);
  return sum * chop * 0.17 * scene.night;
}
struct O { @builtin(position) pos: vec4f, @location(0) p: vec2f, @location(1) rel: vec3f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> O {
  var o: O; let c = vec2f(f32((0x1au >> i) & 1u), f32((0x34u >> i) & 1u));
  o.p = mix(vec2f(${n(BOX[0])}, ${n(BOX[1])}), vec2f(${n(BOX[2])}, ${n(BOX[3])}), c);
  o.rel = vec3f(o.p - view.camFrac.xy - (view.camFloor.xy - 30000.0), ${n(HEIGHT)} - view.camFrac.z);
  o.pos = view.vp * vec4f(o.rel, 1.0); o.pos.z *= 1.0009;   // towards the eye, to win against the water, which is itself drawn a hair nearer
  return o;
}
/**
 * The picture under it is already tone mapped. So the water's colour is worked out again here (flat water, the sea's tint: see water() in shaders.ts), and tone
 * mapped with and without the town's light: the result is that picture dimmed (by alpha) with the difference added.
 */
@fragment fn fs(v: O) -> @location(0) vec4f {
  // 1 well inside the box, easing to 0 at its edges, so the water shows no line there; and gone far off
  let w = smoothstep(0.0, 350.0, min(min(v.p.x - ${n(BOX[0])}, ${n(BOX[2])} - v.p.x), min(v.p.y - ${n(BOX[1])}, ${n(BOX[3])} - v.p.y))) * (1.0 - smoothstep(${n(FAR * 2 / 3)}, ${n(FAR)}, length(v.rel)));
  if (w <= 0.0) { return vec4f(0.0); }
  let dir = normalize(v.rel); let f = min(0.03 + 0.97 * pow(1.0 - max(-dir.z, 0.0), 5.0), 0.75);
  let deep = vec3f(0.061, 0.207, 0.284) * (ambient(vec3f(0, 0, 1)) + scene.sunCol.rgb * max(scene.sun.z, 0.0) * 0.8);
  let water = mix(deep, sky(vec3f(dir.xy, abs(dir.z))), f); let dark = water * (1.0 - 0.4 * w * scene.night);
  let was = finish(water, v.rel).rgb; let dim = dot(finish(dark, v.rel).rgb, vec3f(1.0)) / max(dot(was, vec3f(1.0)), 1e-4);
  return vec4f(finish(dark + mirrored(v.p, v.rel) * w * (1.0 - f), v.rel).rgb - was * dim, 1.0 - dim);
}
`;

export class Reflections implements Layer {
  private pipes?: Record<Way, GPURenderPipeline[]>;
  private bind: GPUBindGroup;
  private show = false;

  constructor(r: Renderer, ready: () => void) {
    const layout = r.layerLayout([], GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT);
    this.bind = r.layerBind(layout, []);
    void r.layerPipes(r.device.createShaderModule({ code: CODE }), layout, ['vs'], false, 0).then((p) => { this.pipes = p; ready(); }).catch(console.error);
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
