import{p as e,r as t}from"./index-K4eeGY1o.js";import{KINDS as i,i as n,n as r,r as a}from"./traffic-CZr38xX2.js";var o=0,s=1,c=2,l=4,u=5,d=6,f=9,p=10,m=11,h=12,g=14,_=64,v=i.map(e=>e.style===`van`?[.95,.86]:[.92,.76]),y=class{v=[];hub=[0,0,0];fine;constructor(e){this.fine=e}corner(e,t,n){let r=Math.hypot(...t)||1,i=e=>Math.round(t[e]/r*127)&255;this.v.push(...e,new Float32Array(Uint32Array.of((i(0)|i(1)<<8|i(2)<<16|n<<24)>>>0).buffer)[0],...this.hub,0)}quad(e,t,n,r,i){let a=b(t,n,r,i);if(!(Math.hypot(...a)<1e-6))for(let o of[t,n,r,t,r,i])this.corner(o,a,e)}tri(e,t,n,r){let i=b(t,n,r,r);for(let a of[t,n,r])this.corner(a,i,e)}sheet(e,t){let n=e.map(e=>e.map(()=>[0,0,0])),r=t=>{for(let n=0;n+1<e.length;n++)for(let r=0;r+1<e[n].length;r++)t(n,r,[e[n][r],e[n+1][r],e[n+1][r+1],e[n][r+1]])};r((e,t,r)=>{let i=b(...r);for(let[r,a]of[[e,t],[e+1,t],[e+1,t+1],[e,t+1]])for(let e=0;e<3;e++)n[r][a][e]+=i[e]}),r((e,r,i)=>{let a=t(e,r);if(a<0)return;let o=[n[e][r],n[e+1][r],n[e+1][r+1],n[e][r+1]];for(let e of[0,1,2,0,2,3])this.corner(i[e],o[e],a)})}hull(e,t,n){let r=this.fine?4:2,[i,a]=t.round,[o,s]=t.bow,c=e=>{let n=t.half(e),c=t.front(e),l=t.rear(e),u=[],d=(e,t,r)=>u.push([e+r*(t/n)**2,t]);for(let e of[0,.55,1])d(c,e*(n-i),-o);for(let e=1;e<=r;e++){let t=e/r*Math.PI/2;d(c-i*(1-Math.cos(t)),n-i+i*Math.sin(t),-o)}for(let e of t.xs)u.push([Math.min(c-i-o,Math.max(l+a+s,e)),n]);for(let e=0;e<=r;e++){let t=e/r*Math.PI/2;d(l+a*(1-Math.sin(t)),n-a+a*Math.cos(t),s)}for(let e of[.55,0])d(l,e*(n-a),s);return u},l=(e,n)=>t.foot(e)+(t.edge(e)-t.foot(e))*n;this.sheet(t.rise.map(e=>{let t=c(e);return[...t.map(([t,n])=>[t,-n,l(t,e)]),...t.slice(0,-1).reverse().map(([t,n])=>[t,n,l(t,e)])]}),()=>e);let u=c(1),d=this.fine?[1,.6,0,-.6,-1]:[1,0,-1],f=t.half(1);this.sheet(u.map(([e,n])=>d.map(r=>[e,r*n,t.edge(e)+t.crown*(1-r*r)*Math.min(1,n/f)])),e=>n((u[e][0]+u[e+1][0])/2))}beam(e,t,n,r,i){let a=(e,t,n)=>[e[0],e[1]+t*r,e[2]+n*i];this.quad(e,a(t,-1,1),a(n,-1,1),a(n,1,1),a(t,1,1)),this.quad(e,a(t,1,-1),a(n,1,-1),a(n,-1,-1),a(t,-1,-1)),this.quad(e,a(t,-1,-1),a(n,-1,-1),a(n,-1,1),a(t,-1,1)),this.quad(e,a(t,1,1),a(n,1,1),a(n,1,-1),a(t,1,-1)),this.quad(e,a(t,1,-1),a(t,-1,-1),a(t,-1,1),a(t,1,1)),this.quad(e,a(n,-1,-1),a(n,1,-1),a(n,1,1),a(n,-1,1))}pane(e,t,n){this.quad(g,[e[0],e[1]+t,e[2]-n],[e[0],e[1]-t,e[2]-n],[e[0],e[1]-t,e[2]+n],[e[0],e[1]+t,e[2]+n])}disc(e,t,n,r,i,a,o=this.fine?14:8){let s=e=>[t+i*Math.cos(e/o*2*Math.PI),n*r,a+i*Math.sin(e/o*2*Math.PI)],c=[t,n*r,a];for(let t=0;t<o;t++){let r=s(t),i=s(t+1);n>0?this.tri(e,c,i,r):this.tri(e,c,r,i)}}round(e,t,n,r,i,a,o,s=0,c=0,l=0){let u=(this.fine?[0,.3,.62,1]:[0,1]).map(e=>[Math.sin(e*Math.PI/2),1-Math.cos(e*Math.PI/2)]),d=[],f=(e,t)=>{let n=r-t,d=a-t,f=[[n,i],[n,(i+a)/2],...u.map(([e,t])=>[n-o*t,d-o+o*e])];return[...f.map(([t,n])=>[e-s*Math.max(0,n-i)**2,c-t*(1-l*Math.max(0,(n-i)/(a-i))),n]),...f.reverse().map(([t,n])=>[e-s*Math.max(0,n-i)**2,c+t*(1-l*Math.max(0,(n-i)/(a-i))),n])]};for(let[e,n]of u)d.push(f(t+o*(1-e),o*n));d.reverse();for(let[e,t]of u)d.push(f(n-o*(1-e),o*t));this.sheet(d,()=>e),this.ends(d,e)}ends(e,t){for(let[n,r]of[[e[0],!0],[e.at(-1),!1]])for(let e=0,i=n.length-1;e<i/2;e++){let a=[n[e],n[e+1],n[i-e-1],n[i-e]];r?this.quad(t,...a):this.quad(t,a[3],a[2],a[1],a[0])}}post(e,t,n,r){let i=(e,t)=>[e[0]+[r,r,-r,-r][t%4],e[1]+[r,-r,-r,r][t%4],e[2]];for(let r=0;r<4;r++)this.quad(e,i(t,r),i(t,r+1),i(n,r+1),i(n,r)),this.quad(e,i(n,r),i(n,r+1),i(t,r+1),i(t,r))}wheel(e,t,n,r,i,a){this.hub=[e,t*n,r];let o=this.fine?28:12,s=r*.64,c=35|(a?_:0),l=(i,a,s)=>[e+a*Math.cos(i/o*2*Math.PI),t*(n+s),r+a*Math.sin(i/o*2*Math.PI)],u=t>0?-1:1,d=this.fine?[[s,-i],[r*.95,-i],[r,-i+.03],[r,-.03],[r*.95,0],[s,0],[s*.97,-.035]]:[[r,-i],[r,-.01]],f=[e,t*(n-.02),r],[p,m]=d.at(-1);this.sheet(Array.from({length:o+1},(e,t)=>d.map(([e,n])=>l(t*u,e,n))),()=>c);for(let e=0;e<o;e++)this.tri(c,f,l(e*u,p,m),l((e+1)*u,p,m));this.hub=[0,0,0]}};function b(e,t,n,r){let i=[0,1,2].map(t=>n[t]-e[t]),a=[0,1,2].map(e=>r[e]-t[e]),o=[i[1]*a[2]-i[2]*a[1],i[2]*a[0]-i[0]*a[2],i[0]*a[1]-i[1]*a[0]],s=Math.hypot(...o)||1;return[o[0]/s,o[1]/s,o[2]/s]}var x=(e,t,n)=>e+(t-e)*Math.min(1,Math.max(0,n));function S(e,t,n){let{r,w:i,axles:a}=t.wheel,o=n-.015;for(let t of a)for(let n of[1,-1])e.disc(c,t,n,o-i-.015,r*1.22,r),e.wheel(t,n,o,r,i,t>0)}var C=e=>t=>{let n=1;for(;n<e.length-1&&t>e[n][0];)n++;let[r,i]=e[n-1],[a,o]=e[n];return x(i,o,(t-r)/(a-r))};function w(e,t,n){let r=(e.fine?[0,.3,.62,1]:[0,.5,1]).map(e=>e*Math.PI/2),i=1-n/t;return[[0,.12,...r.map(e=>i+n/t*Math.sin(e))],e=>e<=i?0:n*(1-Math.sqrt(Math.max(0,1-((e-i)*t/n)**2)))]}var T=({body:e},t,n)=>{let[r,,,i]=e.line;return a=>a<r?x(e.tailZ-.03,e.tailZ,(a-t)/.3):a>i?x(e.waist-.01,e.noseZ,((a-i)/(n-i))**1.8):x(e.tailZ,e.waist-.01,(a-r)/(i-r))};function E(e,t,n){let[r,,i]=t.seat.head;for(let t of[1,-1])e.beam(l,[r+.28,t*(n+.16),i-.3],[r+.36,t*(n+.16),i-.3],.1,.2),e.fine&&(e.pane([r+.274,t*(n+.16),i-.3],.085,.18),e.beam(l,[r+.1,t*(n+.02),i-.08],[r+.34,t*(n+.16),i-.1],.03,.03))}var D=new Map,O=(e,t=!0)=>{let n=e*2+ +t,r=D.get(n);return r||D.set(n,r=function(e,t){let n=i[e],r=new y(t),a=n.base/2+n.nose,g=a-n.long,_=n.half,b=0;n.style===`car`||n.style===`van`?(function(e,t,n,r,i){let a=t.body,[s,,,u]=a.line,d=T(t,n,r),f=C([[0,.15],[.1,.05],[.24,0],[.5,.012],[.74,.05],[.9,.12],[1,.25]]),p=C([[0,.13],[.12,.03],[.3,0],[.55,.015],[.8,.045],[.93,.075],[1,.13]]),m=C([[0,.92],[.12,.97],[.4,1],[.68,.99],[.88,.965],[1,.9]]);e.hull(o,{rise:e.fine?[0,.05,.12,.24,.4,.56,.72,.84,.93,1]:[0,.12,.4,.74,.92,1],foot:()=>a.clearance,edge:d,front:e=>r-f(e),rear:e=>n+p(e),half:e=>i*m(e),round:[.24,.2],bow:[.13,.07],crown:.035,xs:e.fine?[.15,.4,.7,1].map(e=>x(r-.5,u-.1,e)).concat([x(u,s,.35),x(u,s,.7),s+.05,s-.2]):[x(r-.5,u,.4),u-.1,s+.05]},e=>e>s+.18&&e<u-.2?-1:o),e.beam(c,[n+.25,0,.45],[r-.4,0,.45],i*.66,.22);for(let t of[1,-1]){let n=u-.36,r=a.waist+.075;e.fine?e.round(o,n,n+.13,.09,r-.058,r+.058,.022,0,t*(i+.09)):e.beam(o,[n,t*(i+.085),r],[n+.11,t*(i+.085),r],.085,.05),e.fine&&(e.beam(l,[n-.02,t*(i-.02),r-.05],[n+.08,t*(i-.02),r-.055],.1,.012),e.pane([n-.004,t*(i+.09),r],.074,.044))}S(e,t,i)}(r,n,g,a,_),b=r.v.length/8,function(e,t,n,r,a){let c=t.body,[l,d,f,p]=c.line,m=T(t,n,r),[h,g]=v[i.indexOf(t)],_=t.style===`van`?.02:.05;if(e.hull(s,{rise:e.fine?[0,.25,.5,.75,.9,1]:[0,.5,.9,1],foot:e=>m(e)-.03,edge:()=>c.roof-.05,front:e=>x(p,f,e)+_*Math.sin(Math.PI*e),rear:e=>x(l,d,e)-_*Math.sin(Math.PI*e),half:e=>a*x(h,g,e)-(e>.95?.03:0),round:[.13,.11],bow:[.16,.07],crown:.05,xs:e.fine?[.25,.5,.75].map(e=>x(f,d,e)):[(d+f)/2]},()=>o),c.taxi){let t=(d+f)/2+.25;e.round(u,t-.09,t+.09,.34,c.roof-.02,c.roof+.15,.04)}}(r,n,g,a,_)):n.style===`bus`?function(e,t,n,r){let i=t.body,a=t.half,o=i.shell,s=i.clearance,l=t.tall-.06-s,[u,f]=w(e,l,o.r),m=C([[0,.05],[.1,0],[1,0]]);e.hull(p,{rise:u,foot:()=>s,edge:()=>s+l,front:e=>r-m(e)-o.lean*(e*l)**2-f(e),rear:e=>n+m(e)+f(e),half:e=>a*(1-(o.taper??0)*e*.5)-f(e),round:[.3,.14],bow:[.12,.03],crown:.06,xs:[]},()=>p),e.beam(c,[n+.3,0,s+.25],[r-.5,0,s+.25],a*.7,.14),i.pod&&e.round(d,i.pod.x0,i.pod.x1,i.pod.w,i.pod.z0-.05,i.pod.z1,.08),E(e,t,a),S(e,t,a)}(r,n,g,a):function(e,t,n,r){let i=t.body,a=t.half,o=i.cab,s=i.cargo,u=i.clearance,d=o.top-.05-u,[m,h]=w(e,d,o.r),g=(i.coach.front1[0]-u)/d;e.hull(p,{rise:[...m,g].sort((e,t)=>e-t),foot:()=>u,edge:()=>u+d,front:e=>r-Math.max(0,e-g)*d*o.lean-h(e),rear:e=>o.back+h(e),half:e=>(a-.03)*(1-(o.taper??0)*Math.max(0,e-g))-h(e),round:[.16,.05],bow:[.07,0],crown:.05,xs:[]},()=>p),e.beam(f,[s.x0,0,(s.floor+s.top)/2],[s.x1,0,(s.floor+s.top)/2],a,(s.top-s.floor)/2),e.beam(c,[s.x0+.05,0,s.floor-.2],[o.back+.15,0,s.floor-.2],a*.4,.15),e.beam(l,[s.x0-.04,0,s.floor-.12],[s.x0+.02,0,s.floor-.12],a*.85,.06),E(e,t,a),S(e,t,a)}(r,n,g,a);let D=r.v.length/8;return t&&function(e,t){let n=t.seat,[r,i,a]=n.foot,[o,s,l]=n.head,u=n.x+.62,d=n.z-(t.large?.4:.32),f=t.large,p=i-.02;e.sheet([[u+.04,d-.42],[u-.02,d-.1],[u+.02,d-.015],[u+.12,d],[Math.max(u+.2,r-.02),a-.02]].map(([e,t])=>[-p,-p/3,p/3,p].map(n=>[e,n,t])),()=>m),e.round(h,u-.06,u+.16,.2,d-.16,d+.055,.04,0,n.y);for(let t of[1,-1]){let c=t*(i-.03),p=t*(s-.03);e.post(m,[r,c,a-.05],[o,p,l],f?.032:.024),e.beam(m,[n.x-1.2,t*(i+.005),d-.16],[u+.1,t*(i+.005),d-.16],.06,f?.1:.16),e.beam(m,[n.x-1.2,p,l+.01],[o,p,l+.01],.05,.035)}e.beam(m,[o-.06,0,l+.015],[o+.02,0,l+.015],s,.03),e.beam(m,[n.x-1.2,0,l+.06],[o,0,l+.06],s,.015),e.beam(m,[n.x-1.2,0,d-.75],[u+.3,0,d-.75],p,.02),e.beam(f?h:c,[o-.03,0,l-.075],[o,0,l-.075],.11,.032),f||e.pane([o-.034,0,l-.075],.1,.025);let g=[n.x+(f?.4:.44),n.y,n.z-(f?.48:.4)],_=f?.23:.18,v=f?.75:.42,y=[Math.cos(v),0,-Math.sin(v)],b=[Math.sin(v),0,Math.cos(v)],x=(e,t,n)=>[0,1,2].map(r=>g[r]+(r===1?Math.cos(e)*t:0)+Math.sin(e)*t*b[r]+n*y[r]);e.hub=g,e.sheet(Array.from({length:33},(e,t)=>Array.from({length:9},(e,n)=>x(t/32*2*Math.PI,_+.016*Math.cos(n/8*2*Math.PI),-.016*Math.sin(-n/8*2*Math.PI)))),()=>141);for(let t of[0,Math.PI,-Math.PI/2]){let n=t+Math.PI/2,r=(e,r)=>{let i=x(t,e,.005),a=x(n,r*.022,0);return[0,1,2].map(e=>i[e]+a[e]-g[e])};e.quad(141,r(.04,1),r(_,1),r(_,-1),r(.04,-1)),e.quad(141,r(.04,-1),r(_,-1),r(_,1),r(.04,1))}for(let t=0;t<16;t++)e.quad(141,x(0,0,-.015),x((t+1)/16*2*Math.PI,.06,-.005),x(t/16*2*Math.PI,.06,-.005),x(0,0,-.015));e.hub=[0,0,0]}(r,n),{v:r.v,open:b,shut:D}}(e,t)),r},k=e=>i[e].seat;function A(){let e=[],t=[!1,!0].flatMap(e=>i.map((t,n)=>O(n,e))),n=0;for(let r of t)e.push([n,r.shut]),n+=r.shut;let r=new Float32Array(n*8);return t.forEach((t,n)=>r.set(t.v.slice(0,t.shut*8),e[n][0]*8)),{data:r,runs:e}}var j=i.length,M=e=>e.toFixed(4),N=e=>e.map(M).join(`, `),P=e=>`vec4f(${N(e)})`,F=e=>`vec2f(${N(e)})`,I=(e,t)=>`const ${e} = array<f32, ${j}>(${N(t)});`,L=(e,t)=>`const ${e} = array<vec4f, ${j}>(${t.map(P).join(`, `)});`,R=(e,t)=>`const ${e} = array<vec2f, ${j}>(${t.map(F).join(`, `)});`,z=e=>{let t=[...e.seams??[]];for(;t.length<4;)t.push(9999);return t.slice(0,4)},B=e=>{let t=[...e.wheel.axles];for(;t.length<4;)t.push(9999);return t.slice(0,4)},V=e=>e?[...e]:[0,0,0,0],H=e=>e?[e[0],e[1],e[2],0]:[0,0,0,0],U=e=>{let t=e?.doors?.x??[];return[t[0]?.[0]??0,t[0]?.[1]??0,t[1]?.[0]??0,t[1]?.[1]??0]},W=`
fn lustre(c: vec3f, n: vec3f, look: vec3f, lit: f32, shine: f32, gloss: f32, open: f32) -> vec3f {
  let light = ambient(n) * mix(0.75, 1.0, open) + scene.sunCol.rgb * lit * max(dot(n, scene.sun.xyz), 0.0) * mix(0.35, 1.0, open);
  let refl = reflect(look, n); let fresnel = shine + (1.0 - shine) * pow(1.0 - clamp(-dot(look, n), 0.0, 1.0), 5.0) * min(1.0, shine * 13.0);
  let env = mix(scene.ground.rgb * 0.35, sky(vec3f(refl.xy, max(refl.z, 0.0))), smoothstep(-0.08, 0.12, refl.z)); let spark = pow(max(dot(refl, scene.sun.xyz), 0.0), 260.0) * 5.0 * gloss * lit;
  return c * light + env * fresnel * mix(0.6, 1.0, lit) + scene.sunCol.rgb * spark * step(0.03, shine);
}
`,G=t+`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
`+e+W+`
struct Rig { front: vec3f, rear: vec3f, kind: u32, paint: u32, spin: f32, steer: f32, hands: f32, lean: f32, dip: f32, braking: f32, inside: f32, size: f32, fade: f32, nearer: f32, /** 1 with its lights off */ off: f32 }
${I(`HALF`,r)} ${I(`LONG`,i.map(e=>e.long))} ${I(`TALL`,n)} ${I(`NOSE`,i.map(e=>e.base/2+e.nose))}
${I(`ROUND`,i.map(e=>e.wheel.r))} ${I(`WAIST`,i.map(e=>e.body.waist))} ${I(`CLEAR`,i.map(e=>e.body.clearance))} ${I(`SPOKES`,i.map(e=>e.wheel.spokes))} ${I(`STYLE`,a)}
${L(`SEAMS`,i.map(e=>z(e.body)))} ${L(`AXLES`,i.map(B))}
${L(`CARGO`,i.map(e=>{let t=e.body.cargo;return t?[+!!t.painted,t.rib,t.ribFreq,0]:[0,0,0,0]}))}
${L(`WIN1`,i.map(e=>V(e.body.coach?.side1)))} ${L(`WIN2`,i.map(e=>V(e.body.coach?.side2)))}
${L(`FRONT1`,i.map(e=>H(e.body.coach?.front1)))} ${L(`FRONT2`,i.map(e=>H(e.body.coach?.front2)))}
${L(`REAR1`,i.map(e=>H(e.body.coach?.rear1)))} ${L(`REAR2`,i.map(e=>H(e.body.coach?.rear2)))}
${L(`DOORS`,i.map(e=>U(e.body.coach)))} ${R(`DOORZ`,i.map(e=>e.body.coach?.doors?.z??[0,0]))}
${L(`BOARD`,i.map(e=>{let t=e.body.coach?.board;return t?[t[0],t[1],t[2],0]:[0,0,0,0]}))}
${L(`BOXED`,i.map(e=>{let t=e.body.cargo;return t?[t.floor,t.top,t.x0,t.x1]:[0,0,0,0]}))} ${L(`LINE`,i.map(e=>e.body.line??[0,0,0,0]))} ${L(`CABIN`,i.map((e,t)=>[...v[t],e.body.roof,e.body.panel??-999]))}
${L(`LAMPF`,i.map(e=>e.body.lamps.front))} ${L(`LAMPR`,i.map(e=>e.body.lamps.rear))} ${R(`PLATES`,i.map(e=>e.body.plates))} ${I(`SILL`,i.map(e=>e.body.sill??.27))}
${R(`PANE`,i.map(e=>e.body.coach?.pane??[999,0]))}
struct V { @builtin(position) pos: vec4f, @location(0) p: vec3f, @location(1) n: vec3f, @location(2) rel: vec3f, @location(3) lit: f32, @location(4) @interpolate(flat) role: u32, @location(5) @interpolate(flat) kind: u32, @location(6) @interpolate(flat) paint: u32, @location(7) @interpolate(flat) braking: f32, @location(8) @interpolate(flat) ahead: vec3f, @location(9) @interpolate(flat) fade: f32, @location(10) @interpolate(flat) on: f32 }
fn nothing() -> V { var o: V; o.pos = vec4f(0.0, 0.0, -1.0, 1.0); return o; }
fn pick4(v: vec4f, i: u32) -> f32 { if (i == 0u) { return v.x; } if (i == 1u) { return v.y; } if (i == 2u) { return v.z; } return v.w; }
fn placed(rel: vec3f) -> vec4f { var p = view.vp * vec4f(rel, 1.0); p.z *= 1.0021; return p; }   // as in simple.ts: the road is drawn nearer by a hair
fn about(v: vec3f, k: vec3f, a: f32) -> vec3f { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
fn body(r: Rig, at: vec3f, tag: u32, hub: vec3f) -> V {
  let flags = tag >> 24u; let role = flags & 31u; if (r.size <= 0.0 || r.fade <= 0.0) { return nothing(); }
  let f = normalize(r.front - r.rear); let l = normalize(vec3f(-f.y, f.x, 0.0)); let up = cross(f, l); let mid = (r.front + r.rear) * 0.5;
  var p = at; var n = normalize(unpack4x8snorm(tag).xyz); var o: V; o.p = p; o.n = n;
  if ((flags & 32u) != 0u) {
    o.p = p - hub; o.p.y = select(-1.0, 1.0, hub.y > 0.0); let c = cos(r.spin); let s = sin(r.spin); let q = p - hub; p = hub + vec3f(q.x * c + q.z * s, q.y, q.z * c - q.x * s); n = vec3f(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
    if ((flags & ${_}u) != 0u) { let a = cos(r.steer); let b = sin(r.steer); let e = p - hub; p = hub + vec3f(e.x * a + e.y * b, e.y * a - e.x * b, e.z); n = vec3f(n.x * a + n.y * b, n.y * a - n.x * b, n.z); }
  } else {
    if ((flags & 128u) != 0u) { let k = normalize(vec3f(1.0, 0.0, -0.45)); p = hub + about(p - hub, k, r.hands); n = about(n, k, r.hands); }
    // the body leans and dips on its springs; the wheels do not
    p = vec3f(p.x + p.z * r.dip, p.y - p.z * r.lean, p.z - p.x * r.dip + p.y * r.lean);
  }
  o.rel = mid + (f * p.x + l * p.y + up * p.z) * r.size; o.n = f * n.x + l * n.y + up * n.z; o.pos = placed(o.rel); o.pos.z *= 1.0 + r.nearer; o.fade = r.fade; o.role = role; o.kind = r.kind; o.paint = r.paint; o.braking = r.braking; o.ahead = f; o.on = 1.0 - r.off;
  o.lit = sunlight(mid + up * 1.2 + f * p.x * 0.8, vec3f(0, 0, 1)) / max(scene.sun.z, 0.02); return o;
}
/** Shadow, headlight beam and the glow of lamps: flat cards, light and shade only. */
fn card(r: Rig, role: u32, c: vec2f, side: f32) -> V {
  let f = normalize(r.front - r.rear); let l = normalize(vec3f(-f.y, f.x, 0.0)); let mid = (r.front + r.rear) * 0.5; let x1 = NOSE[r.kind]; let x0 = x1 - LONG[r.kind]; let w = HALF[r.kind]; var o: V; o.role = role; o.p = vec3f(c, 0.0); o.kind = r.kind; o.braking = r.braking; o.ahead = f; o.fade = r.fade; if (r.size <= 0.0 || r.fade <= 0.0) { return nothing(); }
  if (role == 20u) {
    o.lit = sunlight(mid + vec3f(0, 0, 1), vec3f(0, 0, 1)) / max(scene.sun.z, 0.02); let lean = -scene.sun.xy / max(scene.sun.z, 0.35) * TALL[r.kind] * 0.4 * o.lit;
    o.rel = mid + f * ((x0 + x1) * 0.5 + c.x * (LONG[r.kind] * 0.5 + 0.25)) + l * c.y * (w + 0.25) + vec3f(lean, 0.03);
  } else {
    if (scene.night <= 0.0 || r.off > 0.0) { return nothing(); }
    if (role == 21u) { let t = c.x * 0.5 + 0.5; o.rel = mid + f * (x1 + t * 42.0) + l * c.y * (1.6 + t * 9.0) + vec3f(0, 0, 0.05); }
    else {
      let back = role == 23u; if (r.inside > 0.0) { return nothing(); } let lamp = select(LAMPF[r.kind], LAMPR[r.kind], back); let at = mid + f * select(x1 + 0.06, x0 - 0.06, back) + l * side * lamp.x + vec3f(0, 0, lamp.y); let d = length(at); let seen = dot(f, at) / d * select(-1.0, 1.0, back); if (seen <= 0.05) { return nothing(); }
      let far = smoothstep(20.0, 90.0, d); o.p.z = mix(3.0, 2.0, far);   // a tight glow beside you, the round one of the simple shapes far off
      o.lit = smoothstep(0.05, 0.4, seen); o.rel = at + (normalize(scene.inv0.xyz) * c.x + normalize(scene.inv1.xyz) * c.y) * max(select(0.72, 0.42 + 0.14 * r.braking, back), 1.4 * d / view.px);
    }
  }
  o.pos = placed(o.rel); return o;
}
/** The cards of one vehicle, six corners each: shadow and beam, drawn before the body, then two headlights and two tail lights, drawn after it. */
fn shade(r: Rig, vi: u32) -> V {
  let at = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1))[vi % 6u]; let q = vi / 6u;
  return card(r, array<u32, 6>(20u, 21u, 22u, 22u, 23u, 23u)[q], at, select(-1.0, 1.0, q % 2u == 0u));
}
/** A painted line: thinner than a pixel, it fades instead of staying a pixel wide. */
fn line(d: f32, w: f32) -> f32 { let e = max(fwidth(d), 0.002); return (1.0 - smoothstep(w, w + e, abs(d))) * min(1.0, 2.5 * w / e); }
/** Stripes, of which a share is filled: once too fine to draw, only their average is left. */
fn slats(v: f32, duty: f32) -> f32 { return mix(step(1.0 - duty, fract(v)), duty, smoothstep(0.2, 0.7, fwidth(v))); }
fn spot(d: vec2f, r: f32) -> f32 { let q = length(d); let e = max(fwidth(q), 0.002); return 1.0 - smoothstep(r - e, r + e, q); }
fn within(v: f32, a: f32, b: f32) -> f32 { let e = max(fwidth(v), 0.002); return smoothstep(a - e, a + e, v) * (1.0 - smoothstep(b - e, b + e, v)); }
@fragment fn fs(v: V) -> @location(0) vec4f { return looks(v) * v.fade; }
fn looks(v: V) -> vec4f {
  let k = v.kind; let p = v.p; let night = scene.night * select(1.0, v.on, v.role < 20u);
  let sy = abs(p.y); let r = ROUND[k];
  if (v.role == 20u) { let q = 1.0 - max(abs(p.x), abs(p.y)); return vec4f(0.0, 0.0, 0.0, smoothstep(0.0, 0.35, q) * mix(0.38, 0.6, v.lit) * (1.0 - 0.4 * night)); }
  if (v.role == 21u) { let t = p.x * 0.5 + 0.5; let y = abs(p.y) * (1.6 + t * 9.0); let two = exp(-pow((y - 0.7) / (0.8 + t * 5.0), 2.0)); return vec4f(vec3f(0.62, 0.56, 0.44) * night * two * smoothstep(0.0, 0.1, t) * pow(1.0 - t, 1.6) * (1.0 - smoothstep(0.7, 1.0, abs(p.y))), 0.0); }
  if (v.role == 22u || v.role == 23u) { let q = clamp(1.0 - dot(p.xy, p.xy), 0.0, 1.0); return vec4f(select(vec3f(0.85, 0.07, 0.04) * (0.6 + 0.5 * v.braking), vec3f(0.95, 0.9, 0.75), v.role == 22u) * pow(q, p.z) * v.lit * night, 0.0); }
  let look = normalize(v.rel); var n = normalize(v.n); if (dot(n, look) > 0.0 && v.role >= ${m}u) { n = -n; }
  let paint = hex(v.paint); var c = paint; var shine = 0.05; var gloss = 1.0; var glow = vec3f(0.0); let flank = f32(abs(dot(n, normalize(cross(v.ahead, vec3f(0, 0, 1))))) > 0.7);
  let end = f32(abs(dot(n, v.ahead)) > 0.75); let front = end * f32(p.x > 0.0);
  let axles = AXLES[k]; var arch = 99.0; for (var i = 0u; i < 4u; i++) { let ax = pick4(axles, i); if (ax < 900.0) { arch = min(arch, length(vec2f(p.x - ax, p.z - r))); } }
  if ((v.role == ${o}u || v.role == ${p}u) && sy > HALF[k] * 0.6 && arch < r * 1.17) { discard; }
  let seams = SEAMS[k];
  switch v.role {
    case ${o}u: {
      let x1 = NOSE[k]; let x0 = x1 - LONG[k]; let w = HALF[k]; let fore = p.x > 0.0;
      if (p.z < WAIST[k] + 0.02) {
        var doors = 0.0; var grip = 0.0;
        for (var i = 0u; i < 4u; i++) { let s = pick4(seams, i); if (s < 900.0) { doors += line(p.x - s, 0.006); grip += within(p.x, s + 0.09, s + 0.26) * within(p.z, WAIST[k] - 0.165, WAIST[k] - 0.135); } }
        c = mix(c, c * 0.15, clamp(doors, 0.0, 1.0) * flank * step(0.3, p.z));
        c = mix(c, c * 0.55 + 0.05, clamp(grip, 0.0, 1.0) * flank);
        c *= 1.0 - 0.16 * line(p.z - (WAIST[k] - 0.24), 0.012) * flank;                                         // the crease along the doors
        // the bonnet's edges, and the lid behind
        let flat_ = f32(n.z > 0.72); c = mix(c, c * 0.3, line(sy - w * 0.74, 0.004) * flat_ * f32(p.x > LINE[k].w - 0.1 && p.x < x1 - 0.2));
      }
      if (STYLE[k] == 1.0 && flank > 0.5 && p.z > WAIST[k]) { c = mix(c, c * 0.35, line(p.x - (SEAMS[k].x - 1.25), 0.006)); }
      let black = vec3f(0.014, 0.015, 0.017);
      if (fore && p.x > x1 - 0.5) {
        let l = LAMPF[k]; let inner = l.x - l.z; let s = clamp((sy - inner) / (w - inner), 0.0, 1.0); let lo = l.y - l.w + 0.045 * s; let hi = l.y + l.w + 0.03 * s;
        // a slim grille between the lamps, a wide mouth below, and the plate between them
        let bars = black + 0.022 * slats(p.z * 38.0, 0.45); let mouth = within(p.z, SILL[k] - 0.02, l.y - l.w - 0.115) * within(sy, -1.0, w * 0.66 - 0.35 * (p.z - SILL[k]));
        let upper = within(p.z, lo - 0.01, hi - 0.012) * within(sy, -1.0, inner + 0.01); let dark = max(mouth, upper);
        c = mix(c, bars, dark); shine = mix(shine, 0.07, dark); gloss = mix(gloss, 0.3, dark);
        let tip = within(p.x, x1 - 0.42 + 0.5 * (hi - p.z), 99.0); let lamp = within(p.z, lo, hi) * within(sy, inner, 9.0) * tip;
        let eyes = max(spot(vec2f(sy - mix(inner, w, 0.28), p.z - mix(lo, hi, 0.52)), l.w * 0.72), spot(vec2f(sy - mix(inner, w, 0.62), p.z - mix(lo, hi, 0.56)), l.w * 0.66)); let strip = within(p.z, lo, lo + 0.016);
        c = mix(c, mix(vec3f(0.1, 0.11, 0.12), vec3f(0.78, 0.8, 0.82), max(eyes, strip)), lamp); shine = mix(shine, 0.12, lamp); glow = vec3f(2.4, 2.2, 1.8) * night * lamp * max(eyes, strip * 0.5);
        let tag = plate(p.y, p.z - PLATES[k].x, front); c = mix(c, tag.rgb, tag.a); gloss *= 1.0 - tag.a;
      } else if (!fore && p.x < x0 + 0.42) {
        let l = LAMPR[k]; let inner = l.x - l.z; let s = clamp((sy - inner) / (w - inner), 0.0, 1.0); let lo = l.y - l.w - 0.02 * s; let hi = l.y + l.w + 0.02 * s; let back = end * (1.0 - front);
        c = mix(c, c * 0.25, line(sy - w * 0.8, 0.005) * back * step(hi, p.z)); c = mix(c, c * 0.25, line(p.z - (PLATES[k].y - 0.14), 0.005) * back);
        if (STYLE[k] == 1.0) { c = mix(c, c * 0.25, line(p.y, 0.008) * back); }
        let lamp = within(p.z, lo, hi) * within(sy, inner, 9.0) * within(p.x, -99.0, x0 + 0.3 - 0.6 * (hi - p.z)); let bar = within(p.z, l.y - 0.018, l.y + 0.018);
        c = mix(c, mix(vec3f(0.2, 0.006, 0.006), vec3f(0.5, 0.02, 0.015), bar), lamp); shine = mix(shine, 0.1, lamp); glow = vec3f(1.1, 0.03, 0.02) * (night * (0.25 + 0.5 * bar) + v.braking * (0.7 + bar)) * lamp;
        let tag = plate(p.y, p.z - PLATES[k].y, back); c = mix(c, tag.rgb, tag.a); gloss *= 1.0 - tag.a;
      }
      let sill = 1.0 - within(p.z, SILL[k] + 0.06 * f32(!fore) * end, 99.0); c = mix(c, black * 1.6, sill); shine = mix(shine, 0.03, sill); gloss = mix(gloss, 0.1, sill);
    }
    case ${s}u: {
      // one skin from the belt to the roof: how far up it a point is says where the pillars stand
      let line4 = LINE[k]; let cab = CABIN[k]; let u = (p.z - WAIST[k]) / (cab.z - 0.05 - WAIST[k]); let w = HALF[k] * mix(cab.x, cab.y, u); let xr = mix(line4.x, line4.y, u); let xf = mix(line4.w, line4.z, u);
      let high = within(u, 0.05, 0.93); let side = flank * high * within(p.x, max(xr + 0.16, cab.w), xf - 0.17); let ends = high * within(sy, -1.0, w - 0.1) * f32(p.x > xf - 0.3 || p.x < xr + 0.22) * (1.0 - flank);
      let rim_ = flank * within(u, 0.0, 0.97) * within(p.x, max(xr + 0.11, cab.w - 0.05), xf - 0.12); let glass = max(side, ends); var post = 0.0;
      for (var i = 0u; i < 4u; i++) { let s = pick4(seams, i); if (s < 900.0) { post += line(p.x - s, select(0.03, 0.045, i == 0u)); } }
      let black = vec3f(0.01, 0.011, 0.013); c = mix(c, black, rim_); c = mix(c, vec3f(0.012, 0.016, 0.018), glass); shine = mix(shine, 0.1, max(glass, rim_ * 0.6));
      c = mix(c, black, clamp(post, 0.0, 1.0) * side); shine *= 1.0 - 0.7 * clamp(post, 0.0, 1.0) * side;
    }
    case ${c}u: { c = vec3f(0.014); shine = 0.02; gloss = 0.0; }
    case ${l}u: { c = vec3f(0.045, 0.048, 0.052); shine = 0.08; gloss = 0.25; }
    case 3u: {
      let q = length(p.xz) / r; let a = atan2(p.z, p.x); let spokes = SPOKES[k]; let s = abs(fract(a / 6.2832 * spokes) - 0.5) * 6.2832 / spokes * q; let e = max(fwidth(q), 0.004);
      let solid = mix(max(max(1.0 - smoothstep(0.085, 0.085 + e, s), smoothstep(0.545, 0.545 + e, q)), 1.0 - smoothstep(0.14, 0.14 + e, q)), 0.6, smoothstep(0.1, 0.35, e)); let tyre = smoothstep(0.62 - e * 0.5, 0.62 + e * 0.5, q);
      c = mix(mix(vec3f(0.012), vec3f(0.4, 0.41, 0.43), solid), vec3f(0.016) + 0.01 * line(q - 0.8, 0.02), tyre); shine = mix(0.2 * solid, 0.02, tyre); gloss = 1.0 - tyre;
    }
    case ${u}u: { c = vec3f(0.75, 0.74, 0.6); glow = vec3f(0.3, 0.55, 0.25) * night; }
    case ${d}u: { let q = abs(fract(p.x / .55) - 0.5) * .55; let vent = line(q, .026); c = vec3f(0.56, 0.58, 0.58) * (1.0 - 0.28 * vent); shine = 0.08; gloss = 0.3; }
    case ${f}u: {
      let cargo = CARGO[k]; c = mix(vec3f(0.73, 0.72, 0.68), paint * 0.9, cargo.x);
      if (cargo.y > 0.0) { c *= 1.0 - cargo.y * slats(p.x * cargo.z, 0.5) * flank; }
      let rear = (1.0 - front) * end; let seam = line(p.y, 0.012) * rear; c = mix(c, c * 0.35, clamp(seam, 0.0, 1.0));
      let hold = BOXED[k]; let frame = clamp(1.0 - within(p.z, hold.x + 0.07, hold.y - 0.05) * mix(within(p.x, hold.z + 0.05, hold.w - 0.05), within(sy, -1.0, HALF[k] - 0.05), end), 0.0, 1.0) * max(flank, end);
      c = mix(c, vec3f(0.045, 0.048, 0.052), max(frame, line(sy - HALF[k] * 0.3, 0.016) * rear * within(p.z, hold.x + 0.12, hold.y - 0.1)));
      gloss = 0.3;
    }
    case ${p}u: {
      let g = coach(k, p, flank, front, end); c = mix(paint, g.rgb, min(g.a, 1.0)); if (g.a > 0.5) { shine = 0.09; } if (g.a > 1.5) { glow = vec3f(1.2, 0.55, 0.05) * g.r; shine = 0.03; }
      glow += vec3f(0.5, 0.45, 0.33) * night * 0.4 * f32(g.a > 0.5 && g.a < 1.1 && STYLE[k] == 3.0) * flank;
      let low = CLEAR[k]; if (STYLE[k] == 2.0) { let grille = front * within(p.z, low + 0.36, low + 0.58) * within(sy, -1.0, HALF[k] * 0.5); c = mix(c, vec3f(0.014) + 0.03 * slats(p.z * 18.0, 0.4), grille); shine = mix(shine, 0.05, grille); }
      let skirt = 1.0 - within(p.z, low + 0.3, 99.0); c = mix(c, vec3f(0.03, 0.032, 0.036), skirt); shine = mix(shine, 0.04, skirt); gloss = mix(gloss, 0.2, skirt);
      let a = LAMPF[k]; let b = LAMPR[k]; let back = end * (1.0 - front);
      let eye = front * within(sy, a.x - a.z, a.x + a.z) * within(p.z, a.y - a.w, a.y + a.w); let bulb = max(spot(vec2f(sy - a.x + a.z * 0.45, p.z - a.y), a.w * 0.8), spot(vec2f(sy - a.x - a.z * 0.45, p.z - a.y), a.w * 0.8));
      c = mix(c, mix(vec3f(0.07), vec3f(0.78, 0.8, 0.82), bulb), eye); shine = mix(shine, 0.12, eye); glow += vec3f(2.4, 2.2, 1.8) * night * eye * bulb;
      let tail = back * within(sy, b.x - b.z, b.x + b.z) * within(p.z, b.y - b.w, b.y + b.w); let amber = step(b.y + b.w * 0.5, p.z) * step(0.1, b.w);
      c = mix(c, mix(vec3f(0.34, 0.012, 0.01), vec3f(0.55, 0.2, 0.02), amber), tail); glow += vec3f(1.1, 0.03, 0.02) * (night * 0.5 + v.braking * 1.5) * tail * (1.0 - amber);
      let tag = plate(p.y, p.z - select(PLATES[k].y, PLATES[k].x, p.x > 0.0), end); c = mix(c, tag.rgb, tag.a); gloss *= 1.0 - tag.a;
    }
    case ${m}u: { c = vec3f(0.05, 0.051, 0.056) * (1.0 - 0.35 * line(p.y, 0.004)); shine = 0.0; gloss = 0.0; }
    case ${h}u: { c = vec3f(0.032); shine = 0.0; gloss = 0.0; glow = vec3f(0.03, 0.09, 0.12) * end * (1.0 - front) * (0.3 + night); }
    case 13u: { c = vec3f(0.02); shine = 0.015; gloss = 0.0; }
    case ${g}u: { c = vec3f(0.01); shine = 0.65; gloss = 0.0; }
    default: {}
  }
  if ((v.role == ${o}u || v.role == ${p}u) && sy > HALF[k] * 0.6 && arch < r * 1.27) {
    let lip = smoothstep(r * 1.16, r * 1.19, arch) * (1.0 - smoothstep(r * 1.22, r * 1.27, arch));
    c = mix(c, mix(c * 0.45, vec3f(0.032, 0.035, 0.038), f32(SILL[k] > 0.3)), lip * 0.85); shine = mix(shine, 0.04, lip); gloss = mix(gloss, 0.2, lip);
  }
  return finish(lustre(c, n, look, v.lit, shine, gloss, select(1.0, 0.0, v.role >= ${m}u && v.role <= ${g}u)) + glow, v.rel);
}
/** A number plate: white on black, its letters a pattern of their own that stands for no one's. */
fn plate(y: f32, z: f32, on: f32) -> vec4f {
  let q = vec2f(y / 0.5 + 0.5, z / 0.11 + 0.5); let all = within(q.x, 0.0, 1.0) * within(q.y, 0.0, 1.0) * on; if (all <= 0.0) { return vec4f(0.0); }
  let at = (q.x - 0.06) / 0.88 * 8.0; let cell = floor(at); let g = floor(vec2f((fract(at) - 0.14) / 0.72 * 3.0, (q.y - 0.2) / 0.6 * 5.0)); let box = f32(g.x >= 0.0 && g.x < 3.0 && g.y >= 0.0 && g.y < 5.0 && cell >= 0.0 && cell < 8.0);
  let ink = box * f32(g.x == 0.0 || fract(sin(dot(vec3f(g, cell), vec3f(12.9, 78.2, 37.7))) * 437.5) > 0.5); return vec4f(vec3f(0.012) + 0.6 * mix(ink, 0.32, smoothstep(0.1, 0.5, fwidth(at))), all);
}
fn sideGlass(p: vec3f, flank: f32, l: vec4f, div: f32) -> f32 { return flank * within(p.z, l.x, l.y) * within(p.x, l.z, l.w) * div; }
fn sideFrame(p: vec3f, flank: f32, l: vec4f) -> f32 { return flank * max(within(p.z, l.x - .05, l.y + .05) * within(p.x, l.z - .05, l.w + .05) - within(p.z, l.x, l.y) * within(p.x, l.z, l.w), 0.0); }
fn endGlass(p: vec3f, end: f32, l: vec4f, half: f32) -> f32 { return end * within(p.z, l.x, l.y) * within(abs(p.y), -1.0, half * l.z); }
fn endFrame(p: vec3f, end: f32, l: vec4f, half: f32) -> f32 { return end * max(within(p.z, l.x - .05, l.y + .05) * within(abs(p.y), -1.0, half * l.z + .05) - within(p.z, l.x, l.y) * within(abs(p.y), -1.0, half * l.z), 0.0); }
fn doorGlass(p: vec3f, side: f32, dz: vec2f, x0: f32, x1: f32) -> f32 {
  if (x1 <= x0) { return 0.0; }
  let lo = min(dz.y, dz.x + .55);
  return side * within(p.x, x0, x1) * within(p.z, lo, dz.y) * (1.0 - line(p.x - (x0 + x1) * .5, .025));
}
fn doorFrame(p: vec3f, side: f32, dz: vec2f, x0: f32, x1: f32) -> f32 {
  if (x1 <= x0) { return 0.0; }
  let lo = min(dz.y, dz.x + .55);
  let outer = within(p.x, x0 - .04, x1 + .04) * within(p.z, dz.x, dz.y);
  let inner = within(p.x, x0, x1) * within(p.z, lo, dz.y);
  let bar = line(p.x - (x0 + x1) * .5, .025) * within(p.x, x0, x1) * within(p.z, dz.x, dz.y);
  return side * max(max(outer - inner, 0.0), bar);
}
/** Windows, doors and the destination board of buses, and the cabs of lorries, all from the catalogue parameters. */
fn coach(k: u32, p: vec3f, flank: f32, front: f32, end: f32) -> vec4f {
  let glass = vec3f(0.018, 0.023, 0.028); let trim = vec3f(0.038, 0.041, 0.045); let x1 = NOSE[k]; let pane = PANE[k];
  let div = select(1.0, 1.0 - line(abs(fract((x1 - p.x) / pane.x) - 0.5) * pane.x, pane.y), pane.x < 100.0);
  var on = 0.0; var frame = 0.0;
  let w1 = WIN1[k]; if (w1.y > w1.x) { on = max(on, sideGlass(p, flank, w1, div)); frame = max(frame, max(sideFrame(p, flank, w1), sideGlass(p, flank, w1, 1.0 - div))); }
  let w2 = WIN2[k]; if (w2.y > w2.x) { on = max(on, sideGlass(p, flank, w2, div)); frame = max(frame, max(sideFrame(p, flank, w2), sideGlass(p, flank, w2, 1.0 - div))); }
  let f1 = FRONT1[k]; if (f1.y > f1.x) { on = max(on, endGlass(p, front, f1, HALF[k])); frame = max(frame, endFrame(p, front, f1, HALF[k])); }
  let f2 = FRONT2[k]; if (f2.y > f2.x) { on = max(on, endGlass(p, front, f2, HALF[k])); frame = max(frame, endFrame(p, front, f2, HALF[k])); }
  let r1 = REAR1[k]; if (r1.y > r1.x) { on = max(on, endGlass(p, end * (1.0 - front), r1, HALF[k])); frame = max(frame, endFrame(p, end * (1.0 - front), r1, HALF[k])); }
  let r2 = REAR2[k]; if (r2.y > r2.x) { on = max(on, endGlass(p, end * (1.0 - front), r2, HALF[k])); frame = max(frame, endFrame(p, end * (1.0 - front), r2, HALF[k])); }
  let dz = DOORZ[k]; let dx = DOORS[k]; let side = f32(p.y > 0.0) * flank;
  if (dz.y > dz.x) {
    on = max(on, max(doorGlass(p, side, dz, dx.x, dx.y), doorGlass(p, side, dz, dx.z, dx.w)));
    frame = max(frame, max(doorFrame(p, side, dz, dx.x, dx.y), doorFrame(p, side, dz, dx.z, dx.w)));
  }
  let bd = BOARD[k]; let board = front * within(p.z, bd.x, bd.x + bd.y) * within(abs(p.y), -1.0, HALF[k] * bd.z) * step(0.01, bd.y);
  if (board > 0.5) {
    let q = vec2f((p.y + HALF[k] * bd.z) / max(2.0 * HALF[k] * bd.z, .01), (p.z - bd.x) / max(bd.y, .01));
    let route = step(.06, q.x) * step(q.x, .22) * step(.22, q.y) * step(q.y, .78);
    let row = floor((q.y - .08) * 2.6); let cell = floor((q.x - .28) * 14.0); let fade = smoothstep(.1, .5, fwidth(q.y * 3.3));
    let steps = step(.28, q.x) * step(q.x, .94) * step(0.0, row) * step(row, 1.99) * step(.28, q.y) * step(q.y, .8);
    let lit = step(.22, fract(q.y * 3.3)) * step(fract(q.y * 3.3), .46) * step(.35, fract(cell * 0.37 + row * 0.61));
    let glow = mix(max(route, steps * lit), .22, fade);
    let dark = vec3f(0.018, 0.02, 0.018); return vec4f(mix(dark, vec3f(0.98, 0.6, 0.08), glow), 2.0);
  }
  if (STYLE[k] == 3.0) { let mask = front * within(p.z, FRONT1[k].x - .07, bd.x + bd.y + .05) * within(abs(p.y), -1.0, HALF[k] * .97); if (mask > on) { return vec4f(vec3f(.02, .022, .026), min(mask * 1.25, 1.25)); } }
  if (frame > on) { return vec4f(mix(trim, glass, clamp(on, 0.0, 1.0)), 1.25); }
  if (on > 0.5) { return vec4f(glass, 1.0); }
  return vec4f(glass, 0.0);
}
`,K=1/120,q=9.8,J=i.map(e=>({wide:e.half,tall:e.tall,...e.handling})),Y=(e,t,n)=>Math.min(n,Math.max(t,e)),X=class{kind;x=0;y=0;front=0;rear=0;yaw=0;vx=0;vy=0;steer=0;turning=0;spin=0;roll=0;dip=0;heave=0;hit=0;kerb=0;braking=!1;wet=!1;fall=[0,0];safe={x:0,y:0,yaw:0,front:0,rear:0};rollV=0;dipV=0;heaveV=0;wasFL=NaN;wasFR=NaN;gearWas=0;constructor(e=0){this.kind=e}get z(){return(this.front+this.rear)/2}get base(){return i[this.kind].base}get pitch(){return Math.atan2(this.front-this.rear,this.base)}get speed(){return this.vx*Math.sin(this.yaw)+this.vy*Math.cos(this.yaw)}get lead(){let e=i[this.kind];return e.base/2+e.nose-e.long/2}place(e,t,n,r,i){this.x=e,this.y=t,this.yaw=r,this.vx=this.vy=this.steer=this.turning=this.roll=this.dip=this.heave=this.hit=this.kerb=0,this.rollV=this.dipV=this.heaveV=0,this.wasFL=this.wasFR=NaN,this.gearWas=0,this.fall=[0,0],this.wet=!1;let a=Math.sin(r)*this.base/2,o=Math.cos(r)*this.base/2;this.front=i.floor(e+a,t+o,n).z,this.rear=i.floor(e-a,t-o,n).z,this.keep()}keep(){this.safe={x:this.x,y:this.y,yaw:this.yaw,front:this.front,rear:this.rear}}step(e,t,n=K){let r=J[this.kind],i=Math.sin(this.yaw),a=Math.cos(this.yaw),o=this.vx*i+this.vy*a,s=this.vx*a-this.vy*i,c=Math.abs(o),l=this.fall[0]===0||this.fall[1]===0,u=e.hand&&c>4,d=Math.min(.62,Math.atan(this.base/4.9),Math.atan(this.base*r.turn*(u?1.5:1)/Math.max(c*c,1))),f=Y(e.steer,-1,1)*d,p=Math.max(d,.02)*(f*this.steer<0||Math.abs(f)<Math.abs(this.steer)?6:3.2)*n,m=Math.sqrt(r.turn*10),h=Math.min(1,Math.abs(this.steer)/d)**2*Y((c-m*.6)/5,0,1);this.steer=Y(this.steer+Y(f-this.steer,-p,p),-d-.02,d+.02);let g=0;if(this.braking=!1,l){e.go&&o*e.go<-.4?(g=Math.sign(e.go)*r.brake*Math.abs(e.go)*(1-.35*h),this.braking=!0):e.go>0?g=e.go*r.pull*(1-(Math.max(0,o)/r.top)**2)*(1-.9*h):e.go<0&&(g=e.go*r.pull*.6*(1-Math.min(1,c/7)));let t=(e.go?.1:1.3)+9e-4*c*c*!e.go+(e.hand?6:0)+h*r.turn*.5*Y((c-m)/6,0,1);if(g-=q*.6*Math.sin(this.pitch),!e.go&&c<.4)g=o=0;else{let r=o+g*n,i=t*n;o=Math.abs(r)<=i&&!e.go?0:r-Math.sign(r)*i}let l=o/this.base*Math.tan(this.steer);s-=this.turning*this.base/2,this.turning=l,this.yaw+=l*n;let u=o*i+s*a,d=o*a-s*i;i=Math.sin(this.yaw),a=Math.cos(this.yaw),o=u*i+d*a,s=u*a-d*i;let f=(e.hand?4:26)*n;s+=l*this.base/2-Y(s,-f,f);let p=c*3.6,_=p<18?0:p<36?1:p<58?2:p<84?3:4;_>this.gearWas&&e.go>.3&&o>2&&(this.dipV+=.14),this.gearWas=_;let v=r.tall>2.4?1.35:1,y=Y(-l*o*.007*v,-.085,.085),b=Y(g*-.0038,-.035,.045);this.rollV+=((y-this.roll)*32-this.rollV*6.2)*n,this.dipV+=((b-this.dip)*36-this.dipV*7)*n,this.heaveV+=(-this.heave*58-this.heaveV*7.2)*n,this.roll=Y(this.roll+this.rollV*n,-.09,.09),this.dip=Y(this.dip+this.dipV*n,-.055,.06),this.heave=Y(this.heave+this.heaveV*n,-.12,.12)}this.vx=o*i+s*a,this.vy=o*a-s*i,this.x+=this.vx*n,this.y+=this.vy*n,this.spin=(this.spin+o*n/.33)%(2*Math.PI),this.bump(t),this.settle(t,n)}bump(e){let t=J[this.kind],n=i[this.kind],r=t.wide,a=n.long/2-r,o=Math.max(2,Math.ceil(a/r)+1);for(let t=0;t<o;t++){let i=this.lead-a+2*a*t/(o-1),s=Math.sin(this.yaw),c=Math.cos(this.yaw),l=this.x+s*i,u=this.y+c*i,d=(e,t,r,a=0,o=0)=>{this.x+=e*r,this.y+=t*r;let d=(c*e-s*t)*i*r/(n.long*n.long/5);this.yaw+=Y(d,-.05,.05);let f=(this.vx-a)*e+(this.vy-o)*t;f<0&&(this.hit=Math.max(this.hit,-f),this.vx-=e*f*1.15,this.vy-=t*f*1.15,this.vx*=.998,this.vy*=.998),s=Math.sin(this.yaw),c=Math.cos(this.yaw),l=this.x+s*i,u=this.y+c*i};for(let[t,n,i,a]of e.sides){let e=i-t,o=a-n,s=Y(((l-t)*e+(u-n)*o)/(e*e+o*o||1),0,1),c=l-t-e*s,f=u-n-o*s,p=Math.hypot(c,f);p<r&&p>1e-6&&d(c/p,f/p,r-p)}for(let t of e.others){if(Math.abs(t.z-this.z)>2.5)continue;let e=l-t.x,n=u-t.y,i=e*t.dx+n*t.dy,a=e*-t.dy+n*t.dx,o=Math.abs(i)-t.long,s=Math.abs(a)-t.wide,c,f,p;if(!(o>r||s>r)){if(o>0&&s>0){let e=Math.hypot(o,s);if(e>=r)continue;c=Math.sign(i)*o/e,f=Math.sign(a)*s/e,p=r-e}else o>s?(c=Math.sign(i)||1,f=0,p=r-o):(c=0,f=Math.sign(a)||1,p=r-s);d(c*t.dx-f*t.dy,c*t.dy+f*t.dx,Math.min(p,.3),t.dx*t.v,t.dy*t.v)}}}}settle(e,t){let n=J[this.kind],r=Math.sin(this.yaw),i=Math.cos(this.yaw),a=this.base/2,o=n.wide*.82,s=this.x+r*a,c=this.y+i*a,l=this.x-r*a,u=this.y-i*a,d=e.floor(s-i*o,c+r*o,this.front),f=e.floor(s+i*o,c-r*o,this.front),p=e.floor(l-i*o,u+r*o,this.rear),m=e.floor(l+i*o,u-r*o,this.rear),h=[{z:(d.z+f.z)*.5,deck:d.deck||f.deck,wet:!!(d.wet||f.wet)},{z:(p.z+m.z)*.5,deck:p.deck||m.deck,wet:!!(p.wet||m.wet)}],g=[this.front,this.rear];if(h.some((e,t)=>e.wet||e.z>g[t]+.9)){this.wet=h.some(e=>e.wet),this.hit=Math.max(this.hit,Math.hypot(this.vx,this.vy));let e=this.safe;this.x=e.x,this.y=e.y,this.yaw=e.yaw,this.front=e.front,this.rear=e.rear,this.vx*=-.2,this.vy*=-.2,this.wasFL=this.wasFR=NaN;return}let _=Math.hypot(this.vx,this.vy);if(Number.isFinite(this.wasFL)&&_>1.2){let e=Math.abs(d.z-this.wasFL)-_*t*.25,n=Math.abs(f.z-this.wasFR)-_*t*.25,r=Math.max(e,n);r>.055&&r<.45&&(this.heaveV+=Y(_*.045,.06,.35),this.rollV+=(d.z>f.z?1:-1)*Y(_*.035,.05,.28),this.kerb=Math.max(this.kerb,Y(_*.22,.3,2.2)))}this.wasFL=d.z,this.wasFR=f.z,h.forEach((e,n)=>{let r=g[n]-e.z;r>.25||this.fall[n]>0&&r>0?(this.fall[n]+=q*t,g[n]=Math.max(e.z,g[n]-this.fall[n]*t),g[n]===e.z&&(this.hit=Math.max(this.hit,this.fall[n]*.4),this.heaveV-=Math.min(.6,this.fall[n]*.08),this.fall[n]=0)):(this.fall[n]=0,g[n]-=r*Math.min(1,t*(r<0?30:22)))}),[this.front,this.rear]=g,this.keep()}},Z=32,Q=64;function $(e){let t=e.walls,n=new Uint32Array(4097),r=e=>Y(Math.floor(e/Z),0,63),i=new Uint32Array,a=n;for(let e of[0,1]){if(e){for(let e=0;e<4096;e++)n[e+1]+=n[e];i=new Uint32Array(n[4096]);for(let e=4096;e>0;e--)n[e]=n[e-1];n[0]=0,a=n.slice()}for(let o=0;o<t.length;o+=4){let s=t[o],c=t[o+1],l=(s&65535)/32,u=(s>>>16)/32,d=(c&65535)/32,f=(c>>>16)/32;for(let t=r(Math.min(u,f)),s=r(Math.max(u,f));t<=s;t++)for(let s=r(Math.min(l,d)),c=r(Math.max(l,d));s<=c;s++){let r=t*Q+s;e?i[a[r]++]=o:n[r]++}}}return{x:e.x-512,y:e.y-512,at:n,ids:i,walls:t}}var ee=class{done=new Map;tiles;constructor(e){this.tiles=e}ready(e,t,n=1){let r=n=>Math.hypot(Math.max(n.x-e,0,e-n.x-1e3),Math.max(n.y-t,0,t-n.y-1e3));for(let e of this.done.keys())r(e)>1200&&this.done.delete(e);let i=this.tiles().filter(e=>e.walls.length&&!this.done.has(e)&&r(e)<400).sort((e,t)=>r(e)-r(t));for(let e of i.slice(0,n))this.done.set(e,$(e));return i.length<=n}near(e,t,n,r,i){let a=[],o=new Set;for(let s of this.done.values()){let c=e-s.x,l=t-s.y;if(!(c<-n||l<-n||c>2048+n||l>2048+n)){o.clear();for(let e=Math.max(0,Math.floor((l-n)/Z));e<=Math.min(63,Math.floor((l+n)/Z));e++)for(let t=Math.max(0,Math.floor((c-n)/Z));t<=Math.min(63,Math.floor((c+n)/Z));t++){let u=e*Q+t;for(let e=s.at[u];e<s.at[u+1];e++){let t=s.ids[e];if(o.has(t))continue;o.add(t);let u=s.walls[t+2];if((u&65535)/100-60>i||(u>>>16)/100-60<r)continue;let d=s.walls[t],f=s.walls[t+1],p=(d&65535)/32,m=(d>>>16)/32,h=(f&65535)/32,g=(f>>>16)/32;Math.min(p,h)>c+n||Math.max(p,h)<c-n||Math.min(m,g)>l+n||Math.max(m,g)<l-n||a.push([p+s.x,m+s.y,h+s.x,g+s.y])}}}}return a}};function te(e,t){let n=(e,t,n)=>(e[2]-e[0])*(n-e[1])-(e[3]-e[1])*(t-e[0]);return n(e,t[0],t[1])*n(e,t[2],t[3])<0&&n(t,e[0],e[1])*n(t,e[2],e[3])<0}export{te as a,O as c,K as i,k as l,J as n,G as o,ee as r,W as s,X as t,A as u};