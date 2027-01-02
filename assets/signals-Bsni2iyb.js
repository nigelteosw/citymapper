import{n as e,t}from"./cells-D6U-5eeU.js";import{t as r}from"./columns-EcfPnVmi.js";import{n}from"./simple-aPwcRDcv.js";import{t as i}from"./times-BTeoXDP3.js";import{o}from"./index-K4eeGY1o.js";var a=826755411,s=250,c=4,l=o.distances.posts,u=o.distances.shown,d=n+`
@group(0) @binding(4) var<storage, read> heads: array<vec4u>;
@group(0) @binding(5) var<uniform> clock: vec4f;
const CORNER = array<vec2f, 6>(vec2f(-1, 0), vec2f(1, 0), vec2f(1, 1), vec2f(-1, 0), vec2f(1, 1), vec2f(-1, 1));
// by kind: on a post, over the road, for walkers, a set of arrows, a single arrow
const HIGH = array<f32, 5>(${o.high.map(e=>e.toFixed(2)).join(`, `)});                   // middle of the head
const HALF = array<vec2f, 5>(${o.half.map(([e,t])=>`vec2f(${e.toFixed(2)}, ${t.toFixed(2)})`).join(`, `)});
struct Head { foot: vec3f, at: vec3f, to: vec2f, kind: u32, arm: f32, lamp: u32, code: u32 }
fn head(ii: u32) -> Head {
  let w = heads[ii]; var h: Head; h.kind = (w.z >> 24u) & 7u; let g = f32((w.z >> 16u) & 255u) / 128.0 * 3.14159265; h.to = vec2f(cos(g), sin(g)); h.arm = f32(i32(w.w << 24u) >> 24u) * 0.25; h.lamp = (w.w >> 8u) & 0xffffu; h.code = w.w >> 24u;
  h.foot = vec3f(vec2f(bitcast<f32>(w.x), bitcast<f32>(w.y)) - view.camFloor.xy, f32(w.z & 0xffffu) * 0.05 - 60.0) - view.camFrac.xyz; let left = vec2f(-h.to.y, h.to.x);
  var aside = h.arm; if (h.kind == 3u) { aside = -0.42; } if (h.kind == 4u) { aside = -0.42; }                                  // arrows hang to the right of the post's own head
  h.at = h.foot + vec3f(left * aside - h.to * 0.24, HIGH[h.kind]); return h;
}
/** What a head shows: 0 nothing lit, 1 red, 2 amber, 3 green. The same sums as in traffic.ts, which decides who drives. A crossing that traffic does not know of stays open to it. */
fn shows(h: Head) -> u32 {
  let walk = h.kind == 2u; if (h.code == 0u) { return select(select(3u, 0u, h.kind >= 3u), 1u, walk); }
  if (h.code == 57u) {                                                  // a crossing away from junctions
    let now = clock.x + f32(h.lamp) * ${i}; let at = now - floor(now / 56.0) * 56.0;
    if (walk) { if (at < 45.0 || at >= 53.0) { return 1u; } return select(3u, 0u, at > 47.0 && fract(at * 1.4) > 0.5); }
    if (at <= 42.0) { return 3u; } if (h.kind == 4u) { return 0u; } return select(1u, 2u, at < 44.0);
  }
  let turns = f32(h.code >> 3u); let round = turns * 14.0; let t = clock.x + f32(h.lamp) * ${i}; let into = t - floor(t / round) * round - f32((h.code & 7u) - 1u) * 14.0;
  let open = into >= 0.0 && into < 11.0;
  if (walk) { if (!open) { return 1u; } return select(3u, 0u, into > 5.0 && fract(into * 1.4) > 0.5); }
  if (open) { return 3u; } if (h.kind == 4u) { return 0u; } return select(1u, 2u, into >= 0.0 && into < 13.0);
}
/** Seconds left of the green man, 0 while it is red: manLeft() in times.ts. */
fn manLeft(h: Head) -> f32 {
  let t = clock.x + f32(h.lamp) * ${i}; if (h.code == 0u) { return 0.0; }
  if (h.code == 57u) { let at = t - floor(t / 56.0) * 56.0; return select(0.0, 53.0 - at, at >= 45.0 && at < 53.0); }
  let round = f32(h.code >> 3u) * 14.0; let into = t - floor(t / round) * round - f32((h.code & 7u) - 1u) * 14.0; return select(0.0, 11.0 - into, into >= 0.0 && into < 11.0);
}
fn shade(n: vec3f, base: vec3f, p: vec3f, lit: f32) -> vec3f { return finish(base * (ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0) * lit), p).rgb; }
/** Post, arm, and the head as a box. Posts are strips turned to face the eye, never thinner than a pixel, as for street lamps. */
@vertex fn vsPost(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let h = head(ii); let d = length(h.foot); let fade = 1.0 - smoothstep(${l*.65}, ${l}.0, d); if (fade <= 0.0) { return none(); }
  let lit = sunlight(h.at, vec3f(0, 0, 1)) / max(scene.sun.z, 0.02); let k = CORNER[vi % 6u]; let part = vi / 6u; var o: O; o.soft = 0.0; o.uv = vec2f(0.0);
  if (part < 2u) {
    let tall = select(HIGH[h.kind] + 0.55, 6.6, h.kind == 1u); var a = h.foot; var b = h.foot + vec3f(0.0, 0.0, tall); var r = select(${o.postRadius.toFixed(3)}, ${o.overheadRadius.toFixed(1)}, h.kind == 1u);
    if (part == 1u) { if (h.kind != 1u) { return none(); } a = b; b = vec3f(h.at.xy, a.z); r = ${o.armRadius.toFixed(2)}; }
    let p = mix(a, b, k.y); let side = normalize(cross(b - a, p)); let wide = max(r, 0.55 * length(p) / view.px); let n = normalize(vec3f(-normalize(p).xy, 0.35));
    let cover = clamp(r / wide, 0.0, 1.0) * fade; o.pos = view.vp * vec4f(p + side * k.x * wide, 1.0); o.col = vec4f(shade(n, hex(0x${o.post.slice(1)}u), p, lit) * cover, cover); return o;
  }
  // front, back, two sides, top
  let f = part - 2u; let s = HALF[h.kind]; let x = vec3f(h.to, 0.0); let y = vec3f(-h.to.y, h.to.x, 0.0); let z = vec3f(0.0, 0.0, 1.0); let u = k.x; let v = k.y * 2.0 - 1.0; var q: vec3f; var n: vec3f;
  if (f == 0u) { n = -x; q = y * u * s.x + z * v * s.y - x * ${o.headHalf}; } else if (f == 1u) { n = x; q = y * u * s.x + z * v * s.y + x * ${o.headHalf}; }
  else if (f == 2u) { n = y; q = y * s.x + x * u * ${o.headHalf} + z * v * s.y; } else if (f == 3u) { n = -y; q = -y * s.x + x * u * ${o.headHalf} + z * v * s.y; } else { n = z; q = z * s.y + y * u * s.x + x * v * ${o.headHalf}; }
  let p = h.at + q; if (dot(n, p) >= 0.0) { return none(); }
  o.pos = view.vp * vec4f(p, 1.0); o.col = vec4f(shade(n, hex(0x${o.head.slice(1)}u), p, lit) * fade, fade); return o;
}
const LAMP = array<vec3f, 4>(vec3f(0.03), vec3f(1.0, 0.07, 0.04), vec3f(1.0, 0.5, 0.03), vec3f(0.05, 0.95, 0.42));
/** The lamps, seen from in front: the one that is lit, and close by the dark ones as well. A lit one never gets smaller than a pixel or so. */
@vertex fn vsLamp(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let h = head(ii); let d = length(h.at); let front = dot(-normalize(h.at), vec3f(-h.to, 0.0)); if (d > ${u}.0 || front < 0.06) { return none(); }
  let row = vi / 6u; let now = shows(h); let k = CORNER[vi % 6u] * vec2f(1.0, 2.0) - vec2f(0.0, 1.0); var is = row + 1u; var up = 0.32 - 0.32 * f32(row);
  if (h.kind == 1u) { up *= 1.2; } if (h.kind == 2u) { if (row == 1u) { return none(); } up = select(0.0, 0.32, row == 0u); } if (h.kind == 4u) { if (row != 2u) { return none(); } up = 0.0; }
  let on = is == now; if (!on && d > 90.0) { return none(); }
  let r = select(0.125, 0.155, h.kind == 1u); let size = select(r, max(r, 0.9 * d / view.px), on); let p = h.at + vec3f(-h.to * ${o.lampOffset}, up) + vec3f(vec2f(-h.to.y, h.to.x) * k.x, k.y) * size;
  var o: O; o.pos = view.vp * vec4f(p, 1.0); o.pos.z *= 1.0004; o.uv = k; o.soft = 0.0; let fade = (1.0 - smoothstep(${u*.6}.0, ${u}.0, d)) * smoothstep(0.06, 0.2, front);
  if (on) { let c = LAMP[is] * mix(1.9, 2.6, scene.night) * fade; o.col = vec4f(c, 0.75 * fade); } else { o.col = vec4f(LAMP[is] * 0.05, 0.3) * (1.0 - smoothstep(50.0, 90.0, d)); }
  return o;
}
/** The countdown under the green man, as two figures of seven bars each. */
const LIT = array<u32, 10>(${[63,6,91,79,102,109,125,7,127,111].map(e=>`${e}u`).join(`, `)});
const BAR = array<vec4f, 7>(vec4f(0, 1, 0.42, 0.11), vec4f(0.5, 0.5, 0.09, 0.42), vec4f(0.5, -0.5, 0.09, 0.42), vec4f(0, -1, 0.42, 0.11), vec4f(-0.5, -0.5, 0.09, 0.42), vec4f(-0.5, 0.5, 0.09, 0.42), vec4f(0, 0, 0.42, 0.11));
@vertex fn vsCount(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let h = head(ii); if (h.kind != 2u) { return none(); } let left = manLeft(h); let d = length(h.at); let front = dot(-normalize(h.at), vec3f(-h.to, 0.0)); if (left <= 0.0 || left > 6.0 || d > 90.0 || front < 0.06) { return none(); }
  let n = u32(ceil(left)); let unit = vi / 42u; let figure = select(n / 10u, n % 10u, unit == 1u); let bar = (vi / 6u) % 7u; if ((unit == 0u && n < 10u) || ((LIT[figure] >> bar) & 1u) == 0u) { return none(); }
  let b = BAR[bar]; let k = CORNER[vi % 6u] * vec2f(1.0, 2.0) - vec2f(0.0, 1.0); let middle = select(select(-0.075, 0.075, unit == 1u), 0.0, n < 10u); let q = (b.xy + k * b.zw) * vec2f(0.105, 0.105) + vec2f(middle, -0.32);
  var o: O; o.pos = view.vp * vec4f(h.at + vec3f(-h.to * ${o.lampOffset}, 0.0) + vec3f(vec2f(h.to.y, -h.to.x) * q.x, q.y), 1.0); o.pos.z *= 1.0004; o.uv = vec2f(0.0); o.soft = 1.0;
  let fade = (1.0 - smoothstep(54.0, 90.0, d)) * smoothstep(0.06, 0.2, front); o.col = vec4f(LAMP[2] * 2.0 * fade, 0.8 * fade); return o;
}
`,f=class{count;get drawn(){return this.runs.count}lamps;apart=!1;r;bind;clock;time;pipes;cells;runs=new e;constructor(e,n,i,o){this.r=e,this.time=i;let l=new Uint32Array(n.slice(0,8).buffer);if(l[0]!==a)throw Error(`not traffic lights`);let u=this.count=l[1],[f,p,m,h,g,_,v,y]=r(n,8,Array(8).fill(u)),b=new Float32Array(u*c),x=new Uint32Array(b.buffer);this.cells=new t(s,f,p,e=>m[e]/20-60),this.cells.order.forEach((e,t)=>{b[t*c]=f[e]/8,b[t*c+1]=p[e]/8,x[t*c+2]=m[e]|(h[e]&255)<<16|g[e]<<24,x[t*c+3]=_[e]&255|v[e]<<8|y[e]<<24});let{device:S}=e,C=GPUBufferUsage,w=S.createBuffer({label:`signals`,size:b.byteLength,usage:C.STORAGE|C.COPY_DST});S.queue.writeBuffer(w,0,b),this.clock=S.createBuffer({size:16,usage:C.UNIFORM|C.COPY_DST});let T=e.layerLayout([{type:`read-only-storage`},{type:`uniform`}]);this.bind=e.layerBind(T,[w,this.clock]),this.lamps={prepare:e=>{this.look(e),this.tick()},draw:(e,t)=>{this.show(e,t)}},e.layerPipes(S.createShaderModule({code:d}),T,[`vsPost`,`vsLamp`,`vsCount`],!1,1).then(e=>{this.pipes=e,o()}).catch(console.error)}tick(){this.r.device.queue.writeBuffer(this.clock,0,Float32Array.of(this.time(),0,0,0))}look(e){this.runs.clear(),e.eye[2]<=u+200&&this.cells.each(e,u,(e,t,r)=>{r&&this.runs.add(e.a,e.b,t<l)})}prepare(e){this.look(e),this.apart||this.tick()}draw(e,t){if(this.pipes&&this.runs.count){e.setBindGroup(0,this.bind),e.setPipeline(this.pipes[t][0]);for(let[t,r,n]of this.runs.list)n&&e.draw(42,r-t,0,t);this.apart||this.show(e,t)}}show(e,t){if(this.pipes&&this.runs.count){e.setBindGroup(0,this.bind),e.setPipeline(this.pipes[t][1]);for(let[t,r]of this.runs.list)e.draw(18,r-t,0,t);e.setPipeline(this.pipes[t][2]);for(let[t,r,n]of this.runs.list)n&&e.draw(84,r-t,0,t)}}};export{f as Signals};