import{n as e,t}from"./cells-D6U-5eeU.js";import{t as r}from"./columns-EcfPnVmi.js";import{n}from"./simple-aPwcRDcv.js";import{a}from"./index-K4eeGY1o.js";var i=827346252,o=500,s=3,{posts:c,pools:l,lights:u}=a.distances,d=n+`
@group(0) @binding(4) var<storage, read> lamps: array<u32>;
// by nearest road: service, local, main, expressway; heights and arms from the unified street catalogue
const TALL = array<f32, ${a.heights.length}>(${a.heights.map(e=>e.toFixed(1)).join(`, `)}); const ARM = array<f32, ${a.arms.length}>(${a.arms.map(e=>e.toFixed(1)).join(`, `)});
const CORNER = array<vec2f, 6>(vec2f(-1, 0), vec2f(1, 0), vec2f(1, 1), vec2f(-1, 0), vec2f(1, 1), vec2f(-1, 1));
struct Lamp { foot: vec3f, arm: vec2f, tall: f32 }
fn lamp(ii: u32) -> Lamp {
  let w = ii * ${s}u; let z = lamps[w + 2u]; let s = z >> 24u; let g = f32((z >> 16u) & 255u) / 128.0 * 3.14159265;
  return Lamp(vec3f(vec2f(bitcast<f32>(lamps[w]), bitcast<f32>(lamps[w + 1u])) - view.camFloor.xy, f32(z & 0xffffu) * 0.05 - 60.0) - view.camFrac.xyz, vec2f(cos(g), sin(g)) * ARM[s], TALL[s]);
}
/** Post, arm and lantern, each a strip turned to face the eye. Once thinner than a pixel it is drawn a pixel wide and fainter, so it never flickers. */
@vertex fn vsPost(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let l = lamp(ii); let d = length(l.foot); let fade = 1.0 - smoothstep(${c*.6}.0, ${c}.0, d); if (fade <= 0.0) { return none(); }
  let k = CORNER[vi % 6u]; let part = vi / 6u; let top = l.foot + vec3f(0.0, 0.0, l.tall); let tip = top + vec3f(l.arm, 0.35);
  var a = l.foot; var b = top; var r = mix(${a.footRadius.toFixed(3)}, ${a.topRadius.toFixed(3)}, k.y);
  if (part == 1u) { a = top; b = tip; r = ${a.armRadius.toFixed(3)}; } if (part == 2u) { b = tip + vec3f(normalize(l.arm) * 0.35, 0.0); a = tip - vec3f(normalize(l.arm) * 0.35, 0.0); r = 0.13; }
  let p = mix(a, b, k.y); let side = normalize(cross(b - a, p)); let wide = max(r, 0.55 * length(p) / view.px);
  let n = normalize(vec3f(-normalize(p).xy, 0.35)); let base = select(hex(0x${a.post.slice(1)}u), hex(0x${a.lantern.slice(1)}u), part == 2u); let lit = sunlight(top, vec3f(0, 0, 1)) / max(scene.sun.z, 0.02);
  var o: O; o.pos = view.vp * vec4f(p + side * k.x * wide, 1.0); o.soft = 0.0; o.uv = vec2f(0.0);
  let c = finish(base * (ambient(n) + scene.sunCol.rgb * (0.25 + 0.5 * max(dot(n, scene.sun.xyz), 0.0)) * lit) + vec3f(1.2, 1.05, 0.75) * select(0.0, scene.night, part == 2u), p); let cover = clamp(r / wide, 0.0, 1.0) * fade; o.col = vec4f(c.rgb * cover, cover); return o;
}
/** At night: the lantern's glow, and the pool of light below it. */
@vertex fn vsLight(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let l = lamp(ii); let d = length(l.foot); let fade = scene.night; let k = CORNER[vi % 6u] * vec2f(1.0, 2.0) - vec2f(0.0, 1.0); var o: O; o.soft = 0.0; o.uv = k;
  if (vi < 6u) {
    let near = 1.0 - smoothstep(1200.0, ${l}.0, d); if (near * fade <= 0.0) { return none(); }
    let p = l.foot + vec3f(l.arm * 1.6 + k * l.tall * 1.15, ${a.lanternTip}); o.pos = view.vp * vec4f(p, 1.0);
    let q = length(p); o.pos.z *= q / max(q - 3.0, q * 0.5);                      // reaches 3 m nearer, so that it lies on bumpy ground and on passing roofs alike
    o.col = vec4f(vec3f(0.30, 0.235, 0.14) * near * fade, 0.0); return o;
  }
  let crowd = clamp(16.0 * view.px / d, 0.14, 1.0);                               // lamps stand some 35 m apart: once they share pixels, each gives less
  o.pos = flare(l.foot + vec3f(l.arm, l.tall + 0.25), k, 0.55); o.col = vec4f(mix(vec3f(1.0, 0.86, 0.62), vec3f(0.62, 0.43, 0.21), smoothstep(800.0, 6000.0, d)) * fade * crowd, 0.0); return o;
}
`,f=class{count;get drawn(){return this.runs.count}bind;pipes;cells;runs=new e;constructor(e,n,a){let c=new Uint32Array(n.slice(0,8).buffer);if(c[0]!==i)throw Error(`not street lamps`);let l=this.count=c[1],[u,f,p,m,h]=r(n,8,[,,,,,].fill(l)),g=new Float32Array(l*s),_=new Uint32Array(g.buffer);this.cells=new t(o,u,f,e=>p[e]/20-60),this.cells.order.forEach((e,t)=>{g[t*s]=u[e]/8,g[t*s+1]=f[e]/8,_[t*s+2]=p[e]|(m[e]&255)<<16|h[e]<<24});let v=e.device.createBuffer({label:`lamps`,size:g.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});e.device.queue.writeBuffer(v,0,g);let y=e.layerLayout([{type:`read-only-storage`}]);this.bind=e.layerBind(y,[v]),e.layerPipes(e.device.createShaderModule({code:d}),y,[`vsPost`,`vsLight`],!1,1).then(e=>{this.pipes=e,a()}).catch(console.error)}prepare(e,t){this.runs.clear();let r=t>0?u:c;e.eye[2]>r+200||(this.cells.each(e,r,(e,t,r)=>{r&&this.runs.add(e.a,e.b,t<c?2:+(t<l))}),this.lit=t>0)}lit=!1;draw(e,t){if(!this.pipes||!this.runs.count)return;let[r,n]=this.pipes[t];e.setBindGroup(0,this.bind),e.setPipeline(r);for(let[t,r,n]of this.runs.list)n===2&&e.draw(18,r-t,0,t);if(this.lit){e.setPipeline(n);for(let[t,r,n]of this.runs.list)e.draw(n?12:6,r-t,n?0:6,t)}}};export{f as Lamps};