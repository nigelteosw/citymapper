import type { Renderer, Way } from '../engine/renderer.ts';
import type { Camera } from '../view/camera.ts';
import { SIMPLE } from '../engine/simple.ts';
import { BAG, BOTTOMS, HAIR, HAIRS, LEGS, PERSON, REACH, SIT, SKIN, TOPS, WALK } from './crowd.ts';

// --- the figure. Metres, for someone 1.7 m tall who stands with x forward, y left and z up. Each corner says which part of the body it belongs to, by which the
// shader bends it, and what it is made of, by which it is coloured. Hair, clothes and bags that this person does not have fold away to nothing.
const BODY = 0, HEAD = 1, THIGH_L = 2, SHIN_L = 3, THIGH_R = 4, SHIN_R = 5, ARM_L = 6, FORE_L = 7, ARM_R = 8, FORE_R = 9, FLAT = 10, HELD = 11;
const IN_SKIN = 0, IN_HAIR = 1, IN_TOP = 2, IN_BOTTOM = 3, IN_SHOE = 4, IN_BAG = 5, IN_SHADE = 6, IN_SHIN = 7, IN_PHONE = 8, IN_SHADOW = 9;
/** Worn by: everyone, or those with this hair, these legs, this bag, or an umbrella or phone in hand. */
const ALL = 0, HAIR1 = 1, SKIRT = 9, KURUNG = 10, PACK = 11, TOTE = 12, BROLLY = 13, PHONE = 14, CAPPED = 15;
const HIP = .9, KNEE = .49, SHOULDER = 1.4, ELBOW = 1.13;
type P3 = [number, number, number];
class Figure {
  v: number[] = [];
  private put(p: P3, n: P3, part: number, made: number, worn: number) { const b = (k: number) => Math.round(n[k]! * 127) & 255; this.v.push(...p, new Float32Array(Uint32Array.of((b(0) | b(1) << 8 | b(2) << 16) >>> 0).buffer)[0]!, part, made, worn, 0); }
  tri(a: P3, b: P3, c: P3, part: number, made: number, worn = ALL) { const u = [0, 1, 2].map((k) => b[k]! - a[k]!) as P3, w = [0, 1, 2].map((k) => c[k]! - a[k]!) as P3, n: P3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l < 1e-9) return; for (const p of [a, b, c]) this.put(p, n.map((q) => q / l) as P3, part, made, worn); }
  /** A tube through rings from the bottom up, each a height, a middle (forward) and half its depth and width; `n` corners round, open or closed at the ends. */
  tube(rings: [z: number, x: number, deep: number, wide: number][], n: number, y: number, part: number, made: number, worn = ALL, caps = 3) {
    const at = ([z, x, d, w]: [number, number, number, number], i: number): P3 => { const a = (i + .5) / n * 2 * Math.PI; return [x + Math.cos(a) * d, y + Math.sin(a) * w, z]; };
    for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = at(rings[r]!, i), b = at(rings[r]!, i + 1), c = at(rings[r + 1]!, i + 1), d = at(rings[r + 1]!, i); this.tri(a, b, c, part, made, worn); this.tri(a, c, d, part, made, worn); }
    const lid = (q: [number, number, number, number], up: boolean) => { for (let i = 1; i + 1 < n; i++) { const a = at(q, 0), b = at(q, i), c = at(q, i + 1); if (up) this.tri(a, b, c, part, made, worn); else this.tri(a, c, b, part, made, worn); } }; if (caps & 1) lid(rings[0]!, false); if (caps & 2) lid(rings.at(-1)!, true);
  }
  box(lo: P3, hi: P3, part: number, made: number, worn = ALL) {
    const c = (i: number): P3 => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]; for (const [a, b, d, e] of [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]] as const) { this.tri(c(a), c(b), c(d), part, made, worn); this.tri(c(a), c(d), c(e), part, made, worn); }
  }
  shadow() { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) this.v.push(u, v, 0, 0, FLAT, IN_SHADOW, ALL, 0); }
}
/** Someone a few pixels tall: a dozen corners for each part that moves. */
function speck(): Float32Array<ArrayBuffer> {
  const f = new Figure(); f.shadow(); f.tube([[HIP - .04, 0, .11, .17], [1.46, 0, .09, .17]], 3, 0, BODY, IN_TOP, ALL, 2); f.tube([[1.47, .01, .09, .08], [1.72, 0, .07, .06]], 3, 0, HEAD, IN_SKIN, ALL, 2); f.tube([[1.6, -.03, .1, .1], [1.75, -.01, .06, .06]], 3, 0, HEAD, IN_HAIR, ALL, 2);
  for (const [s, thigh, shin, arm] of [[1, THIGH_L, SHIN_L, ARM_L], [-1, THIGH_R, SHIN_R, ARM_R]] as const) { f.tube([[KNEE, 0, .07, .07], [HIP + .02, 0, .09, .08]], 3, s * .085, thigh, IN_BOTTOM, ALL, 0); f.tube([[0, 0, .05, .05], [KNEE + .02, 0, .06, .06]], 3, s * .085, shin, IN_SHIN, ALL, 0); f.tube([[.85, 0, .035, .035], [SHOULDER + .03, 0, .055, .05]], 3, s * .205, arm, IN_TOP, ALL, 0); }
  f.tube([[.45, 0, .16, .19], [1, 0, .11, .16]], 4, 0, BODY, IN_BOTTOM, SKIRT, 0); f.tube([[.1, 0, .17, .2], [1, 0, .11, .16]], 4, 0, BODY, IN_BOTTOM, KURUNG, 0); f.box([-.27, -.14, 1.02], [-.1, .14, 1.44], BODY, IN_BAG, PACK);
  for (let i = 0; i < 5; i++) { const p = (j: number): P3 => [.1 + Math.cos(j / 5 * 2 * Math.PI) * .54, -.1 + Math.sin(j / 5 * 2 * Math.PI) * .54, 1.95]; f.tri(p(i), p(i + 1), [.1, -.1, 2.14], BODY, IN_SHADE, BROLLY); } return Float32Array.from(f.v);
}
function figure(near: boolean): Float32Array<ArrayBuffer> {
  const f = new Figure(), n = near ? 7 : 4, m = near ? 6 : 3; f.shadow();
  f.tube(near ? [[HIP - .04, 0, .1, .155], [1.02, .005, .1, .15], [1.27, .012, .115, .185], [SHOULDER + .02, 0, .09, .19], [1.475, -.005, .05, .075]] : [[HIP - .04, 0, .1, .16], [1.3, .01, .11, .19], [1.46, 0, .07, .13]], n, 0, BODY, IN_TOP);
  if (near) f.tube([[1.45, -.005, .05, .05], [1.55, .01, .048, .048]], 5, 0, HEAD, IN_SKIN, ALL, 0);
  f.tube(near ? [[1.5, .022, .05, .045], [1.56, .02, .088, .07], [1.63, .014, .097, .077], [1.695, .004, .076, .062], [1.72, 0, .03, .025]] : [[1.5, .02, .07, .06], [1.61, .014, .097, .08], [1.71, 0, .06, .05]], near ? 7 : 4, 0, HEAD, IN_SKIN);
  // hair: over the head and down behind, further for long hair; a bun; a headscarf that falls over the shoulders; a cap with its peak
  const crown = (low: number, worn: number) => f.tube(near ? [[low, -.03, .085, .083], [1.63, -.016, .1, .09], [1.7, -.012, .087, .076], [1.745, -.01, .035, .03]] : [[low, -.03, .09, .085], [1.65, -.016, .1, .092], [1.74, -.01, .05, .045]], near ? 7 : 4, 0, HEAD, IN_HAIR, worn);
  crown(1.585, HAIR1 + HAIR.short); crown(1.585, HAIR1 + HAIR.bun); f.tube([[1.36, -.075, .04, .085], [1.5, -.065, .055, .095], [1.62, -.03, .09, .092], [1.7, -.014, .088, .076], [1.745, -.01, .035, .03]], n, 0, HEAD, IN_HAIR, HAIR1 + HAIR.long); f.tube([[1.63, -.125, .035, .04], [1.675, -.13, .045, .05], [1.72, -.12, .03, .035]], near ? 6 : 4, 0, HEAD, IN_HAIR, HAIR1 + HAIR.bun);
  f.tube([[1.27, .02, .135, .2], [1.43, .005, .115, .15], [1.54, -.02, .092, .088], [1.64, -.02, .1, .092], [1.71, -.012, .085, .075], [1.75, -.01, .03, .03]], n, 0, HEAD, IN_HAIR, HAIR1 + HAIR.tudung);
  crown(1.6, CAPPED); f.tube([[1.655, .0, .104, .092], [1.72, -.005, .09, .08], [1.76, -.008, .04, .035]], n, 0, HEAD, IN_BAG, CAPPED); f.box([.07, -.065, 1.655], [.185, .065, 1.67], HEAD, IN_BAG, CAPPED);
  for (const [s, thigh, shin, arm, fore] of [[1, THIGH_L, SHIN_L, ARM_L, FORE_L], [-1, THIGH_R, SHIN_R, ARM_R, FORE_R]] as const) {
    f.tube([[KNEE, .005, .06, .06], [.7, 0, .075, .074], [HIP + .02, 0, .088, .082]], m, s * .085, thigh, IN_BOTTOM, ALL, near ? 1 : 0); f.tube([[.07, -.012, .042, .04], [.3, -.012, .055, .052], [KNEE + .02, .004, .058, .056]], m, s * .085, shin, IN_SHIN, ALL, 0); f.box([-.075, s * .085 - .045, 0], [.165, s * .085 + .045, .075], shin, IN_SHOE);
    f.tube([[ELBOW, 0, .04, .04], [1.27, 0, .052, .05], [SHOULDER + .035, 0, .062, .058]], m, s * .205, arm, IN_TOP, ALL, near ? 3 : 0); f.tube([[.86, .005, .028, .03], [1, .005, .032, .033], [ELBOW + .02, 0, .038, .038]], m, s * .205, fore, IN_SKIN); if (near) f.box([-.03, s * .205 - .02, .775], [.045, s * .205 + .02, .87], fore, IN_SKIN);
  }
  f.tube([[.53, 0, .17, .2], [.8, 0, .13, .175], [1, 0, .105, .155]], n, 0, BODY, IN_BOTTOM, SKIRT, 0); f.tube([[.1, 0, .17, .2], [.6, 0, .145, .185], [1, 0, .11, .16]], n, 0, BODY, IN_BOTTOM, KURUNG, 0); f.tube([[.74, 0, .15, .19], [1, 0, .125, .17], [1.3, .01, .125, .195]], n, 0, BODY, IN_TOP, KURUNG, 0);      // a baju kurung's skirt and its long blouse
  f.box([-.27, -.14, 1.02], [-.1, .14, 1.44], BODY, IN_BAG, PACK); if (near) f.box([-.31, -.1, 1.04], [-.27, .1, 1.24], BODY, IN_BAG, PACK); f.box([-.13, .26, .74], [.13, .32, 1.02], BODY, IN_BAG, TOTE); if (near) f.box([-.012, .23, 1.02], [.012, .25, 1.42], BODY, IN_BAG, TOTE);
  f.box([.0, -.02, .0], [.012, .02, .13], HELD, IN_PHONE, PHONE);
  // the umbrella, over the head: a stick and eight panels
  f.box([.2, -.205, 1.25], [.216, -.19, 2.12], BODY, IN_SHOE, BROLLY); for (let i = 0, k = near ? 8 : 6; i < k; i++) { const p = (j: number, r: number, z: number): P3 => [.1 + Math.cos(j / k * 2 * Math.PI) * r, -.1 + Math.sin(j / k * 2 * Math.PI) * r, z], a = p(i, .56, 1.93), b = p(i + 1, .56, 1.93), c = p(i, .3, 2.08), d = p(i + 1, .3, 2.08), t = p(0, 0, 2.14); f.tri(a, b, d, BODY, IN_SHADE, BROLLY); f.tri(a, d, c, BODY, IN_SHADE, BROLLY); f.tri(c, d, t, BODY, IN_SHADE, BROLLY); }
  return Float32Array.from(f.v);
}

