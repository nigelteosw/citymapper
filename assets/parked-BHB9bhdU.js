import{n as e,t}from"./cells-D6U-5eeU.js";import{t as s}from"./columns-EcfPnVmi.js";import{n}from"./simple-aPwcRDcv.js";import{KINDS as a}from"./traffic-CZr38xX2.js";import{i,n as o,r,t as c}from"./vehicles-BOW-3X5Q.js";var l=827019856,u=500,d=4,f=420,p=1400,m=8,h=9,g=12,_=13,v=16,y=32,b=a.length,x=e=>e.toFixed(4),S=e=>e.map(x).join(`, `),C=a.map(e=>e.base/2+e.nose-e.long/2),w=`
@group(0) @binding(4) var<storage, read> lots: array<u32>;
const MID = array<f32, ${b}>(${S(C)});
fn rig(ii: u32) -> Rig {
  let w = ii * ${d}u; let bits = lots[w + 3u]; let ang = f32(bits & 255u) / 128.0 * 3.14159265; let f = vec3f(cos(ang), sin(ang), 0.0); var r: Rig; r.kind = (bits >> 8u) & 15u;
  let mid = vec3f(bitcast<f32>(lots[w]) - view.camFloor.x, bitcast<f32>(lots[w + 1u]) - view.camFloor.y, bitcast<f32>(lots[w + 2u])) - view.camFrac.xyz - f * MID[r.kind];
  r.front = mid + f; r.rear = mid - f; r.paint = COLOURS[r.kind * 8u + ((bits >> 12u) & 7u)]; r.size = 1.0; r.off = 1.0; r.spin = f32(ii % 7u); return r;
}
`,T=class{count;get drawn(){return this.runs.count}bodies;move;r;raw;bits;bind;pipes;verts;cells;runs=new e;constructor(e,a,f,x){this.r=e;let T=new Uint32Array(a.slice(0,8).buffer);if(T[0]!==l)throw Error(`not parked vehicles`);let E=this.count=T[1],[D,O]=o(!0),[k,A]=o(!1);this.verts=[O,A];let[j,M,N,P,F,I]=E?s(a,8,[,,,,,,].fill(E)):[new Int32Array,new Int32Array,new Int32Array,new Int32Array,new Int32Array,new Int32Array],L=new Float32Array(Math.max(1,E)*d),R=new Uint32Array(L.buffer);this.cells=new t(u,j,M,e=>N[e]/20-60),this.cells.order.forEach((e,t)=>{L[t*d]=j[e]/8,L[t*d+1]=M[e]/8,L[t*d+2]=N[e]/20-60,R[t*d+3]=P[e]&255|(F[e]&15)<<8|(I[e]&7)<<12});let{device:z}=e,B=GPUBufferUsage,V=z.createBuffer({label:`parked`,size:L.byteLength,usage:B.STORAGE|B.COPY_DST});z.queue.writeBuffer(V,0,L);let H=z.createBuffer({label:`parked-shapes`,size:D.byteLength+k.byteLength,usage:B.STORAGE|B.COPY_DST});z.queue.writeBuffer(H,0,D),z.queue.writeBuffer(H,D.byteLength,k),this.raw=L,this.bits=R,this.move=z.createBuffer({label:`parked-move`,size:16,usage:B.UNIFORM|B.COPY_DST}),this.bodies=new r(e,w,V,this.move,f,x);let U=e.layerLayout([{type:`read-only-storage`},{type:`read-only-storage`},{type:`uniform`}]);this.bind=e.layerBind(U,[V,H,this.move]),e.layerPipes(z.createShaderModule({code:((e,t)=>n+c+i+`
@group(0) @binding(4) var<storage, read> lots: array<u32>;
@group(0) @binding(5) var<storage, read> shapes: array<vec4f>;
@group(0) @binding(6) var<uniform> tick: Move;
const MID = array<f32, ${b}>(${S(C)});
struct ParkedCar { mid: vec3f, f: vec3f, l: vec3f, kind: u32, col: u32 }
fn loadCar(ii: u32) -> ParkedCar {
  let w = ii * ${d}u; let bits = lots[w + 3u];
  let x = bitcast<f32>(lots[w]); let y = bitcast<f32>(lots[w + 1u]); let z = bitcast<f32>(lots[w + 2u]);
  let ang = f32(bits & 255u) / 128.0 * 3.14159265; let f = vec3f(cos(ang), sin(ang), 0.0); let l = vec3f(-f.y, f.x, 0.0);
  return ParkedCar(vec3f(x - view.camFloor.x, y - view.camFloor.y, z) - view.camFrac.xyz, f, l, (bits >> 8u) & 15u, (bits >> 12u) & 7u);
}
@vertex fn vsShadow(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  let c = loadCar(ii); let d = length(c.mid); let size = 1.0 - smoothstep(${p*.82}.0, ${p}.0, d); let left = 1.0 - plainIn(d, tick.plain); if (size <= 0.0 || left <= 0.0) { return none(); }
  let m = shapes[c.kind * ${e}u + vi]; let tag = bitcast<u32>(m.w); let role = (tag >> 24u) & 15u; if (role != ${m}u) { return none(); }
  let n8 = unpack4x8snorm(tag).xyz; let lit = sunlight(c.mid + vec3f(0.0, 0.0, 1.0), vec3f(0, 0, 1)) / max(scene.sun.z, 0.02);
  let lean = -scene.sun.xy / max(scene.sun.z, 0.35) * m.z * 0.45;
  let foot = c.mid + (c.f * (m.x - MID[c.kind]) + c.l * m.y) * size + vec3f(lean * lit * size, 0.05);
  var o: O; o.pos = onRoad(foot); o.uv = n8.xy; o.soft = 3.0; o.col = vec4f(0.0, 0.0, 0.0, mix(0.3, 0.62, lit) * (1.0 - 0.5 * scene.night) * left); return o;
}
fn body(vi: u32, ii: u32, first: u32, count: u32) -> O {
  let c = loadCar(ii); let d = length(c.mid); let size = 1.0 - smoothstep(${p*.82}.0, ${p}.0, d); let left = 1.0 - plainOver(d, tick.plain); if (size <= 0.0 || left <= 0.0) { return none(); }
  let m = shapes[first + c.kind * count + vi]; let tag = bitcast<u32>(m.w); let flags = tag >> 24u; let role = flags & 15u;
  if (role == ${g}u || role == ${m}u || (role >= ${h}u && role != ${_}u)) { return none(); }
  let ahead = dot(c.f, c.mid) < 0.0; if (((flags & ${v}u) != 0u && !ahead) || ((flags & ${y}u) != 0u && ahead)) { return none(); }
  let n8 = unpack4x8snorm(tag).xyz; let up = vec3f(0.0, 0.0, 1.0);
  let rel = c.mid + (c.f * (m.x - MID[c.kind]) + c.l * m.y + up * m.z) * size;
  let n = c.f * n8.x + c.l * n8.y + up * n8.z;
  let lit = sunlight(c.mid + vec3f(0.0, 0.0, 1.0), up) / max(scene.sun.z, 0.02);
  var o: O; o.soft = 0.0; o.uv = vec2f(0.0); o.pos = onRoad(rel); o.col = finish(face(role, c.kind, c.col, n, rel, lit, 0.0, 0.0), c.mid) * left; return o;
}
@vertex fn vsNear(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O { return body(vi, ii, 0u, ${e}u); }
@vertex fn vsFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O { return body(vi, ii, ${e*b}u, ${t}u); }
`)(O,A)}),U,[`vsShadow`,`vsNear`,`vsFar`],!0,0).then(e=>{this.pipes=e,x()}).catch(console.error)}prepare(e,t){if(this.runs.clear(),!this.count)return;let[s,n,a]=e.eye;if(a>1650)return;let i=[],o=this.bodies.reach(e);this.cells.each(e,p,(e,t,r)=>{if(t<o)for(let t=e.a;t<e.b;t++){let e=t*d,r=this.raw[e]-s,c=this.raw[e+1]-n,l=this.raw[e+2]-a;Math.abs(r)<o&&Math.abs(c)<o&&Math.abs(l)<o&&i.push({slot:t,kind:this.bits[e+3]>>8&15,x:r,y:c,z:l})}r&&this.runs.add(e.a,e.b,t<f)}),this.bodies.choose(e,t,i),this.r.device.queue.writeBuffer(this.move,0,Float32Array.of(0,0,...this.bodies.by))}draw(e,t){if(!this.pipes||!this.runs.count)return;let[s,n,a]=this.pipes[t];e.setBindGroup(0,this.bind),e.setPipeline(s);for(let[t,s]of this.runs.list)e.draw(6,s-t,0,t);for(let[t,s,i]of this.runs.list)e.setPipeline(i?n:a),e.draw(i?this.verts[0]:this.verts[1],s-t,0,t);this.bodies.draw(e,t)}};export{T as Parked};