const list = (v: readonly number[]) => v.map((c) => `${c}u`).join();
/** `own` is for people of a station: lit as it is, and seen down its stairwells. */
const SHADER = (near: number, far: number, own: boolean) => SIMPLE + /* wgsl */`
struct Move { at: f32, range: f32, pad: vec2f }
@group(0) @binding(4) var<storage, read> crowd: array<u32>;
@group(0) @binding(5) var<storage, read> figure: array<vec4f>;
@group(0) @binding(6) var<uniform> tick: Move;${own ? `
@group(0) @binding(7) var<uniform> cuts: array<vec4f, ${1 + 2 * CUTS}>;` : ''}
const SKIN = array<u32, ${SKIN.length}>(${list(SKIN)}); const HAIRS = array<u32, ${HAIRS.length}>(${list(HAIRS)}); const TOPS = array<u32, ${TOPS.length}>(${list(TOPS)}); const BOTTOMS = array<u32, ${BOTTOMS.length}>(${list(BOTTOMS)});
const BAGS = array<u32, 6>(0x2a2d33u, 0x7b3b34u, 0x3a5a7cu, 0xb98f4fu, 0x4f6a53u, 0xd9d4c8u); const BROLLIES = array<u32, 6>(0x23262bu, 0x2f5f93u, 0xb2453bu, 0xe0b23cu, 0x3f7f6fu, 0x8a6fa8u);
fn num(k: u32) -> f32 { return bitcast<f32>(crowd[k]); }
/** Turn (x, z) about a joint, forward for positive angles. */
fn bend(p: vec3f, joint: vec2f, a: f32) -> vec3f { let q = p.xz - joint; let c = cos(a); let s = sin(a); return vec3f(joint.x + q.x * c - q.y * s, p.y, joint.y + q.x * s + q.y * c); }
fn tilt(n: vec3f, a: f32) -> vec3f { let c = cos(a); let s = sin(a); return vec3f(n.x * c - n.z * s, n.y, n.x * s + n.z * c); }
${own ? STATION : ''}
fn person(vi: u32, ii: u32, first: u32${own ? ', indoors: bool' : ''}) -> O {
  let w = ii * ${PERSON}u; let look = crowd[w + 10u]; let how = crowd[w + 11u]; let m = figure[(first + vi) * 2u]; let kind = figure[(first + vi) * 2u + 1u]; let worn = u32(kind.z);
  let hair = look & 7u; let legs = (look >> 3u) & 3u; let bag = (look >> 15u) & 3u; let pose = how & 3u; let brolly = (how & 16u) != 0u && ((look >> 23u) & 1u) == 1u && pose != ${SIT}u; let phone = ((look >> 22u) & 1u) == 1u && pose != ${WALK}u && !brolly;
  if (worn != 0u) {
    var has = false;
    if (worn < ${SKIRT}u) { has = worn - ${HAIR1}u == hair; } else if (worn == ${SKIRT}u) { has = legs == ${LEGS.skirt}u; } else if (worn == ${KURUNG}u) { has = legs == ${LEGS.long}u; } else if (worn == ${PACK}u) { has = bag == ${BAG.backpack}u && pose != ${SIT}u; } else if (worn == ${TOTE}u) { has = bag == ${BAG.tote}u && pose != ${SIT}u; }
    else if (worn == ${BROLLY}u) { has = brolly; } else if (worn == ${PHONE}u) { has = phone; } else { has = hair == ${HAIR.cap}u; }
    if (!has) { return none(); }
  }
  let a = vec3f(num(w), num(w + 1u), num(w + 2u)); let b = vec3f(num(w + 5u), num(w + 6u), num(w + 7u)); let foot = mix(a, b, tick.at) - vec3f(view.camFloor.xy, 0.0) - view.camFrac.xyz; let d = length(foot);
  var size = 1.0 - smoothstep(0.86, 1.0, d / tick.range); let state = (how >> 2u) & 3u; if (state == 1u) { size *= tick.at; } if (state == 2u) { size *= 1.0 - tick.at; } if (size <= 0.0 || d < 0.75) { return none(); }
  let tall = 0.9 + f32((look >> 17u) & 7u) * 0.028; let turn = num(w + 3u) + (num(w + 8u) - num(w + 3u)) * tick.at; let f = vec2f(cos(turn), sin(turn)); let part = u32(kind.x); let made = u32(kind.y);
  var o: O; o.soft = 0.0; o.uv = vec2f(0.0); let lit = sunlight(foot + vec3f(0.0, 0.0, 1.2), vec3f(0, 0, 1)) / max(scene.sun.z, 0.02);
  if (made == ${IN_SHADOW}u) {
${own ? `    if (indoors) { o.pos = onRoad(foot + vec3f(m.xy * 0.34 * size, 0.015)); o.uv = m.xy; o.col = vec4f(0.0, 0.0, 0.0, 0.42); return o; }
` : ''}    let s = scene.sun.xy / max(scene.sun.z, 0.3); let reach = min(length(s), 2.2) * lit; let away = select(vec2f(1.0, 0.0), -normalize(s + vec2f(1e-4, 0.0)), reach > 0.05); let e = m.xy * vec2f(0.3 + reach * 0.8, 0.3); let mid = away * reach * 0.75;
    o.pos = onRoad(foot + vec3f((mid + away * e.x + vec2f(-away.y, away.x) * e.y) * size, 0.02));${own ? ' o.pos.z = through(foot, o.pos);' : ''} o.uv = m.xy; o.col = vec4f(0.0, 0.0, 0.0, mix(0.35, 0.75, lit) * (1.0 - 0.6 * scene.night)); return o;
  }
  let go = num(w + 4u) + (num(w + 9u) - num(w + 4u)) * tick.at; var p = m.xyz; var n = unpack4x8snorm(bitcast<u32>(m.w)).xyz; let walks = pose == ${WALK}u && num(w + 9u) - num(w + 4u) > 0.02;
  var hip = vec2f(0.0); var knee = vec2f(0.0); var arm = vec2f(0.05, 0.05); var elbow = vec2f(0.12, 0.12);
  if (walks) { let s = sin(go); let c = cos(go); hip = vec2f(s, -s) * 0.44 + 0.04; knee = vec2f(max(c, 0.0), max(-c, 0.0)) * 0.95 + 0.06; arm = vec2f(-s, s) * 0.36; elbow = vec2f(0.32); if (legs == ${LEGS.long}u) { hip *= 0.6; knee *= 0.6; } }
  if (pose == ${SIT}u) { hip = vec2f(1.5); knee = vec2f(1.5); arm = vec2f(0.42); elbow = vec2f(0.75); }
  if (phone) { arm.y = 0.35; elbow.y = 1.75; } if (brolly) { arm.y = 0.3; elbow.y = 1.9; }
  let left = part == ${THIGH_L}u || part == ${SHIN_L}u || part == ${ARM_L}u || part == ${FORE_L}u;
  if (part == ${THIGH_L}u || part == ${THIGH_R}u || part == ${SHIN_L}u || part == ${SHIN_R}u) {
    let h = select(hip.y, hip.x, left); let k = select(knee.y, knee.x, left); if (part == ${SHIN_L}u || part == ${SHIN_R}u) { p = bend(p, vec2f(0.0, ${KNEE}), -k); n = tilt(n, -k); } p = bend(p, vec2f(0.0, ${HIP}), h); n = tilt(n, h);
  } else if (part >= ${ARM_L}u && part <= ${FORE_R}u) {
    let h = select(arm.y, arm.x, left); let k = select(elbow.y, elbow.x, left); if (part == ${FORE_L}u || part == ${FORE_R}u) { p = bend(p, vec2f(0.0, ${ELBOW}), k); n = tilt(n, k); } p = bend(p, vec2f(0.0, ${SHOULDER}), h); n = tilt(n, h);
  } else if (part == ${HELD}u) { p = bend(p + vec3f(0.03, -0.205, 0.74), vec2f(0.0, ${ELBOW}), elbow.y); p = bend(p, vec2f(0.0, ${SHOULDER}), arm.y); }
  if (part == ${HEAD}u && phone) { p = bend(p, vec2f(0.0, 1.5), -0.35); }
  if (made == ${IN_BOTTOM}u && worn != 0u) { if (pose == ${SIT}u) { let k = clamp((${HIP} - p.z) / 0.4, 0.0, 1.0); p = vec3f(p.x * 0.6 + k * 0.42, p.y, ${HIP} - k * 0.02 + p.x * 0.45); } else if (walks) { p.x += sin(go * 2.0) * 0.02 * (1.0 - p.z); } }
  if (pose == ${SIT}u) { p.z -= 0.36; p.x -= 0.1; } else if (walks) { p.z += 0.018 * cos(go * 2.0) - 0.02; }
  p *= tall * size; let rel = foot + vec3f(f * p.x + vec2f(-f.y, f.x) * p.y, p.z); let nn = vec3f(f * n.x + vec2f(-f.y, f.x) * n.y, n.z);
  let top = hex(TOPS[(look >> 5u) & 15u]); let trousers = hex(BOTTOMS[(look >> 9u) & 7u]); let skin = hex(SKIN[(look >> 12u) & 7u]); var c = top;
  switch made {
    case ${IN_SKIN}u: { c = skin; } case ${IN_HAIR}u: { c = hex(HAIRS[(look >> 20u) & 3u]); if (hair == ${HAIR.tudung}u) { c = mix(hex(BOTTOMS[(look >> 9u) & 7u]), top, 0.45) + 0.03; } }
    case ${IN_BOTTOM}u: { c = trousers; if (worn == 0u && legs >= ${LEGS.skirt}u) { c = select(skin, trousers, legs == ${LEGS.long}u); } }
    case ${IN_SHIN}u: { c = select(skin, trousers, legs == ${LEGS.trousers}u || legs == ${LEGS.long}u); } case ${IN_SHOE}u: { c = select(hex(0x2a2826u), hex(0xd8d5cdu), (look & 32u) != 0u); }
    case ${IN_BAG}u: { c = hex(BAGS[(look >> 5u) % 6u]); if (((look >> 5u) & 15u) == 14u) { c = top * 0.85; } } case ${IN_SHADE}u: { c = hex(BROLLIES[(look >> 6u) % 6u]); } case ${IN_PHONE}u: { c = hex(0x15171au) + vec3f(0.35, 0.45, 0.6) * scene.night; } default: {}
  }
  if (made == ${IN_TOP}u && (part == ${ARM_L}u || part == ${ARM_R}u) && m.z < 1.2 && legs != ${LEGS.long}u) { c = skin; }      // short sleeves
  if (made == ${IN_SKIN}u && (part == ${FORE_L}u || part == ${FORE_R}u) && legs == ${LEGS.long}u && m.z > 0.9) { c = top; }
  let away = dot(nn, rel) > 0.0 && made == ${IN_SHADE}u; o.pos = view.vp * vec4f(rel, 1.0); o.pos.z *= 1.0005;
${own ? `  if (indoors) { o.col = vec4f(show(c * (0.82 + 0.3 * nn.z + 0.07 * nn.x)), 1.0); return o; }
  o.pos.z = through(rel, o.pos);
  c += c * vec3f(1.0, 0.96, 0.88) * 0.3 * scene.night;
` : ''}  o.col = finish(c * (ambient(select(nn, -nn, away)) + scene.sunCol.rgb * max(dot(select(nn, -nn, away), scene.sun.xyz), 0.0) * lit * select(1.0, 0.35, brolly && made != ${IN_SHADE}u)), foot); return o;
}
${own ? ['', 'Room'].map((w) => ([['Near', 0], ['Far', near], ['Speck', near + far]] as const).map(([name, at]) => `@vertex fn vs${w}${name}(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O { return person(vi, ii, ${at}u, ${w ? 'true' : 'false'}); }`).join('\n')).join('\n')
    : ([['Near', 0], ['Far', near], ['Speck', near + far]] as const).map(([name, at]) => `@vertex fn vs${name}(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O { return person(vi, ii, ${at}u); }`).join('\n')}
`;

/** Openings in the street that people may be seen down. */
export const CUTS = 24;
const STATION = /* wgsl */`
fn show(c: vec3f) -> vec3f { let x = c * 0.92; return pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)); }
/** Depth of a corner under the street, seen through a stairwell: as the station itself does it (src/rail/station/room.ts). */
fn through(rel: vec3f, pos: vec4f) -> f32 {
  let at = vec3f(view.camFloor.xy, 0.0) + view.camFrac.xyz; let z = at.z + rel.z;
  for (var i = 0u; i < u32(cuts[0].x); i++) {
    let a = cuts[2u * i + 1u]; let b = cuts[2u * i + 2u]; if (z > a.z - 0.02 || at.z < a.z) { continue; }
    let q = rel * ((a.z - at.z) / rel.z); let d = at.xy + q.xy - a.xy; if (abs(d.x * b.z + d.y * b.w) > b.x || abs(-d.x * b.w + d.y * b.z) > b.y) { continue; }
    let c = view.vp * vec4f(q, 1.0); let top = c.z / c.w; return top * (1.001 + 0.00101 * clamp(pos.z / pos.w / top, 0.0, 1.0)) * pos.w;
  }
  return pos.z;
}`;

/** How near (m) people get the finest figure, and the plainer one that still has a face, hands and hair of its own. */
export const CLOSE = 32, MIDDLE = 110;

/** How far off (m) people are still drawn, for a lens: they are left out once they are smaller than two and a half pixels. */
export const sight = (cam: Camera) => Math.min(REACH, 1.7 * cam.h * Math.min(devicePixelRatio, 2) / (2 * Math.tan(cam.fov / 2)) / 2.6);

/** Draws people from what a simulation writes: PERSON numbers each, farthest first in three bands. `own` for the people of a station. */
export class Figures {
  count = 0; /** Triangles in each figure, the finest first. */ readonly triangles: number[]; readonly data: Float32Array<ArrayBuffer>;
  private r: Renderer; private bind: GPUBindGroup; private who: GPUBuffer; private move: GPUBuffer; private shapes: GPUBuffer; private cuts?: GPUBuffer; private verts: number[];
  private pipes?: Record<Way, GPURenderPipeline[]>; private mends?: GPURenderPipeline[]; /** Figure, how many, and the first of them. */ private runs: [figure: number, n: number, from: number][] = [];
  constructor(r: Renderer, most: number, own: boolean, wake: () => void) {
    this.r = r; const { device } = r, U = GPUBufferUsage, figures = [figure(true), figure(false), speck()]; this.verts = figures.map((f) => f.length / 8); this.triangles = this.verts.map((v) => v / 3); this.data = new Float32Array(most * PERSON);
    this.who = device.createBuffer({ label: 'people', size: this.data.byteLength, usage: U.STORAGE | U.COPY_DST }); this.move = device.createBuffer({ size: 16, usage: U.UNIFORM | U.COPY_DST });
    const shapes = this.shapes = device.createBuffer({ label: 'figures', size: figures.reduce((a, f) => a + f.byteLength, 0), usage: U.STORAGE | U.COPY_DST }); let at = 0; for (const f of figures) { device.queue.writeBuffer(shapes, at, f); at += f.byteLength; }
    if (own) this.cuts = device.createBuffer({ size: 16 * (1 + 2 * CUTS), usage: U.UNIFORM | U.COPY_DST });
    const layout = r.layerLayout([{ type: 'read-only-storage' }, { type: 'read-only-storage' }, { type: 'uniform' }, ...(own ? [{ type: 'uniform' as const }] : [])]), entries = ['vsNear', 'vsFar', 'vsSpeck']; this.bind = r.layerBind(layout, [this.who, shapes, this.move, ...(this.cuts ? [this.cuts] : [])]); const module = device.createShaderModule({ code: SHADER(this.verts[0]!, this.verts[1]!, own) });
    void Promise.all([r.layerPipes(module, layout, own ? [...entries, 'vsRoomNear', 'vsRoomFar', 'vsRoomSpeck'] : entries, false), Promise.all(entries.map((e) => r.mendPipe(module, layout, e, false)))]).then(([p, m]) => { this.pipes = p; this.mends = m; wake(); }).catch(console.error);
  }
  get ready() { return this.count > 0 && !!this.pipes; }
  /** Takes up what was written into `data`: how many, how many of them in the nearer two bands, and in the nearest. */
  load(n: number, mid: number, near: number) {
    this.count = n; this.runs = ([[2, n - mid, 0], [1, mid - near, n - mid], [0, near, n - near]] as [number, number, number][]).filter((q) => q[1]); if (n) this.r.device.queue.writeBuffer(this.who, 0, this.data, 0, n * PERSON);
  }
  /** How far into the step the picture is, 0 to 1, and how far off people can be told from nothing (m). */
  tick(at: number, range: number) { if (this.count) this.r.device.queue.writeBuffer(this.move, 0, Float32Array.of(Math.min(1, Math.max(0, at)), range, 0, 0)); }
  /** Eight numbers for each opening, as the station's own uniform has them. */
  open(cuts: Float32Array) { const n = Math.min(CUTS, cuts.length >> 3), d = new Float32Array(4 * (1 + 2 * CUTS)); d[0] = n; d.set(cuts.subarray(0, n * 8), 4); if (this.cuts) this.r.device.queue.writeBuffer(this.cuts, 0, d); }
  draw(p: GPURenderPassEncoder, way: Way, room = false) { if (!this.count || !this.pipes) return; const pipes = this.pipes[way === 'over' ? 'smooth' : way]; p.setBindGroup(0, this.bind); for (const [f, n, from] of this.runs) { p.setPipeline(pipes[room ? f + 3 : f]!); p.draw(this.verts[f]!, n, 0, from); } }
  mend(p: GPURenderPassEncoder) { if (!this.count || !this.mends) return; p.setBindGroup(0, this.bind); for (const [f, n, from] of this.runs) { this.r.mend(p, this.mends[f]!); p.draw(this.verts[f]!, n, 0, from); } }
  destroy() { this.count = 0; this.runs = []; void this.r.device.queue.onSubmittedWorkDone().then(() => { for (const b of [this.who, this.move, this.shapes, this.cuts]) b?.destroy(); }); }
}
