const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/drive-X0UnvtCZ.js","assets/car-OYoF9hEj.js","assets/traffic-CZr38xX2.js","assets/rolldown-runtime-P3Pd_6ND.js","assets/columns-EcfPnVmi.js","assets/times-BTeoXDP3.js","assets/roads-BIuy5i9E.js","assets/drive-BUGGHCPR.css","assets/lamps-kZ6MtBC0.js","assets/cells-D6U-5eeU.js","assets/simple-aPwcRDcv.js","assets/signals-Bsni2iyb.js","assets/signs-CD8MMEfb.js","assets/parked-BHB9bhdU.js","assets/vehicles-BOW-3X5Q.js","assets/furniture-DFbd4Gz-.js","assets/people-Cj2HXD6Y.js","assets/figures-BvuD-HFc.js","assets/life-CR6w3uqR.js","assets/rail-CaywHocp.js","assets/fleet-DqXHzzNh.js","assets/ships-Bbxvg7vs.js"])))=>i.map(i=>d[i]);
(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var V=(e,t,n)=>Math.min(n,Math.max(t,e)),k=(e,t,n)=>e+(t-e)*n,e=class{at=0;speed=0;set(e){this.at=e,this.speed=0}to(e,t,n,r){let i=this.at-e;i=Math.atan2(Math.sin(i),Math.cos(i));let a=2/n;for(let e=Math.min(t,.25);e>1e-6;e-=1/240){let t=Math.min(e,1/240);this.speed+=(-a*a*i-2*a*this.speed)*t,i+=this.speed*t}return Math.abs(i)>r&&(i+=(Math.sign(i)*r-i)*Math.min(1,t*8)),this.at=e+i,i}},sn=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],i=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],a=e=>{let t=Math.hypot(...e)||1;return[e[0]/t,e[1]/t,e[2]/t]};function o(e,t){let n=new Float64Array(16);for(let r=0;r<4;r++)for(let i=0;i<4;i++){let a=0;for(let n=0;n<4;n++)a+=e[n*4+i]*t[r*4+n];n[r*4+i]=a}return n}function s(e,t,n){return Float64Array.of(e[0],t[0],-n[0],0,e[1],t[1],-n[1],0,e[2],t[2],-n[2],0,0,0,0,1)}function c(e,t,n){let r=1/Math.tan(e/2);return Float64Array.of(r/t,0,0,0,0,r,0,0,0,0,0,-1,0,0,n,0)}function l(e){let t=t=>[e[t],e[4+t],e[8+t],e[12+t]],[n,r,i,a]=[t(0),t(1),t(2),t(3)],o=(e,t,n)=>e.map((e,r)=>e+n*t[r]);return[o(a,n,1),o(a,n,-1),o(a,r,1),o(a,r,-1),o(a,i,-1)].map(e=>{let t=Math.hypot(e[0],e[1],e[2])||1;return e.map(e=>e/t)})}function u(e,t,n=1.3521,r=103.8198){let i=2*Math.PI/365*(e-1+(t-12)/24),a=229.18*(75e-6+.001868*Math.cos(i)-.032077*Math.sin(i)-.014615*Math.cos(2*i)-.040849*Math.sin(2*i)),o=.006918-.399912*Math.cos(i)+.070257*Math.sin(i)-.006758*Math.cos(2*i)+907e-6*Math.sin(2*i)-.002697*Math.cos(3*i)+.00148*Math.sin(3*i),s=((t*60+a+4*r-480)/4-180)*Math.PI/180,c=n*Math.PI/180;return[-Math.cos(o)*Math.sin(s),Math.sin(o)*Math.cos(c)-Math.cos(o)*Math.sin(c)*Math.cos(s),Math.sin(c)*Math.sin(o)+Math.cos(c)*Math.cos(o)*Math.cos(s)]}var d=42*Math.PI/180,f=40,p=7e4,m=14,h=50,g=3.5,_=class e{cur;goal;w=1;h=1;eye=[0,0,0];right=[1,0,0];up=[0,0,1];fwd=[0,1,0];vp=new Float64Array(16);planes=[];walk=!1;mount=null;fov=d;near=.5;held=!1;rate=m;lift=0;rise=0;floor=null;z=0;trip=null;ground;constructor(e,t){this.cur={...e},this.goal={...e},this.ground=t,this.update(0)}update(e){if(this.mount)return this.ride(this.mount);this.fov=d;let t=this.goal,n=this.cur,r=1-Math.exp(-e*this.rate),a=this.trip;a&&(a.t=Math.min(1,a.t+e/a.seconds),Object.assign(t,a.at(a.t)),Object.assign(n,t),a.t===1&&(this.trip=null,a.done?.())),t.dist=V(t.dist,f,p),t.pitch=V(t.pitch,this.walk?-1.3:.06,this.walk?1.2:Math.PI/2-.001),t.x=V(t.x,1e3,59e3),t.y=V(t.y,15e3,55e3);let u=Math.hypot(t.x-n.x,t.y-n.y)/n.dist+Math.abs(Math.log(t.dist/n.dist))+Math.abs(t.yaw-n.yaw)+Math.abs(t.pitch-n.pitch),m=this.ground(n.x,n.y);this.walk&&this.floor&&(this.rise=this.floor(n.x,n.y)-m);let h=this.rise-this.lift,g=u>2e-4||!!a||Math.abs(h)>.01;g?(n.x+=(t.x-n.x)*r,n.y+=(t.y-n.y)*r,n.yaw+=(t.yaw-n.yaw)*r,n.pitch+=(t.pitch-n.pitch)*r,n.dist*=Math.exp(Math.log(t.dist/n.dist)*r),this.lift+=h*r):(Object.assign(n,t),this.lift=this.rise);let _=Math.cos(n.pitch),v=Math.sin(n.pitch),y=Math.sin(n.yaw),b=Math.cos(n.yaw);this.fwd=[y*_,b*_,-v],this.right=[b,-y,0],this.up=i(this.right,this.fwd),this.z=this.ground(n.x,n.y)+this.lift;let x=[n.x-this.fwd[0]*n.dist,n.y-this.fwd[1]*n.dist,this.z-this.fwd[2]*n.dist];return this.walk?(x[0]=n.x,x[1]=n.y,x[2]=this.z+1.7):x[2]=Math.max(x[2],this.ground(x[0],x[1])+3),this.eye=x,this.near=this.walk?.15:V(n.dist*.02,.5,60),this.vp=o(c(d,this.w/this.h,this.near),s(this.right,this.up,this.fwd)),this.planes=l(this.vp),g}ride(e){this.trip=null,Object.assign(this.goal,{x:e.eye[0],y:e.eye[1],dist:120,yaw:e.yaw,pitch:e.pitch}),Object.assign(this.cur,this.goal);let t=Math.cos(e.pitch),n=Math.sin(e.pitch),r=Math.sin(e.yaw),a=Math.cos(e.yaw),u=Math.cos(e.roll),d=Math.sin(e.roll),f=[a,-r,0];this.fwd=[r*t,a*t,-n];let p=i(f,this.fwd);return this.right=[0,1,2].map(e=>f[e]*u-p[e]*d),this.up=[0,1,2].map(e=>p[e]*u+f[e]*d),this.eye=e.eye,this.z=this.ground(e.eye[0],e.eye[1]),this.fov=e.fov,this.near=e.near,this.vp=o(c(e.fov,this.w/this.h,e.near),s(this.right,this.up,this.fwd)),this.planes=l(this.vp),e.moving}ray(e,t,n=[this.right,this.up,this.fwd]){let r=Math.tan(this.fov/2),i=(e/this.w*2-1)*r*this.w/this.h,o=(1-t/this.h*2)*r;return a([0,1,2].map(e=>n[0][e]*i+n[1][e]*o+n[2][e]))}hit(e,t){let n=this.ray(e,t);if(n[2]>-.02)return null;let r=(this.z-this.eye[2])/n[2];return r>this.cur.dist*12?null:[this.eye[0]+n[0]*r,this.eye[1]+n[1]*r]}project(e,t,n,r=[0,0,0]){let i=e-this.eye[0],a=t-this.eye[1],o=n-this.eye[2],s=this.vp,c=s[3]*i+s[7]*a+s[11]*o;if(c<=1)return null;let l=s[0]*i+s[4]*a+s[8]*o,u=s[1]*i+s[5]*a+s[9]*o;return r[0]=(l/c*.5+.5)*this.w,r[1]=(.5-u/c*.5)*this.h,r[2]=c,r}goalHit(e,t){let{x:n,y:r,dist:a,yaw:o,pitch:s}=this.goal,c=Math.cos(s),l=Math.sin(s),u=Math.sin(o),d=Math.cos(o),f=[u*c,d*c,-l],p=[d,-u,0],m=this.ray(e,t,[p,i(p,f),f]),h=a*l/-m[2];return m[2]>=0||h>a*4?null:[n-f[0]*a+m[0]*h,r-f[1]*a+m[1]*h]}grip(){this.interrupt(),this.held=!0,this.rate=h}release(e=0,t=0){this.held=!1,this.rate=m;let n=Math.hypot(e,t),r=this.goal;if(n<r.dist*.08||this.walk||matchMedia(`(prefers-reduced-motion: reduce)`).matches)return;let i=Math.min(1,r.dist*4/n)/g;r.x=this.cur.x+e*i,r.y=this.cur.y+t*i,this.rate=g}drag(e,t,n,r,i=1,a=0){let o=this.goal,s=this.goalHit(e,t);o.dist=V(o.dist*i,f,p),o.yaw+=a;let c=this.goalHit(n,r);if(s&&c){o.x+=s[0]-c[0],o.y+=s[1]-c[1];return}let l=o.dist*2*Math.tan(d/2)/this.h,u=Math.sin(o.yaw),m=Math.cos(o.yaw),h=(n-e)*l,g=(r-t)*l;o.x-=h*m-g*u,o.y+=h*u+g*m}zoom(e,t,n){let r=this.hit(t,n),i=this.goal,a=V(i.dist*e,f,p),o=1-a/i.dist;r&&(i.x+=(r[0]-i.x)*o,i.y+=(r[1]-i.y)*o),i.dist=a}travel(e,t){let n={...this.cur,...e};n.x=V(n.x,1e3,59e3),n.y=V(n.y,15e3,55e3),n.dist=V(n.dist,f,p),matchMedia(`(prefers-reduced-motion: reduce)`).matches?(Object.assign(this.goal,n),Object.assign(this.cur,n),t?.()):(this.rate=m,this.trip={...function(e,t){let n=1.25,r=Math.hypot(t.x-e.x,t.y-e.y),i=e.dist,a=t.dist,o=Math.atan2(Math.sin(t.yaw-e.yaw),Math.cos(t.yaw-e.yaw)),s,c;if(r<1){let e=Math.sign(a-i)||1;s=Math.abs(Math.log(a/i))/n,c=t=>[s?t/s:1,i*Math.exp(e*n*t)]}else{let e=n*n,t=(t,n)=>(a*a-i*i+n*e*e*r*r)/(2*t*e*r),o=e=>-Math.asinh(e),l=o(t(i,1));s=(o(t(a,-1))-l)/n,c=t=>[i*(Math.cosh(l)*Math.tanh(n*t+l)-Math.sinh(l))/(e*r),i*Math.cosh(l)/Math.cosh(n*t+l)]}return{seconds:Math.min(3.6,Math.max(.6,s*.5,Math.abs(o)*.4)),at:n=>{if(n>=1)return{...t};let r=n*n*n*(n*(6*n-15)+10),[i,a]=c(r*s);return{x:k(e.x,t.x,i),y:k(e.y,t.y,i),dist:a,yaw:e.yaw+o*r,pitch:k(e.pitch,t.pitch,r)}}}}(this.cur,n),t:0,done:t})}ahead(){if(this.mount){let t=this.mount,n=new e(this.goal,this.ground);return n.walk=!0,n.w=this.w,n.h=this.h,n.mount={...t,eye:[t.eye[0]+t.vx*3,t.eye[1]+t.vy*3,t.eye[2]]},n.update(0),n}let t=this.trip?this.trip.at(1):this.goal,n=new e(t,this.ground);return n.walk=this.walk,n.lift=n.rise=this.rise,n.w=this.w,n.h=this.h,Object.assign(n.goal,t),Object.assign(n.cur,t),n.update(0),n}interrupt(){(this.trip||this.rate===g)&&(this.trip=null,this.rate=m,Object.assign(this.goal,this.cur))}fly(e){this.interrupt(),Object.assign(this.goal,e),this.cur.yaw=this.goal.yaw+Math.atan2(Math.sin(this.cur.yaw-this.goal.yaw),Math.cos(this.cur.yaw-this.goal.yaw))}},v=[4,6,6,2],y=[`Residential`,`HDB block`,`Landed house`,`Commercial`,`Industrial`,`Civic`,`Religious`,`Transport`,`Car park`,`Shelter`,`Storage tank`,`Under construction`,`Building`,`Structure`],b=[`Height tagged in OpenStreetMap`,`Official HDB storey count`,`Storey count in OpenStreetMap`,`Measured from satellite (2023)`,`Estimated from building type`],x=e=>new Promise(t=>setTimeout(t,e));async function S(e,t=4){for(let n=1;;n++)try{return await e()}catch(e){if(n>=t)throw e;await x(400*2**n)}}async function C(e){return e[0]!==31||e[1]!==139?e:new Uint8Array(await new Response(new Blob([e]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer())}var w=async()=>{try{return await caches.open(`city`)}catch{return null}};async function T(e,t){let n=await w(),r=await n?.match(e).catch(()=>void 0);if(r)try{return t(await C(new Uint8Array(await r.arrayBuffer())))}catch{await n.delete(e)}let i=await fetch(e,{signal:AbortSignal.timeout(12e4)});if(!i.ok)throw Error(`${e}: HTTP ${i.status}`);let a=new Uint8Array(await i.arrayBuffer()),o=t(await C(a));return await n?.put(e,new Response(a)).catch(()=>{}),o}var E=e=>T(e,e=>JSON.parse(new TextDecoder().decode(e))),D=(e,t,n)=>Math.min(n,Math.max(t,e)),O=.16,ee=class{held=!1;x=0;y=0;dx=0;dy=0;ox=0;oy=0;press(e,t){this.held=!0,this.ox=e,this.oy=t,this.x=this.y=this.dx=this.dy=0}slide(e,t){if(!this.held)return;let n=Math.hypot(e-this.ox,t-this.oy),r=Math.min(n,54),i=n>54?54/n:1;this.dx=(e-this.ox)*i,this.dy=(t-this.oy)*i;let a=D((r-6)/48,0,1)**1.7,o=Math.atan2(this.dx,-this.dy),s=Math.round(o/(Math.PI/2))*Math.PI/2,c=o-s,l=s+Math.sign(c)*Math.max(0,Math.abs(c)-O)*(Math.PI/4)/(Math.PI/4-O);this.x=a*Math.sin(l),this.y=a*Math.cos(l)}release(){this.held=!1,this.x=this.y=this.dx=this.dy=0}};function t(e,t,n,r,i){let a=+n-t;if(!a)return Math.abs(e)<.01?0:e*Math.exp(-9*i);let o=D(1.1-r/60,.6,1),s=e*a;return s<0?e*Math.exp(-14*i)+a*2*i:s>o?a*Math.max(o,s-2*i):a*Math.min(o,s+(1.3+2.2*s)*i)}var A={area:6e3,subzone:7e3,station:6500,landmark:4500,school:2600},j=`'Hanken Grotesk', system-ui, sans-serif`,M=`700 11px ${j}`,te=3500,N=38e3,P=5,ne={subzone:`650 13px ${j}`,station:`650 13px ${j}`,landmark:`600 12px ${j}`,school:`600 12px ${j}`},re={NS:`#d42e12`,EW:`#00793a`,CG:`#00793a`,NE:`#8f1fa6`,CC:`#8a5200`,CE:`#8a5200`,DT:`#005ec4`,TE:`#8a4d1c`},ie=new Set([`Boon Lay`,`Central Water Catchment`,`Changi Bay`,`Lim Chu Kang`,`Mandai`,`Marina East`,`Marina South`,`Museum`,`Newton`,`North-Eastern Islands`,`Novena`,`Outram`,`Paya Lebar`,`Pioneer`,`River Valley`,`Rochor`,`Seletar`,`Simpang`,`Singapore River`,`Southern Islands`,`Straits View`,`Sungei Kadut`,`Tanglin`,`Western Islands`,`Western Water Catchment`]),F=(e,t,n)=>{let r=t*.26,i=t/2,a=t-n,o=n+r,s=e-n-r;return`M${o} ${n}L${s} ${n}Q${s+2*r} ${i} ${s} ${a}L${o} ${a}Q${o-2*r} ${i} ${o} ${n}Z`},ae=`#007853`,oe=e=>`700 ${e}px 'Alegreya Sans', ${j}`,I;function L(e,t){I??=document.createElement(`canvas`).getContext(`2d`);let n=t*.06;I.font=oe(t);let r=I.measureText(e).width+n*(e.length-1);return{gap:n,w:Math.round(r+t*1.9),h:Math.round(t*1.56),base:t*1.09,left:(Math.round(r+t*1.9)-r)/2}}var se=e=>e.replace(/[&<>"]/g,e=>`&#${e.charCodeAt(0)};`),R=e=>e.match(/\b[A-Z]{2}\d+\b/g)??[];function ce([e,t,,,n]){if(n===`area`){let{w:n,h:r,gap:i,base:a,left:o}=L(e,15);return[`<svg class="sign" role="img" aria-label="${se(e)}" width="${n}" height="${r}"><path fill="#fff" d="${F(n,r,0)}"/><path fill="${ae}" d="${F(n,r,1.5)}"/><text x="${o}" y="${a}" style="font:${se(oe(15))};letter-spacing:${i}px">${se(e)}</text></svg>`,t]}if(n===`landmark`)return[`<span class="sight">${se(e)}</span>`,t];let r=n===`station`?R(t):[];return r.length?[`<span class="codes">${r.map(e=>`<i style="background:${re[e.slice(0,2)]??`#5c6b64`}">${e}</i>`).join(``)}</span>${se(e)}`,t.split(`, `)[0]]:[se(e),t]}var le=class{g;c;items=[];width=new Map;shown=[];codes=new WeakMap;codesFor(e){let t=this.codes.get(e);return t||this.codes.set(e,t=R(e[1])),t}hit(e,t){return this.shown.find(({box:n})=>e>n[0]&&e<n[2]&&t>n[1]&&t<n[3])?.e}constructor(e){this.c=e,this.g=e.getContext(`2d`)}remeasure(){this.width.clear(),this.signs.clear()}set(e){let t=e=>+(e[4]===`area`&&ie.has(e[0]));this.items=e.filter(e=>e[4]in A&&(e[4]!==`landmark`||e[5]>=5.1)).map(e=>e[4]===`subzone`?[e[0].replace(/ Subzone$/,``),...e.slice(1)]:e);let n=this.items.filter(e=>e[4]===`area`).sort((e,n)=>t(e)-t(n));this.items=[...n,...this.items.filter(e=>e[4]!==`area`)]}signs=new Map;signsAt=``;sign(e,t,n){this.signsAt!==`${t} ${n}`&&(this.signs.clear(),this.signsAt=`${t} ${n}`);let r=this.signs.get(e);if(r)return r;let i=t?12:13,a=t?6:8,{w:o,h:s,gap:c,base:l,left:u}=L(e,i),d=document.createElement(`canvas`),f=d.getContext(`2d`);return d.width=Math.ceil((o+10)*n),d.height=Math.ceil((s+a+10)*n),f.scale(n,n),f.translate(P,P),f.fillStyle=`#fff`,f.fillRect(o/2-2.25,s-1,4.5,a+1),f.fillStyle=`#5f6d66`,f.fillRect(o/2-1.25,s-1,2.5,a+1),f.shadowColor=`#06110d80`,f.shadowBlur=3*n,f.shadowOffsetY=n,f.fillStyle=`#fff`,f.fill(new Path2D(F(o,s,0))),f.shadowColor=`transparent`,f.fillStyle=ae,f.fill(new Path2D(F(o,s,1.5))),f.fillStyle=`#fff`,f.font=oe(i),`letterSpacing`in f?(f.letterSpacing=`${c}px`,f.fillText(e,u,l)):f.fillText(e,u+c*(e.length-1)/2,l),this.signs.set(e,r={c:d,w:o,h:s,post:a}),r}nearest(e,t,n){let r,i=1/0;for(let n of this.items)if(n[4]===`subzone`){let a=(n[2]-e)**2+(n[3]-t)**2;a<i&&(i=a,r=n)}if(!(!r||i>25e6))return n&&r[1]!==`Island`?r[1].replace(`Subzone, `,``):r[0]}covered=[];fades=new Map;drawn=0;orderBuf=[[],[],[],[]];ordered=[];order(){if(!this.fades.size)return this.items;let[e,t,n,r]=this.orderBuf;e.length=t.length=n.length=r.length=0;for(let i of this.items){let a=this.fades.has(i);(i[4]===`area`?a?e:t:a?n:r).push(i)}let i=this.ordered;i.length=0;for(let e of this.orderBuf)for(let t of e)i.push(t);return i}draw(e,t,n=!1,r=performance.now()){let i=Math.min(1,Math.max(0,r-this.drawn)/180),a=r-this.drawn>400&&!this.fades.size;this.drawn=r;let o=Math.min(devicePixelRatio,2),s=Math.round(e.w*o),c=Math.round(e.h*o),l=this.g;if((this.c.width!==s||this.c.height!==c)&&(this.c.width=s,this.c.height=c),l.setTransform(o,0,0,o,0,0),l.clearRect(0,0,e.w,e.h),n)return this.shown=[],this.fades.clear(),!1;l.textAlign=`left`,l.textBaseline=`middle`,l.lineJoin=`round`;let u=e.w<=700||e.h<=500,d=u?16:60,f=[...this.covered],p=e.cur.dist,m=u?4:Math.max(5,Math.min(8,e.w*e.h/15e4)),h=(e,t)=>{let n=this.width.get(e);n||this.width.set(e,n=new Map);let r=n.get(t);return r===void 0&&(l.font=e,n.set(t,r=l.measureText(t).width)),r},g=(e,t,n,r,i,a)=>{l.beginPath(),l.roundRect(e,t,n,r,i),l.fillStyle=a,l.fill()},_=Math.min(1,Math.max(0,Math.min((p-te)/700,(N-p)/6e3))),v=new Set,y=0,b=0,x=!1;this.shown=[];let S=new Set,C=this.order(),w=[],T=[0,0,0];for(let e of C)this.fades.has(e)&&w.push(e);let E=(n,r)=>{let[i,,a,s,c,,x]=n,S=this.fades.has(n),C=r?-1e4:S?0:6,w=S?1.06:1;if(!r&&y>=d||(c===`area`?!_:c===`subzone`&&(p>7e3||p<1200))||!r&&c===`landmark`&&b>=m||!r&&c===`subzone`&&v.has(i)||!e.project(a,s,x,T))return;let E=T[0],O=T[1],ee=T[2],k=c===`area`?Math.max(A[c],p*1.9):c===`subzone`?Math.min(A[c],p*1.7+500):Math.min(A[c],p*5+500);if(ee>k*w||E<0||O<0||E>e.w||O>e.h)return;if(c===`area`){let t=this.sign(i,u,o),a=[E-t.w/2,O-t.post-t.h,E+t.w/2,O];if(a[0]<4||a[1]<4||a[2]>e.w-4||f.some(e=>a[0]-8-C<e[2]&&a[2]+8+C>e[0]&&a[1]-6-C<e[3]&&a[3]+6+C>e[1]))return;r||(f.push(a),y++,v.add(i),this.shown.push({box:a,e:n})),l.globalAlpha=_*D(n,r)*Math.min(1,Math.max(0,1-ee/k)*12),l.drawImage(t.c,Math.round((a[0]-P)*o)/o,Math.round((a[1]-P)*o)/o,t.c.width/o,t.c.height/o);return}let j=ne[c],te=h(j,i),N=c===`station`?this.codesFor(n):[],ie=N.map(e=>h(M,e)+10),F=ie.reduce((e,t)=>e+t,0),ae=c===`station`?F?F+7:14:0,oe=c===`landmark`?7:0,I=E-(te+ae)/2,L=[I-oe,O-11,I+ae+te+oe,O+11];if(L[0]<4||L[2]>e.w-4||f.some(e=>L[0]-5-C<e[2]&&L[2]+5+C>e[0]&&L[1]-4-C<e[3]&&L[3]+4+C>e[1]))return;r||(f.push(L),y++,v.add(i),c===`landmark`&&b++,this.shown.push({box:L,e:n})),l.globalAlpha=D(n,r)*Math.min(1,Math.max(0,1-ee/k)*5),c===`landmark`&&g(L[0],O-10,L[2]-L[0],20,4,`#74401c`);let se=c!==`landmark`;if(se){if(F){g(I-1.5,O-10.5,F+3,21,10.5,`#fff`);let e=I;l.font=M,N.forEach((t,n)=>{let r=[n?0:9,n===N.length-1?9:0];l.beginPath(),l.roundRect(e,O-9,ie[n],18,[r[0],r[1],r[1],r[0]]),l.fillStyle=re[t.slice(0,2)]??`#5c6b64`,l.fill(),l.fillStyle=`#fff`,l.fillText(t,e+5,O+.5),e+=ie[n]})}else c===`station`&&(l.beginPath(),l.arc(I+5,O,4.5,0,7),l.fillStyle=`#5c6b64`,l.fill(),l.lineWidth=1.5,l.strokeStyle=`#fff`,l.stroke())}l.font=j,se&&(l.strokeStyle=t?`#06110dd9`:`#ffffffe6`,l.lineWidth=3.5,l.strokeText(i,I+ae,O+.5)),l.fillStyle=c===`school`?t?`#a9d3f5`:`#1b4f80`:se?t?`#eef4f0`:`#14231d`:`#fff`,l.fillText(i,I+ae,O+.5)},D=(e,t)=>{let n=a?1:Math.min(1,Math.max(0,(this.fades.get(e)??0)+(t?-i:i)));return n>0&&n<1&&(x=!0),this.fades.set(e,n),t||S.add(e),n};for(let e of C)E(e,!1);for(let e of w)if(!S.has(e)){let t=this.fades.get(e);E(e,!0),(this.fades.get(e)===t||this.fades.get(e)===0)&&this.fades.delete(e)}return l.globalAlpha=1,x}},ue=1.5,de=20,et=new WeakMap;function tt(e,t){let n=et.get(t);if(!n){let[r,i]=t.id.split(`_`).map(Number);et.set(t,n=[e.x0+r*e.tile,e.y0+i*e.tile])}return n}var nt=(e,t,n,r)=>{let[i,a]=tt(e,t);return Math.hypot(Math.max(i-n,0,n-i-e.tile),Math.max(a-r,0,r-a-e.tile))},rt=`/citymapper/city/`,it=2,at=class{tiles=[];remaining=1;inView=1;left=0;got=0;settled=!1;most=/^h[23]/.test(performance.getEntriesByName(z(`manifest.json`))[0]?.nextHopProtocol??``)?32:6;queue=[];last=``;have=new Set;cached=new Set;tries=new Map;resting=new Set;busy=new Map;landed=[];base=new Map;at=new Map;records=new Map;metas=new Map;m;r;surfaces;view;onTile;constructor(e,t,n,r,i){this.m=e,this.r=t,this.surfaces=n,this.view=r,this.onTile=i;let a=0;for(let t of e.tiles)this.base.set(t,a),a+=t.n[0],this.at.set(t.id,t);addEventListener(`online`,()=>{this.resting.clear(),this.fill()}),this.start()}async start(){let e=await w(),t=(await e?.keys().catch(()=>[])??[]).map(e=>e.url),n=new Map(this.m.tiles.flatMap(e=>e.gz.flatMap((t,n)=>t?[[ct(e,n),ot({tile:e,level:n})]]:[]))),r=new Set(this.m.tiles.map(lt)),i=new Set([...Object.values(this.m),...Object.values(this.m.streets??{})].filter(e=>typeof e==`string`));for(let a of t){let t=n.get(a);t?this.cached.add(t):r.has(a)||a.includes(`/masterplan`)||i.has(new URL(a).searchParams.get(`v`)??``)||e.delete(a)}this.last=``,this.look();let a=Math.min(6,Math.max(2,(navigator.hardwareConcurrency||4)-2));for(let e=0;e<a;e++)this.spawn();this.onTile()}spawn(){let e=new Worker(new URL(`/citymapper/assets/tile.worker-Ce4Hd8gz.js`,``+import.meta.url),{type:`module`});this.busy.set(e,new Map),e.onmessage=t=>this.done(e,t.data),e.onerror=t=>{let n=this.busy.get(e);if(n){this.busy.delete(e),e.terminate();for(let e of n.keys())this.failed(e,t.message);setTimeout(()=>this.spawn(),2e3)}},this.fill()}get stuck(){let e=0;for(let t of this.tries.values())t>=3&&e++;return e}look(){let e=this.view(),t=[...e.eye,e.x,e.y,e.dist,e.px,...e.planes.flat()].join();if(t===this.last)return;this.last=t;let n=navigator.connection?.saveData,r=function(e,t){let n=[];for(let r of e.tiles){let[i,a]=tt(e,r),o=[i-t.eye[0],a-t.eye[1],-5-t.eye[2]],s=[o[0]+e.tile,o[1]+e.tile,r.top+5-t.eye[2]],c=Math.hypot(...o.map((e,t)=>Math.max(e,0,-s[t]))),l=nt(e,r,t.x,t.y),u=Math.min(l,nt(e,r,t.eye[0],t.eye[1]))<300,d=t.planes.slice(0,5).every(e=>e[3]+e.slice(0,3).reduce((e,t,n)=>e+Math.max(t*o[n],t*s[n]),0)>=0);for(let i=0;i<r.gz.length;i++){if(!r.gz[i])continue;let a=(i?e.cuts[i-1]:200)*t.px/Math.max(c,1);(u||a>=(d?ue:de)||i===0&&d)&&n.push({tile:r,level:i,k:`${r.id}.${i}`,seen:d||u,rank:a*(d?1:.01)*(r.sg?1:.1)*(l<t.dist*.75||u?40:1)})}}return n.sort((e,t)=>t.rank-e.rank)}(this.m,e).filter(e=>e.seen||!n);this.inView=r.filter(e=>e.seen).length,this.queue=r.filter(e=>!this.have.has(ot(e))),this.count(),this.fill()}count(){let e=0,t=0;for(let n of this.queue)n.seen&&(e++,this.cached.has(ot(n))||(t+=st(n)));this.remaining=e,this.left=t,e||(this.got=0,this.settled=!0)}ready(e,t){let n=Math.floor((e-this.m.x0)/this.m.tile),r=Math.floor((t-this.m.y0)/this.m.tile);for(let i=n-1;i<=n+1;i++)for(let n=r-1;n<=r+1;n++){let r=this.at.get(`${i}_${n}`);if(r&&nt(this.m,r,e,t)<300&&r.gz.some((e,t)=>e&&!this.have.has(ot({tile:r,level:t}))))return!1}return!0}arrived(e,t){let n=this.at.get(`${Math.floor((e-this.m.x0)/this.m.tile)}_${Math.floor((t-this.m.y0)/this.m.tile)}`);return!n||n.gz.every((e,t)=>!e||this.have.has(ot({tile:n,level:t})))}fill(){let e=0,t=new Set(this.landed.map(e=>ot(e.job))),n=new Set;for(let t of this.busy.values())for(let[r,i]of t)n.add(r),e+=st(i);for(let r of this.queue){let i=ot(r);if(n.has(i)||t.has(i)||this.resting.has(i))continue;let a=[...this.busy].sort((e,t)=>e[1].size-t[1].size)[0];if(!a||e>it||n.size>=this.most)return;n.add(i),a[1].set(i,{tile:r.tile,level:r.level,k:i}),e+=st(r),a[0].postMessage({id:i,url:ct(r.tile,r.level),v:r.tile.v[r.level]})}}done(e,t){let n=this.busy.get(e),r=n?.get(t.id);n&&r&&(n.delete(t.id),t.tile?this.landed.push({job:r,tile:t.tile,raised:t.raised}):this.failed(t.id,t.error),this.fill(),this.onTile())}land(e=this.settled?1.5:8){if(!this.landed.length)return!1;let t=performance.now()+e,n=new Map(this.queue.map((e,t)=>[ot(e),t])),r=e=>n.get(ot(e.job))??1/0;this.landed.sort((e,t)=>{let n=r(e),i=r(t);return n===i?0:n-i});do this.take(this.landed.shift());while(this.landed.length&&performance.now()<t);return this.count(),this.fill(),this.onTile(),this.landed.length>0}take({job:e,tile:t,raised:n}){let{tile:r,level:i}=e,a=ot(e),[o,s]=tt(this.m,r),c=this.base.get(r);this.r.addTile(t,c),n&&this.surfaces.add(o,s,n),this.have.add(a),this.tries.delete(a),this.tiles.push({x:o,y:s,key:c,walls:t.prims[0]}),i===0&&this.records.set(r,t.buildings);let l=this.queue.findIndex(e=>e.tile===r&&e.level===i);(l<0?void 0:this.queue.splice(l,1)[0])?.seen&&!this.cached.has(a)&&(this.got+=st(e)),this.cached.add(a)}failed(e,t){let n=(this.tries.get(e)??0)+1;this.tries.set(e,n),this.resting.add(e),n===3&&console.warn(`tile keeps failing`,e,t),setTimeout(()=>{this.resting.delete(e),this.fill()},Math.min(3e4,500*2**(n-1))*(.75+Math.random()/2))}async marked(e,t,n){let r=e=>Math.floor(e/this.m.tile),i=new Set([0,60,-60].flatMap(e=>[0,60,-60].map(i=>`${r(t+e-this.m.x0)}_${r(n+i-this.m.y0)}`)));for(let t of i){let n=this.at.get(t);if(!n?.meta)continue;let r=await this.meta(n),i=r.findIndex(t=>t?.[3]===e);if(i<0)continue;let a=i;for(;r[a]?.[3]===e;)a++;return(this.base.get(n)+i|Math.min(255,a-i)<<24)>>>0}return 0}meta(e){let t=this.metas.get(e);return t||(this.metas.set(e,t=E(lt(e))),t.catch(()=>this.metas.delete(e))),t}async lookup(e){let t=this.m.tiles.find(t=>e>this.base.get(t)&&e<this.base.get(t)+t.n[0]),n=t&&this.records.get(t);if(!t||!n)return null;let r=this.meta(t),i=e-this.base.get(t),a=await r,o=a[i],s=e=>e?.[4]===o[4]&&e?.[5]===o[5],c=i,l=i+1;for(;s(a[c-1]);)c--;for(;s(a[l]);)l++;return{meta:a[i],rec:n.subarray(i*4,i*4+4),from:e-i+c,to:e-i+l}}},z=(e,t=``)=>new URL(rt+e+(t&&`?v=${t}`),location.href).href,ot=e=>e.k??`${e.tile.id}.${e.level}`,st=e=>e.tile.gz[e.level]/1e6,ct=(e,t)=>z(`${e.id}.${t}.bin`,e.v[t]),lt=e=>z(`${e.id}.meta`,e.meta),ut=`
struct AoU {
  lens: vec4f,   // xy = tan(fovX/2), tan(fovY/2), z = near, w = maxDist
  size: vec4f,   // xy = halfW, halfH, zw = fullW, fullH
}
@group(0) @binding(0) var<uniform> u: AoU;
@group(0) @binding(1) var tDepth: texture_depth_multisampled_2d;
@group(0) @binding(2) var outAo: texture_storage_2d<rgba8unorm, write>;

fn distAt(uv: vec2f) -> f32 {
  let c = clamp(vec2i(uv * u.size.zw), vec2i(0), vec2i(u.size.zw) - 1);
  let d = textureLoad(tDepth, c, 0);
  if (d <= 1e-6) { return 1e6; }
  return u.lens.z / d;
}
fn placeAt(uv: vec2f, z: f32) -> vec3f {
  return vec3f((uv * 2.0 - 1.0) * vec2f(u.lens.x, -u.lens.y) * z, -z);
}
fn ign(p: vec2f) -> f32 { return fract(52.9829189 * fract(dot(floor(p), vec2f(0.06711056, 0.00583715)))); }

fn facing(uv: vec2f, p: vec3f, px: vec2f) -> vec3f {
  let zl = distAt(uv - vec2f(px.x, 0.0)); let zr = distAt(uv + vec2f(px.x, 0.0));
  let zd = distAt(uv - vec2f(0.0, px.y)); let zu = distAt(uv + vec2f(0.0, px.y));
  let l = p - placeAt(uv - vec2f(px.x, 0.0), zl);
  let r = placeAt(uv + vec2f(px.x, 0.0), zr) - p;
  let d = p - placeAt(uv - vec2f(0.0, px.y), zd);
  let up = placeAt(uv + vec2f(0.0, px.y), zu) - p;
  // uv.y grows downward in view space (-Y), so cross(dy, dx) points toward the camera (+Z).
  let n = normalize(cross(select(up, d, abs(d.z) < abs(up.z)), select(r, l, abs(l.z) < abs(r.z))));
  return select(n, -n, dot(n, -p) < 0.0);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let hw = u32(u.size.x); let hh = u32(u.size.y);
  if (id.x >= hw || id.y >= hh) { return; }
  let uv = (vec2f(id.xy) + 0.5) / u.size.xy;
  let z = distAt(uv);
  let maxD = u.lens.w;
  if (z >= maxD) {
    textureStore(outAo, id.xy, vec4f(1.0, 1.0, 0.0, 1.0));
    return;
  }
  let px = 1.0 / u.size.zw;
  var p = placeAt(uv, z);
  let n = facing(uv, p, px);
  let v = normalize(-p);
  p += n * z * 0.0015;
  let R = clamp(0.35 + 0.09 * z, 0.5, 4.2);
  let rot = ign(vec2f(id.xy));
  let off = ign(vec2f(id.yx) + 17.0);
  let reach = R / (2.0 * u.lens.xy * z);
  var sum = 0.0;
  for (var s = 0; s < 2; s++) {
    let a = (f32(s) + rot) * 1.5707963;
    let o = vec2f(cos(a), sin(a));
    let dir = vec3f(o.x, -o.y, 0.0);
    let t = dir - v * dot(dir, v);
    let ax = normalize(cross(t, v) + vec3f(1e-5, 0.0, 0.0));
    let pn = n - ax * dot(n, ax);
    let pl = length(pn);
    let g = sign(dot(pn, t)) * acos(clamp(dot(pn, v) / max(pl, 1e-4), -1.0, 1.0));
    var h = vec2f(-1.0);
    for (var k = 0; k < 2; k++) {
      let sg = select(-1.0, 1.0, k == 0);
      var hc = -1.0;
      for (var i = 0; i < 4; i++) {
        var q = (f32(i) + off) * 0.25;
        q = q * q + 0.015;
        let suv = uv + sg * o * reach * q;
        if (any(abs(suv - 0.5) > vec2f(0.5))) { break; }
        let sz = distAt(suv);
        let e = placeAt(suv, sz) - p;
        let d = length(e);
        var c = dot(e / max(d, 1e-4), v);
        c = mix(-1.0, c, clamp(1.6 - 1.6 * d / R, 0.0, 1.0));
        hc = select(mix(hc, c, 0.12), c, c > hc);
      }
      if (k == 0) { h.x = hc; } else { h.y = hc; }
    }
    let h1 = g + max(-acos(clamp(h.y, -1.0, 1.0)) - g, -1.5707963);
    let h2 = g + min(acos(clamp(h.x, -1.0, 1.0)) - g, 1.5707963);
    let sn = sin(g); let cn = cos(g);
    sum += pl * 0.25 * ((-cos(2.0 * h1 - g) + cn + 2.0 * h1 * sn) + (-cos(2.0 * h2 - g) + cn + 2.0 * h2 * sn));
  }
  let ao = mix(clamp(sum * 0.5, 0.0, 1.0), 1.0, smoothstep(maxD * 0.55, maxD, z));
  textureStore(outAo, id.xy, vec4f(ao, clamp(z / maxD, 0.0, 1.0), 0.0, 1.0));
}
`,dt=`
struct BlurU { dir: vec2f, size: vec2f }
@group(0) @binding(0) var<uniform> u: BlurU;
@group(0) @binding(1) var tIn: texture_2d<f32>;
@group(0) @binding(2) var tOut: texture_storage_2d<rgba8unorm, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let w = i32(u.size.x); let h = i32(u.size.y);
  if (i32(id.x) >= w || i32(id.y) >= h) { return; }
  let c = textureLoad(tIn, vec2i(id.xy), 0).rg;
  var sum = c.r; var wt = 1.0;
  for (var i = -3; i <= 3; i++) {
    if (i == 0) { continue; }
    let p = clamp(vec2i(id.xy) + vec2i(u.dir * f32(i)), vec2i(0), vec2i(w - 1, h - 1));
    let t = textureLoad(tIn, p, 0).rg;
    let k = exp(-f32(i * i) * 0.14) * max(0.0, 1.0 - abs(t.g - c.g) / (0.04 * c.g + 0.01));
    sum += t.r * k; wt += k;
  }
  textureStore(tOut, id.xy, vec4f(sum / wt, c.g, 0.0, 1.0));
}
`,en=`
@group(0) @binding(0) var tAo: texture_2d<f32>;
@group(0) @binding(1) var linSamp: sampler;
@group(0) @binding(2) var<uniform> much: vec4f;
struct O { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> O {
  let c = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return O(vec4f(c * 2.0 - 1.0, 0.0, 1.0), vec2f(c.x, 1.0 - c.y));
}
@fragment fn fs(v: O) -> @location(0) vec4f {
  let raw = textureSampleLevel(tAo, linSamp, v.uv, 0.0).r;
  // Jimenez-style multi-bounce lift so pale HDB and concrete corners stay airy rather than muddy.
  let multi = raw + (1.0 - raw) * raw * 0.42;
  let k = mix(1.0, clamp(multi, 0.52, 1.0), 0.72 * much.x);
  return vec4f(k, k, k, 1.0);
}
`,tn=class{device;aoPipe;blurPipe;applyPipe;aoBuf;blurHBuf;muchBuf;blurVBuf;linSamp;hw=0;hh=0;texA;texB;depthRef;aoBind;blurHBind;blurVBind;applyBind;constructor(e,t){this.device=e;let n=GPUBufferUsage;this.aoBuf=e.createBuffer({size:32,usage:n.UNIFORM|n.COPY_DST}),this.blurHBuf=e.createBuffer({size:16,usage:n.UNIFORM|n.COPY_DST}),this.blurVBuf=e.createBuffer({size:16,usage:n.UNIFORM|n.COPY_DST}),this.muchBuf=e.createBuffer({size:16,usage:n.UNIFORM|n.COPY_DST}),this.linSamp=e.createSampler({magFilter:`linear`,minFilter:`linear`}),this.aoPipe=e.createComputePipeline({layout:`auto`,compute:{module:e.createShaderModule({code:ut}),entryPoint:`main`}}),this.blurPipe=e.createComputePipeline({layout:`auto`,compute:{module:e.createShaderModule({code:dt}),entryPoint:`main`}});let r=e.createShaderModule({code:en});this.applyPipe=e.createRenderPipeline({layout:`auto`,vertex:{module:r,entryPoint:`vs`},fragment:{module:r,entryPoint:`fs`,targets:[{format:t,blend:{color:{srcFactor:`dst`,dstFactor:`zero`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]}})}ensure(e){let t=Math.max(1,e.width>>1),n=Math.max(1,e.height>>1);if(this.hw===t&&this.hh===n&&this.depthRef===e)return;this.hw=t,this.hh=n,this.depthRef=e,this.texA?.destroy(),this.texB?.destroy();let r=GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING;this.texA=this.device.createTexture({size:[t,n],format:`rgba8unorm`,usage:r}),this.texB=this.device.createTexture({size:[t,n],format:`rgba8unorm`,usage:r}),this.aoBind=this.device.createBindGroup({layout:this.aoPipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.aoBuf}},{binding:1,resource:e.createView()},{binding:2,resource:this.texA.createView()}]}),this.blurHBind=this.device.createBindGroup({layout:this.blurPipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.blurHBuf}},{binding:1,resource:this.texA.createView()},{binding:2,resource:this.texB.createView()}]}),this.blurVBind=this.device.createBindGroup({layout:this.blurPipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.blurVBuf}},{binding:1,resource:this.texB.createView()},{binding:2,resource:this.texA.createView()}]}),this.applyBind=this.device.createBindGroup({layout:this.applyPipe.getBindGroupLayout(0),entries:[{binding:0,resource:this.texA.createView()},{binding:1,resource:this.linSamp},{binding:2,resource:{buffer:this.muchBuf}}]}),this.device.queue.writeBuffer(this.blurHBuf,0,new Float32Array([1,0,t,n])),this.device.queue.writeBuffer(this.blurVBuf,0,new Float32Array([0,1,t,n]))}apply(e,t,n,r,i,a,o=1){this.ensure(t),this.device.queue.writeBuffer(this.muchBuf,0,Float32Array.of(o,0,0,0));let s=Math.tan(r/2),c=s*i;this.device.queue.writeBuffer(this.aoBuf,0,new Float32Array([c,s,a,175,this.hw,this.hh,t.width,t.height]));let l=e.beginComputePass();l.setPipeline(this.aoPipe),l.setBindGroup(0,this.aoBind),l.dispatchWorkgroups(Math.ceil(this.hw/8),Math.ceil(this.hh/8)),l.setPipeline(this.blurPipe),l.setBindGroup(0,this.blurHBind),l.dispatchWorkgroups(Math.ceil(this.hw/8),Math.ceil(this.hh/8)),l.setBindGroup(0,this.blurVBind),l.dispatchWorkgroups(Math.ceil(this.hw/8),Math.ceil(this.hh/8)),l.end();let u=e.beginRenderPass({colorAttachments:[{view:n,loadOp:`load`,storeOp:`store`}]});u.setPipeline(this.applyPipe),u.setBindGroup(0,this.applyBind),u.draw(3),u.end()}},nn=2048,B=class{maps=[];frame=0;stale=[];waiting=!1;update(e,t,n){let r=e.eye,c=e.walk?150:Math.hypot(e.cur.x-r[0],e.cur.y-r[1],r[2]),l=a([e.fwd[0],e.fwd[1],0]);this.frame++;let u=[.75,2.4,8].map((r,i)=>{let a=2**(Math.ceil(Math.log2(Math.max(120,c*r))*2)/2)*1.12,o=V(c*[.85,1.9,5.5][i],0,24e3),s=Math.max(0,o-c)*Math.cos(e.cur.pitch),u=a/6,d=[Math.round((e.cur.x+l[0]*s)/u)*u,Math.round((e.cur.y+l[1]*s)/u)*u,0];return{key:[a,d[0],d[1],...t,n].join(),r:a,c:d,L:t,at:this.frame}}),d=u.map((e,t)=>t).filter(e=>u[e].key!==this.maps[e]?.key).sort((e,t)=>(this.maps[e]?.at??-1)-(this.maps[t]?.at??-1));this.stale=this.maps.length?d.slice(0,1):d,this.waiting=d.length>this.stale.length;for(let e of this.stale)this.maps[e]=u[e];return this.maps.map(({r:e,c:t,L:n})=>{let c=a(i(Math.abs(n[2])>.98?[0,1,0]:[0,0,1],n)),l=i(n,c),u=s(c,l,[-n[0],-n[1],-n[2]]),d=2*e/nn,f=e=>Math.floor(sn(t,e)/d)*d-sn(r,e),p=e+700,m=Float64Array.of(1,0,0,0,0,1,0,0,0,0,1,0,-f(c),-f(l),-(sn(t,n)-sn(r,n)),1);return{vp:o(o(function(e,t){return Float64Array.of(1/e,0,0,0,0,1/e,0,0,0,0,1/(2*t),0,0,0,.5,1)}(e,p),m),u),r:e,texel:d}})}},rn=[[.03,.04,1.47,.02,1.5,.04,1,0,0,0,.75,0],[0,1.15,3,.45,3,.3,.9,.04,1,0,0,0],[.3,0,1.35,0,1.35,.5,.9,0,0,0,0,0],[.55,.95,2.15,.6,2.7,.25,.7,0,0,0,0,0],[.3,.75,3,.3,3.3,1.1,.5,0,0,0,0,0],[.12,.15,4.1,.28,4.2,.9,.8,.06,2,1.05,0,0],[.03,.32,1.47,0,1.5,.35,1,0,0,0,0,0],[1,0,3,0,3.8,.4,.8,0,1,0,0,0],[.03,.04,1.47,.02,1.5,.04,1,0,0,0,.75,0],[.12,.1,2.88,.35,3,.5,.9,0,0,0,0,0]],an=[6123390,3826828,2443119,3499861,3561309,5397604,5786433,2830904,9215142,7510454],on=(rn.length*3+an.length)*16,n=`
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
  skins: array<vec4f, ${rn.length*3}>, tints: array<vec4f, ${an.length}>,
}
struct Cluster { first: u32, info: u32, lod: f32, bbase: u32, lo: vec3f, ox: f32, hi: vec3f, oy: f32 }
struct Building { wall: u32, roof: u32, size: u32, extra: u32 }
fn unXY(p: u32) -> vec2f { return vec2f(f32(p & 0xffffu), f32(p >> 16u)) / 32.0 - 512.0; }
fn unZ(z: u32) -> f32 { return f32(z & 0xffffu) * 0.01 - 60.0; }
`,r=`
const COMES = vec2f(3.0, 4.2); const FILLS = vec2f(13.0, 18.0); const OPENS = vec2f(28.0, 40.0);
`,cn=`
fn rgb(c: u32) -> vec3f { let v = vec3f(f32((c >> 16u) & 255u), f32((c >> 8u) & 255u), f32(c & 255u)) / 255.0; return v * v; }
fn hex(c: u32) -> vec3f { return rgb(c); }

fn vogel(i: u32, n: f32, phi: f32) -> vec2f {
  let r = sqrt((f32(i) + 0.5) / n);
  let a = f32(i) * 2.3999632 + phi;
  return vec2f(cos(a), sin(a)) * r;
}

fn sunlight(rel: vec3f, n: vec3f) -> f32 {
  let facing = dot(n, scene.sun.xyz);
  if (facing <= 0.0) { return 0.0; }
  for (var i = 0; i < 3; i++) {
    let r = scene.radii[i];
    let q = rel + n * r * 0.0022 * (1.2 - facing);
    let s = (scene.shadow[i] * vec4f(q, 1.0)).xyz;
    if (max(abs(s.x), abs(s.y)) < 0.985 && s.z > 0.0 && s.z < 1.0) {
      let uv = s.xy * vec2f(0.5, -0.5) + 0.5;
      let tex = 1.0 / 2048.0;
      let z = s.z + 0.00035;
      var l = 0.0;
      if (i == 0) {
        // Estimate blocker height above the receiver to soften tall-object penumbras while keeping kerbs crisp.
        let metre = 1.0 / (2.0 * (r + 700.0));
        var far1 = 0.0; var far2 = 0.0;
        for (var b = 0u; b < 3u; b++) {
          let o = vogel(b, 3.0, 0.6) * tex * 5.0;
          far1 += 1.0 - textureSampleCompareLevel(shadowMap, shadowSamp, uv + o, 0, z + 2.5 * metre);
          far2 += 1.0 - textureSampleCompareLevel(shadowMap, shadowSamp, uv + o, 0, z + 8.0 * metre);
        }
        let rad = tex * (0.75 + far1 * 0.45 + far2 * 0.85);
        for (var k = 0u; k < 7u; k++) {
          l += textureSampleCompareLevel(shadowMap, shadowSamp, uv + vogel(k, 7.0, 0.35) * rad, 0, z);
        }
        l *= (1.0 / 7.0);
      } else {
        let t = 0.75 * tex;
        l = (textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(-t, -t * 0.4), i, z) + textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(t * 0.4, -t), i, z)
          + textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(t, t * 0.4), i, z) + textureSampleCompareLevel(shadowMap, shadowSamp, uv + vec2f(-t * 0.4, t), i, z)) * 0.25;
      }
      if (i == 2) { l = mix(l, 1.0, smoothstep(0.8, 0.98, max(abs(s.x), abs(s.y)))); }
      return l * facing;
    }
  }
  return facing;
}
fn hazeColor(d: vec3f) -> vec3f {
  let s = dot(d, scene.sun.xyz) * 0.5 + 0.5;
  let s2 = s * s; let s6 = s2 * s2 * s2;
  return mix(mix(scene.haze0.rgb, scene.haze1.rgb, s6 * (0.55 + 0.45 * s6)), scene.haze2.rgb, scene.haze2.w * smoothstep(0.0, 0.26, max(d.z, 0.0)));
}
fn sky(d: vec3f) -> vec3f {
  let t = pow(clamp(d.z, 0.0, 1.0), 0.45);
  let sunVis = 1.0 - scene.weather.z * 0.85;
  let glow = (pow(max(dot(d, scene.sun.xyz), 0.0), 12.0) * 0.25 + pow(max(dot(d, scene.sun.xyz), 0.0), 900.0) * 3.0) * sunVis;
  let base = mix(scene.skyLow.rgb, scene.skyTop.rgb, t) + scene.sunCol.rgb * glow * 0.3;
  // Blend horizon smoothly into the aerial haze colour so distant terrain disappears seamlessly.
  return mix(hazeColor(vec3f(d.xy, max(d.z, 0.0))), base, smoothstep(0.0, 0.14 + 0.12 * scene.weather.z, max(d.z, 0.0)));
}
/** Uchimura-style filmic tone curve with gentle olive shift on saturated greens so tropical foliage stays natural. */
fn tone(col: vec3f) -> vec3f {
  let lum = dot(col, vec3f(0.3, 0.55, 0.15));
  var x = mix(vec3f(lum), col, 0.94);
  let green = clamp((x.g - max(x.r, x.b)) / max(x.g, 1e-3), 0.0, 1.0);
  x = mix(x, vec3f(lum) * vec3f(0.98, 1.04, 0.82), green * 0.28);
  x = max(x, vec3f(0.0));
  let l = dot(x, vec3f(0.3, 0.55, 0.15));
  x = mix(x, vec3f(l), 0.04 + 0.16 * exp(-l * 13.0));
  let toe = 0.22 * pow(max(x / 0.22, vec3f(0.0)), vec3f(1.28));
  let sh = 1.0 - 0.468 * exp(-2.1368 * max(x - 0.532, vec3f(0.0)));
  let w0 = 1.0 - smoothstep(vec3f(0.0), vec3f(0.22), x);
  let w2 = step(vec3f(0.532), x);
  let c = clamp(toe * w0 + x * (1.0 - w0 - w2) + sh * w2, vec3f(0.0), vec3f(1.0));
  return mix(c * 12.92, 1.055 * pow(max(c, vec3f(1e-5)), vec3f(1.0 / 2.4)) - 0.055, step(vec3f(0.0031308), c));
}
fn finish(c: vec3f, rel: vec3f) -> vec4f {
  let d = length(rel);
  let dir = rel / max(d, 1e-3);
  let k = scene.haze1.w;
  let kz = k * rel.z;
  let f = select((1.0 - exp(-kz)) / kz, 1.0, abs(kz) < 1e-3);
  let od = scene.haze0.w * max(d - 25.0, 0.0) * f * exp(-k * max(scene.eyeZ, 0.0));
  let T = exp(-od * vec3f(0.88, 1.0, 1.16));
  let x = c * T + hazeColor(dir) * (1.0 - T);
  return vec4f(tone(x), 1.0);
}
/** Light from the sky and off the ground. After dark a lit city is never black: its own lights come back off the haze above it. */
fn ambient(n: vec3f) -> vec3f { return mix(scene.ground.rgb, scene.skyTop.rgb * 0.55 + scene.skyLow.rgb * 0.45, n.z * 0.5 + 0.5) * 0.62 + vec3f(0.049, 0.051, 0.068) * (0.8 + 0.2 * n.z) * scene.night; }

`,H=n+r+`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var<storage, read> clusters: array<Cluster>;
@group(0) @binding(3) var<storage, read> visible: array<u32>;
@group(0) @binding(4) var<storage, read> buildings: array<Building>;
@group(1) @binding(0) var<storage, read> prims: array<u32>;

struct V {
  pos: vec4f, rel: vec3f, uv: vec2f, normal: vec3f, id: u32, mat: u32, len: f32,
  soft: vec3f,      // trees: smooth normal. painted quads: metres across, metres along
  at: vec3f,        // trees: position that leaf noise is pinned to
}
// What travels from vertex to pixel, per kind: every unused number here costs time on each of millions of vertices.
struct WallV { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) normal: vec3f, @location(3) @interpolate(flat) id: u32, @location(4) @interpolate(flat) len: f32 }
struct FaceV { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) uv: vec2f, @location(2) @interpolate(flat) normal: vec3f, @location(3) @interpolate(flat) id: u32, @location(4) @interpolate(flat) mat: u32, @location(5) @interpolate(flat) len: f32, @location(6) soft: vec2f }
struct TreeV { @builtin(position) pos: vec4f, @location(0) rel: vec3f, @location(1) uv: vec2f, @location(2) soft: vec3f, @location(3) at: vec3f, @location(4) @interpolate(flat) kind: u32, @location(5) @interpolate(flat) foot: vec2f }
fn wallOut(v: V) -> WallV { return WallV(v.pos, v.rel, v.uv, v.normal, v.id, v.len); }
fn faceOut(v: V) -> FaceV { return FaceV(v.pos, v.rel, v.uv, v.normal, v.id, v.mat, v.len, v.soft.xy); }
fn treeOut(v: V) -> TreeV { return TreeV(v.pos, v.rel, v.uv, v.soft, v.at, v.id | (v.mat << 8u), v.normal.xy); }
fn wallIn(w: WallV) -> V { var v: V; v.rel = w.rel; v.uv = w.uv; v.normal = w.normal; v.id = w.id; v.mat = M_WALL; v.len = w.len; return v; }
fn faceIn(f: FaceV) -> V { var v: V; v.rel = f.rel; v.uv = f.uv; v.normal = f.normal; v.id = f.id; v.mat = f.mat; v.len = f.len; v.soft = vec3f(f.soft, 0.0); return v; }
fn treeIn(t: TreeV) -> V { var v: V; v.rel = t.rel; v.uv = t.uv; v.soft = t.soft; v.at = t.at; v.id = t.kind & 255u; v.mat = t.kind >> 8u; v.normal = vec3f(t.foot, 0.0); return v; }
fn dead() -> V { var o: V; o.pos = vec4f(0.0, 0.0, -1.0, 1.0); return o; }
fn origin(c: Cluster) -> vec3f { return vec3f(vec2f(c.ox, c.oy) - view.camFloor.xy, 0.0) - view.camFrac.xyz; }
const M_WALL = 100u; const M_TREE = 101u;

/** Buildings put away while something else is drawn in their place: the first in the low 24 bits, how many above. They still cast their shadow. */
fn away(id: u32) -> bool { return view.ortho == 0.0 && id - (scene.away & 0xffffffu) < (scene.away >> 24u); }

/** Four corners a wall, joined into two triangles by the index buffer. */
fn wall(vi: u32, ii: u32) -> V {
  let c = clusters[visible[view.base[0] + ii]];
  let q = vi / 4u;
  if (q >= (c.info & 0xffffu)) { return dead(); }
  let w = (c.first + q) * 4u;
  let a = unXY(prims[w]); let b = unXY(prims[w + 1u]); let z = prims[w + 2u];
  if (away(c.bbase + prims[w + 3u])) { return dead(); }
  let o = origin(c);
  let e = b - a; let len = length(e);
  let n = vec3f(e.y, -e.x, 0.0) / len;
  if (view.ortho == 0.0 && dot(n.xy, a + o.xy) >= 0.0) { return dead(); }
  if (view.ortho > 0.0 && dot(n, scene.sun.xyz) <= 0.0) { return dead(); }
  var corners = array<vec2f, 4>(vec2f(0, 0), vec2f(1, 0), vec2f(1, 1), vec2f(0, 1));
  let k = corners[vi % 4u];
  let z0 = unZ(z); let z1 = unZ(z >> 16u);
  var v: V;
  v.rel = vec3f(mix(a, b, k.x), mix(z0, z1, k.y)) + o;
  v.pos = view.vp * vec4f(v.rel, 1.0);
  v.uv = vec2f(k.x * len, mix(z0, z1, k.y));
  v.normal = n; v.id = c.bbase + prims[w + 3u]; v.mat = M_WALL; v.len = len;
  return v;
}

/** Stacking order of ground covers. The first twenty are numbered in order; later ones slot in between. */
fn layer(m: u32) -> f32 {
  switch m { case 21u: { return 2.4; } case 22u: { return 10.2; } case 23u: { return 11.4; } case 24u: { return 10.5; } case 25u: { return 21.0; } case 26u: { return 22.0; } case 27u, 28u, 29u, 30u: { return 23.0; } default: { return f32(m); } }
}
fn triangle(vi: u32, slot: u32, ground: bool) -> V {
  let c = clusters[visible[slot]];
  let q = vi / 3u;
  if (q >= (c.info & 0xffffu)) { return dead(); }
  let w = (c.first + q) * 6u;
  let z = prims[w + 3u]; let m = prims[w + 4u];
  var p = array<vec3f, 3>(vec3f(unXY(prims[w]), unZ(z)), vec3f(unXY(prims[w + 1u]), unZ(z >> 16u)), vec3f(unXY(prims[w + 2u]), unZ(m)));
  var v: V;
  v.mat = m >> 16u;
  let local = p[vi % 3u];
  v.rel = local + origin(c);
  v.normal = normalize(cross(p[1] - p[0], p[2] - p[0]));
  let painted = select(v.mat >= 32u && v.mat <= 36u, v.mat >= 25u, ground);
  v.id = prims[w + 5u] + select(0u, c.bbase, v.mat == 0u);
  if (v.mat == 0u && away(v.id)) { return dead(); }
  if (painted) {
    let second = ((v.id >> 26u) & 1u) == 1u; let half = f32((v.id >> 12u) & 255u) / 16.0; let k = vi % 3u;
    v.len = select(length(p[1].xy - p[0].xy), length(p[2].xy - p[1].xy), second);
    let s = select(k > 0u, k == 1u, second); let left = select(k == 2u, k > 0u, second);
    v.soft = vec3f(select(-half, half, left), select(0.0, v.len, s), 0.0);
  }
  if (ground) {
    // Layers are coplanar with the terrain: order them with a hair of lift and depth bias.
    let y = layer(v.mat); v.rel.z += y * 0.012;
    v.pos = view.vp * vec4f(v.rel, 1.0);
    v.pos.z *= 1.0 + y * 6e-5;
  } else { v.pos = view.vp * vec4f(v.rel, 1.0); }
  v.uv = vec2f(c.ox, c.oy) - 30000.0 + local.xy;
  return v;
}

fn hash(p: vec2f) -> f32 { let q = fract(vec3f(p.xyx) * 0.1031); let r = q + dot(q, q.yzx + 33.33); return fract((r.x + r.y) * r.z); }

// Species, as pipeline/ground.py numbers them: 0 forest, 1 rain tree, 2 broadleaf, 3 palm, 4 mangrove, 5 forest emergent.
// Heights are in crown radii: underside of the crown, its widest point, its shoulder, its top.
const CROWN = array<vec4f, 6>(vec4f(0.8, 1.6, 2.35, 2.7), vec4f(0.85, 1.32, 1.8, 2.05), vec4f(0.7, 1.45, 2.15, 2.5), vec4f(4.2, 4.3, 4.5, 4.6), vec4f(0.3, 1.2, 2.1, 2.6), vec4f(3.1, 3.7, 4.3, 4.6));
const M_BARK = 102u;
const QUAD = array<vec2f, 6>(vec2f(0, 0), vec2f(1, 0), vec2f(1, 1), vec2f(0, 0), vec2f(1, 1), vec2f(0, 1));
struct Leaf { p: vec3f, n: vec3f, bark: bool, tone: f32 }
/** Corner of a tapering tube from a to b. */
fn tube(a: vec3f, b: vec3f, ra: f32, rb: f32, sides: u32, tri: u32, corner: u32) -> Leaf {
  let d = normalize(b - a); let u = normalize(cross(d, select(vec3f(0, 0, 1), vec3f(1, 0, 0), abs(d.z) > 0.9))); let w = cross(d, u);
  let k = QUAD[(tri % 2u) * 3u + corner]; let g = (f32(tri / 2u) + k.x) * 6.2831853 / f32(sides); let o = u * cos(g) + w * sin(g);
  return Leaf(mix(a, b, k.y) + o * mix(ra, rb, k.y), o, true, 0.5);
}
/** Corner of a leafy blob: a rough ellipsoid of two rings and two poles, 4 * sides triangles. */
fn blob(o: vec3f, s: vec3f, sides: u32, tri: u32, corner: u32, seed: f32) -> Leaf {
  let side = tri % sides; let part = tri / sides; var lat: u32; var c = side;
  if (part == 0u) { lat = select(1u, 0u, corner == 2u); c += select(0u, 1u, corner == 1u); }
  else if (part == 3u) { lat = select(2u, 3u, corner == 2u); c += select(0u, 1u, corner == 1u); }
  else { let k = QUAD[(part - 1u) * 3u + corner]; lat = 1u + u32(k.y); c += u32(k.x); }
  let e = array<f32, 4>(-1.5707963, -0.42, 0.55, 1.5707963)[lat]; let g = (f32(c % sides) + 0.5 * f32(lat % 2u) + seed) * 6.2831853 / f32(sides);
  let n = vec3f(cos(g) * cos(e), sin(g) * cos(e), sin(e)); let wob = 0.84 + 0.32 * hash(vec2f(f32(c % sides) + seed * 91.0, f32(lat) + seed * 17.0));
  return Leaf(o + n * s * select(wob, 1.0, lat == 0u || lat == 3u), normalize(n / s), false, 0.0);
}
/** Corner of an arching palm frond. */
fn frond(top: vec3f, g: f32, r: f32, lift: f32, segs: u32, tri: u32, corner: u32) -> Leaf {
  let k = QUAD[(tri % 2u) * 3u + corner]; let t = (f32(tri / 2u) + k.y) / f32(segs); let d = vec2f(cos(g), sin(g));
  let w = r * 0.19 * sin(3.1415926 * pow(clamp(t * 0.93 + 0.05, 0.0, 1.0), 0.7)) * (k.x * 2.0 - 1.0); let run = 1.08 * sin(t * 1.35);
  return Leaf(top + vec3f(d * run * r + vec2f(-d.y, d.x) * w, r * (lift * t - (0.75 + lift * 0.5) * t * t) - abs(w) * 0.5), normalize(vec3f(d * 0.35 * t, 1.0)), false, 0.3 + 0.7 * t);
}
/** How far a tree of this size on screen has come into one of its shapes (x) and gone out of it again (y). The next is whole before the last one goes. */
fn stage(size: f32, detail: u32) -> vec2f {
  let worth = size * view.camFloor.w; let fills = smoothstep(FILLS.x, FILLS.y, worth) * 2.0; let opens = smoothstep(OPENS.x, OPENS.y, worth) * 2.0;
  if (detail == 0u) { return vec2f(smoothstep(COMES.x, COMES.y, size), fills - 1.0); }
  if (detail == 1u) { return vec2f(fills, opens - 1.0); }
  return vec2f(opens, 0.0);
}
fn tree(vi: u32, slot: u32, per: u32, detail: u32) -> V {
  let c = clusters[visible[slot]];
  let q = vi / per;
  if (q >= (c.info & 0xffffu)) { return dead(); }
  let w = (c.first + q) * 2u;
  let xy = unXY(prims[w]); let zr = prims[w + 1u]; let r = f32((zr >> 16u) & 255u) / 16.0; let sp = (zr >> 24u) & 7u; let vary = f32(zr >> 27u) / 31.0;
  let foot = vec3f(xy, unZ(zr)) + origin(c); var whole = 1.0; var comes = false;
  if (view.ortho == 0.0) { let s = clamp(stage(c.lod * view.px / max(length(foot), 1.0), detail), vec2f(0.0), vec2f(1.0)); whole = s.x * (1.0 - s.y); comes = s.x < 1.0; if (whole <= 0.0) { return dead(); } }
  let tri = (vi % per) / 3u; let corner = vi % 3u; let h = hash(xy * 3.7 + vec2f(c.ox, c.oy) * 0.01); let turn = h * 6.2831853;
  let tall = 0.8 + 0.2 * vary; let f = CROWN[min(sp, 5u)] * r * tall; let lean = vec3f(cos(turn), sin(turn), 0.0) * r * select(0.1, 0.35, sp == 3u);
  var l: Leaf;
  if (sp == 3u) {
    let top = lean + vec3f(0, 0, f.w * 0.93);
    if (detail == 0u) { let g = turn + f32(tri / 2u) * 1.0471976; if (tri >= 12u) { return dead(); } l = frond(top, g, r, 0.35, 1u, tri % 2u, corner); }
    else {
      let stem = select(12u, 6u, detail == 1u); let segs = select(7u, 3u, detail == 1u); let count = select(14u, 7u, detail == 1u);
      if (tri < stem) { l = tube(vec3f(0.0), top, 0.07 * r + 0.06, 0.05 * r + 0.03, stem / 2u, tri, corner); }
      else {
        let i = (tri - stem) / (segs * 2u); if (i >= count) { return dead(); }
        l = frond(top, turn + f32(i) * 2.399963, r, 0.15 + 0.85 * fract(f32(i) * 0.618 + h), segs, (tri - stem) % (segs * 2u), corner);
      }
    }
  } else if (detail == 0u) {
    var c5: u32; var up = 0u;                                                    // five sides and a lid
    if (tri < 10u) { let k = QUAD[(tri % 2u) * 3u + corner]; c5 = tri / 2u + u32(k.x); up = u32(k.y); } else { c5 = select(0u, tri - 10u + corner, corner > 0u); up = 1u; }
    let g = turn + f32(c5 % 5u) * 1.2566371 + f32(up) * 0.3; let o = vec3f(cos(g), sin(g), 0.0); let wob = 0.86 + 0.28 * hash(vec2f(f32(c5 % 5u) + h * 91.0, f32(up)));
    l = Leaf(o * r * wob * select(0.92, 0.66, up == 1u) + vec3f(0, 0, select(mix(f.x, f.y, 0.35), mix(f.z, f.w, 0.6), up == 1u)), normalize(o + vec3f(0, 0, select(-0.1, 1.1, up == 1u))), false, 0.0);
    l.tone = (l.p.z - f.x) / (f.w - f.x);
  } else if (detail == 1u) {
    if (tri < 6u) { l = tube(vec3f(0.0), vec3f(0.0, 0.0, f.y), 0.075 * r + 0.05, 0.05 * r, 3u, tri, corner); }
    else {                                                                       // one lathed crown of three rings
      let t = tri - 6u; let side = t % 7u; let part = t / 7u; var ring: u32; var s = side;
      if (part == 0u) { ring = select(1u, 0u, corner == 2u); s += select(0u, 1u, corner == 1u); }
      else if (part == 5u) { ring = select(3u, 4u, corner == 2u); s += select(0u, 1u, corner == 1u); }
      else { let k = QUAD[((part - 1u) % 2u) * 3u + corner]; ring = 1u + (part - 1u) / 2u + u32(k.y); s += u32(k.x); }
      let g = turn + (f32(s % 7u) + 0.5 * f32(ring % 2u)) * 0.8975979; let o = vec3f(cos(g), sin(g), 0.0);
      let rad = array<f32, 5>(0.0, 0.84, 1.0, 0.74, 0.0)[ring] * (0.84 + 0.32 * hash(vec2f(f32(s % 7u) + h * 91.0, f32(ring))));
      let z = array<f32, 5>(f.x, mix(f.x, f.y, 0.3), f.y, f.z, f.w)[ring];
      l = Leaf(o * rad * r + vec3f(0, 0, z), normalize(o * (0.15 + rad) + vec3f(0, 0, array<f32, 5>(-1.0, -0.6, 0.25, 0.9, 1.0)[ring])), false, (z - f.x) / (f.w - f.x));
    }
  } else {                                                                       // forked trunk carrying seven clumps of leaves
    let fork = vec3f(0.0, 0.0, mix(f.x * 0.55, f.x, 0.3));
    if (tri < 12u) { l = tube(vec3f(0.0, 0.0, -0.2), fork, 0.085 * r + 0.06, 0.06 * r + 0.04, 6u, tri, corner); }
    else {
      let limb = tri < 54u; let i = select((tri - 54u) / 24u, (tri - 12u) / 6u, limb); let inner = i >= 5u; let j = hash(vec2f(h * 53.0, f32(i)));
      let g = turn + select(f32(i) * 1.2566371, f32(i) * 3.1415926 + 0.6, inner) + (j - 0.5) * 0.7; let out = r * select(0.6, 0.24, inner) * (0.88 + 0.24 * j);
      let deep = f.w - f.x; let size = vec3f(vec2f(r * select(0.47, 0.5, inner)) * (0.85 + 0.3 * j), deep * select(0.36, 0.34, inner));
      let at = vec3f(cos(g) * out, sin(g) * out, select(f.x + deep * (0.36 + 0.14 * j), f.w - size.z * 1.02, inner));
      if (limb) { l = tube(fork, at, 0.045 * r + 0.02, 0.014 * r, 3u, (tri - 12u) % 6u, corner); }
      else { l = blob(at, size, 6u, (tri - 54u) % 24u, corner, fract(j * 7.31)); l.n = normalize(l.n * 0.75 + normalize(l.p - vec3f(0, 0, mix(f.x, f.w, 0.25))) * 0.6); l.tone = clamp((l.p.z - f.x) / deep, 0.0, 1.0); }
    }
  }
  if (whole < 1.0) {                                                             // it grows from inside the shape before it, and shrinks back into the one after
    let axis = lean * l.p.z / (f.w * 0.93) * f32(sp == 3u); let heart = select(vec3f(0.0, 0.0, f.y), lean + vec3f(0.0, 0.0, f.w * 0.93), sp == 3u);
    if (l.bark) { l.p = vec3f(mix(axis.xy, l.p.xy, whole), l.p.z); } else { l.p = mix(heart, l.p, select(0.3 + 0.7 * whole, whole, sp == 3u || (detail == 0u && comes))); }
  }
  var v: V;
  v.rel = foot + l.p;
  v.pos = view.vp * vec4f(v.rel, 1.0);
  v.uv = vec2f(h, l.tone); v.soft = l.n; v.at = l.p + vec3f(xy, 0.0);
  v.normal = vec3f(v.rel.xy - l.p.xy, 0.0);                                      // where it stands: a crown takes one zone, the one it grows in
  v.mat = select(M_TREE, M_BARK, l.bark); v.id = sp; v.len = 0.0;
  return v;
}
`,ln=`
@vertex fn vsWall(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> WallV { return wallOut(wall(vi, ii)); }
@vertex fn vsRoof(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceV { return faceOut(triangle(vi, view.base[1] + ii, false)); }
@vertex fn vsGround(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceV { return faceOut(triangle(vi, view.base[2] + ii, true)); }
@vertex fn vsTree(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> TreeV { return treeOut(tree(vi, view.base[3] + ii, 144u, 1u)); }
@vertex fn vsTreeFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> TreeV { return treeOut(tree(vi, view.base4 + ii, 39u, 0u)); }
@vertex fn vsTreeFine(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> TreeV { return treeOut(tree(vi, view.base5 + ii, 666u, 2u)); }
`,un=`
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

`+cn+`
/** Metres from (30000, 30000), as v.uv has it for roofs and ground. */
fn placed(rel: vec3f) -> vec2f { return rel.xy + view.camFrac.xy + (view.camFloor.xy - 30000.0); }
fn byBay(p: vec2f) -> bool { return scene.night > 0.0 && p.x > -900.0 && p.x < 2100.0 && p.y > -1500.0 && p.y < 1000.0; }
/** How lit this part of a tower is: whole storeys dark, and runs of three to six windows on or off. col: which window along the wall. k: how bright a run is when off, when on, and the share that are on.
 * Each step eases to its average before it is about two pixels. */
fn rooms(col: f32, floor_: f32, cell: vec2f, rnd: f32, fw: vec2f, k: vec3f) -> f32 {
  let px = cell.y / max(fw.y, 1e-4); let seed = floor(rnd * 289.0);
  let dark = mix(0.84, select(1.0, 0.12, hash(vec2f(floor_, seed)) < 0.18), smoothstep(1.5, 3.0, px));
  let len = 3.0 + floor(hash(vec2f(floor_, seed + 5.0)) * 4.0); let run = floor((col + floor(hash(vec2f(seed, floor_ + 41.0)) * len)) / len);
  let patch_ = mix(mix(k.x, k.y, k.z), select(k.x, k.y, hash(vec2f(run + seed * 7.0, floor_)) < k.z), smoothstep(1.5, 3.0, min(px, cell.x * len / max(fw.x, 1e-4))));
  let block = mix(1.0, 0.6 + 0.8 * hash(vec2f(seed + 17.0, floor(floor_ / 7.0))), smoothstep(1.5, 3.0, px * 7.0));
  return dark * patch_ * block * 1.1;
}

/** Light on a modelled landmark. up: height above its foot (m). */
fn landmarkGlow(part: u32, p: vec2f, up: f32, n: vec3f) -> vec3f {
  switch part {
    case 0xe8e5dfu: { return mix(vec3f(0.95, 0.30, 0.95), vec3f(0.30, 0.30, 1.10), smoothstep(8.0, 55.0, up + 14.0 * n.x)) * (0.5 + 0.35 * abs(n.z)); }     // ArtScience Museum
    case 0xd9dbdau: { return vec3f(0.34, 0.32, 0.85) * (0.75 - 0.35 * n.z); }                                                                              // the Sands: hull, rim, pool, garden terrace, tower ends, ledges, atrium
    case 0xe9eae8u: { return vec3f(1.0, 0.92, 0.78) * 0.9; }
    case 0x57bcd8u: { return vec3f(0.06, 0.55, 0.75); }
    case 0xc6beb0u: { return vec3f(0.34, 0.24, 0.13); }
    case 0xdfe1e0u: { return vec3f(0.40, 0.34, 0.80) * mix(0.75, 0.35, clamp(up / 190.0, 0.0, 1.0)); }
    case 0xdad9d3u: { return vec3f(0.30, 0.22, 0.13); }
    case 0x4b5d68u: { return vec3f(0.65, 0.48, 0.28); }
    case 0x3f5a59u: { return vec3f(1.0, 0.68, 0.30) * 0.82; }                                                                                               // Esplanade: glass, sunshades, ring and legs, lobby
    case 0xb9b5a4u: { return vec3f(0.42, 0.29, 0.12) * (0.3 + 0.45 * n.z) * (0.55 + 0.9 * noise(p * 0.11)); }
    case 0xe9e8e2u: { return vec3f(0.42, 0.36, 0.28); }
    case 0x4a5f66u: { return vec3f(1.0, 0.72, 0.38) * 0.8; }
    case 0xe9ebecu: { return mix(vec3f(0.95, 0.12, 0.45), vec3f(0.22, 0.28, 1.15), smoothstep(15.0, 150.0, up)) * 0.85; }                                      // the Flyer: wheel, capsules
    case 0x5b6a75u: { return vec3f(0.35, 0.45, 0.95); }
    case 0x587f8au, 0x4b727eu: { return mix(vec3f(0.62, 0.52, 0.26), vec3f(0.22, 0.42, 0.24), noise(p * 0.05)) * mix(0.75, 0.35, smoothstep(5.0, 45.0, up)); }     // the conservatories, lit from inside, and their ribs
    case 0xf1f2f0u: { return vec3f(0.50, 0.50, 0.48); }
    case 0xc3c9cdu: { return mix(vec3f(1.0, 0.10, 0.28), vec3f(0.50, 0.20, 1.10), smoothstep(0.35, 0.65, noise(p * 0.02))) * 0.8; }                             // the Helix
    case 0x8b7e70u: { return vec3f(0.35, 0.26, 0.16); }
    case 0xf1ece2u: { return vec3f(0.72, 0.54, 0.28) * mix(0.85, 0.38, clamp(up / 42.0, 0.0, 1.0)) * (0.6 + 0.4 * abs(n.z)); }     // Victoria Theatre and Concert Hall: warm floodlit stone, dimmer up the tower
    case 0xfbf9f3u: { return vec3f(0.9, 0.72, 0.42) * mix(0.9, 0.45, clamp(up / 50.0, 0.0, 1.0)) * (0.65 + 0.35 * abs(n.z)); }
    case 0xaeb4b8u: { return vec3f(0.5, 0.36, 0.16) * mix(0.9, 0.45, clamp(up / 30.0, 0.0, 1.0)); }
    case 0x8d9498u: { return vec3f(0.25, 0.18, 0.09); }
    case 0xc25a38u: { return vec3f(0.16, 0.07, 0.035) * (0.7 + 0.3 * abs(n.z)); }
    case 0x30454bu: { return vec3f(0.22, 0.18, 0.10) * (0.8 + 0.3 * noise(p * 0.5)); }
    case 0x2c3033u: { return vec3f(0.04, 0.035, 0.03); }
    case 0x83bca5u: { return vec3f(0.38, 0.62, 0.52) * (0.65 + 0.35 * abs(n.z)) * mix(0.9, 0.7, clamp(up / 54.0, 0.0, 1.0)); }
    case 0x5e9984u: { return vec3f(0.20, 0.38, 0.32); }
    case 0x23313bu: { return vec3f(0.45, 0.46, 0.36); }
    case 0xd9b56cu: { return vec3f(1.0, 0.78, 0.35); }
    case 0xf2eadbu: { return vec3f(0.78, 0.62, 0.38) * mix(0.85, 0.42, clamp(up / 45.0, 0.0, 1.0)) * (0.65 + 0.35 * abs(n.z)); }
    case 0xfaf5eau: { return vec3f(0.95, 0.82, 0.58) * mix(0.9, 0.48, clamp(up / 50.0, 0.0, 1.0)) * (0.7 + 0.3 * abs(n.z)); }
    case 0xd9d2c4u: { return vec3f(0.62, 0.50, 0.30) * mix(0.85, 0.42, clamp(up / 40.0, 0.0, 1.0)); }
    case 0xb9b8b2u: { return vec3f(0.45, 0.38, 0.24) * mix(0.85, 0.5, clamp(up / 35.0, 0.0, 1.0)); }
    case 0x94a68cu, 0xb65b3fu: { return vec3f(0.22, 0.11, 0.06) * (0.7 + 0.3 * abs(n.z)); }
    case 0x2f3236u, 0x3f4247u: { return vec3f(0.03, 0.03, 0.03); }
    case 0x3c535bu, 0x55606au: { return vec3f(0.20, 0.20, 0.16) * (0.8 + 0.3 * noise(p * 0.4)); }
    case 0xc8877au: { return vec3f(0.70, 0.42, 0.30) * mix(0.85, 0.5, clamp(up / 12.0, 0.0, 1.0)); }
    case 0xb46f63u: { return vec3f(0.55, 0.32, 0.23); }
    case 0x9b3f32u: { return vec3f(0.85, 0.22, 0.14) * (0.55 + 0.45 * abs(n.z)); }
    case 0x7a2f27u: { return vec3f(0.55, 0.13, 0.08); }
    case 0xad5546u: { return vec3f(0.95, 0.34, 0.22); }
    case 0x6f93aau: { return vec3f(0.28, 0.42, 0.60) * (0.8 + 0.3 * noise(p * 0.3)); }
    case 0x9aa4aau: { return vec3f(0.62, 0.66, 0.68) * (0.7 + 0.3 * abs(n.z)); }
    case 0x86a862u: { return vec3f(0.16, 0.28, 0.12); }
    case 0x7c8288u: { return vec3f(0.22, 0.24, 0.27); }
    case 0xefede6u: { return vec3f(0.9, 0.8, 0.6) * mix(0.85, 0.45, clamp(up / 36.0, 0.0, 1.0)); }
    case 0xc6c9cau: { return vec3f(0.42, 0.48, 0.50); }
    case 0xd94b3fu: { return vec3f(0.6, 0.18, 0.12); }
    case 0xef9c3au: { return vec3f(0.65, 0.35, 0.14); }
    case 0xf2cd4au: { return vec3f(0.65, 0.55, 0.20); }
    case 0x45a86au: { return vec3f(0.20, 0.50, 0.25); }
    case 0x2f8f9du: { return vec3f(0.15, 0.45, 0.45); }
    case 0x3f6fc4u: { return vec3f(0.20, 0.32, 0.65); }
    case 0x7353b8u: { return vec3f(0.35, 0.25, 0.60); }
    case 0xc44f9au: { return vec3f(0.60, 0.22, 0.45); }
    case 0x9bb9adu: { return vec3f(0.30, 0.42, 0.36) * (0.75 + 0.15 * abs(n.z)); }                             // Peranakan Museum: pale mint stucco, softly floodlit
    case 0x49c9d8u: { return vec3f(0.25, 0.78, 0.92) * 1.2; }                                                // Capitol Theatre neon
    case 0xf04b3au: { return vec3f(1.0, 0.16, 0.08) * 1.1; }
    case 0x79a85au, 0x5f8a45u, 0x6f9a4cu: { return vec3f(0.10, 0.20, 0.08) * (0.8 + 0.25 * noise(p * 0.3)); }      // Parkroyal and Marina Barrage planting
    default: { return vec3f(0.0); }
  }
}
/** The Singapore Chinese Cultural Centre is lit more gently than the rest of the bay (its colours are shared with other landmarks). */
fn landmark(part: u32, p: vec2f, up: f32, n: vec3f) -> vec3f {
  let q = p - vec2f(-198.0, -1300.0);
  return landmarkGlow(part, p, up, n) * mix(1.0, 0.45, step(dot(q, q), 75.0 * 75.0));
}
/** 1 within r metres of a building floodlit in gold, else 0. */
fn gilt(p: vec2f, x: f32, y: f32, r: f32) -> f32 { let q = p - vec2f(x, y); return step(dot(q, q), r * r); }
/** Light on the outside of an ordinary building by the bay: gilded stone low down, lit crowns and washes on towers. y: metres up, H: its height. */
fn washed(p: vec2f, y: f32, H: f32, rnd: f32, sheer: f32) -> vec3f {
  if (H > 85.0) {
    // crowns mostly white, warm white or cool blue; one tower in six takes violet, teal or pink
    let odd = fract(rnd * 37.3) < 1.0 / 6.0; let third = rnd * 2.99; let down = H - y;
    let hue = select(select(select(vec3f(0.55, 0.72, 1.0), vec3f(1.0, 0.86, 0.62), third < 2.0), vec3f(0.80, 0.82, 0.90), third < 1.0),
      select(select(vec3f(0.95, 0.35, 0.7), vec3f(0.3, 0.85, 0.8), third < 2.0), vec3f(0.55, 0.35, 1.0), third < 1.0), odd);
    return hue * (0.7 * (1.0 - smoothstep(4.0, 6.5, down)) + step(0.45, fract(rnd * 91.7)) * 0.2 * exp(-max(down, 0.0) / 32.0) * (1.0 - 0.5 * sheer));
  }
  // the Fullerton Hotel, One Fullerton, Victoria Theatre, the Arts House, the Asian Civilisations Museum, old Parliament
  let gold = gilt(p, 197.0, -150.0, 67.0) + gilt(p, 299.0, -198.0, 88.0) + gilt(p, 33.0, 84.0, 48.0) + gilt(p, -23.0, 118.0, 32.0) + gilt(p, 13.0, -19.0, 55.0);
  return vec3f(0.62, 0.38, 0.13) * (min(gold, 1.0) * mix(1.0, 0.45, clamp(y / 28.0, 0.0, 1.0)));
}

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
`,U={adverts:{palettes:[[`#0c3b3a`,`#f7e8c3`,`#f2a93b`,`#79c9b8`],[`#e4572e`,`#fff4df`,`#f6c453`,`#2f4b40`],[`#1b3a6b`,`#f2c14e`,`#f78154`,`#9ad5ca`],[`#f0e4cc`,`#1e4d3a`,`#c94c38`,`#d6a14b`],[`#b3202c`,`#ffe1a8`,`#3f7d4e`,`#f3c969`],[`#f6f2e9`,`#1d4fa3`,`#d9502f`,`#e8c547`],[`#17362f`,`#e9c46a`,`#e76f51`,`#8ab17d`],[`#f3b8c4`,`#6d1f3d`,`#f28f3b`,`#2a6f6f`],[`#20242a`,`#ffb347`,`#ff6b4a`,`#5ec2b7`],[`#d9ecf7`,`#b23a2a`,`#1e6a8a`,`#f2a93b`],[`#3a2d4f`,`#f6e7b0`,`#e86a58`,`#8fc1b5`],[`#0f5b63`,`#f7f1e3`,`#f4a261`,`#84c7bd`],[`#efe3d0`,`#3a2a20`,`#7a9e4f`,`#d96c3b`],[`#2b4a3f`,`#f2e8c9`,`#e9b44c`,`#c8553d`],[`#f7d6c4`,`#20504f`,`#e76f51`,`#3f8f7f`],[`#22344a`,`#f4e3b5`,`#d95d39`,`#6ea6a0`]],brands:[[`Rempah Row`,`Spice blends, ground fresh`,`leaf`],[`Kopi Kaki`,`Small cups, long conversations`,`cup`],[`Balik Bayan Books`,`Stories that find their way home`,`book`],[`Tide & Tan`,`Weekends by the water`,`wave`],[`Lorong Laksa`,`A bowl of the old neighbourhood`,`bowl`],[`Bunga Bunga`,`Flowers for ordinary Tuesdays`,`flower`],[`Pulau Press`,`Local stories, printed here`,`boat`],[`Sama Sama Studio`,`Things made by hand, together`,`lantern`],[`Jalan Jalan`,`Take the slower way there`,`bike`],[`Swee Kia Bakery`,`Still warm from the morning`,`bowl`],[`Dari Laut`,`Fish, salt and sea air`,`boat`],[`Kampung Craft`,`Useful things with a past`,`lantern`],[`Gelombang Radio`,`Music for the long commute`,`radio`],[`Daun & Dapur`,`Herbs from the windowsill`,`leaf`],[`Lintas Coach`,`Island stops, one ticket`,`bus`],[`Bumi Bikes`,`Two wheels, any weather`,`bike`],[`Bintang Kecil`,`Toys for curious hands`,`kite`],[`Rumah Roti`,`Bread for the whole street`,`cup`],[`Selera Kitchen`,`Home cooking, every day`,`bowl`],[`Taman Camera`,`Keep the afternoon`,`camera`],[`Pantai Surf Club`,`Lessons at first light`,`wave`],[`Warisan Jam`,`Time, kept carefully`,`sun`],[`Pesisir Coffee`,`Roasted for the morning rush`,`cup`],[`Langkah Shoes`,`Made for city pavements`,`bus`],[`Dapur Api`,`Smoky, spicy, shared`,`flower`],[`Rimba Camp`,`Sleep under the canopy`,`leaf`],[`Cerah Lamps`,`A little light for late walks`,`lantern`],[`Muzik Rimba`,`Records from the region`,`radio`]],motifs:[`leaf`,`cup`,`book`,`wave`,`bowl`,`flower`,`boat`,`lantern`,`bike`,`radio`,`bus`,`kite`,`camera`,`sun`],layouts:[`split`,`stack`,`band`,`frame`,`corner`,`tall`]},city:{materials:`0x000000.0xcfcabd.0xb9bdae.0x869e60.0x7a985a.0x44633a.0xe3d6b2.0x93b56c.0x8fa07a.0xc3c1bb.0x7fae84.0x5f93a8.0x7cc7d8.0x77797b.0x8c8e8e.0xd9d4c8.0x8f9091.0x74767a.0x65686c.0x5a5d62.0x8f8a84.0x80985b.0xb5624c.0x4f8a80.0x8b8a66.0x65686c.0x65686c.0x74767a.0x65686c.0x5a5d62.0x8f9091.0x000000.0x5a5d62.0x65686c.0x74767a.0xd3cfc5.0x9a958e.0xb5b2aa.0xc9d0cd.0x5e6468.0xd6d3cb.0x7fa3b8.0x7d8a86.0xb3aea4.0x5a7f96.0xd6d3cc.0x9c9a94.0xc9c6bc.0x5d6064.0xfff6e4.0x9b9b97`.split(`.`),lamp:{heights:[6,8.5,10.2,12],arms:[.7,1.4,1.9,2.4],footRadius:.1,topRadius:.055,armRadius:.045,lanternRadius:.13,lanternTip:.35,post:`#9aa1a3`,lantern:`#c4c8c8`,glow:[1.2,1.05,.75],pool:[.3,.235,.14],distances:{posts:1500,pools:2600,lights:9e4}},signal:{high:[3,5.9,2.5,3,2.72],half:[[.19,.5],[.24,.6],[.17,.49],[.19,.5],[.19,.2]],post:`#8d9496`,head:`#1d2123`,postRadius:.055,overheadRadius:.1,armRadius:.06,headHalf:.11,lampOffset:.125,distances:{posts:700,shown:1400}},sign:{width:768,height:144,tall:1.2,far:900,levels:6,post:.3,postWidth:.06,bar:.16,board:`#00693e`,ink:`#ffffff`},shelter:{length:10,halfWidth:1.5,canopyHalfWidth:1.75,roofHeight:2.85,roofThickness:.22,postHeight:2.7,postRadius:.08,seatOffset:.65,seatHeight:.5,poleHeight:3.3,poleRadius:.05,board:{halfLong:.3,halfWide:.03,bottom:2.3,top:3},advert:{halfLong:.75,halfThick:.09,bottom:.3,top:2.3,along:3.6,across:.1}},furniture:{colours:{railing:`#2f7a55`,steel:`#9aa3a6`,silver:`#c3c9cb`,dark:`#2a2d30`,concrete:`#a9a59c`,paving:`#c4bdb0`,white:`#eceae4`,cream:`#efe6d0`,red:`#c2352b`,blue:`#2d5f9e`,yellow:`#e8b92e`,amber:`#ffb22e`,roof:`#7f8f96`,wood:`#9a6b43`,timber:`#6d4f36`,rooftile:`#a4553c`,brick:`#a65a41`,ash:`#4a4744`,tile:`#dfe3df`,glass:`#9fb9bd`,kopi:`#4a2c1a`,sauce:`#b5451f`,deck:`#8d8f91`,lawn:`#7fae63`,water:`#5f9fb5`,soil:`#5b4636`,leaf:`#4f8243`,spray:`#d8e8ec`,signred:`#c41f2a`,signblue:`#1d5ea6`,signwhite:`#f4f4f0`,ink:`#17181a`},varied:{hedge:[`#3f7038`,`#4b7d3b`,`#34653a`,`#587f3c`],bush:[`#5b8c45`,`#477a3d`,`#6a9648`,`#3d7145`],stool:[`#c8372d`,`#e98b2a`,`#2f7fb8`,`#3f9a5a`],top:[`#e7e2d6`,`#c9d6d2`,`#dcc9a8`,`#d9dde0`],board:[`#1f6f5c`,`#b3402e`,`#274c86`,`#d28a1f`],awning:[`#c9483a`,`#2e7d6b`,`#e2a63a`,`#3c6ea8`],play:[`#d9443a`,`#2f80c2`,`#e9a22b`,`#58a746`],play2:[`#f1b62f`,`#e2574c`,`#3aa39a`,`#7c5bb0`],play3:[`#3b8fd0`,`#f2c230`,`#e0605a`,`#47ab6c`],fit:[`#3d6fb0`,`#4b9a6a`,`#d8892f`,`#7b8790`],bloom:[`#d8527f`,`#e9bb3a`,`#b65bc4`,`#e9733a`]},distances:{near:70}}},station:{lamp:{h:9,arm:1.8,pathH:4,postRadius:.095,pathRadius:.06},bollards:{n:5,gap:1.5,style:`steel`,height:.95,graniteHeight:.72,stripedHeight:1.08},guardRail:{color:`#2f6b4f`,height:1.05,gap:2},crossing:{length:14,w:4},busStop:{length:10,depth:2.3,post:2.55,roofY:2.62,roofRise:.24,seat:.43,advert:{w:1.2,h:1.8,y:1.22,z:-.05},services:[`61`,`106`,`173`,`174`,`177`,`189`,`852`,`941`]},taxiStand:{length:7,shelterWidth:2.4,poleHeight:3.1,sign:.8},tree:{rainH:13,tallH:11,youngH:6,rainWidth:.58,tallWidth:.34,youngWidth:.26},palm:{royalH:8,fanH:8,clusterH:4},planter:{w:3,d:1.2,h:.45},bin:{radius:.22,height:.95},signs:{entranceBoard:{h:.5,w:3.4,d:.16,wallD:.16},exitInfoPost:{w:.56,h:1.16,post:2.1},stationTotem:{w:.98,d:.5,h:4.4},wavePost:{w:1.1,h:.62,post:4.2,boxW:.3,boxD:.18},fingerPost:{w:1.5,h:.3,y:2.7,pole:.35},trainTimesPanel:{w:.62}},adverts:{wall:{w:1.8,h:1.2,ppm:170},platform:{w:.82,h:1.95,ppm:230},halfDoor:{w:.5,h:.98,ppm:320}}}},W=U.adverts,dn=W.brands.length;function er(e){let t=String(e),n=0x811c9dc5;for(let e=0;e<t.length;e++)n^=t.charCodeAt(e),n=Math.imul(n,16777619);return n>>>0}function tr(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=t;return e=Math.imul(e^e>>>15,e|1),(((e^=e+Math.imul(e^e>>>7,e|61))^e>>>14)>>>0)/4294967296}}function nr(e,t,n,r=`ad`){return`${r}:${String(e)}:${t.toFixed(2)}x${n.toFixed(2)}`}var rr=`"Hanken Grotesk","Noto Sans","Helvetica Neue",Arial,sans-serif`,G=(e,t,n)=>Math.max(t,Math.min(n,e));function ir(e,t,n,r,i=800){e.font=`${i} ${r}px ${rr}`;let a=e.measureText(t).width;return a>n&&a>0?r*n/a:r}function ar(e,t,n,r,i,a){e.font=`${i} ${r}px ${rr}`;let o=t.split(/\s+/),s=[],c=``;for(let t of o){let r=c?`${c} ${t}`:t;if(e.measureText(r).width<=n||!c)c=r;else if(s.push(c),c=t,s.length===a-1)break}return c&&s.length<a&&s.push(c),s}function K(e,t,n,r,i,a){e.beginPath(),e.roundRect(t,n,r,i,Math.min(a,r/2,i/2))}function or(e,t,n,r,i={}){let a=function(e){let t=tr(er(e)),n=Math.floor(t()*dn),[r,i]=W.brands[n],a=W.palettes[Math.floor(t()*W.palettes.length)];return{index:n,name:r,line:i,motif:W.motifs[Math.floor(t()*W.motifs.length)],layout:W.layouts[Math.floor(t()*W.layouts.length)],palette:a}}(r),o=tr(er(`${r}:paint`)),[s,c,l,u]=a.palette,d=n>t*1.15,f=t>n*1.25,p=G(Math.min(t,n)*(i.tight?.05:.075),4,42);if(e.save(),e.fillStyle=s,e.fillRect(0,0,t,n),e.save(),e.globalAlpha=.16,a.layout===`band`||a.layout===`frame`){e.fillStyle=u;for(let r=0;r<6;r++){let i=t*(-.15+r*.27+o()*.05);e.beginPath(),e.moveTo(i,n),e.lineTo(i+t*.12,n),e.lineTo(i+t*.38,0),e.lineTo(i+t*.26,0),e.closePath(),e.fill()}}else if(a.layout===`corner`||a.layout===`split`)e.fillStyle=u,e.beginPath(),e.arc(t*(f?.78:.86),n*(d?.2:.18),Math.min(t,n)*.42,0,7),e.fill();else{e.strokeStyle=u,e.lineWidth=Math.max(1,t*.006);for(let r=n*.12;r<n;r+=n*.14)e.beginPath(),e.moveTo(0,r),e.lineTo(t,r),e.stroke()}e.restore();let m=f?t*.73:t*.5,h=f||d?n*.44:n*.42,g=f?n*.2:Math.min(t,n)*.19;e.save(),e.globalAlpha=.95,function(e,t,n,r,i,a,o){let[,s,c,l]=a;switch(e.save(),e.translate(n,r),e.lineCap=`round`,e.lineJoin=`round`,t){case`leaf`:e.fillStyle=c;for(let t=0;t<5;t++){let n=-1.3+t*.64+(o()-.5)*.08,r=i*(1.55+t%2*.12);e.save(),e.rotate(n),e.beginPath(),e.moveTo(0,0),e.quadraticCurveTo(r*.45,-r*.42,r,0),e.quadraticCurveTo(r*.45,r*.42,0,0),e.fill(),e.strokeStyle=l,e.lineWidth=i*.045,e.beginPath(),e.moveTo(i*.08,0),e.lineTo(r*.86,0),e.stroke(),e.restore()}e.fillStyle=s,e.beginPath(),e.arc(0,0,i*.16,0,7),e.fill();break;case`cup`:e.fillStyle=l,e.beginPath(),e.ellipse(0,i*.72,i*1.05,i*.24,0,0,7),e.fill(),e.fillStyle=s,e.fillRect(-i*.13,-i*.96,i*.26,i*.36),e.beginPath(),e.arc(i*.18,-i*.78,i*.18,0,7),e.fill(),e.fillStyle=c,e.beginPath(),e.moveTo(-i*.62,-i*.2),e.lineTo(i*.62,-i*.2),e.lineTo(i*.42,i*.74),e.lineTo(-i*.42,i*.74),e.closePath(),e.fill(),e.fillStyle=s,e.fillRect(-i*.72,-i*.31,i*1.44,i*.14),e.strokeStyle=l,e.lineWidth=i*.07,e.beginPath(),e.arc(-i*.2,i*.34,i*.09,0,7),e.fill();break;case`book`:{let t=[c,l,s];for(let n=0;n<3;n++){e.fillStyle=t[n];let r=i*.66,a=i*(1.15+n%2*.2),o=(n-1)*i*.58;K(e,o-r/2,i*.58-a,r,a,i*.07),e.fill(),e.fillStyle=`rgba(255,255,255,.55)`,e.fillRect(o-r*.32,i*.36-a*.86,r*.64,i*.06)}break}case`wave`:e.fillStyle=c,e.beginPath(),e.arc(i*.35,-i*.55,i*.36,0,7),e.fill();for(let t=0;t<4;t++){e.strokeStyle=t%2?l:s,e.lineWidth=i*.13,e.beginPath();for(let n=0;n<=22;n++){let r=-i*1.5+n*i*3/22,a=i*(.05+t*.27)+Math.sin(n*.55+t*.8)*i*.13;n?e.lineTo(r,a):e.moveTo(r,a)}e.stroke()}break;case`bowl`:e.fillStyle=l,e.beginPath(),e.arc(0,i*.42,i*.98,0,7),e.fill(),e.fillStyle=s,e.beginPath(),e.ellipse(0,i*.35,i*1.02,i*.36,0,0,7),e.fill(),e.fillStyle=c,e.beginPath(),e.ellipse(0,i*.29,i*.86,i*.27,0,0,7),e.fill(),e.fillStyle=l;for(let t=0;t<4;t++)e.beginPath(),e.ellipse((t-1.5)*i*.34,i*(.2+t%2*.1),i*.11,i*.07,.2,0,7),e.fill();e.strokeStyle=s,e.lineWidth=i*.09;for(let t of[-.38,.05,.48])e.beginPath(),e.moveTo(t*i,-i*.18),e.bezierCurveTo(t*i-i*.18,-i*.42,t*i+i*.18,-i*.58,t*i,-i*.85),e.stroke();break;case`flower`:{e.fillStyle=l,e.beginPath(),e.ellipse(0,i*.9,i*.8,i*.18,0,0,7),e.fill(),e.strokeStyle=s,e.lineWidth=i*.11,e.beginPath(),e.moveTo(0,i*.84),e.quadraticCurveTo(i*.08,i*.2,0,-i*.1),e.stroke();let t=[c,c,l,l,c];for(let n=0;n<5;n++){let r=n*Math.PI*2/5-1.1;e.fillStyle=t[n],e.beginPath(),e.ellipse(Math.cos(r)*i*.42,-i*.28+Math.sin(r)*i*.42,i*.34,i*.24,r,0,7),e.fill()}e.fillStyle=s,e.beginPath(),e.arc(0,-i*.28,i*.2,0,7),e.fill();break}case`boat`:e.fillStyle=l;for(let t=0;t<3;t++){e.beginPath();for(let n=0;n<=24;n++){let r=-i*1.5+n*i*3/24,a=i*(.35+t*.2)+Math.sin(n*.6+t)*i*.08;n?e.lineTo(r,a):e.moveTo(r,a)}e.lineTo(i*1.5,i*1.2),e.lineTo(-i*1.5,i*1.2),e.fill()}e.fillStyle=c,e.beginPath(),e.moveTo(-i*.95,i*.08),e.lineTo(i*.95,i*.08),e.lineTo(i*.55,i*.48),e.lineTo(-i*.6,i*.48),e.closePath(),e.fill(),e.fillStyle=s,e.beginPath(),e.moveTo(-i*.05,-i*1.02),e.lineTo(-i*.05,i*.02),e.lineTo(i*.86,i*.02),e.closePath(),e.fill(),e.fillStyle=l,e.beginPath(),e.moveTo(-i*.17,-i*.78),e.lineTo(-i*.17,0),e.lineTo(-i*.78,0),e.closePath(),e.fill();break;case`lantern`:e.strokeStyle=s,e.lineWidth=i*.08,e.beginPath(),e.moveTo(0,-i*1.25),e.lineTo(0,-i*.85),e.stroke(),e.fillStyle=c,e.beginPath(),e.ellipse(0,0,i*.68,i*.86,0,0,7),e.fill(),e.fillStyle=l;for(let t=-2;t<=2;t++)e.beginPath(),e.ellipse(0,0,Math.abs(t)*i*.12+i*.04,i*.84,0,0,7),e.fill();e.fillStyle=s,e.fillRect(-i*.38,-i*.98,i*.76,i*.15),e.fillRect(-i*.32,i*.82,i*.64,i*.15),e.strokeStyle=c,e.lineWidth=i*.07,e.beginPath(),e.moveTo(0,i*.98),e.lineTo(0,i*1.28),e.stroke();break;case`bike`:e.strokeStyle=s,e.lineWidth=i*.12,e.beginPath(),e.arc(-i*.82,i*.45,i*.48,0,7),e.stroke(),e.beginPath(),e.arc(i*.82,i*.45,i*.48,0,7),e.stroke(),e.strokeStyle=c,e.lineWidth=i*.13,e.beginPath(),e.moveTo(-i*.82,i*.45),e.lineTo(-i*.25,-i*.36),e.lineTo(i*.34,i*.45),e.lineTo(-i*.82,i*.45),e.moveTo(-i*.25,-i*.36),e.lineTo(i*.55,-i*.36),e.lineTo(i*.82,i*.45),e.moveTo(i*.55,-i*.36),e.lineTo(i*.34,i*.45),e.stroke(),e.strokeStyle=l,e.lineWidth=i*.09,e.beginPath(),e.moveTo(-i*.52,-i*.58),e.lineTo(-i*.12,-i*.58),e.stroke(),e.beginPath(),e.moveTo(i*.48,-i*.68),e.lineTo(i*.86,-i*.68),e.stroke();break;case`radio`:K(e,-i*1.05,-i*.55,i*2.1,i*1.25,i*.16),e.fillStyle=c,e.fill(),e.fillStyle=s,e.beginPath(),e.arc(-i*.35,i*.1,i*.4,0,7),e.fill(),e.fillStyle=l,e.beginPath(),e.arc(-i*.35,i*.1,i*.17,0,7),e.fill(),e.fillStyle=l,e.fillRect(i*.2,-i*.25,i*.64,i*.18),e.fillStyle=s,e.fillRect(i*.2,i*.12,i*.64,i*.12),e.strokeStyle=s,e.lineWidth=i*.09,e.beginPath(),e.moveTo(i*.72,-i*.55),e.lineTo(i*.98,-i*1.15),e.stroke();break;case`bus`:K(e,-i*1.18,-i*.55,i*2.36,i*1.18,i*.18),e.fillStyle=c,e.fill(),e.fillStyle=l,K(e,-i*.98,-i*.36,i*.72,i*.42,i*.08),e.fill(),K(e,-i*.12,-i*.36,i*.72,i*.42,i*.08),e.fill(),e.fillStyle=s,e.beginPath(),e.arc(-i*.65,i*.62,i*.23,0,7),e.fill(),e.beginPath(),e.arc(i*.65,i*.62,i*.23,0,7),e.fill(),e.fillStyle=l,e.fillRect(-i*.95,i*.1,i*1.9,i*.1);break;case`kite`:e.fillStyle=c,e.beginPath(),e.moveTo(0,-i*1.05),e.lineTo(i*.62,-i*.12),e.lineTo(0,i*.78),e.lineTo(-i*.62,-i*.12),e.closePath(),e.fill(),e.fillStyle=l,e.beginPath(),e.moveTo(0,-i*1.05),e.lineTo(i*.62,-i*.12),e.lineTo(0,-i*.12),e.fill(),e.strokeStyle=s,e.lineWidth=i*.07,e.beginPath(),e.moveTo(0,-i*1.05),e.lineTo(0,i*.78),e.moveTo(-i*.62,-i*.12),e.lineTo(i*.62,-i*.12),e.stroke(),e.beginPath(),e.moveTo(0,i*.78),e.bezierCurveTo(i*.35,i*1.05,-i*.25,i*1.25,i*.18,i*1.55),e.stroke();break;case`camera`:K(e,-i*1.05,-i*.5,i*2.1,i*1.32,i*.18),e.fillStyle=c,e.fill(),e.fillStyle=s,e.beginPath(),e.moveTo(-i*.48,-i*.5),e.lineTo(-i*.32,-i*.8),e.lineTo(i*.38,-i*.8),e.lineTo(i*.54,-i*.5),e.closePath(),e.fill(),e.fillStyle=l,e.beginPath(),e.arc(0,i*.16,i*.47,0,7),e.fill(),e.fillStyle=s,e.beginPath(),e.arc(0,i*.16,i*.26,0,7),e.fill(),e.fillStyle=l,e.beginPath(),e.arc(-i*.14,i*.04,i*.07,0,7),e.fill(),e.fillStyle=s,e.fillRect(i*.58,-i*.31,i*.28,i*.14);break;default:e.fillStyle=c,e.beginPath(),e.arc(0,0,i*.62,0,7),e.fill(),e.strokeStyle=c,e.lineWidth=i*.12;for(let t=0;t<10;t++){let n=t*Math.PI*2/10;e.beginPath(),e.moveTo(Math.cos(n)*i*.82,Math.sin(n)*i*.82),e.lineTo(Math.cos(n)*i*1.12,Math.sin(n)*i*1.12),e.stroke()}e.strokeStyle=s,e.lineWidth=i*.12,e.beginPath(),e.arc(0,i*.18,i*.92,Math.PI*1.12,Math.PI*1.88),e.stroke(),e.fillStyle=l,e.fillRect(-i*1.15,i*.58,i*2.3,i*.1),e.fillRect(-i*.95,i*.8,i*1.9,i*.08)}e.restore()}(e,a.motif,m,h,g,a.palette,o),e.restore();let _=f?t*.52:t-p*2,v=ar(e,a.name,_,ir(e,a.name,_,f?n*.2:Math.min(t*.22,n*.19)),800,2),y=G(Math.min(t,n)*.075,7,64),b=ar(e,a.line,_,ir(e,a.line,_,y,500),500,2),x=v.length*(f?n*.2:Math.min(t*.22,n*.19))*1.04+b.length*y*1.28,S,C=`left`;f?S=n/2-x/2+n*.04:d?(S=n*.62,(a.layout===`stack`||a.layout===`band`)&&(S=n*.7),C=a.layout===`frame`||a.layout===`corner`?`center`:`left`):(S=n*.63,C=`left`);let w=C===`center`?t/2:p+(a.layout===`frame`?t*.02:0);e.textAlign=C,e.textBaseline=`alphabetic`,e.fillStyle=c;let T=S;e.font=`800 ${ir(e,a.name,_,f?n*.2:Math.min(t*.22,n*.19))}px ${rr}`;for(let r of v)e.fillText(r,w,T+(f?n*.2:Math.min(t*.22,n*.19))*.86),T+=(f?n*.2:Math.min(t*.22,n*.19))*1.04;e.fillStyle=u,e.globalAlpha=.95;for(let t of b)e.font=`500 ${ir(e,t,_,y,500)}px ${rr}`,e.fillText(t,w,T+y*.8),T+=y*1.28;return e.globalAlpha=1,e.fillStyle=l,e.fillRect(p,n-p*.65,t-p*2,G(n*.018,2,14)),e.fillStyle=l,K(e,t-p-G(t*.19,18,120),p*.65,G(t*.19,18,120),G(t*.075,10,42),8),e.fill(),e.fillStyle=s,e.font=`800 ${G(t*.042,5,26)}px ${rr}`,e.textAlign=`center`,e.fillText(`SG`,t-p-G(t*.19,18,120)/2,p*.65+G(t*.075,10,42)*.74),e.restore(),a}W.palettes;var sr=`/** Box-filtered stripe: coverage of [a,b] within a unit cell, for filter width w. */
fn band(x: f32, a: f32, b: f32, w: f32) -> f32 {
  let f = fract(x); let hw = max(w, 1e-4) * 0.5;
  let c = clamp((min(f + hw, b) - max(f - hw, a)) / (2.0 * hw), 0.0, 1.0);
  return mix(c, b - a, smoothstep(0.35, 0.9, w));
}

const SEA = vec3f(0.061, 0.207, 0.284); const POND = vec3f(0.075, 0.245, 0.205);
struct Surf { col: vec3f, glow: vec3f, gloss: f32, shade: f32, bump: f32 }
${function(){let e=W.palettes.flatMap(e=>e.map(e=>`0x`+e.slice(1)+`u`)),t=W.palettes.length;return`
const AD_PAL = array<u32, ${e.length}>(${e.join(`, `)});
const AD_N = ${t}u;
fn adHash(p: vec2f) -> f32 { let q = fract(vec3f(p.xyx) * 0.1031); let qq = q + dot(q, q.yzx + 33.33); return fract((qq.x + qq.y) * qq.z); }
/** Procedural poster on the bus-shelter advert panels (material 41), seeded from the panel plane. */
fn advertSurface(world: vec2f, z: f32, n: vec3f) -> Surf {
  let nn = normalize(n.xy); let t = vec2f(-nn.y, nn.x); let along = dot(world, t); let plane = dot(world, nn);
  let seed = floor(abs(plane) * 2.0 + 0.5);
  let pick = u32(adHash(vec2f(seed, 3.1)) * f32(AD_N)); let b = (pick % AD_N) * 4u;
  let bg = hex(AD_PAL[b]); let ink = hex(AD_PAL[b + 1u]); let accent = hex(AD_PAL[b + 2u]); let soft = hex(AD_PAL[b + 3u]);
  let u = fract((along + 70.0) / 1.5); let v = fract((z + 60.0) / 2.0);
  var c = bg;
  let motif = pick % 4u;
  if (motif == 0u) { let d = length(vec2f(u - 0.5, v - 0.56) * vec2f(1.0, 0.75)); c = mix(c, accent, 1.0 - smoothstep(0.2, 0.23, d)); c = mix(c, ink, (1.0 - smoothstep(0.075, 0.09, d))); }
  else if (motif == 1u) { c = mix(c, soft, step(0.5, fract(v * 5.0 + u * 1.5)) * step(v, 0.62) * 0.55); c = mix(c, accent, (1.0 - smoothstep(0.0, 0.02, abs(u - 0.2 - v * 0.25) - 0.06)) * step(v, 0.7) * 0.85); }
  else if (motif == 2u) { let band = step(0.16, v) * step(v, 0.7); c = mix(c, accent, band * step(0.5, fract(u * 6.0)) * 0.8); c = mix(c, soft, band * step(fract(u * 6.0), 0.12)); }
  else { let q = abs(vec2f(u, v) - 0.5); c = mix(c, soft, step(max(q.x, q.y), 0.4) * step(max(q.x, q.y), 0.36) * 0.8); c = mix(c, accent, step(length(vec2f(u, v) - vec2f(0.5, 0.55)), 0.22)); }
  let top = 1.0 - smoothstep(0.75, 0.78, v); let bot = smoothstep(0.08, 0.11, v);
  c = mix(c, ink, (1.0 - top) * 0.9 + (1.0 - bot) * 0.9);
  c = mix(c, accent, (1.0 - smoothstep(0.0, 0.015, abs(v - 0.84) - 0.02)) * 0.95);
  var s: Surf; s.col = c; s.glow = c * 0.22 * scene.night; s.gloss = 0.15; s.shade = 1.0; s.bump = 0.0; return s;
}
`}()}
/** Coverage of the box lo..hi at p, softened by the pixel footprint w. */
fn inbox(p: vec2f, lo: vec2f, hi: vec2f, w: vec2f) -> f32 {
  let q = clamp((min(p - lo, hi - p)) / max(w, vec2f(1e-3)) + 0.5, vec2f(0.0), vec2f(1.0)); return q.x * q.y;
}
struct Hole { open: f32, back: f32, sun: f32, q: vec2f }
/** An opening lo..hi (metres within a cell of size c) sunk d metres into the wall. ray and sun are offsets per metre of depth. */
fn hole(p: vec2f, c: vec2f, lo: vec2f, hi: vec2f, d: f32, ray: vec2f, sun: vec2f, w: vec2f) -> Hole {
  var h: Hole;
  h.open = band(p.x / c.x, lo.x / c.x, hi.x / c.x, w.x / c.x) * band(p.y / c.y, lo.y / c.y, hi.y / c.y, w.y / c.y);
  h.q = fract(p / c) * c + ray * d;
  let keep = 1.0 - smoothstep(0.12, 0.4, max(w.x / c.x, w.y / c.y));      // too small to resolve: average it
  let size = max(hi - lo, vec2f(0.01));
  let vis = clamp(1.0 - abs(ray * d) / size, vec2f(0.0), vec2f(1.0)); let lit = clamp(1.0 - abs(sun * d) / size, vec2f(0.0), vec2f(1.0));
  h.back = mix(vis.x * vis.y, inbox(h.q, lo, hi, w), keep);
  h.sun = mix(lit.x * lit.y, inbox(h.q + sun * d, lo, hi, w + 0.03), keep);
  return h;
}

/** What the glass shows besides its tint: a spandrel at each floor, and pale panels where there are any. p is the place in the cell, near is 0 where cells are too small to tell apart. */
fn skinGlass(k: u32, glass: vec3f, p: vec2f, id: vec2f, seed: f32, w: f32, near: f32) -> vec3f {
  var c = glass;
  if (k == 1u || k == 9u || k == 7u) { c *= mix(0.95, mix(0.8, 1.0, clamp((p.y - 0.85) / max(w, 0.02) + 0.5, 0.0, 1.0)), near); }
  if (k == 8u) { c = mix(c * 0.8, mix(vec3f(0.035), c, clamp((p.y - 1.0) / max(w, 0.02) + 0.5, 0.0, 1.0)), near); }
  if (k == 9u) { let run = floor(id.x / 3.0); let on = step(0.8, hash(vec2f(run + seed * 131.0, id.y + seed * 71.0))) * step(p.y, 1.5); c = mix(c, vec3f(0.62, 0.66, 0.68), mix(0.09, on, near)); }
  return c;
}

// Paint as it is seen on Singapore's streets: shophouse rows, HDB trim and the walls of condominiums. Typical, not surveyed house by house.
const LOTS = array<u32, 14>(0xf3ead6u, 0xefd9a8u, 0xe8b9a0u, 0xb9d3c4u, 0xa9c8d6u, 0xf0e2b6u, 0xdc9c86u, 0xcfd9c2u, 0xe9e6dfu, 0x8fb6b0u, 0xd9c3dau, 0xf1c6b4u, 0x7fa3bdu, 0xd8b46au);
const TRIM = array<u32, 16>(0xb8694au, 0x3f78b0u, 0xd0a24eu, 0x6f9a86u, 0x4f9aa3u, 0x8d8a86u, 0xc0503fu, 0x2f8f8au, 0xe08a3cu, 0x7a5f9au, 0x5f8f4au, 0xd9738au, 0x3f5f8fu, 0xa8743fu, 0x55a0c8u, 0xc9a93au);
const CONDO = array<u32, 8>(0xece8deu, 0xe3ddd0u, 0xd6d3ccu, 0xf1eee8u, 0xcdbfa9u, 0xbcc3c5u, 0xe6d9c3u, 0xc8ccc4u);
fn hdb(r: f32) -> vec3f { return hex(TRIM[u32(r * 15.99)]); }
const LEAVES = array<u32, 8>(0x2f5d50u, 0x3a5f8au, 0x6e3b2cu, 0x8a5a36u, 0x4c7a6au, 0xe7e2d4u, 0x274a44u, 0xa1452fu);
const FASCIA = array<u32, 6>(0x9c4a3cu, 0x24495fu, 0xc79a4au, 0x3f6a53u, 0x5a4a5cu, 0xe5dcc6u);
/** One shophouse lot after another along a wall: a five-foot way open between its piers, with a shopfront or a roller shutter at the back of it, and timber shutters under fanlights upstairs. */
fn shophouse(uv: vec2f, L: f32, H: f32, n: f32, rnd: f32, ray: vec2f, sun: vec2f, fw: vec2f) -> Surf {
  var s: Surf; s.shade = 1.0; let wide = L / max(round(L / 5.6), 1.0); let fh = H / n; let lot = floor(uv.x / wide); let r = hash(vec2f(lot + rnd * 211.0, rnd * 77.0)); let r2 = fract(r * 41.7); let r3 = fract(r * 97.3);
  let paint = hex(LOTS[u32(r * 13.99)]); let leaf = hex(LEAVES[u32(r2 * 7.99)]); let floor_ = floor(uv.y / fh); let q = vec2f(fract(uv.x / wide) * wide, fract(uv.y / fh) * fh); let near = 1.0 - smoothstep(0.1, 0.35, max(fw.x / wide, fw.y / fh));
  let trim = mix(paint * 1.14, vec3f(0.86, 0.84, 0.78), 0.55); s.col = paint;
  if (L < 3.6) { s.col *= 1.0 - 0.1 * near * noise(uv * vec2f(0.9, 0.15) + rnd * 50.0); return s; }
  if (floor_ < 1.0) {
    let lo = vec2f(0.3, -0.1); let hi = vec2f(wide - 0.3, fh - 0.62); let d = 2.3; let h = hole(vec2f(uv.x, uv.y), vec2f(wide, fh), lo, hi, d, ray, sun, fw);
    var back = mix(hex(0xd9d2c2u), paint, 0.35); let door = inbox(h.q, vec2f(0.55, 0.0), vec2f(wide - 0.55, fh - 1.0), fw); var glow = 0.0;
    if (r3 < 0.38 || (NIGHT && r3 < 0.62 * scene.night)) {                       // let down for the day: slats of a roller shutter, with the box it rolls into
      let slats = 0.86 + 0.14 * mix(1.0, smoothstep(0.1, 0.5, abs(fract(h.q.y / 0.11) - 0.5) * 2.0), near * (1.0 - smoothstep(0.03, 0.09, fw.y))); back = mix(back, mix(hex(0xa9aeb0u), leaf, step(0.55, r2) * 0.6) * slats, door); back = mix(back, hex(0x7c8183u), inbox(h.q, vec2f(0.5, fh - 1.0), vec2f(wide - 0.5, fh - 0.74), fw) * near);
    } else if (r3 < 0.82) {                                                    // open: a deep shop, things on shelves, a counter
      let shelf = step(0.45, hash(floor(h.q * vec2f(5.2, 2.9)) + vec2f(lot, rnd * 31.0))); let goods = hex(FASCIA[u32(hash(floor(h.q * vec2f(5.2, 2.9)) + lot) * 5.99)]); var in_ = mix(hex(0x4a4038u), goods * 0.7, shelf * near * 0.42 * step(0.25, fract(h.q.y * 2.9))); in_ = mix(in_, hex(0x8a6a4au), inbox(h.q, vec2f(0.9, 0.0), vec2f(wide * 0.6, 0.95), fw) * near);
      back = mix(back, in_, door); glow = door;
    } else {                                                                   // folding timber doors
      let panel = smoothstep(0.02, 0.05 + fw.x, abs(fract(h.q.x / 0.62) - 0.5) * 0.62 - 0.02); back = mix(back, leaf * mix(0.7, 1.0, mix(1.0, panel, near)), door);
    }
    back = mix(back, mix(back, hex(0x7fa08eu), 0.6), inbox(h.q, vec2f(-1.0, 0.0), vec2f(99.0, 0.5), fw) * near * (1.0 - door)) * 0.78;
    s.col = mix(paint, back, h.open * h.back); s.col = mix(s.col, paint * 0.55, h.open * (1.0 - h.back)); s.shade = mix(1.0, h.sun, h.open); s.bump = 0.34 * h.open;
    let board = inbox(q, vec2f(0.45, fh - 0.56), vec2f(wide - 0.45, fh - 0.08), fw) * near * step(0.25, r2); let mark = inbox(q, vec2f(1.0, fh - 0.42), vec2f(wide - 1.0 - r3, fh - 0.22), fw) * step(0.35, hash(vec2f(floor(q.x / 0.24), lot + rnd * 9.0))) * (1.0 - smoothstep(0.05, 0.16, fw.x));
    s.col = mix(s.col, mix(hex(FASCIA[u32(fract(r * 23.1) * 5.99)]), hex(0xf2ead8u), mark), board);
    if (NIGHT) { s.glow = hex(0xffd29au) * (glow * h.open * h.back * 0.8 + board * 0.25) * scene.night; }
  } else {
    let cell = vec2f((wide - 0.7) / 3.0, fh); let p = vec2f(clamp(q.x - 0.35, 0.0, wide - 0.701), q.y); let on = step(0.35, q.x) * step(q.x, wide - 0.35); let w = cell.x; let lo = vec2f(0.16, 0.35); let hi = vec2f(w - 0.16, max(fh - 1.05, 1.2)); let h = hole(p, cell, lo, hi, 0.14, ray, sun, fw); let id = floor(p.x / w); let pick = hash(vec2f(id + lot * 3.0, floor_ + rnd * 19.0));
    let mid = abs(h.q.x - w * 0.5); let slat = 0.72 + 0.28 * smoothstep(0.15, 0.6, abs(fract(h.q.y / 0.085) - 0.5) * 2.0); let fine = near * (1.0 - smoothstep(0.02, 0.07, fw.y)); var leafs = leaf * mix(0.86, slat, fine); leafs *= mix(1.0, smoothstep(0.0, 0.03 + fw.x, mid), near * 0.6);
    let open = step(0.72, pick); let pane = mix(hex(0x3c4a52u), hex(0xb9b2a6u), step(0.5, fract(pick * 13.0)) * 0.5); let inner = mix(leafs, pane, open * step(mid, w * 0.24)); let m = h.open * on; s.col = mix(paint, mix(paint * 0.6, inner, h.back), m); s.shade = mix(1.0, h.sun, m); s.gloss = 0.35 * open * m * h.back * step(mid, w * 0.24);
    // a half-round fanlight over each, and the moulding round it
    let f = vec2f(fract(p.x / w) * w - w * 0.5, q.y - hi.y - 0.05); let rr = length(f); let rad = w * 0.5 - 0.16; let fan = clamp((rad - rr) / max(fw.x, 1e-3) + 0.5, 0.0, 1.0) * step(0.0, f.y) * on * near; let spoke = smoothstep(0.02, 0.05, abs(fract(atan2(f.y, f.x) / 0.628) - 0.5) * 0.628 * rr); s.col = mix(s.col, mix(trim, pane, spoke), fan);
    s.col = mix(s.col, trim, clamp(1.0 - abs(rr - rad - 0.05) / max(0.05, fw.x), 0.0, 1.0) * step(0.0, f.y) * on * near * 0.8);
    if (NIGHT) { s.glow = hex(0xffd29au) * m * h.back * open * step(0.5, fract(pick * 7.0)) * 0.6 * scene.night; }
  }
  let pier = 1.0 - inbox(q, vec2f(0.24, -9.0), vec2f(wide - 0.24, 99.0), fw); s.col = mix(s.col, trim, pier * near * 0.85);                      // party walls, cornices and the parapet
  s.col = mix(s.col, trim, near * 0.9 * max(inbox(q, vec2f(-1.0, 0.0), vec2f(99.0, 0.16), fw) * step(1.0, floor_), inbox(vec2f(q.x, uv.y), vec2f(-1.0, H - 0.3), vec2f(99.0, H - 0.08), fw)));
  s.col *= (1.0 - 0.1 * near * noise(uv * vec2f(0.9, 0.15) + rnd * 50.0)) * mix(0.84, 1.0, smoothstep(0.0, 5.0, uv.y)); return s;
}

fn facade(v: V, b: Building, fw: vec2f) -> Surf {
  let kind = (b.wall >> 24u) & 15u; let rnd = hash(vec2f(f32(v.id % 4096u), f32(v.id / 4096u))); let rn2 = fract(rnd * 57.31);
  let H = f32(b.size & 0xffffu) * 0.1; let n = f32(max((b.size >> 16u) & 255u, 1u)); let year = b.extra & 0xffffu;
  let base = (f32(b.extra >> 16u) - 600.0) * 0.1; let y = max(v.uv.y - base, 0.0);
  var s: Surf; s.shade = 1.0;
  let tagged = (b.wall & 0x40000000u) != 0u;
  s.col = select(kindColour(kind, rnd), rgb(b.wall), tagged);
  if (NIGHT && scene.mode == 0u && v.id != 0u) { let at = placed(v.rel); if (byBay(at)) { s.glow = washed(at, y, H, fract(rnd * 17.77), select(0.3, 1.0, kind == 3u && H > 45.0)) * scene.night; } }
  let plain = v.id == 0u || kind == 13u || (b.wall >> 31u) == 1u || kind == 10u || kind == 9u || y > H - 0.35;
  if (plain && kind == 1u && v.id != 0u && !tagged && y < H + 0.1) {
    s.col = mix(s.col, hdb(rnd), 0.8);
  }
  if (plain) { s.col *= mix(0.72, 1.0, smoothstep(0.0, 9.0, y)); return s; }
  let fh = H / n; let floor_ = floor(y / fh); let L = v.len;
  let e = vec2f(-v.normal.y, v.normal.x);
  let dn = max(-dot(v.rel, v.normal), 1e-3); let ray = clamp(vec2f(dot(v.rel.xy, e), v.rel.z) / dn, vec2f(-6.0), vec2f(6.0));
  let sn = max(dot(scene.sun.xyz, v.normal), 0.02); let sun = clamp(vec2f(dot(scene.sun.xy, e), scene.sun.z) / sn, vec2f(-8.0), vec2f(8.0));
  if (((b.size >> 24u) & 15u) == 10u) { return shophouse(vec2f(v.uv.x, y), L, H, n, rnd, ray, sun, fw); }
  let masonry = kind == 3u && ((b.wall >> 29u) & 1u) == 1u; let skin = (b.size >> 24u) & 15u; let tower = kind == 3u && H > 45.0 && !masonry && skin == 0u; let flats = kind == 1u || (kind == 0u && H > 14.0);
  let ground = floor_ < 1.0; let edge = select(1.0, 0.0, L < 1.2);

  var bay = 3.0; var lo = vec2f(0.7, 0.95); var hi = vec2f(2.3, fh - 0.45); var d = 0.18;
  var glass = hex(0x4c5f6du); var gloss = 0.45; var frame = 0.05; var split = 1.0; var solid = 0.0;   // solid: part of the opening behind a parapet
  var paint = s.col;
  if (kind == 1u) {
    // HDB: painted accents, long common corridors on older slab blocks, window walls elsewhere
    let accent = hdb(rnd);
    if (!tagged) {   // white walls with painted trim: roofline, a band every eight floors or so, some recessed bays
      paint = mix(paint, hex(0xf3f2eeu), 0.6);
      if (n > 9.0 && floor_ < floor(n * 0.4)) { paint = mix(paint, hex(0xb9bbbdu), 0.3 * step(0.5, rn2)); }
      if (L > 2.0 && L < 5.0 && rn2 > 0.35) { paint = mix(paint, accent, 0.6); }
      else if (L > 14.0 && rn2 > 0.3 && fract(floor(v.uv.x / (L / max(round(L / 3.4), 1.0))) * 0.2 + rnd * 5.0) < 0.19) { paint = mix(paint, mix(accent, hdb(fract(rnd * 31.7)), step(0.75, rn2)), 0.5); }      // a painted bay in every five or so
    }
    bay = 3.4; lo.x = 0.55; hi.x = 2.85; hi.y = fh - 0.5;
    if (L > 34.0 && year > 0u && year < 1992u && v.normal.x + v.normal.y * 0.7 > 0.0) { bay = 7.2; lo = vec2f(0.18, 1.05); hi = vec2f(7.02, fh - 0.3); d = 1.4; glass = mix(paint, hex(0x6a6e70u), 0.45); gloss = 0.0; frame = 0.0; }
  } else if (flats) {
    // condominiums: balconies alternate with windows
    if (!tagged) { paint = mix(hex(CONDO[u32(rnd * 7.99)]), hdb(rn2), 0.55 * step(0.8, fract(floor(v.uv.x / 8.4) * 0.38 + rnd)) * step(0.45, rn2)); s.col = paint; }
    bay = 4.2; let k = floor(v.uv.x / (L / max(round(L / bay), 1.0)));
    if (fract((k + floor(rnd * 3.0)) / 3.0) < 0.3) { lo = vec2f(0.15, 0.2); hi = vec2f(4.05, fh - 0.25); d = 1.3; solid = 1.05; frame = 0.07; split = 2.0; }
    else { lo.x = 0.7; hi.x = 3.5; lo.y = 0.7; split = 2.0; }
  } else if (tower) { bay = 1.5; lo = vec2f(0.05, 0.75); hi = vec2f(1.45, fh - 0.06); d = 0.07; frame = 0.0; gloss = 1.0; glass = mix(hex(0x54758cu), hex(0x64827eu), rnd); split = 0.0; }
  else if (masonry && H > 20.0) { bay = 3.0; lo = vec2f(0.75, 1.0); hi = vec2f(2.25, fh - 0.75); split = 0.0; gloss = 0.6; }
  else if (kind == 3u) { bay = select(3.6, 7.5, rn2 > 0.5); lo = vec2f(0.25, 1.0); hi = vec2f(bay - 0.25, fh - 0.5); split = 2.0; gloss = 0.6; }
  else if (kind == 4u) { bay = 6.0; lo = vec2f(0.3, 1.5); hi = vec2f(5.7, fh - 0.6); split = 3.0; }
  else if (kind == 8u) { bay = 8.0; lo = vec2f(0.2, 1.1); hi = vec2f(7.8, fh - 0.35); d = 5.0; glass = hex(0x3a3c3fu); gloss = 0.0; frame = 0.0; split = 0.0; }
  else if (kind == 11u) { bay = 4.0; lo = vec2f(0.25, 0.1); hi = vec2f(3.75, fh - 0.3); d = 2.5; glass = hex(0x55504au); gloss = 0.0; frame = 0.0; split = 0.0; }
  else if (kind == 2u || kind == 12u) { bay = 3.2; lo = vec2f(0.75, 0.85); hi = vec2f(2.45, fh - 0.5); split = 1.0; }
  var shop = false;
  if (ground) {
    if (kind == 1u && fh > 2.0) { bay = 6.6; lo = vec2f(0.45, -0.1); hi = vec2f(6.15, fh - 0.4); d = 4.5; glass = hex(0x8d877du); gloss = 0.0; frame = 0.0; split = 0.0; solid = 0.0; }   // void deck
    else if (kind == 3u || (kind == 5u && H > 12.0)) { shop = true; bay = 5.0; lo = vec2f(0.2, 0.25); hi = vec2f(4.8, fh - 0.75); d = 0.35; glass = hex(0x53626au); gloss = 0.7; frame = 0.05; split = 2.0; solid = 0.0; }
  }
  var seam = select(0.0, 0.6, tower);
  if (skin != 0u) {
    let at = select(skin - 1u, 9u, ground) * 3u; let u = scene.skins[at]; let w = scene.skins[at + 1u]; let z = scene.skins[at + 2u];
    lo = u.xy; hi = vec2f(u.z, fh - u.w); bay = w.x; d = w.y; gloss = w.z; frame = w.w; split = z.x; solid = z.y; seam = z.z; glass = scene.tints[b.size >> 28u].rgb; shop = false;
  }
  hi.y = max(hi.y, lo.y + 0.4);
  let c = vec2f(L / max(round(L / bay), 1.0), fh); let k = c.x / bay; lo.x *= k; hi.x *= k;
  let p = vec2f(v.uv.x, y); let near = 1.0 - smoothstep(0.12, 0.4, max(fw.x / c.x, fw.y / c.y));
  let h = hole(p, c, lo, hi, d, ray, sun, fw);
  let id = floor(p / c); let r3 = hash(id + vec2f(rnd * 311.0, rnd * 97.0));
  // what is seen at the back of the opening
  var inner = glass * mix(1.0, 0.75 + 0.5 * r3, near); var g = gloss;
  if (skin != 0u) { inner = skinGlass(skin, inner, fract(p / c) * c, id, rnd, fw.y, near); }
  if (gloss > 0.0 && !tower && !shop && (skin == 0u || skin == 6u)) { inner = mix(inner, hex(0xb9b2a6u), step(0.72, fract(r3 * 7.7)) * 0.55); }        // curtains
  if (near > 0.0 && gloss == 0.0 && kind == 1u && !ground) {                                                                      // front doors along a corridor
    let u = fract(p.x / (c.x * 0.5)) * c.x * 0.5 + ray.x * d; let door = inbox(vec2f(u, h.q.y), vec2f(0.7, 0.0), vec2f(1.65, 2.1), fw); let win = inbox(vec2f(u, h.q.y), vec2f(2.1, 1.0), vec2f(3.2, 2.0), fw);
    inner = mix(mix(inner, hex(0x6b5646u), door * near), hex(0x4c5f6du), win * near);
    inner *= mix(0.62, 1.05, clamp(1.0 - (h.q.y - 1.05) / max(fh - 1.4, 0.5), 0.0, 1.0)); inner = mix(inner, hex(0x3f6b4cu), inbox(vec2f(u, h.q.y), vec2f(1.72, 0.9), vec2f(2.02, 1.35), fw) * near * step(0.6, fract(r3 * 5.3)));       // the ceiling in shade, and a plant by some doors
  }
  if (frame > 0.0 && near > 0.0) {
    var bars = 1.0 - inbox(h.q, lo + frame, hi - frame, fw);
    if (split > 0.0) { let sw = (hi.x - lo.x) / (split + 1.0); let m = abs(fract((h.q.x - lo.x) / sw + 0.5) - 0.5) * sw; bars = max(bars, 1.0 - clamp((m - frame * 0.5) / max(fw.x, 1e-3) + 0.5, 0.0, 1.0)); }
    inner = mix(inner, select(hex(0xd9d9d5u), hex(0x45494cu), rn2 > 0.55 || shop), bars * near); g *= 1.0 - bars * near;
  }
  if (shop && near > 0.0 && fract(r3 * 3.7) < mix(0.16, 0.45, scene.night)) {                                                        // a roller shutter let down
    let slats = 0.84 + 0.16 * mix(1.0, smoothstep(0.1, 0.5, abs(fract(h.q.y / 0.11) - 0.5) * 2.0), 1.0 - smoothstep(0.03, 0.09, fw.y)); inner = mix(inner, hex(0xa9aeb0u) * slats, near); g *= 1.0 - near;
  }
  if (ground && kind == 1u && d > 4.0) {   // void deck: pale walls, with pillars standing inside
    let u = abs(fract(h.q.x / 3.3) - 0.5) * 3.3; inner = mix(paint * 0.8, paint * 0.5, clamp((u - 0.35) / max(fw.x * 2.0, 0.02), 0.0, 1.0) * near);
  }
  let reveal = paint * 0.62;
  let m = h.open * edge;
  s.col = mix(paint, mix(reveal, inner, h.back), m);
  s.gloss = m * h.back * g;
  s.shade = mix(1.0, h.sun, m);
  s.bump = m * clamp(d * 0.35, 0.0, 0.45);                                  // deeper openings get less sky light
  if (solid > 0.0) {                                                         // glass balustrade in the wall plane
    let q = fract(p / c) * c; let bal = inbox(q, vec2f(lo.x, 0.0), vec2f(hi.x, solid), fw) * edge * near;
    let rail = inbox(q, vec2f(lo.x, solid - 0.07), vec2f(hi.x, solid), fw) * edge * near;
    s.col = mix(mix(s.col, hex(0x9fb4b8u), bal * 0.45), hex(0x6d7173u), rail); s.gloss = mix(s.gloss, 0.5, bal); s.shade = mix(s.shade, 1.0, bal * 0.5);
  }
  // slab lines, sills and signboards on the wall itself
  let q = fract(p / c) * c; let wall = (1.0 - m) * near;
  if (kind == 1u || flats) { s.col *= 1.0 - 0.13 * wall * inbox(q, vec2f(-1.0, 0.0), vec2f(99.0, 0.12), fw); }
  else if (seam > 0.0) { s.col = mix(s.col, inner * 0.8, seam * (1.0 - m)); s.gloss = max(s.gloss, 0.75 * seam * (1.0 - m)); }
  else if (kind == 4u) { s.col *= 1.0 - 0.1 * wall * (1.0 - smoothstep(0.02, 0.05 + fw.x, abs(fract(p.x / 0.6) - 0.5) * 0.6)); }
  if (kind == 1u && !tagged) {
    let trim = max(smoothstep(H - 1.5, H - 1.4, y), select(0.0, inbox(q, vec2f(-1.0, 0.0), vec2f(99.0, 0.42), fw), n > 9.0 && floor_ == floor(n * 0.4)));
    s.col = mix(s.col, hdb(rnd), 0.8 * trim * (1.0 - m));
  }
  if (d < 0.3 && !tower && !shop && (skin == 0u || skin == 4u)) { s.col = mix(s.col, paint * 1.12, near * edge * inbox(q, vec2f(lo.x - 0.12, lo.y - 0.12), vec2f(hi.x + 0.12, lo.y), fw)); }
  if (shop) { var sg = array<u32, 5>(0x9c4a3cu, 0x3f5f7au, 0xc79a4au, 0x4d6b57u, 0x5a5560u); s.col = mix(s.col, hex(sg[u32(r3 * 4.99)]), 0.75 * near * edge * inbox(q, vec2f(lo.x, hi.y + 0.08), vec2f(hi.x, hi.y + 0.62), fw)); }
  if (near > 0.0) { s.col *= 1.0 - 0.07 * near * noise(vec2f(p.x * 0.9, p.y * 0.12) + rnd * 50.0) * (1.0 - s.gloss); }   // weathering
  let lit = step(0.62, r3);
  let on = select(1.0, 0.0, kind == 11u) * select(1.0, 0.55, d > 1.0);
  if (NIGHT && scene.night > 0.0) {
    // windows too small to draw leave one average light: less of it for walls that are nearly all glass, and on tall ones broken into storeys and runs (rooms() in bay.ts), so they are not one block
    let open = (hi.x - lo.x) * (hi.y - lo.y) / (c.x * c.y); var one = 1.0; var many = 1.0;
    if (H > 45.0) {
      let bayside = byBay(placed(v.rel)); let tone = select(1.0, 0.68, bayside && ((b.wall >> 28u) & 1u) == 1u);
      if (bayside) { one = rooms(id.x, floor_, c, rnd, fw, vec3f(0.45, 1.35, 0.55)) * tone; many = one; }
      if (open > 0.6) { many = rooms(id.x, floor_, c, rnd, fw, vec3f(0.29, 2.67, 0.3)) / 0.924 * tone; }   // 0.924: what rooms() averages beyond its runs
    }
    s.glow += mix(hex(0xffd29au), hex(0xe8f0ffu), f32((b.wall >> 28u) & 1u)) * m * h.back * mix(mix(0.38, 0.15, smoothstep(0.6, 0.9, open)) * many, select(lit, 1.0, d > 1.0 || shop) * one, near) * scene.night * 0.75 * on;
  }
  s.col *= mix(0.78, 1.0, smoothstep(0.0, 7.0, y));
  return s;
}

@fragment fn fsWall(w: WallV) -> @location(0) vec4f {
  let v = wallIn(w);
  let b = buildings[v.id]; let fw = fwidth(v.uv);
  var s = facade(v, b, fw);
  if (scene.mode != 0u && v.id != 0u && ((b.wall >> 24u) & 15u) != 13u) { s.col = themed(b, s.col) * (0.7 + 0.3 * dot(s.col, vec3f(0.4))); s.gloss = 0.0; }
  if (scene.mode == 0u) { s.col = zoned(s.col, v.rel, -2.5 * v.normal.xy, 0.4, true); }
  if (v.id >= scene.selected && v.id < scene.selectedEnd) { s.col = mix(s.col, hex(0xff7a1au), 0.65); }
  let sun = sunlight(v.rel, v.normal) * s.shade;
  var c = s.col * (ambient(v.normal) * (1.0 - s.bump) + scene.sunCol.rgb * sun);
  let dir = normalize(v.rel); let r = reflect(dir, v.normal);
  let fres = 0.12 + 0.88 * pow(1.0 - abs(dot(dir, v.normal)), 4.0);
  c = mix(c, sky(vec3f(r.xy, abs(r.z))), s.gloss * fres * 0.8);
  return finish(c + s.glow, v.rel);
}

`,cr=U,lr=e=>JSON.parse(JSON.stringify(e)),ur=e=>!!e&&typeof e==`object`&&!Array.isArray(e);function dr(e,t={}){let n=lr(e);for(let[e,r]of Object.entries(t))r!==void 0&&(n[e]=ur(r)&&ur(n[e])?dr(n[e],r):lr(r));return n}function ei(e){let t=String(e),n=0x811c9dc5;for(let e=0;e<t.length;e++)n^=t.charCodeAt(e),n=Math.imul(n,16777619);return n>>>0}function ti(e,t){return t[ei(e)%t.length]}var ni={lampPost:[`#9aa1a3`,`#8e9598`,`#a4aaac`,`#7f878a`],shelterRoof:[`#8b979c`,`#7f8f96`,`#969b94`,`#788b8f`],busSeat:[`#e07b2c`,`#3f6f8f`,`#4c7d58`,`#b8553e`],planterWall:[`#8b8782`,`#99958e`,`#7d7a76`],guardRail:[`#2f6b4f`,`#3d5f78`,`#5a5d60`]};function ri(e,t={}){let n=dr(lr(U.station[e]??{}),t);if(e===`busStop`||e===`taxiStand`){let e=t.seed;e!==void 0&&(n.color??=ti(`${e}:color`,[`#4b5b63`,`#465a4d`,`#5a4b46`,`#4a5568`]),n.roof??=ti(`${e}:roof`,ni.shelterRoof),n.seatColor??=ti(`${e}:seat`,ni.busSeat))}if(e===`lamp`){let e=t.seed;if(e!==void 0&&t.h===void 0){let t=Number(n.h??9),r=(ei(`${e}:lamp`)%5-2)*.12;n.h=Math.round((t+r)*10)/10}}return e===`guardRail`&&t.seed!==void 0&&t.color===void 0&&(n.color=ti(`${t.seed}:rail`,ni.guardRail)),e===`planter`&&t.seed!==void 0&&t.wall===void 0&&(n.wallColor=ti(`${t.seed}:planter`,ni.planterWall)),n}function ii(e){return typeof e==`number`?e>>>0:parseInt(e.replace(`#`,``),16)>>>0}var ai=cr.city.lamp,oi=cr.city.signal,si=cr.city.sign;cr.city.shelter;var ci=`/** Wet asphalt darkening, procedural puddles and Fresnel sky/lamp reflections when rain has wet the roads. */
fn wetRoad(lit: vec3f, rel: vec3f, p: vec2f, n: vec3f) -> vec3f {
  let wet = scene.weather.y;
  let d = length(rel);
  let fade = 1.0 - smoothstep(180.0, 900.0, d);
  if (fade <= 0.0) { return lit * (1.0 - 0.25 * wet); }
  let pud = smoothstep(0.32, 0.72, noise(p * 0.09) * 0.65 + noise(p * 0.31 + 13.7) * 0.35);
  let gloss = wet * mix(0.28, 0.92, pud) * fade;
  let dir = rel / max(d, 1e-3);
  let rip = scene.weather.x * 0.025;
  let w = vec2f(noise(p * 2.7 + scene.weather.w * vec2f(1.4, 0.9)) - 0.5, noise(p * 2.7 + 19.3 - scene.weather.w * vec2f(0.8, 1.3)) - 0.5) * (0.015 + rip);
  let wn = normalize(n + vec3f(w.x, w.y, 0.0));
  let refl = reflect(dir, wn);
  let fres = clamp(0.03 + 0.97 * pow(1.0 - max(dot(-dir, wn), 0.0), 5.0), 0.0, 1.0);
  var env = sky(vec3f(refl.xy, max(refl.z, 0.0)));
  if (NIGHT && scene.night > 0.0) { env += hex(0xffb46au) * (0.16 + 0.22 * pud) * scene.night; }
  return mix(lit * (1.0 - 0.34 * wet), env, clamp(gloss * fres * 1.15, 0.0, 0.78));
}

fn noise(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2f(1, 0)), u.x), mix(hash(i + vec2f(0, 1)), hash(i + vec2f(1, 1)), u.x), u.y);
}
/** Lamplight on a road. It takes over from the separate pools of light as those grow too small to see. */
fn streetlight(rel: vec3f) -> f32 { if (!NIGHT) { return 0.0; } return mix(0.055, 0.2, smoothstep(600.0, 3500.0, length(rel))) * scene.night; }
fn surface(m: u32, p: vec2f, rel: vec3f) -> Surf {
  var t = ${function(){let e=cr.city.materials;return`array<u32, ${e.length}>(${e.map(e=>typeof e==`number`?`${e>>>0}u`:e.endsWith(`u`)?e:`${e}u`).join(`, `)})`}()};
  var s: Surf; s.col = hex(t[min(m, 49u)]); s.gloss = 0.0;
  let far = clamp(length(rel) / 6000.0, 0.0, 1.0);
  if (m == 24u) { s.col = mix(hex(0x9a8f70u), hex(0x66794au), smoothstep(0.35, 0.65, mix(noise(p * 0.045), 0.5, far * 0.6))); s.gloss = 0.35; }
  if ((m >= 16u && m <= 19u) || (m >= 25u && m <= 34u)) { let k = clamp(far * 12.0, 0.0, 1.0); if (m != 16u && m != 26u && m != 30u && m != 31u) { s.col = mix(hex(0x65686cu), s.col, k); }      // one asphalt up close; the classes tell apart from afar
    var g = 0.5; if (k < 1.0) { g = mix(noise(p * 0.8), 0.5, k); } s.col *= 0.93 + 0.14 * g; }
  if (m == 5u && far > 0.2) { s.col *= mix(1.0, 0.45 + 0.6 * noise(p * 0.07) * (0.6 + 0.8 * noise(p * 0.017)), smoothstep(0.2, 0.5, far)); }        // the canopy, once single trees are too small to draw
  if (m == 22u) {                                                            // the soft floor of a playground: pools of colour that run into one another
    let w = noise(p * 0.19) + 0.35 * noise(p * 0.47 + 7.0); let c = array<vec3f, 4>(hex(0xb5624cu), hex(0x4f86a8u), hex(0xd1a04au), hex(0x6f9a63u)); let first = u32(hash(floor(p / 90.0)) * 3.99); let k = smoothstep(0.66, 0.69, w); let j = smoothstep(0.42, 0.4, w);
    s.col = mix(mix(c[first], c[(first + 1u) % 4u], k), c[(first + 2u) % 4u], j) * (0.94 + 0.12 * hash(floor(p * 30.0))); s.col = mix(s.col, c[first], far);
  }
  if ((m >= 3u && m <= 8u) || m == 21u) { var g = 0.5; if (far < 1.0) { g = mix(noise(p * 0.11), 0.5, far); } s.col *= 0.86 + 0.28 * g; }
  if (scene.mode != 0u) { s.col = mix(s.col, vec3f(dot(s.col, vec3f(0.33))), 0.55); }
  if (NIGHT && scene.night > 0.0) {
    let k = select(0.0, 1.0, m == 19u || m == 32u) + select(0.0, 0.7, m == 18u || m == 33u) + select(0.0, 0.35, m == 17u || m == 34u);
    s.glow = hex(0xffb46au) * k * streetlight(rel);
    // from afar, where windows and lanes are too small to draw, built-up land keeps their light: brighter in some blocks than in others
    if (m == 1u && far > 0.25) { s.glow += hex(0xffc285u) * smoothstep(0.25, 1.0, far) * (0.01 + 0.06 * pow(noise(p * 0.006), 2.0) + 0.05 * pow(noise(p * 0.021 + 9.0), 3.0)) * scene.night; }
  }
  return s;
}
/** Road paint, rails and crossings, drawn from the few numbers each quad carries (see info() in pipeline/ground.py). */
fn lanes_(q: u32) -> u32 { return (q >> 8u) & 15u; }
fn paint(base: Surf, v: V, fw: vec2f) -> Surf {
  var s = base; let q = v.id; let half = f32((q >> 12u) & 255u) / 16.0; let lanes = f32((q >> 8u) & 15u); let style = (q >> 20u) & 15u;
  let a = v.soft.x; let y = v.soft.y; let fa = max(fw.x, 1e-3); let fy = max(fw.y, 1e-3); let run = y + f32(q & 255u) * 12.0 / 256.0;
  let white = hex(0xf1f1ecu); let yellow = hex(0xe3b83au);
  var w = 0.0; var ye = 0.0;
  if (style == 7u) {                                                             // a surveyed line: solid, or (painted, cycle) metres
    var cut = array<vec2f, 9>(vec2f(1, 1), vec2f(2, 6), vec2f(2, 12), vec2f(4, 6), vec2f(1, 2), vec2f(0.2, 0.5), vec2f(0.375, 0.75), vec2f(3, 6), vec2f(1, 4)); let d = cut[min(lanes_(q), 8u)];
    let wide = f32(q >> 28u) * 0.05; var on = 0.0;
    if (((q >> 25u) & 1u) != 0u) { on = line(abs(a), wide, wide, fa); } else { on = line(a, 0.0, wide, fa); }
    if (d.x < d.y) { on *= band(run / d.y, 0.0, d.x / d.y, fy / d.y); }
    s.col = mix(s.col, select(white, yellow, ((q >> 24u) & 1u) != 0u), on * 0.88);
    if (scene.mode != 0u) { s.col = mix(s.col, vec3f(dot(s.col, vec3f(0.33))), 0.55); }
    if (NIGHT) { s.glow = hex(0xffb46au) * 0.045 * scene.night; } return s;
  }
  // guessed lines give way to surveyed ones as far out as those are drawn: see LAYER_LOD in pipeline/bake.py and limits in the culling above
  let guess = select(1.0, smoothstep(0.75, 1.1, 0.6 / max(0.15 * view.px / max(length(v.rel), 1.0), 1e-4)), v.mat < 32u && (q & 0x8000000u) != 0u);
  if (style == 4u) {                                                             // rail: ballast, sleepers, two steel rails
    s.col = mix(hex(0x8b847bu), hex(0xb9b4aau), 0.8 * band(run / 0.6, 0.0, 0.42, fy / 0.6) * line(a, 0.0, 2.4, fa));
    s.col = mix(s.col, hex(0x5b5552u), line(abs(a), 0.7175, 0.09, fa)); return s;
  }
  if (style == 5u) { w = band(run, 0.0, 0.5, fy); }                               // zebra
  else if (style == 6u) { w = line(abs(a), 1.45, 0.16, fa) * band(run / 0.9, 0.0, 0.55, fy / 0.9); }
  else if (style < 3u && lanes > 0.0) {
    let edge = select(0.35, 0.9, style == 2u); let lw = (half - edge) * 2.0 / lanes; let u = (a + half - edge) / lw; let near = round(u);
    let dash = band(run / 12.0, 0.0, select(0.4, 0.33, style == 2u), fy / 12.0); let inner = near > 0.5 && near < lanes - 0.5;
    let mid = style == 1u && abs(near - floor(lanes * 0.5)) < 0.5;
    if (inner && mid && lanes > 3.0) { w = max(line(a, (near * lw - half + edge) - 0.14, 0.12, fa), line(a, (near * lw - half + edge) + 0.14, 0.12, fa)); }
    else if (inner) { w = line(u * lw, near * lw, 0.14, fa) * dash; }
    if (style == 2u) { w = max(w, line(abs(a), half - edge + 0.1, 0.18, fa)); }
    else if (lanes > 1.5) { ye = line(abs(a), half - 0.28, 0.11, fa); }
    let stops = (q >> 24u) & 3u; let mine = style != 1u || a > 0.0; let theirs = style == 1u && a < 0.0;
    if ((stops & 2u) != 0u && mine) { w = max(w, line(y, v.len - 0.5, 0.35, fy)); }
    if ((stops & 1u) != 0u && theirs) { w = max(w, line(y, 0.5, 0.35, fy)); }
    // tyre-polished tracks along each lane
    s.col *= 1.0 - 0.07 * (1.0 - smoothstep(0.2, 0.9, fa)) * cos(fract(u) * 12.566);
    // raised concrete kerbstone & dark gutter along urban road edges
    if (style < 2u && v.mat < 32u) {
      let kerb = line(abs(a), half - 0.09, 0.18, fa);
      let gutter = line(abs(a), half - 0.21, 0.07, fa);
      s.col = mix(s.col, s.col * 0.72, gutter * 0.7);
      s.col = mix(s.col, hex(0xbebbb4u) * (0.92 + 0.08 * band(run / 1.0, 0.0, 0.92, fy)), kerb * 0.92);
    }
  }
  s.col = mix(mix(s.col, yellow, ye * 0.85 * guess), white, w * 0.9 * guess);
  if (scene.mode != 0u) { s.col = mix(s.col, vec3f(dot(s.col, vec3f(0.33))), 0.55); }
  if (NIGHT && style < 4u) { s.glow = hex(0xffb46au) * select(0.7, 1.0, style == 2u) * streetlight(v.rel); }
  return s;
}
/** Coverage of a line w wide centred on c. */
fn line(x: f32, c: f32, w: f32, f: f32) -> f32 { return clamp((min(x + f * 0.5, c + w * 0.5) - max(x - f * 0.5, c - w * 0.5)) / f, 0.0, 1.0); }
fn water(rel: vec3f, p: vec2f, tint: vec3f) -> vec3f {
  let d = length(rel); let dir = rel / d;
  let a = exp(-d / 2500.0) * 0.05;
  let n = normalize(vec3f((noise(p * 0.21) - 0.5) * a + (noise(p * 0.9 + 7.0) - 0.5) * a, (noise(p * 0.24 + 31.0) - 0.5) * a + (noise(p * 0.8 + 3.0) - 0.5) * a, 1.0));
  let r = reflect(dir, n); let f = 0.03 + 0.97 * pow(1.0 - max(dot(-dir, n), 0.0), 5.0);
  let deep = tint * (ambient(vec3f(0, 0, 1)) + scene.sunCol.rgb * max(scene.sun.z, 0.0) * 0.8);
  return mix(deep, sky(vec3f(r.xy, abs(r.z))), min(f, 0.75)) + scene.sunCol.rgb * pow(max(dot(r, scene.sun.xyz), 0.0), 350.0) * 0.5;
}
@fragment fn fsGround(f: FaceV) -> @location(0) vec4f {
  let v = faceIn(f);
  let fw = fwidth(v.soft.xy);
  if (v.mat == 11u) { return vec4f(finish(water(v.rel, v.uv, SEA), v.rel).rgb, 0.0); }   // alpha 0 marks water, for the reflections (reflections.ts)
  if (v.mat == 23u) { return finish(water(v.rel, v.uv, POND), v.rel); }
  let g = (v.uv + 30000.0 - scene.grid.xy) / scene.grid.z; let sz = vec2f(textureDimensions(heightMap));
  let e = 1.0 / sz; let t = (g + 0.5) / sz;
  let dx = textureSampleLevel(heightMap, linSamp, t + vec2f(e.x, 0), 0.0).r - textureSampleLevel(heightMap, linSamp, t - vec2f(e.x, 0), 0.0).r;
  let dy = textureSampleLevel(heightMap, linSamp, t + vec2f(0, e.y), 0.0).r - textureSampleLevel(heightMap, linSamp, t - vec2f(0, e.y), 0.0).r;
  let n = normalize(vec3f(-dx, -dy, 2.0 * scene.grid.z * 0.6));
  var s = surface(v.mat, v.uv, v.rel); if (v.mat >= 25u) { s = paint(s, v, fw); }
  if ((v.mat >= 3u && v.mat <= 6u) || v.mat == 21u) {                              // bare granite where it is too steep for soil: quarry walls
    let steep = length(vec2f(dx, dy)) / (2.0 * scene.grid.z); s.col = mix(s.col, hex(0xa39b90u) * (0.75 + 0.4 * noise(vec2f(v.uv.x + v.uv.y, (v.rel.z + scene.eyeZ) * 2.0) * 0.25)), smoothstep(0.34, 0.55, steep));
  }
  s.col = zoned(s.col, v.rel, vec2f(0.0), 0.78, false);
  if (v.mat == 2u) {   // neighbouring coast is context only: dissolve it before the data ends
    let q = v.uv + 30000.0; let edge = min(min(q.x - 1000.0, 59000.0 - q.x), 55500.0 - q.y) / 7000.0;
    let land = finish(s.col * (ambient(n) + scene.sunCol.rgb * max(dot(n, scene.sun.xyz), 0.0)), v.rel);
    return mix(finish(water(v.rel, v.uv, SEA), v.rel), land, smoothstep(0.0, 1.0, edge));
  }
  var lit = s.col * (ambient(n) + scene.sunCol.rgb * sunlight(v.rel, n)) + s.glow;
  if (scene.weather.y > 0.005 && ((v.mat >= 16u && v.mat <= 19u) || v.mat >= 25u)) { lit = wetRoad(lit, v.rel, v.uv, n); }
  return finish(lit, v.rel);
}
`,li=n+r+`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> clusters: array<Cluster>;
@group(0) @binding(2) var<storage, read_write> visible: array<u32>;
struct Args { vertices: u32, instances: atomic<u32>, a: u32, b: u32, c: u32 }
@group(0) @binding(3) var<storage, read_write> args: array<Args>;
@group(0) @binding(4) var far: texture_2d<f32>;

/** Walls and roofs at least so large (pixels) are drawn first in the next frame, to see what they hide. */
const HIDER = 10.0;
/** Does a box lie wholly behind what was drawn first? Depth is 1 at the eye and 0 far away. Whoever reaches past the eye's plane or spans most of the screen is let through. */
fn hidden(lo: vec3f, hi: vec3f) -> bool {
  var a = vec2f(1e9); var b = vec2f(-1e9); var z = 0.0;
  for (var i = 0u; i < 8u; i++) {
    let p = view.vp * vec4f(select(lo, hi, vec3<bool>((i & 1u) != 0u, (i & 2u) != 0u, (i & 4u) != 0u)), 1.0);
    if (p.w < 0.5) { return false; }
    let q = p.xyz / p.w; a = min(a, q.xy); b = max(b, q.xy); z = max(z, q.z);
  }
  let size = vec2f(textureDimensions(far, 0)); let top = i32(textureNumLevels(far)) - 1;
  // half a texel wider on every side: a texel is two by two samples, and edges fall between samples
  let p0 = clamp(vec2f(a.x, -b.y) * 0.5 * size + 0.5 * size - 0.5, vec2f(0.0), size - 1.0); let p1 = clamp(vec2f(b.x, -a.y) * 0.5 * size + 0.5 * size + 0.5, vec2f(0.0), size - 1.0);
  let wide = max(p1.x - p0.x, p1.y - p0.y); let level = i32(ceil(log2(max(wide * 0.5, 1.0)))); if (level > top) { return false; }
  let q0 = vec2i(p0) >> vec2u(u32(level)); let q1 = vec2i(p1) >> vec2u(u32(level)); var least = 1.0;
  for (var y = q0.y; y <= q1.y; y++) { for (var x = q0.x; x <= q1.x; x++) { least = min(least, textureLoad(far, vec2i(x, y), level).r); } }
  return z < least * 0.999;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= view.clusters) { return; }
  let c = clusters[id.x];
  let cam = vec3f(view.camFloor.xy, 0.0);
  let lo = c.lo - cam - view.camFrac.xyz; let hi = c.hi - cam - view.camFrac.xyz;
  let mid = (lo + hi) * 0.5; let ext = (hi - lo) * 0.5;
  for (var i = 0; i < 5; i++) {
    let p = view.planes[i];
    if (dot(p.xyz, mid) + dot(abs(p.xyz), ext) + p.w < 0.0) { return; }
  }
  let kind = c.info >> 16u;
  let near = clamp(vec3f(0.0), lo, hi);
  let d = select(max(length(near), 1.0), 1.0, view.ortho > 0.0);
  let size = c.lod * view.px / d;                                                // on screen, in pixels
  // smallest useful size in pixels: walls, roofs, ground, trees
  var limits = array<f32, 4>(1.5, 1.5, 0.6, 3.0);
  if (view.ortho > 0.0) { limits = array<f32, 4>(1.5, 1.5, 9.0, 4.0); }
  if (size * select(view.camFloor.z, 1.0, kind == 3u) < limits[kind]) { return; }
  if (view.ortho > 0.0 && kind == 2u) { return; }
  if (view.camFrac.w > 0.0) {
    if (hidden(lo, hi)) { return; }
    if (kind < 2u && size > HIDER) { let n = atomicAdd(&args[arrayLength(&args) - 2u + kind].instances, 1u); visible[select(view.front0, view.front1, kind == 1u) + n] = id.x; }
  }
  if (kind == 3u && view.ortho == 0.0) {                                         // to every shape that some tree in it may have: tree() sorts out which
    let least = c.lod * view.px / max(length(max(abs(lo), abs(hi))), 1.0);
    let a = least * view.camFloor.w; let b = size * view.camFloor.w;
    if (a < FILLS.y) { show(4u, view.base4, id.x); }
    if (b > FILLS.x && a < OPENS.y) { show(3u, view.base[3], id.x); }
    if (b > OPENS.x) { show(5u, view.base5, id.x); }
    return;
  }
  if (kind == 3u && size < 14.0) { show(4u, view.base4, id.x); return; }
  show(kind, view.base[kind], id.x);
}
fn show(kind: u32, base: u32, id: u32) { let n = atomicAdd(&args[view.slot + kind].instances, 1u); visible[base + n] = id; }`,ui=`
@group(0) @binding(0) var front: texture_depth_2d;
@group(0) @binding(1) var into: texture_storage_2d<r32float, write>;
@group(0) @binding(2) var finer: texture_2d<f32>;
@compute @workgroup_size(8, 8) fn first(@builtin(global_invocation_id) id: vec3u) {
  let p = id.xy * 2u; if (any(id.xy >= textureDimensions(into))) { return; }
  textureStore(into, id.xy, vec4f(min(min(textureLoad(front, p, 0), textureLoad(front, p + vec2u(1, 0), 0)), min(textureLoad(front, p + vec2u(0, 1), 0), textureLoad(front, p + vec2u(1, 1), 0))), 0.0, 0.0, 1.0));
}
@compute @workgroup_size(8, 8) fn next(@builtin(global_invocation_id) id: vec3u) {
  let p = id.xy * 2u; if (any(id.xy >= textureDimensions(into))) { return; }
  textureStore(into, id.xy, vec4f(min(min(textureLoad(finer, p, 0).r, textureLoad(finer, p + vec2u(1, 0), 0).r), min(textureLoad(finer, p + vec2u(0, 1), 0).r, textureLoad(finer, p + vec2u(1, 1), 0).r)), 0.0, 0.0, 1.0));
}`,di=n,ea=H+`
@vertex fn vsWall(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return wall(vi, ii).pos; }
@vertex fn vsRoof(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return triangle(vi, view.base[1] + ii, false).pos; }
@vertex fn vsTree(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return tree(vi, view.base[3] + ii, 144u, 1u).pos; }
@vertex fn vsTreeFar(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return tree(vi, view.base4 + ii, 39u, 0u).pos; }
`,ta=H+ln+`
@fragment fn fsPickWall(v: WallV) -> @location(0) u32 { return v.id; }
@fragment fn fsPick(v: FaceV) -> @location(0) u32 { return select(0xffffffffu, v.id, v.mat == 0u); }`,na=H+ln+un+sr+`/** Soft patches from 0 to 1: far cheaper than noise(). */
fn dapple(p: vec3f) -> f32 { return 0.5 + 0.25 * sin(p.x * 2.1 + 1.7 * sin(p.y * 1.3 + p.z)) + 0.25 * sin(p.y * 2.3 + 1.9 * sin(p.z * 1.7 - p.x * 0.8)); }
// The Supertrees at Gardens by the Bay, known by the colours buildings/landmarks/supertrees.py gives their parts: planted trunk, lit bowl, purple branches set with small lamps.
const TRUNK = 0x5f7043u; const BOWL = 0x7a5566u; const BRANCH = 0xa06f86u;
/** From one Supertree to the next, how far their colours lean from the first towards the second. */
fn lean(p: vec2f) -> f32 { return smoothstep(0.25, 0.75, dapple(vec3f(p * 0.045, 3.0))); }
/** Light on a Supertree after dark. up: from 0 at its foot to 1 at its top. */
fn treelight(part: u32, p: vec2f, up: f32, z: f32) -> vec3f {
  let hue = lean(p);
  if (part == TRUNK) { return mix(mix(vec3f(0.07, 0.24, 0.06), vec3f(0.04, 0.17, 0.20), hue), vec3f(0.24, 0.10, 0.40), smoothstep(0.5, 0.75, up)) * (0.2 + 1.2 * dapple(vec3f(p, z) * 0.9)); }
  if (part == BOWL) { return mix(vec3f(0.75, 0.95, 1.15), vec3f(0.95, 0.70, 1.25), hue) * mix(1.4, 0.6, smoothstep(0.74, 0.9, up)); }
  return mix(vec3f(0.62, 0.07, 0.50), vec3f(0.24, 0.12, 0.85), hue) * mix(0.9, 0.55, smoothstep(0.8, 1.0, up));
}
/** Roofs, and all parts of modelled landmarks. Their light after dark is worked out here, a corner at a time, and travels in soft and len, which roofs have no other use for: in fsRoof it would slow every roof in Singapore. */
@vertex fn vsRoofLit(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> FaceV {
  var v = triangle(vi, view.base[1] + ii, false);
  if (v.mat == 0u) {
    var glow = vec3f(0.0);
    if (byBay(v.uv) && scene.mode == 0u) {                                       // the Supertrees stand by the bay too
      let b = buildings[v.id]; let kind = (b.wall >> 24u) & 15u;
      if (kind == 12u || kind == 13u) {
        let part = b.roof & 0xffffffu; let up = v.rel.z + scene.eyeZ - (f32(b.extra >> 16u) - 600.0) * 0.1; let n = select(v.normal, -v.normal, dot(v.normal, v.rel) > 0.0);
        if (part == TRUNK || part == BOWL || part == BRANCH) { glow = treelight(part, v.uv, clamp(up / (f32(b.size & 0xffffu) * 0.1), 0.0, 1.0), v.rel.z + scene.eyeZ); }
        else { glow = landmark(part, v.uv, up, n); }
      }
    }
    v.soft = vec3f(glow.rg, 0.0) * scene.night; v.len = glow.b * scene.night;
  }
  return faceOut(v);
}
@fragment fn fsRoof(f: FaceV) -> @location(0) vec4f {
  let v = faceIn(f);
  let fw = fwidth(v.soft.xy); var n = v.normal; if (dot(n, v.rel) > 0.0) { n = -n; }
  var c = vec3f(0.0); var glow = vec3f(0.0);
  if (v.mat == 0u) {
    let b = buildings[v.id]; let kind = (b.wall >> 24u) & 15u;
    let rnd = hash(vec2f(f32(v.id % 4096u), f32(v.id / 4096u)));
    var tint = mix(hex(0xc9c5bdu), hex(0xb4b6b6u), rnd);
    if (kind == 2u || (kind == 12u && (b.size & 0xffffu) < 140u)) { tint = mix(hex(0xb5745au), hex(0xa89c90u), smoothstep(0.35, 0.6, rnd)); }
    if (kind == 1u) { tint = hex(0xd5d2cau); }
    if (kind == 4u) { tint = mix(hex(0xc3c9cbu), hex(0xa9b7bdu), rnd); }
    if (kind == 11u) { tint = hex(0xc9a677u); }
    if (kind == 10u) { tint = hex(0xe8e8e4u); }
    c = select(tint, rgb(b.roof), (b.roof & 0x40000000u) != 0u);
    let far = 1.0 - smoothstep(150.0, 900.0, length(v.rel));
    if (n.z > 0.98) { if (far > 0.0) { c *= 1.0 - 0.13 * far * noise(v.uv * 0.35) - 0.06 * far * noise(v.uv * 2.1); } }
    else if (kind != 13u && abs(n.z) > 0.2) { let e2 = normalize(vec2f(-n.y, n.x) + 1e-5); let t = abs(fract(dot(v.uv, e2) / 0.35) - 0.5) * 2.0; c *= 1.0 - 0.16 * far * far * t; }   // tile courses
    if (scene.mode == 0u && (kind == 12u || kind == 13u)) {
      let part = b.roof & 0xffffffu; if (NIGHT) { glow = vec3f(v.soft.xy, v.len); }
      if (part == TRUNK) { c = mix(hex(0x5f7f3cu), hex(0xa9583fu), smoothstep(0.55, 0.8, dapple(vec3f(v.uv, v.rel.z + scene.eyeZ) * 0.45)) * 0.55); }   // ferns, bromeliads and vines, in patches
      if (part == BOWL) { c = hex(0x8a5a86u); }
      if (part == BRANCH) { c = mix(hex(0xa8477fu), hex(0x8a4aa0u), lean(v.uv)); }
    }
    c = themed(b, c); if (scene.mode == 0u) { c = zoned(c, v.rel, vec2f(0.0), 0.6, false); }
    if (v.id >= scene.selected && v.id < scene.selectedEnd) { c = mix(c, hex(0xff7a1au), 0.65); }
  } else {
    var s = surface(v.mat, v.uv, v.rel); if (v.mat >= 32u && v.mat <= 36u && v.id != 0u) { s = paint(s, v, fw); }
    if (v.mat == 41u) { s = advertSurface(v.uv + 30000.0, v.rel.z + scene.eyeZ, n); }
    c = s.col; glow = s.glow;
  }
  if (v.mat >= 46u || (v.mat >= 32u && v.mat <= 36u && (v.id & 0x8000000u) != 0u)) {      // inside a tunnel no daylight counts, only its own lamps
    if (v.mat == 47u) {                      // pale panels, a joint every 1.5 m, washed by the lamps above
      let e2 = normalize(vec2f(-n.y, n.x) + 1e-5); let w = dot(v.uv, e2) / 1.5; let f = max(length(fw) / 1.5, 0.004); c = hex(0xeeebe2u) * (1.0 - 0.22 * (1.0 - smoothstep(0.0, f + 0.012, abs(fract(w + 0.5) - 0.5))) * (1.0 - smoothstep(0.1, 0.5, f)));
    }
    if (v.mat == 46u) { c = hex(0x2c2c2eu); } if (v.mat == 50u) { c = hex(0x85878au); }
    return finish(c * select(vec3f(0.62, 0.60, 0.55), vec3f(2.6), v.mat == 49u), v.rel);
  }
  var lit = c * (ambient(n) + scene.sunCol.rgb * sunlight(v.rel, n)) + glow;
  if (scene.weather.y > 0.005 && v.mat >= 32u && v.mat <= 36u) { lit = wetRoad(lit, v.rel, v.uv, n); }
  return finish(lit, v.rel);
}

`+ci+`fn noise3(p: vec3f) -> f32 { let k = floor(p.z); let f = fract(p.z); return mix(noise(p.xy + k * 17.3), noise(p.xy + (k + 1.0) * 17.3), f * f * (3.0 - 2.0 * f)); }
fn leaves(v: V, fine: bool) -> vec4f {
  let lo = array<u32, 6>(0x31502au, 0x41602fu, 0x38602eu, 0x4e7036u, 0x445c34u, 0x3c5b2fu); let hi = array<u32, 6>(0x57773du, 0x6b8544u, 0x648642u, 0x76924cu, 0x5f7443u, 0x6b844bu);
  let sp = min(v.id, 5u); var n = normalize(v.soft); let d = length(v.rel); let near = 1.0 - smoothstep(60.0, 420.0, d);
  if (v.mat == M_BARK) { let c = hex(select(0x7d7264u, 0x968c7eu, sp == 3u)) * (0.8 + 0.3 * noise(v.at.xy * 6.0 + v.at.z * 1.5)); return finish(c * (ambient(n) * 0.8 + scene.sunCol.rgb * sunlight(v.rel, n)), v.rel); }
  if (dot(n, v.rel) > 0.0 && sp == 3u) { n = -n; }
  let grain = max(near, 0.25 * (1.0 - smoothstep(600.0, 1200.0, d))); var g = 0.5; var g2 = 0.5;                    // far crowns are a few pixels: no leaf noise
  if (grain > 0.0) { g = noise3(v.at * 1.15 + v.uv.x * 40.0); g2 = noise3(v.at * 3.7); }
  let clump = mix(0.5, g * 0.6 + g2 * 0.4, grain);
  if (fine) {                                                                    // ragged, leafy outline
    let view_ = abs(dot(n, v.rel)) / d; let k = noise3(v.at * 5.5);
    if (sp == 3u) { if (fract(v.uv.y * 26.0) < 0.3 && d < 160.0) { discard; } } else if (k > 0.42 + view_ * 1.5) { discard; }
  }
  var rough = vec3f(0.0); if (near > 0.0) { rough = (vec3f(g, noise3(v.at * 1.15 + 9.0), g2) - 0.5) * 0.9 * near; }
  n = normalize(n + rough + vec3f(0, 0, 0.35));
  let leaf = zoned(mix(hex(lo[sp]), hex(hi[sp]), clamp(v.uv.x * 0.55 + clump * 0.65 - 0.1, 0.0, 1.0)), vec3f(v.normal.xy, v.rel.z), vec2f(0.0), 0.72, true);
  let c = leaf * mix(0.5, 1.12, v.uv.y) * mix(1.0, 0.62 + 0.76 * clump, near);
  return finish(c * (ambient(n) + scene.sunCol.rgb * sunlight(v.rel, n)), v.rel);
}
@fragment fn fsTree(t: TreeV) -> @location(0) vec4f { return leaves(treeIn(t), false); }
@fragment fn fsTreeFine(t: TreeV) -> @location(0) vec4f { return leaves(treeIn(t), true); }

struct Bg { @builtin(position) pos: vec4f, @location(0) p: vec3f }
struct Sea { @builtin(position) pos: vec4f, @location(0) p: vec3f, @location(1) @interpolate(flat) deep: u32 }
/** The sea, twice over: at its own level off the coast, and far down under the land, where it must not flood the roads and tunnels dug below it. */
@vertex fn vsSea(@builtin(vertex_index) vi: u32) -> Sea {
  var q = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1));
  var o: Sea; o.deep = vi / 6u; o.p = vec3f(q[vi % 6u] * 150000.0, -scene.eyeZ - f32(o.deep) * 30.0); o.pos = view.vp * vec4f(o.p, 1.0); return o;
}
@fragment fn fsSea(v: Sea) -> @location(0) vec4f {
  let p = select(v.p, v.p * scene.eyeZ / (scene.eyeZ + 30.0), v.deep == 1u && scene.eyeZ > 0.0);       // where the line of sight meets sea level
  let at = p.xy + view.camFloor.xy + view.camFrac.xy; let t = ((at - scene.grid.xy) / scene.grid.z + 0.5) / vec2f(textureDimensions(heightMap));
  if ((textureSampleLevel(heightMap, linSamp, t, 0.0).r > 0.3) != (v.deep == 1u)) { discard; }
  return vec4f(finish(water(p, at - 30000.0, SEA), p).rgb, 0.0);   // water, as in fsGround
}
@vertex fn vsSky(@builtin(vertex_index) vi: u32) -> Bg {
  let c = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u)) * 2.0 - 1.0;
  var o: Bg; o.pos = vec4f(c, 0.0, 1.0); o.p = scene.inv0.xyz * c.x + scene.inv1.xyz * c.y + scene.inv2.xyz; return o;
}
@fragment fn fsSky(v: Bg) -> @location(0) vec4f {
  let d = normalize(v.p);
  return vec4f(tone(sky(vec3f(d.xy, max(d.z, 0.0)))), 1.0);
}`,q=512,J=128,ra=16,ia=256,aa=64,oa=1.2,sa=`
fn h2(p: vec2f, s: f32) -> vec3f {
  var q = fract(vec3f(p.x, p.y, p.x + s * 13.7) * vec3f(0.1031, 0.1030, 0.0973) + s * 0.17);
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}
fn h3(p: vec3f) -> vec3f {
  var q = fract(p * vec3f(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}
fn vnoise(uv: vec2f, per: f32, s: f32) -> f32 {
  let p = uv * per; let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let a = h2(i - floor(i / per) * per, s).x;
  let b = h2((i + vec2f(1.0, 0.0)) - floor((i + vec2f(1.0, 0.0)) / per) * per, s).x;
  let c = h2((i + vec2f(0.0, 1.0)) - floor((i + vec2f(0.0, 1.0)) / per) * per, s).x;
  let d = h2((i + vec2f(1.0, 1.0)) - floor((i + vec2f(1.0, 1.0)) / per) * per, s).x;
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
fn fbm2(uv: vec2f, per: f32, s: f32) -> f32 {
  return vnoise(uv, per, s) * 0.5 + vnoise(uv, per * 2.0, s + 1.0) * 0.3 + vnoise(uv, per * 4.0, s + 2.0) * 0.2;
}
`,ca=sa+`
@group(0) @binding(0) var outTex: texture_storage_3d<rgba8unorm, write>;

fn wrap3(p: vec3f, per: f32) -> vec3f { return p - floor(p / per) * per; }
fn hh(p: vec3f, per: f32, s: f32) -> vec3f { return h3(wrap3(p, per) + vec3f(0.0, 0.0, s * 97.0)); }
fn wor(p: vec3f, per: f32, s: f32) -> f32 {
  let i = floor(p); let f = fract(p); var d = 9.0;
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let o = vec3f(f32(x), f32(y), f32(z));
        d = min(d, length(o + hh(i + o, per, s) - f));
      }
    }
  }
  return 1.0 - clamp(d, 0.0, 1.0);
}
fn vn3(p: vec3f, per: f32, s: f32) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  var v = 0.0;
  for (var k = 0u; k < 8u; k++) {
    let o = vec3f(f32(k & 1u), f32((k >> 1u) & 1u), f32(k >> 2u));
    let w = mix(vec3f(1.0) - u, u, o);
    v += w.x * w.y * w.z * hh(i + o, per, s).x;
  }
  return v;
}
@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(id >= vec3u(${aa}u))) { return; }
  let p = (vec3f(id) + 0.5) / ${aa}.0;
  let a = wor(p * 4.0, 4.0, 1.0) * 0.6 + wor(p * 8.0, 8.0, 2.0) * 0.28 + wor(p * 16.0, 16.0, 3.0) * 0.12;
  let b = wor(p * 8.0, 8.0, 4.0) * 0.6 + wor(p * 16.0, 16.0, 5.0) * 0.4;
  let n = vn3(p * 4.0, 4.0, 6.0) * 0.55 + vn3(p * 8.0, 8.0, 7.0) * 0.3 + vn3(p * 16.0, 16.0, 8.0) * 0.15;
  textureStore(outTex, id, vec4f(clamp(a * 0.7 + n * 0.45 - 0.08, 0.0, 1.0), b, wor(p * 16.0, 16.0, 9.0), 1.0));
}
`,la=sa+`
struct Params { cover: f32, sheet: f32, a: f32, b: f32 }
@group(0) @binding(0) var<uniform> u: Params;
@group(0) @binding(1) var outTex: texture_storage_2d<rgba8unorm, write>;

fn heaps(uv: vec2f, per: f32, s: f32, cov: f32, fat: f32) -> f32 {
  let p = uv * per; let i = floor(p); let f = fract(p); var t = 0.0;
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let o = vec2f(f32(x), f32(y));
      let cell = (i + o) - floor((i + o) / per) * per;
      let h = h2(cell, s); let g = h2(cell, s + 31.0);
      let sz = smoothstep(1.0 - cov, 1.0 - cov * 0.35, h.z);
      if (sz <= 0.0) { continue; }
      var q = o + 0.5 + (h.xy - 0.5) * 0.75 - f;
      let an = g.x * 3.14159; let ca = cos(an); let sa = sin(an);
      q = vec2f(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
      q.x *= mix(1.0, 1.7, g.y);
      let rr = dot(q, q) / (fat * fat * (0.35 + 0.65 * sz));
      if (rr < 1.0) { t = max(t, (0.35 + 0.65 * sz * g.z) * sqrt(1.0 - rr) * sz); }
    }
  }
  return t;
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= ${ia}u || id.y >= ${ia}u) { return; }
  let uv = (vec2f(id.xy) + 0.5) / ${ia}.0;
  let cl = smoothstep(0.32, 0.72, fbm2(uv, 3.0, 5.0));
  let w = uv + vec2f(fbm2(uv, 9.0, 11.0) - 0.5, fbm2(uv, 9.0, 12.0) - 0.5) * 0.05;
  let cov = clamp(u.cover * (0.38 + 0.95 * cl), 0.0, 1.0);
  let big = heaps(w, 7.0, 1.0, cov * 0.95, 0.70);
  let tw = max(heaps(w, 23.0, 7.0, 0.95, 0.72), 0.75 * heaps(w, 41.0, 8.0, 0.95, 0.72));
  let mid = heaps(w, 15.0, 2.0, cov, 0.66) * (0.35 + 0.65 * tw) * 0.62;
  let sml = heaps(w, 31.0, 3.0, cov * 0.95, 0.70) * 0.25;
  var t = max(big * (0.30 + 0.85 * tw), max(mid, sml));
  t = max(t, u.sheet * (0.45 + 0.65 * fbm2(uv, 7.0, 21.0) + 0.25 * cl));
  textureStore(outTex, id.xy, vec4f(clamp(t, 0.0, 1.0), big, cl, 1.0));
}
`,ua=`
fn panoUv(d: vec3f) -> vec2f {
  return vec2f(atan2(d.y, d.x) * 0.15915494 + 0.5, pow(clamp(asin(clamp(d.z, 0.0, 1.0)) / 1.5707963, 0.0, 1.0), 0.62));
}
fn panoDir(uv: vec2f) -> vec3f {
  let e = pow(clamp(uv.y, 0.0, 1.0), 1.0 / 0.62) * 1.5707963;
  let a = (uv.x - 0.5) * 6.2831853;
  return vec3f(cos(e) * cos(a), cos(e) * sin(a), sin(e));
}
`,da=ua+`
struct MarchU {
  sun: vec4f,      // xyz sun dir, w = row0
  shape: vec4f,    // x base, y thick, z density, w openOverhead
  off: vec4f,      // xy wind offset, z veil, w shelf
}
@group(0) @binding(0) var<uniform> u: MarchU;
@group(0) @binding(1) var tLumps: texture_3d<f32>;
@group(0) @binding(2) var tHeaps: texture_2d<f32>;
@group(0) @binding(3) var linSamp: sampler;
@group(0) @binding(4) var outPano: texture_storage_2d<rgba8unorm, write>;

const RE = 6371000.0;
fn shell(z: f32, h: f32) -> f32 { let b = z * RE; return 2.0 * h * RE / (sqrt(b * b + 2.0 * RE * h) + b); }
fn curveAlt(p: vec3f) -> f32 { return p.z + dot(p.xy, p.xy) / (2.0 * RE); }

fn dens(p: vec3f, alt: f32, fine: bool) -> f32 {
  let q = vec3f(p.x + u.off.x, p.y + u.off.y, alt * 0.9);
  let wv = textureSampleLevel(tLumps, linSamp, fract(q.xzy / 5200.0), 0.0).rgb - 0.5;
  let hSample = textureSampleLevel(tHeaps, linSamp, fract((q.xy + wv.xy * 1300.0) / ${26e3.toFixed(1)}), 0.0).r;
  let open = mix(1.0, smoothstep(1200.0, 6500.0, length(p.xy)), u.shape.w);
  let top = max(hSample * u.shape.y * open - 150.0, 0.0) * 1.06;
  let a = alt - u.shape.x;
  if (top <= 0.0 || a <= 0.0 || a > top * 1.4 + 200.0) { return 0.0; }
  let up = smoothstep(0.0, 600.0, a); let big = top / max(u.shape.y, 1.0);
  var lump = textureSampleLevel(tLumps, linSamp, fract(q / 3300.0), 0.0).r - 0.52;
  var sd = top - a + lump * mix(380.0, 2000.0, up) * (0.10 + 0.90 * big);
  if (fine) {
    let m = textureSampleLevel(tLumps, linSamp, fract(q / 1500.0), 0.0).g - 0.52;
    sd += m * mix(140.0, 950.0, up) * (0.25 + 0.75 * big);
  }
  return clamp(sd / 130.0, 0.0, 1.0) * smoothstep(0.0, 60.0, a + lump * 70.0);
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let row = id.y + u32(u.sun.w);
  if (id.x >= ${q}u || row >= ${J}u) { return; }
  let uv = (vec2f(f32(id.x), f32(row)) + 0.5) / vec2f(${q}.0, ${J}.0);
  let d = panoDir(uv);
  let t0 = shell(d.z, u.shape.x);
  let t1 = min(shell(d.z, u.shape.x + u.shape.y * 1.3 + 200.0), 58000.0);
  let steps = 22;
  let dt = max((t1 - t0) / f32(steps), 40.0);
  let jit = fract(sin(dot(vec2f(f32(id.x), f32(row)), vec2f(12.9898, 78.233))) * 43758.5453);
  var T = 1.0; var sunSum = 0.0; var ambSum = 0.0;
  let sunDir = u.sun.xyz;
  for (var i = 0; i < steps; i++) {
    let t = t0 + (f32(i) + jit) * dt;
    let p = d * t;
    let alt = curveAlt(p);
    let rho = dens(p, alt, true);
    if (rho > 0.002) {
      let ex = rho * u.shape.z * dt;
      // 3-step shadow ray toward the sun for silver linings & dark undersides
      var sOd = 0.0;
      for (var k = 1; k <= 3; k++) {
        let st = f32(k) * 260.0;
        let sp = p + sunDir * st;
        sOd += dens(sp, curveAlt(sp), false) * u.shape.z * 260.0;
      }
      let hFrac = clamp((alt - u.shape.x) / max(u.shape.y, 1.0), 0.0, 1.0);
      let beer = exp(-sOd * 0.85) * 0.72 + exp(-sOd * 0.22) * 0.28;
      let aStep = 1.0 - exp(-ex);
      sunSum += T * aStep * beer;
      ambSum += T * aStep * mix(0.32, 0.96, pow(hFrac, 0.65));
      T *= exp(-ex);
      if (T < 0.02) { T = 0.0; break; }
    }
  }
  let alpha = clamp(1.0 - T, 0.0, 1.0);
  // Distance fade near the horizon so cumulus melts into haze cleanly.
  let hor = smoothstep(0.015, 0.14, d.z);
  textureStore(outPano, vec2u(id.x, row), vec4f(clamp(sunSum * hor, 0.0, 1.0), clamp(ambSum * hor, 0.0, 1.0), clamp(alpha * hor, 0.0, 1.0), 1.0));
}
`,eo=di+cn+ua+`
struct CloudDraw {
  veil: f32, veilLight: f32, shelf: f32, mixPano: f32,
  driftA: vec2f, driftB: vec2f,
}
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
@group(0) @binding(4) var<uniform> cu: CloudDraw;
@group(0) @binding(5) var panoA: texture_2d<f32>;
@group(0) @binding(6) var panoB: texture_2d<f32>;
@group(0) @binding(7) var linSamp: sampler;

struct Bg { @builtin(position) pos: vec4f, @location(0) p: vec3f }
@vertex fn vs(@builtin(vertex_index) vi: u32) -> Bg {
  let c = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u)) * 2.0 - 1.0;
  var o: Bg; o.pos = vec4f(c, 0.0, 1.0); o.p = scene.inv0.xyz * c.x + scene.inv1.xyz * c.y + scene.inv2.xyz; return o;
}

@fragment fn fs(v: Bg) -> @location(0) vec4f {
  let d = normalize(v.p);
  if (d.z <= 0.002) { return vec4f(0.0); }
  let uv = panoUv(d);
  let a = textureSampleLevel(panoA, linSamp, vec2f(fract(uv.x + cu.driftA.x), uv.y), 0.0);
  let b = textureSampleLevel(panoB, linSamp, vec2f(fract(uv.x + cu.driftB.x), uv.y), 0.0);
  let c = mix(a, b, cu.mixPano);
  let sunLit = c.r; let ambLit = c.g; let alpha = c.b;
  let veil = cu.veil * smoothstep(0.01, 0.16, d.z);
  let totalA = clamp(max(alpha, veil * 0.88), 0.0, 1.0);
  if (totalA <= 0.002) { return vec4f(0.0); }

  let g = max(dot(d, scene.sun.xyz), 0.0);
  let phase = 0.72 + 0.65 * pow(g, 5.0) + 0.9 * pow(g, 24.0);
  let skyCol = mix(scene.skyLow.rgb, scene.skyTop.rgb, 0.45) * 0.78 + vec3f(0.035, 0.038, 0.052) * scene.night;
  let sunCol = scene.sunCol.rgb * (1.0 - cu.shelf * 0.55);
  var col = (sunCol * sunLit * phase * 0.92 + skyCol * ambLit * 1.15) / max(alpha, 0.001);
  // Overcast veil / storm shelf underneath
  let veilCol = (skyCol * 1.05 + sunCol * 0.18) * cu.veilLight * (1.0 - cu.shelf * 0.45);
  col = mix(veilCol, col, clamp(alpha / max(totalA, 0.001), 0.0, 1.0));
  // Aerial perspective toward horizon
  let horFade = 1.0 - smoothstep(0.01, 0.16, d.z);
  col = mix(col, hazeColor(d), horFade * 0.85);
  let skyBg = sky(d);
  let outLin = mix(skyBg, col, totalA);
  let outRgb = tone(outLin);
  return vec4f(outRgb * totalA, totalA);
}
`,to=class{device;lumpsPipe;lumpsBind;lumpsBaked=!1;heapsPipe;heapsBind;heapsBuf;marchPipe;marchBinds;marchBuf;drawPipes;drawBind;drawBuf;linSamp;active=0;bakeRow=J;bakingIdx=0;bakedVersion=-1;bakedSun=[0,0,-9];hasAny=!1;mixPano=0;then=0;constructor(e,t,n,r,i,a){this.device=e;let o=GPUBufferUsage,s=GPUTextureUsage;this.linSamp=e.createSampler({magFilter:`linear`,minFilter:`linear`,addressModeU:`repeat`,addressModeV:`repeat`,addressModeW:`repeat`});let c=e.createSampler({magFilter:`linear`,minFilter:`linear`,addressModeU:`repeat`,addressModeV:`clamp-to-edge`}),l=e.createTexture({size:[aa,aa,aa],dimension:`3d`,format:`rgba8unorm`,usage:s.STORAGE_BINDING|s.TEXTURE_BINDING}),u=e.createTexture({size:[ia,ia],format:`rgba8unorm`,usage:s.STORAGE_BINDING|s.TEXTURE_BINDING}),d=e.createTexture({size:[q,J],format:`rgba8unorm`,usage:s.STORAGE_BINDING|s.TEXTURE_BINDING}),f=e.createTexture({size:[q,J],format:`rgba8unorm`,usage:s.STORAGE_BINDING|s.TEXTURE_BINDING});this.heapsBuf=e.createBuffer({size:16,usage:o.UNIFORM|o.COPY_DST}),this.marchBuf=e.createBuffer({size:48,usage:o.UNIFORM|o.COPY_DST}),this.drawBuf=e.createBuffer({size:32,usage:o.UNIFORM|o.COPY_DST}),this.lumpsPipe=e.createComputePipeline({layout:`auto`,compute:{module:e.createShaderModule({code:ca}),entryPoint:`main`}}),this.lumpsBind=e.createBindGroup({layout:this.lumpsPipe.getBindGroupLayout(0),entries:[{binding:0,resource:l.createView()}]}),this.heapsPipe=e.createComputePipeline({layout:`auto`,compute:{module:e.createShaderModule({code:la}),entryPoint:`main`}}),this.heapsBind=e.createBindGroup({layout:this.heapsPipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.heapsBuf}},{binding:1,resource:u.createView()}]}),this.marchPipe=e.createComputePipeline({layout:`auto`,compute:{module:e.createShaderModule({code:da}),entryPoint:`main`}});let p=t=>e.createBindGroup({layout:this.marchPipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.marchBuf}},{binding:1,resource:l.createView()},{binding:2,resource:u.createView()},{binding:3,resource:this.linSamp},{binding:4,resource:t.createView()}]});this.marchBinds=[p(d),p(f)];let m=e.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:`uniform`,minBindingSize:224}},{binding:1,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:`uniform`}},{binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:3,visibility:GPUShaderStage.FRAGMENT,sampler:{type:`comparison`}},{binding:4,visibility:GPUShaderStage.FRAGMENT,buffer:{type:`uniform`}},{binding:5,visibility:GPUShaderStage.FRAGMENT,texture:{}},{binding:6,visibility:GPUShaderStage.FRAGMENT,texture:{}},{binding:7,visibility:GPUShaderStage.FRAGMENT,sampler:{}}]});this.drawBind=e.createBindGroup({layout:m,entries:[{binding:0,resource:{buffer:n,size:224}},{binding:1,resource:{buffer:r}},{binding:2,resource:i},{binding:3,resource:a},{binding:4,resource:{buffer:this.drawBuf}},{binding:5,resource:d.createView()},{binding:6,resource:f.createView()},{binding:7,resource:c}]});let h=e.createShaderModule({code:eo}),g={color:{srcFactor:`one`,dstFactor:`one-minus-src-alpha`},alpha:{srcFactor:`zero`,dstFactor:`one`}},_=n=>e.createRenderPipeline({layout:e.createPipelineLayout({bindGroupLayouts:[m]}),vertex:{module:h,entryPoint:`vs`},fragment:{module:h,entryPoint:`fs`,targets:[{format:t,blend:g}]},multisample:{count:n},depthStencil:{format:Z,depthWriteEnabled:!1,depthCompare:`equal`}});this.drawPipes={smooth:_(4),quick:_(1)}}get busy(){return this.bakeRow<J||this.mixPano!==this.active}update(e,t,n){let r=t.mood,i=t.aim,a=performance.now(),o=Math.min(.1,(a-this.then)/1e3);this.then=a;let s=o/oa;this.mixPano=this.active?Math.min(1,this.mixPano+s):Math.max(0,this.mixPano-s);let c=n[0]*this.bakedSun[0]+n[1]*this.bakedSun[1]+n[2]*this.bakedSun[2];if((!this.hasAny||t.cloudVersion!==this.bakedVersion||c<.996)&&!this.busy&&(this.bakingIdx=this.hasAny?1-this.active:0,this.bakeRow=0,this.bakedVersion=t.cloudVersion,this.bakedSun=[n[0],n[1],n[2]],this.device.queue.writeBuffer(this.heapsBuf,0,new Float32Array([i.cover,i.sheet,0,0]))),!this.lumpsBaked||this.bakeRow<J){let t=e.beginComputePass();this.lumpsBaked||=(t.setPipeline(this.lumpsPipe),t.setBindGroup(0,this.lumpsBind),t.dispatchWorkgroups(aa/4,aa/4,aa/4),!0),this.bakeRow===0&&(t.setPipeline(this.heapsPipe),t.setBindGroup(0,this.heapsBind),t.dispatchWorkgroups(ia/8,ia/8)),this.bakeRow<J&&(this.device.queue.writeBuffer(this.marchBuf,0,new Float32Array([this.bakedSun[0],this.bakedSun[1],Math.max(this.bakedSun[2],.08),this.bakeRow,i.base,i.thick,i.density,.35,450,180,i.veil,i.shelf])),t.setPipeline(this.marchPipe),t.setBindGroup(0,this.marchBinds[this.bakingIdx]),t.dispatchWorkgroups(q/8,ra/8),this.bakeRow+=ra,this.bakeRow>=J&&(this.active=this.bakingIdx,this.hasAny||(this.mixPano=this.active),this.hasAny=!0)),t.end()}let l=t.time*r.wind*8e-4%1;this.device.queue.writeBuffer(this.drawBuf,0,new Float32Array([r.veil,r.veilLight,r.shelf,this.mixPano,l,0,l,0]))}draw(e,t){this.hasAny&&(e.setPipeline(t===`quick`?this.drawPipes.quick:this.drawPipes.smooth),e.setBindGroup(0,this.drawBind),e.draw(3))}},Y=[0,1,2,3,3,3],no=7,ro=64,io=class{visible;args;version=0;device;views;cap=[0,0,0,0];base=[];zero;viewBuf;clusters;verts;pipe;bind;down;steps=[];front;far;hide=!0;constructor(e,t,n,r){this.device=e,this.viewBuf=t,this.views=n,this.verts=r;let i=GPUBufferUsage,a=n*6+2,o=GPUShaderStage.COMPUTE;this.args=e.createBuffer({label:`args`,size:a*5*4,usage:i.STORAGE|i.INDIRECT|i.COPY_DST|i.COPY_SRC}),this.zero=e.createBuffer({label:`argsZero`,size:a*5*4,usage:i.COPY_SRC|i.COPY_DST});let s=new Uint32Array(a*5);for(let e=0;e<a;e++)s[e*5]=r[e%6];e.queue.writeBuffer(this.zero,0,s),e.queue.writeBuffer(this.args,0,s);let c=e.createBindGroupLayout({entries:[{binding:0,visibility:o,buffer:{type:`uniform`,hasDynamicOffset:!0,minBindingSize:224}},{binding:1,visibility:o,buffer:{type:`read-only-storage`}},{binding:2,visibility:o,buffer:{type:`storage`}},{binding:3,visibility:o,buffer:{type:`storage`}},{binding:4,visibility:o,texture:{sampleType:`unfilterable-float`}}]});this.pipe=e.createComputePipeline({layout:e.createPipelineLayout({bindGroupLayouts:[c]}),compute:{module:e.createShaderModule({code:li}),entryPoint:`main`}});let l=e.createShaderModule({code:ui});this.down=[`first`,`next`].map(t=>e.createComputePipeline({layout:`auto`,compute:{module:l,entryPoint:t}})),this.far=this.picture(ro,ro)}picture(e,t){return this.device.createTexture({label:`far depth`,size:[e,t],mipLevelCount:no,format:`r32float`,usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING})}room(e,t){let n=t.some((e,t)=>e>this.cap[t])||!this.visible;if(n||e!==this.clusters){if(this.clusters=e,n){this.cap=t.map((e,t)=>e>this.cap[t]?Math.ceil(Math.max(e*1.5,1024)):Math.max(this.cap[t],1024));let e=0;this.base=Array.from({length:this.views},()=>Y.map(t=>{let n=e;return e+=this.cap[t],n})),this.base.push([0,1].map(t=>{let n=e;return e+=this.cap[t],n})),this.visible?.destroy(),this.visible=this.device.createBuffer({label:`visible`,size:e*4,usage:GPUBufferUsage.STORAGE}),this.device.queue.writeBuffer(this.args,this.views*6*5*4,new Uint32Array([this.verts[0],0,0,0,0,this.verts[1],0,0,0,0]))}this.version++,this.rebind()}}rebind(){this.bind=this.device.createBindGroup({layout:this.pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.viewBuf,size:224}},...[this.clusters,this.visible,this.args].map((e,t)=>({binding:1+t,resource:{buffer:e}})),{binding:4,resource:this.far.createView()}]})}lists(e,t,n){e[47]=t*6,this.base[t].forEach((t,n)=>{e[48+n]=t});let r=this.base[this.views];n&&(e[54]=r[0],e[55]=r[1])}get frontArgs(){return this.views*6*5*4}get frontLists(){return this.base[this.views]}before(e,t,n,r){let i=Math.ceil(t/4/ro)*ro,a=Math.ceil(n/4/ro)*ro;if(!this.front||this.far.width!==i||this.far.height!==a){this.front?.destroy(),this.far.destroy(),this.far=this.picture(i,a),this.front=this.device.createTexture({label:`front depth`,size:[i*2,a*2],format:`depth32float`,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});let e=e=>this.far.createView({baseMipLevel:e,mipLevelCount:1});this.steps=Array.from({length:no},(t,n)=>({w:i>>n,h:a>>n,bind:this.device.createBindGroup({layout:this.down[+!!n].getBindGroupLayout(0),entries:[{binding:n?2:0,resource:n?e(n-1):this.front.createView()},{binding:1,resource:e(n)}]})})),this.rebind()}let o=e.beginRenderPass({label:`front`,colorAttachments:[],depthStencilAttachment:{view:this.front.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});r(o),o.end();let s=e.beginComputePass({label:`far`});this.steps.forEach((e,t)=>{s.setPipeline(this.down[+!!t]),s.setBindGroup(0,e.bind),s.dispatchWorkgroups(Math.ceil(e.w/8),Math.ceil(e.h/8))}),s.end()}run(e,t,n,r){for(let n of t)e.copyBufferToBuffer(this.zero,n*120,this.args,n*120,120);t.includes(0)&&e.copyBufferToBuffer(this.zero,this.frontArgs,this.args,this.frontArgs,40);let i=e.beginComputePass({label:`cull`,...r?{timestampWrites:r}:{}});if(i.setPipeline(this.pipe),n)for(let e of t)i.setBindGroup(0,this.bind,[e*256]),i.dispatchWorkgroups(Math.ceil(n/64));i.end()}},ao=class{buffer;used=0;device;label;most;constructor(e,t,n,r){this.device=e,this.label=t,this.most=Math.max(16,Math.ceil(r/4)*4),this.buffer=this.make(Math.min(n,this.most))}make(e){return this.device.createBuffer({label:this.label,size:Math.max(16,Math.ceil(e/4)*4),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC})}reach(e){if(e<=this.buffer.size)return!1;let t=this.buffer,n=Math.max(e,Math.min(this.most,t.size*1.5));this.buffer=this.make(n);let r=this.device.createCommandEncoder();return r.copyBufferToBuffer(t,0,this.buffer,0,t.size),this.device.queue.submit([r.finish()]),t.destroy(),!0}add(e){let t=this.used;this.used+=e.byteLength;let n=this.reach(this.used);return e.length&&this.device.queue.writeBuffer(this.buffer,t,e),n}},oo=(e,t,n)=>[k(e[0],t[0],n),k(e[1],t[1],n),k(e[2],t[2],n)],so=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],co=(e,t)=>{let n=e[0]*.3+e[1]*.55+e[2]*.15;return oo(e,[n*.88,n*.93,n*1.02],t)},lo={SDP:`subject to detailed planning`,EVA:``,LND:``},uo=class{info;worker;n=0;waiting=new Map;base;constructor(e){this.base=e}ask(e){this.worker??=this.spawn();let t=++this.n;return new Promise((n,r)=>{this.waiting.set(t,{ok:n,no:r}),this.worker.postMessage({id:t,...e})})}spawn(){let e=new Worker(new URL(`/citymapper/assets/masterplan.worker-E3em0tmx.js`,``+import.meta.url),{type:`module`});return e.onmessage=e=>{let t=this.waiting.get(e.data.id);this.waiting.delete(e.data.id),e.data.error?t?.no(Error(e.data.error)):t?.ok(e.data.value)},e.onerror=t=>{this.waiting.forEach(e=>e.no(Error(t.message))),this.waiting.clear(),e.terminate(),this.worker=void 0},e}url(e){return`${this.base}${e}?v=${this.info.v}`}async load(){if(!this.info){let e=await fetch(`${this.base}masterplan.json`,{cache:`no-cache`});if(!e.ok||!e.headers.get(`content-type`)?.includes(`json`))throw Error(`masterplan.json is missing`);this.info=await e.json()}return this.ask({load:this.url(`masterplan.bin`),info:this.info})}levels(e){return this.ask({load:this.url(`masterplan.bin`),info:this.info,only:e})}async tally(e){let t=this.info;if(!t)return[];let n=e.map(([e,n])=>[Math.floor((e-t.x)/t.cell),Math.floor((t.y-n)/t.cell)]).filter(([e,n])=>e>=0&&n>=0&&e<t.w&&n<t.h).map(([e,n])=>Math.floor(n/4)*(t.w/4)+Math.floor(e/4)),r=new Map;for(let e of await this.ask({cells:n}))e&&r.set(e,(r.get(e)??0)+1);return[...r].sort((e,t)=>t[1]-e[1]).map(([e])=>t.zones[e-1])}async at(e,t){let n=this.info;if(!n)return null;let r=Math.floor((e-n.x)/n.cell),i=Math.floor((n.y-t)/n.cell);if(r<0||i<0||r>=n.w||i>=n.h)return null;let[a,o]=await this.ask({at:i*n.w+r,urls:[this.url(`masterplan.bin`),this.url(`masterplan-ratio.bin`)]});if(!a)return null;let[s,c]=n.zones[a-1],l=n.ratios[o]??``;return{zone:s,colour:c,ratio:lo[l]??l}}},es=[`clear`,`cloudy`,`drizzle`,`storm`],X={clear:{cover:.28,sheet:0,base:850,thick:3400,density:.0085,veil:0,veilLight:1,shelf:0,sun:1,haze:45e-6,hazeTall:1200,rain:0,wind:.3,dull:0},cloudy:{cover:.65,sheet:.18,base:740,thick:2700,density:.009,veil:.16,veilLight:.94,shelf:0,sun:.44,haze:85e-6,hazeTall:1400,rain:0,wind:.5,dull:.3},drizzle:{cover:.9,sheet:.52,base:600,thick:2200,density:.0095,veil:.92,veilLight:.8,shelf:0,sun:.1,haze:32e-5,hazeTall:2600,rain:.42,wind:.6,dull:.78},storm:{cover:1,sheet:.68,base:480,thick:2600,density:.011,veil:1,veilLight:.42,shelf:1,sun:.04,haze:85e-5,hazeTall:4e3,rain:1,wind:1.15,dull:1}},ts=Object.keys(X.clear),ns=class{kind=`clear`;mood={...X.clear};wet=0;time=0;cloudVersion=0;from={...X.clear};target=X.clear;get aim(){return this.target}get turning(){return this.blend<1}blend=1;set(e,t=!1){if(!(e===this.kind&&(!t||this.blend>=1))){if(this.kind=e,this.from={...this.mood},this.target=X[e],t){for(let e of ts)this.mood[e]=this.target[e];this.blend=1,this.wet=this.mood.rain>0?V(.45+this.mood.rain*.55,0,1):0}else this.blend=0;this.cloudVersion++}}get active(){let e=this.mood.rain>.01?V(.45+this.mood.rain*.55,0,1):0;return this.mood.rain>.004||this.blend<1||Math.abs(this.wet-e)>.005}tick(e){let t=Math.min(Math.max(e,0),.1),n=this.active;if(this.blend<1){this.blend=Math.min(1,this.blend+t/2.2);let e=this.blend*this.blend*(3-2*this.blend);for(let t of ts)this.mood[t]=k(this.from[t],this.target[t],e)}let r=this.mood.rain>.01?V(.45+this.mood.rain*.55,0,1):0,i=r>this.wet?.55:.16;return Math.abs(this.wet-r)>.001&&(this.wet+=(r-this.wet)*Math.min(1,t*i*3),Math.abs(this.wet-r)<=.003&&(this.wet=r)),(this.mood.rain>.004||this.wet>.004)&&(this.time+=t),n||this.active}},rs=6,is=4,as=rs-1,os=rs,ss=[6,3,3,144,39,666].map(e=>e*64),Z=`depth32float`,cs=1056,ls=0xffffffff,us=class e{device;canvas;weather=new ns;sun=[0,0,1];mode=0;selected=ls;selectedEnd=0;away=0;scale=1;smooth=!0;stats={gpuMs:0,clusters:0,tris:0,scale:1};loaded=0;cascades=new B;pending=!1;inflight=0;took=0;onStats;indoors=null;inside=!1;scenery=[];moving=[];held;spare;copied=!1;heldBind;fresh=!1;blit;whole=!1;mirrors=null;shadows;shadowSampler;night=0;clouds;ao;ctx;fmt;m;prims;clusters;buildings;parts=[0,0,0,0];full=!1;proven=!1;culler;quads;viewBuf;sceneBuf;lit;shadow;front;pickPipes;makePick;back;planQuick;quick;rough=!1;litBind;bindLit;noPlan;makeLit;makeDay;day;dayAsked=!1;plain;overlay;planPipes;depthBind;bindDepth;primL;primBinds;compile;shadowViews;msaa;depth;depth1;pickTex;pickDepth;pickRead;ts;statRead;statBusy=!1;static async create(t,n,r){let i=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!i)throw Error(`no-webgpu`);let a=Math.max(...v.map((e,t)=>(n.totals[t+1]??0)*e*4)),{limits:o}=i,s=i.features.has(`timestamp-query`),c=await i.requestDevice({requiredFeatures:s?[`timestamp-query`]:[],requiredLimits:{maxStorageBufferBindingSize:Math.min(o.maxStorageBufferBindingSize,Math.max(a,0x8000000)),maxBufferSize:Math.min(o.maxBufferSize,Math.max(a,268435456))}}),l=new e(t,c,n,r,s);return await l.compile(),l}constructor(e,t,n,r,i){this.canvas=e,this.device=t,this.m=n,this.ctx=e.getContext(`webgpu`),this.fmt=navigator.gpu.getPreferredCanvasFormat(),this.ctx.configure({device:t,format:this.fmt,alphaMode:`opaque`});let a=GPUBufferUsage,o=(e,n,r)=>t.createBuffer({label:e,size:Math.max(16,Math.ceil(n/4)*4),usage:r}),[s,c,l,u,d,f]=n.totals,p=Math.min(t.limits.maxStorageBufferBindingSize,t.limits.maxBufferSize),m=(e,n)=>new ao(t,e,Math.max(n/6,2**20),Math.min(n,p));this.prims=[c,l,u,d].map((e,t)=>m(`prims`+t,e*v[t]*4)),this.clusters=m(`clusters`,f*12*4),this.buildings=o(`buildings`,s*16,a.STORAGE|a.COPY_DST),this.quads=o(`quads`,ss[0]*2,a.INDEX|a.COPY_DST),t.queue.writeBuffer(this.quads,0,Uint16Array.from({length:ss[0]},(e,t)=>Math.floor(t/6)*4+[0,1,2,0,2,3][t%6])),this.viewBuf=o(`views`,(rs+1)*256,a.UNIFORM|a.COPY_DST),this.culler=new io(t,this.viewBuf,rs,ss),this.culler.room(this.clusters.buffer,this.parts),this.sceneBuf=o(`scene`,448+on,a.UNIFORM|a.COPY_DST),this.device.queue.writeBuffer(this.sceneBuf,448,new Float32Array([...rn.flat(),...an.flatMap(e=>[...(e=>[16,8,0].map(t=>((e>>>t&255)/255)**2))(e),0])])),this.statRead=o(`statRead`,120,a.MAP_READ|a.COPY_DST),this.pickRead=o(`pickRead`,256,a.MAP_READ|a.COPY_DST);let h=t.createTexture({size:[n.gw,n.gh],format:`r16float`,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});t.queue.writeTexture({texture:h},function(e){let t=new Uint16Array(e.length),n=new Float32Array(1),r=new Uint32Array(n.buffer);for(let i=0;i<e.length;i++){n[0]=e[i]/100-60;let a=r[0],o=(a>>23&255)-112;t[i]=o<=0?0:a>>>16&32768|o<<10|a>>13&1023}return t}(r),{bytesPerRow:n.gw*2},[n.gw,n.gh]);let g=t.createTexture({size:[nn,nn,3],format:Z,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});this.shadows=g.createView({dimension:`2d-array`}),this.shadowSampler=t.createSampler({compare:`greater-equal`,magFilter:`linear`,minFilter:`linear`}),this.shadowViews=Array.from({length:3},(e,t)=>g.createView({dimension:`2d`,baseArrayLayer:t,arrayLayerCount:1}));let _=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,y=GPUShaderStage.FRAGMENT,b=GPUShaderStage.VERTEX,x=[{binding:0,visibility:_,buffer:{type:`uniform`,hasDynamicOffset:!0,minBindingSize:224}},{binding:1,visibility:_,buffer:{type:`uniform`}},{binding:2,visibility:b,buffer:{type:`read-only-storage`}},{binding:3,visibility:b,buffer:{type:`read-only-storage`}},{binding:4,visibility:_,buffer:{type:`read-only-storage`}}],S=t.createBindGroupLayout({entries:x}),C=t.createBindGroupLayout({entries:[...x,{binding:5,visibility:y,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:6,visibility:y,sampler:{type:`comparison`}},{binding:7,visibility:y,texture:{}},{binding:8,visibility:y,sampler:{}},{binding:9,visibility:y,texture:{sampleType:`uint`,viewDimension:`2d-array`}},{binding:10,visibility:y,texture:{}},{binding:11,visibility:y,buffer:{type:`uniform`}},{binding:12,visibility:y,sampler:{type:`non-filtering`}}]}),w=this.primL=t.createBindGroupLayout({entries:[{binding:0,visibility:b,buffer:{type:`read-only-storage`}}]}),T=()=>[{binding:0,resource:{buffer:this.viewBuf,size:224}},{binding:1,resource:{buffer:this.sceneBuf}},{binding:2,resource:{buffer:this.clusters.buffer}},{binding:3,resource:{buffer:this.culler.visible}},{binding:4,resource:{buffer:this.buildings}}];this.bindDepth=()=>t.createBindGroup({layout:S,entries:T()});let E=[{binding:5,resource:this.shadows},{binding:6,resource:this.shadowSampler},{binding:7,resource:h.createView()},{binding:8,resource:t.createSampler({magFilter:`linear`,minFilter:`linear`,mipmapFilter:`linear`})}],D=t.createSampler();this.bindLit=(e,n,r)=>t.createBindGroup({layout:C,entries:[...T(),...E,{binding:9,resource:e.createView({dimension:`2d-array`})},{binding:10,resource:n.createView()},{binding:11,resource:{buffer:r}},{binding:12,resource:D}]});let O=e=>t.createTexture({size:[1,1],format:e,usage:GPUTextureUsage.TEXTURE_BINDING});this.noPlan=[O(`r8uint`),O(`rgba8unorm`),o(`noPlan`,cs,a.UNIFORM)],this.bind();let ee=[`vsWall`,`vsRoof`,`vsGround`,`vsTree`,`vsTreeFar`,`vsTreeFine`],k=[`fsWall`,`fsRoof`,`fsGround`,`fsTree`,`fsTree`,`fsTreeFine`],A=e=>t.createShaderModule({code:e}),j=A(na),M=A(ea),te=A(ta),N=t.createPipelineLayout({bindGroupLayouts:[C,w]}),P=t.createPipelineLayout({bindGroupLayouts:[S,w]}),ne=(e,t,n=!0,r=!1,i=4,a=!0)=>({layout:N,vertex:{module:j,entryPoint:e===`vsRoof`?`vsRoofLit`:e},fragment:{module:j,entryPoint:t,constants:{...r?{OVERLAY:1}:{},...a?{}:{NIGHT:0}},targets:[{format:this.fmt}]},multisample:{count:i},depthStencil:{format:Z,depthWriteEnabled:n,depthCompare:`greater-equal`}});this.makeLit=(e,t)=>ne(ee[e],k[e],!0,!0,t),this.makeDay=(e,t)=>ne(ee[e],k[e],!0,!1,t,!1);let re=(e,n,r=4,i=!0)=>t.createRenderPipelineAsync(ne(e,n,i,!1,r)),ie=e=>Promise.all([...ee.map((t,n)=>re(t,k[n],e)),re(`vsSea`,`fsSea`,e),re(`vsSky`,`fsSky`,e,!1)]),F=(e,n={})=>t.createRenderPipelineAsync({layout:P,vertex:{module:M,entryPoint:e},depthStencil:{format:Z,depthWriteEnabled:!0,depthCompare:`greater`,...n}});this.compile=async()=>{let[e,t,n]=await Promise.all([ie(4),Promise.all(ee.map((e,t)=>t===2||t===5?null:F(e,{depthBias:-2,depthBiasSlopeScale:-2}))),Promise.all(ee.slice(0,2).map(e=>F(e)))]);this.lit=e.slice(0,6),this.back=e.slice(6),this.plain={lit:this.lit},this.shadow=t,this.front=n,ie(1).then(e=>{let t=e.slice(0,6);this.plain.quick=t,this.quick={lit:this.planQuick??t,back:e.slice(6)}}).catch(()=>{})},this.makePick=()=>Promise.all(ee.map((e,n)=>n>2?null:t.createRenderPipelineAsync({layout:P,vertex:{module:te,entryPoint:e},fragment:{module:te,entryPoint:n?`fsPick`:`fsPickWall`,targets:[{format:`r32uint`}]},depthStencil:{format:Z,depthWriteEnabled:!0,depthCompare:`greater-equal`}}))),this.pickTex=t.createTexture({size:[1,1],format:`r32uint`,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC}),this.pickDepth=t.createTexture({size:[1,1],format:Z,usage:GPUTextureUsage.RENDER_ATTACHMENT}),i&&(this.ts={set:t.createQuerySet({type:`timestamp`,count:2}),resolve:o(`tsR`,16,a.QUERY_RESOLVE|a.COPY_SRC),read:o(`tsM`,16,a.MAP_READ|a.COPY_DST),busy:!1}),this.clouds=new to(t,this.fmt,this.viewBuf,this.sceneBuf,this.shadows,this.shadowSampler),this.ao=new tn(t,this.fmt)}layerLayout(e,t=GPUShaderStage.VERTEX){return this.device.createBindGroupLayout({entries:[{binding:0,visibility:t,buffer:{type:`uniform`,minBindingSize:224}},{binding:1,visibility:t,buffer:{type:`uniform`}},{binding:2,visibility:t,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:3,visibility:t,sampler:{type:`comparison`}},...e.map((e,n)=>({binding:4+n,visibility:t,buffer:e}))]})}layerBind(e,t){return this.device.createBindGroup({layout:e,entries:[{binding:0,resource:{buffer:this.viewBuf,size:224}},{binding:1,resource:{buffer:this.sceneBuf}},{binding:2,resource:this.shadows},{binding:3,resource:this.shadowSampler},...t.map((e,t)=>({binding:4+t,resource:{buffer:e}}))]})}async layerPipes(e,t,n,r,i=-1,a){let o={srcFactor:`one`,dstFactor:`one-minus-src-alpha`},s=(s,c=!0)=>Promise.all(n.map((n,l)=>this.device.createRenderPipelineAsync({layout:this.device.createPipelineLayout({bindGroupLayouts:[t]}),vertex:{module:e,entryPoint:n},fragment:{module:e,entryPoint:`fs`,targets:[{format:this.fmt,blend:a??{color:o,alpha:o}}]},primitive:{cullMode:r?`back`:`none`},multisample:{count:s},depthStencil:{format:Z,depthWriteEnabled:c&&l!==i,depthCompare:`greater-equal`}}))),[c,l,u]=await Promise.all([s(1),s(4),s(4,!1)]);return{quick:c,smooth:l,over:u}}mendPipe(e,t,n,r){let i=this.device.createShaderModule({code:`@group(1) @binding(0) var kept: texture_depth_multisampled_2d;
      struct F { @location(0) none: vec4f, @builtin(frag_depth) depth: f32 }   // Safari refuses a shader that leaves the colour out, though none is written
      @fragment fn fs(@builtin(position) p: vec4f, @builtin(sample_index) s: u32) -> F { return F(vec4f(0.0), textureLoad(kept, vec2u(p.xy), s)); }`});return this.device.createRenderPipelineAsync({layout:this.device.createPipelineLayout({bindGroupLayouts:[t,this.mendLayout]}),vertex:{module:e,entryPoint:n},fragment:{module:i,entryPoint:`fs`,targets:[{format:this.fmt,writeMask:0}]},primitive:{cullMode:r?`back`:`none`},multisample:{count:4},depthStencil:{format:Z,depthWriteEnabled:!0,depthCompare:`always`}})}mender;mendBind;get mendLayout(){return this.mender??=this.device.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:`depth`,multisampled:!0}}]})}mend(e,t){e.setPipeline(t),e.setBindGroup(1,this.mendBind)}setMoving(...e){this.moving=e,this.fresh=!1,e.length||(this.held?.destroy(),this.held=void 0),e.some(e=>`deep`in e)||(this.spare?.destroy(),this.spare=void 0)}bind(){this.depthBind=this.bindDepth(),this.litBind=this.bindLit(...this.overlay??this.noPlan),this.primBinds=[0,1,2,3,3,3].map(e=>this.device.createBindGroup({layout:this.primL,entries:[{binding:0,resource:{buffer:this.prims[e].buffer}}]}))}addTile(e,t){let n=Math.min(this.device.limits.maxStorageBufferBindingSize,this.device.limits.maxBufferSize);if(this.loaded++,this.full||e.prims.some((e,t)=>this.prims[t].used+e.byteLength>n)){this.full||console.warn(`This GPU is full: what comes now is left out.`),this.full=!0;return}let r=e.clusters,i=this.prims.map((e,t)=>e.used/4/v[t]),a=this.culler.version,o=!1;for(let e=0;e<r.length;e+=12){let n=r[e+1]>>>16;r[e]+=i[n],r[e+3]=t,this.parts[n]++}e.prims.forEach((e,t)=>{o=this.prims[t].add(e)||o}),o=this.clusters.add(r)||o,this.device.queue.writeBuffer(this.buildings,t*16,e.buildings),this.culler.room(this.clusters.buffer,this.parts),(o||a!==this.culler.version)&&this.bind()}byDay(){let e=this.plain.lit,t=this.plain.quick;!this.dayAsked&&t&&(this.dayAsked=!0,Promise.all([4,1].map(e=>Promise.all([0,1,2].map(t=>this.device.createRenderPipelineAsync(this.makeDay(t,e)))))).then(([n,r])=>{this.day={smooth:[...n,...e.slice(3)],quick:[...r,...t.slice(3)]}}).catch(console.error))}async setPlan(e){if(!e){this.lit=this.plain.lit,this.planQuick=void 0,this.quick&&(this.quick.lit=this.plain.quick);let e=this.overlay;this.overlay=void 0,this.bind(),e?.forEach(e=>e.destroy());return}let{device:t}=this,{info:n,grids:r}=e,i=n.w/2,a=GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST,[o,s]=await(this.planPipes??=Promise.all([4,1].map(e=>Promise.all(this.plain.lit.map((n,r)=>t.createRenderPipelineAsync(this.makeLit(r,e))))))),c=t.createTexture({size:[i,n.h,2],format:`r8uint`,usage:a});t.queue.writeTexture({texture:c},r.zones,{bytesPerRow:i,rowsPerImage:n.h},[i,n.h,2]);let l=t.createTexture({size:[r.lw,r.lh],format:`rgba8unorm-srgb`,usage:a,mipLevelCount:r.levels.length}),u=t.createBuffer({size:cs,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),d=this.overlay;this.overlay=[c,l,u],this.shadePlan(n,r.levels,[]),this.bind(),d?.forEach(e=>e.destroy()),this.lit=o,this.planQuick=s,this.quick&&(this.quick.lit=s)}shadePlan(e,t,n){if(!this.overlay)return;let[,r,i]=this.overlay,a=this.device.queue;t.forEach((e,t)=>{let n=r.width>>t;a.writeTexture({texture:r,mipLevel:t},e,{bytesPerRow:n*4},[n,r.height>>t])});let o=new Float32Array(cs/4);o.set([e.x,e.y,e.cell,e.w/2,e.w,e.h,4,+!!n.length]),e.zones.forEach(([,e],t)=>{(!n.length||n.includes(t+1))&&o.set([...[1,3,5].map(t=>(parseInt(e.slice(t,t+2),16)/255)**2),1],8+(t+1)*4)}),a.writeBuffer(i,0,o)}resize(e){let t=Math.min(devicePixelRatio,2)*this.scale,n=Math.max(1,Math.round(e.w*t)),r=Math.max(1,Math.round(e.h*t));(this.canvas.width!==n||this.canvas.height!==r)&&(this.canvas.width=n,this.canvas.height=r),this.rough=!this.smooth&&!!this.quick;let i=e=>e?.width===n&&e.height===r,a=GPUTextureUsage.RENDER_ATTACHMENT;if(this.rough){i(this.depth1)||(this.depth1?.destroy(),this.depth1=this.device.createTexture({size:[n,r],format:Z,usage:a}));return}this.moving.length&&!this.whole&&!i(this.held)&&(this.held?.destroy(),this.held=this.device.createTexture({label:`held`,size:[n,r],format:this.fmt,usage:a|GPUTextureUsage.TEXTURE_BINDING}),this.blit??=this.makeBlit(),this.heldBind=this.device.createBindGroup({layout:this.blit.getBindGroupLayout(0),entries:[{binding:0,resource:this.held.createView()}]}));let o={size:[n,r],sampleCount:4};i(this.msaa)||(this.msaa?.destroy(),this.depth?.destroy(),this.msaa=this.device.createTexture({...o,format:this.fmt,usage:a}),this.depth=this.device.createTexture({...o,format:Z,usage:a|GPUTextureUsage.COPY_SRC|GPUTextureUsage.TEXTURE_BINDING}))}makeBlit(){let e=this.device.createShaderModule({code:`@group(0) @binding(0) var held: texture_2d<f32>;
      @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0); }
      @fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f { return textureLoad(held, vec2u(p.xy), 0); }`});return this.device.createRenderPipeline({layout:`auto`,vertex:{module:e},fragment:{module:e,targets:[{format:this.fmt}]},multisample:{count:4},depthStencil:{format:Z,depthWriteEnabled:!1,depthCompare:`always`}})}sceneData=new Float32Array(112);viewData=new Float32Array(56);writeView(e,t,n,r,i,a,o=1,s=!1){let c=this.viewData,l=new Uint32Array(c.buffer),u=Math.floor(n[0]),d=Math.floor(n[1]),f=e=>this.device.queue.writeBuffer(this.viewBuf,e*256,c);c.set(t,0),c.set([u,d,o,(1+o)/2,n[0]-u,n[1]-d,n[2],+!!s],16),r.forEach((e,t)=>c.set(e,24+t*4)),c[44]=i,c[45]=+!!a,l[46]=this.clusters.used/4/12,this.culler.lists(l,e,s),f(e),s&&(l.set(this.culler.frontLists,48),f(os))}setup(e){let t=this.canvas.height,n=e.eye,r=this.sceneData,i=new Uint32Array(r.buffer),o=this.weather.mood,s=function(e,t){let n=e[2],r=V((n+.04)/.22,0,1),i=1-V((n+.1)/.2,0,1),o=Math.exp(-((n-.04)**2)/.02),s=n>-.03,c=so(co(oo(oo([.052,.054,.088],[.72,.82,.92],r),[.95,.5,.28],o*.75*(1-t.dull*.7)),t.dull*.82),k(1,t.veilLight*.85,t.dull));return{key:s?e:a([.4,-.35,.85]),night:i,day:r,low:c,sun:s?so(oo([1.25,.5,.2],[1.62,1.47,1.24],V(n/.35,0,1)),V((n+.03)/.1,0,1)*t.sun):[.06,.072,.11],top:so(co(oo([.016,.026,.062],[.2,.4,.75],r),t.dull*.78),k(1,t.veilLight*.82,t.dull)),ground:so(co(oo([.02,.022,.03],[.4,.37,.32],r),t.dull*.6),k(1,t.veilLight*.8,t.dull)),warm:oo(c,[1.05,.86,.64],r*(1-t.dull)*.45+o*(1-t.dull*.7)*.65)}}(this.sun,o);this.writeView(0,e.vp,n,e.planes,t/(2*Math.tan(e.fov/2)),!1,this.whole?V(e.h/t,.5,1):1,this.culler.hide),this.cascades.update(e,s.key,this.loaded).forEach(({vp:e,r:t,texel:i},a)=>{r.set(e,a*16),r[48+a]=t,this.writeView(1+a,e,n,l(e),1/i,!0)}),this.pending=this.cascades.waiting,this.night=s.night,r.set([...s.key,0,...s.sun,0,...s.top,0,...s.low,0,...s.ground,0],52);let c=Math.tan(e.fov/2),u=c*e.w/e.h;r.set([...e.right.map(e=>e*u),0,...e.up.map(e=>e*c),0,...e.fwd,0],72),r.set([this.m.x0,this.m.y0,this.m.cell,0,this.canvas.width,t],84),i[90]=this.mode,i[91]=this.selected,r[92]=s.night,r[93]=n[2],i[94]=this.selectedEnd,i[95]=this.away,r.set([...s.low,o.haze,...s.warm,1/o.hazeTall,...s.top,.35*(1-o.dull*.6),o.rain,this.weather.wet,o.cover,this.weather.time],96),this.device.queue.writeBuffer(this.sceneBuf,0,r)}drawAll(e,t,n,r){let{args:i}=this.culler;e.setBindGroup(0,n,[r*256]),e.setIndexBuffer(this.quads,`uint16`),t.forEach((t,n)=>{if(!t)return;e.setPipeline(t),e.setBindGroup(1,this.primBinds[n]);let a=(r*6+n)*5*4;n?e.drawIndirect(i,a):e.drawIndexedIndirect(i,a)})}render(e){this.resize(e),this.setup(e);let t=this.indoors?.(e);if(this.inside=!!t,t)return this.within(e,t);let n=!this.proven&&this.culler.hide&&this.clusters.used>0;n&&this.device.pushErrorScope(`validation`);let r=this.device.createCommandEncoder(),i=this.ts,a=!!i&&!i.busy;this.clouds.update(r,this.weather,this.sun),this.pending=this.pending||this.clouds.busy;let o=this.cascades.stale;this.culler.hide&&this.culler.before(r,this.canvas.width,this.canvas.height,e=>this.drawAll(e,this.front,this.depthBind,os)),this.culler.run(r,[0,...o.map(e=>e+1)],this.clusters.used/4/12,a?{querySet:i.set,beginningOfPassWriteIndex:0}:void 0);for(let e of o){let t=this.shadowViews[e],n=r.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:t,depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});this.drawAll(n,this.shadow,this.depthBind,1+e),n.end()}let s=this.rough,c=!s&&this.moving.length>0&&!this.whole,l=s?0:V((230-e.eye[2])/70,0,1),u=l>0,d=c?this.held.createView():this.ctx.getCurrentTexture().createView(),f={loadOp:`clear`,clearValue:[0,0,0,1]},p=r.beginRenderPass({colorAttachments:[s?{...f,view:d,storeOp:`store`}:{...f,view:this.msaa.createView(),resolveTarget:d,storeOp:`discard`}],depthStencilAttachment:{view:(s?this.depth1:this.depth).createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:c||u?`store`:`discard`},...a&&!c?{timestampWrites:{querySet:i.set,endOfPassWriteIndex:1}}:{}}),m=(this.night===0&&this.lit===this.plain.lit?this.day?.[s?`quick`:`smooth`]:void 0)??(s?this.quick.lit:this.lit),h=s?this.quick.back:this.back,g=s?`quick`:`smooth`;this.drawAll(p,m,this.litBind,0),p.setPipeline(h[0]),p.draw(12),p.setPipeline(h[1]),p.draw(3),this.clouds.draw(p,g);for(let t of this.scenery)t.prepare(e,this.night),t.draw(p,g);if(!c)for(let t of this.moving)t.prepare(e,this.night),t.draw(p,g);p.end(),u&&this.ao.apply(r,this.depth,d,e.fov,e.w/e.h,e.near,l),this.mirrors&&(this.mirrors.update(r),this.mirrors.draw(r,d,this.canvas.width,this.canvas.height)),this.fresh=c,c&&this.over(r,e,a),this.send(r,a,!0),n&&(this.proven=this.pending=!0,this.device.popErrorScope().then(e=>{e&&(console.warn(`Hidden buildings are drawn too:`,e.message),this.culler.hide=!1)}).catch(()=>{}))}renderMirror(e,t,n,r,i,a,o){if(!this.quick)return;this.writeView(as,t,n,l(t),o/(2*Math.tan(r/2)),!1,.55),this.culler.run(e,[as],this.clusters.used/4/12);let s=e.beginRenderPass({colorAttachments:[{view:i,loadOp:`clear`,storeOp:`store`,clearValue:[0,0,0,1]}],depthStencilAttachment:{view:a,depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`discard`}}),c=this.night===0&&this.lit===this.plain.lit?this.day?.quick:void 0;this.drawAll(s,c??this.quick.lit,this.litBind,as),s.setPipeline(this.quick.back[0]),s.draw(12),s.setPipeline(this.quick.back[1]),s.draw(3),s.end()}within(e,t){t.prepare(e,this.night);let n=this.device.createCommandEncoder(),r=this.rough,i=this.ctx.getCurrentTexture().createView(),a={loadOp:`clear`,clearValue:this.night>.5||t.dark?[.04,.045,.055,1]:[.55,.7,.86,1]},o=n.beginRenderPass({colorAttachments:[r?{...a,view:i,storeOp:`store`}:{...a,view:this.msaa.createView(),resolveTarget:i,storeOp:`discard`}],depthStencilAttachment:{view:(r?this.depth1:this.depth).createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`discard`}});t.draw(o,r?`quick`:`smooth`),o.end(),this.fresh=!1,this.send(n,!1,!1)}animate(e){if(!this.fresh||this.indoors?.(e))return this.render(e);let t=this.device.createCommandEncoder(),n=!!this.ts&&!this.ts.busy;this.over(t,e,n,!0),this.send(t,n,!1)}over(e,t,n,r=!1){for(let e of this.moving)e.prepare(t,this.night);if(r||(this.copied=!1),!this.copied&&this.moving.some(e=>e.deep)){let{width:t,height:n}=this.depth;(this.spare?.width!==t||this.spare.height!==n)&&(this.spare?.destroy(),this.spare=this.device.createTexture({label:`spare depth`,size:[t,n],sampleCount:4,format:Z,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT}),this.mendBind=this.device.createBindGroup({layout:this.mendLayout,entries:[{binding:0,resource:this.spare.createView()}]})),e.copyTextureToTexture({texture:this.depth},{texture:this.spare},[t,n]),this.copied=!0}let i=e.beginRenderPass({colorAttachments:[{view:this.msaa.createView(),resolveTarget:this.ctx.getCurrentTexture().createView(),loadOp:`clear`,clearValue:[0,0,0,1],storeOp:`discard`}],depthStencilAttachment:{view:this.depth.createView(),depthLoadOp:`load`,depthStoreOp:`store`},...n?{timestampWrites:{querySet:this.ts.set,...r?{beginningOfPassWriteIndex:0}:{},endOfPassWriteIndex:1}}:{}});i.setPipeline(this.blit),i.setBindGroup(0,this.heldBind),i.draw(3);for(let e of this.moving)e.draw(i,`over`);for(let e of this.moving)e.after?.(i);i.end()}send(e,t,n){let r=this.ts;t&&(e.resolveQuerySet(r.set,0,2,r.resolve,0),e.copyBufferToBuffer(r.resolve,0,r.read,0,16));let i=n&&!this.statBusy;i&&e.copyBufferToBuffer(this.culler.args,0,this.statRead,0,120);let a=performance.now(),o=this.inflight===0;this.device.queue.submit([e.finish()]),this.inflight++,this.device.queue.onSubmittedWorkDone().catch(()=>{}).then(()=>{this.inflight--,this.took=performance.now()-a,!r&&o&&(this.stats.gpuMs=performance.now()-a)}),this.stats.scale=this.scale,t&&(r.busy=!0,r.read.mapAsync(GPUMapMode.READ).then(()=>{let e=new BigUint64Array(r.read.getMappedRange()),t=Number(e[1]-e[0])/1e6;r.read.unmap(),r.busy=!1,t>0&&t<1e3&&(this.stats.gpuMs=t),this.onStats?.()}).catch(()=>{})),i&&(this.statBusy=!0,this.statRead.mapAsync(GPUMapMode.READ).then(()=>{let e=new Uint32Array(this.statRead.getMappedRange()),t=0,n=0;for(let r=0;r<6;r++)t+=e[r*5+1],n+=e[r*5+1]*ss[r]/3;this.statRead.unmap(),this.statBusy=!1,this.stats.clusters=t,this.stats.tris=n}).catch(()=>{}))}picking=Promise.resolve(ls);pick(e,t,n){return this.picking=this.picking.catch(()=>ls).then(async()=>{let r=e.ray(t,n),u=a(i(r,e.up)),d=i(u,r),f=o(c(e.fov/e.h*.5,1,.5),s(u,d,r)),p=[...e.eye],m=e.h/(2*Math.tan(e.fov/2))*Math.min(devicePixelRatio,2),h=await(this.pickPipes??=this.makePick());this.writeView(is,f,p,l(f),m,!1);let g=this.device.createCommandEncoder();this.culler.run(g,[is],this.clusters.used/4/12);let _=g.beginRenderPass({colorAttachments:[{view:this.pickTex.createView(),loadOp:`clear`,storeOp:`store`,clearValue:[ls,0,0,0]}],depthStencilAttachment:{view:this.pickDepth.createView(),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`discard`}});this.drawAll(_,h,this.depthBind,is),_.end(),g.copyTextureToBuffer({texture:this.pickTex},{buffer:this.pickRead,bytesPerRow:256},[1,1]),this.device.queue.submit([g.finish()]),await this.pickRead.mapAsync(GPUMapMode.READ,0,4);let v=new Uint32Array(this.pickRead.getMappedRange(0,4))[0];return this.pickRead.unmap(),v})}},ds=5500,ec=11e3,tc=di+`
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> scene: Scene;
@group(0) @binding(2) var shadowMap: texture_depth_2d_array;
@group(0) @binding(3) var shadowSamp: sampler_comparison;
struct RainU {
  cam: vec4f,    // xyz world eye (relative to 30000), w = time
  vel: vec4f,    // xyz camera velocity, w = rain amount
  fall: vec4f,   // xyz rain velocity (Z-up), w = nearCount
  boxNear: vec4f,// xyz near wrap box, w = exposure near
  boxFar: vec4f, // xyz far wrap box, w = exposure far
  dry: vec4f,    // xyz dry cab half-extents (0 when open), w = active
}
@group(0) @binding(4) var<uniform> ru: RainU;
@group(0) @binding(5) var<storage, read> seeds: array<vec4f>;
`+cn+`

const QUAD = array<vec2f, 6>(vec2f(-0.5, 0.0), vec2f(0.5, 0.0), vec2f(0.5, 1.0), vec2f(-0.5, 0.0), vec2f(0.5, 1.0), vec2f(-0.5, 1.0));
fn hs(x: f32) -> f32 { return fract(sin(x * 127.1) * 43758.5453); }
fn gnoise(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let h = vec4f(hs(dot(i, vec2f(1.0, 57.0))), hs(dot(i + vec2f(1.0, 0.0), vec2f(1.0, 57.0))), hs(dot(i + vec2f(0.0, 1.0), vec2f(1.0, 57.0))), hs(dot(i + vec2f(1.0, 1.0), vec2f(1.0, 57.0))));
  return mix(mix(h.x, h.y, u.x), mix(h.z, h.w, u.x), u.y);
}

struct O { @builtin(position) pos: vec4f, @location(0) q: vec2f, @location(1) a: f32, @location(2) ray: vec3f }

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O {
  var o: O;
  if (ru.vel.w <= 0.004) { o.pos = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let isNear = f32(ii) < ru.fall.w;
  let box = select(ru.boxFar.xyz, ru.boxNear.xyz, isNear);
  let expo = select(ru.boxFar.w, ru.boxNear.w, isNear);
  let wide = select(0.022, 0.0055, isNear);
  let sd = seeds[ii];
  var v = ru.fall.xyz * (0.85 + 0.3 * sd.w);
  v.x += (hs(sd.x * 91.0) - 0.5) * 1.4;
  v.y += (hs(sd.y * 77.0) - 0.5) * 1.4;
  // World-space wrap around camera (Z-up)
  let raw = sd.xyz * box + v * ru.cam.w - ru.cam.xyz;
  let p = raw - floor((raw + box * 0.5) / box) * box;
  let dist = length(p);
  // Sweeping gust curtains of heavier rain
  let g = (p.xy + ru.cam.xy) * 0.011 + ru.cam.w * vec2f(0.21, 0.13);
  let gust = gnoise(g);
  let keep = step(sd.w, ru.vel.w * (0.45 + 1.35 * smoothstep(0.32, 0.68, gust)));
  let rel = (v - ru.vel.xyz) * expo;
  let rlen = length(rel);
  let side = normalize(cross(rel, p) + vec3f(1e-5, 0.0, 0.0));
  let wpx = max(wide, dist * 0.0009);
  var a = keep * smoothstep(1.2, 2.8, dist)
    * smoothstep(0.5, 0.36, max(abs(p.x / box.x), abs(p.y / box.y)))
    * (wide / wpx) * min(1.0, 0.55 / max(rlen, 0.3) + 0.35);
  // Dry box around cockpit camera when driving
  if (ru.dry.w > 0.5 && all(abs(p) < ru.dry.xyz)) { a = 0.0; }
  // Fade rain out at high bird's-eye altitude
  a *= 1.0 - smoothstep(260.0, 700.0, scene.eyeZ);
  if (a <= 0.003) { o.pos = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let k = QUAD[vi % 6u];
  let q = p + rel * (k.y - 0.5) + side * (k.x * wpx);
  o.pos = view.vp * vec4f(q, 1.0);
  o.q = vec2f(k.x * 2.0, k.y);
  o.a = a;
  o.ray = q;
  return o;
}

@fragment fn fs(v: O) -> @location(0) vec4f {
  let a = v.a * (1.0 - v.q.x * v.q.x) * smoothstep(0.0, 0.25, v.q.y) * smoothstep(1.0, 0.6, v.q.y) * 0.36;
  if (a <= 0.003) { discard; }
  let c = tone(hazeColor(normalize(v.ray)) * 1.15 + scene.sunCol.rgb * 0.15 + vec3f(0.18, 0.20, 0.24) * scene.night);
  return vec4f(c * a, a);
}
`,nc=class{device;pipes;bind;uBuf;weather;prevEye=[NaN,NaN,NaN];vel=[0,0,0];lastT=0;drawCount=0;sheltered=!1;constructor(e,t,n){this.device=e.device,this.weather=t;let r=GPUBufferUsage;this.uBuf=e.device.createBuffer({size:96,usage:r.UNIFORM|r.COPY_DST});let i=new Float32Array(ec*4),a=1337,o=()=>(a=a*1664525+0x3c6ef35f>>>0)/4294967296;for(let e=0;e<i.length;e++)i[e]=o();let s=e.device.createBuffer({size:i.byteLength,usage:r.STORAGE|r.COPY_DST});e.device.queue.writeBuffer(s,0,i);let c=e.layerLayout([{type:`uniform`},{type:`read-only-storage`}],GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT);this.bind=e.layerBind(c,[this.uBuf,s]);let l=e.device.createShaderModule({code:tc});e.layerPipes(l,c,[`vs`],!1,0).then(e=>{this.pipes=e,n()})}prepare(e){let t=this.weather.mood;if(t.rain<=.004||e.eye[2]>700){this.drawCount=0;return}let n=this.weather.time,r=n-this.lastT;this.lastT=n;let i=e.eye;if(Number.isFinite(this.prevEye[0])&&r>1e-4){let e=i[0]-this.prevEye[0],t=i[1]-this.prevEye[1],n=i[2]-this.prevEye[2];if(e*e+t*t+n*n>400)this.vel=[0,0,0];else{let i=1-Math.exp(-r*10),a=V(e/r,-40,40),o=V(t/r,-40,40),s=V(n/r,-40,40);this.vel=[this.vel[0]+(a-this.vel[0])*i,this.vel[1]+(o-this.vel[1])*i,this.vel[2]+(s-this.vel[2])*i]}}this.prevEye=[i[0],i[1],i[2]];let a=6.5+4.5*t.rain,o=new Float32Array([i[0]-3e4,i[1]-3e4,i[2],n,this.vel[0],this.vel[1],this.vel[2],t.rain,-1.6*t.wind,+t.wind,-a,ds,24,24,14,.036,84,84,30,.07,1.6,2.2,1.6,+!!this.sheltered]);this.device.queue.writeBuffer(this.uBuf,0,o),this.drawCount=ec}draw(e,t){this.pipes&&this.drawCount!==0&&(e.setPipeline(this.pipes[t][0]),e.setBindGroup(0,this.bind),e.draw(6,this.drawCount))}},rc=.24,ic=16,ac=40,oc=Math.ceil(1080/ic),sc=e=>Math.min(67,Math.max(0,Math.floor((e+ac)/ic))),cc=class{tiles=new Map;ground;constructor(e){this.ground=e}add(e,t,n){let r=this.key(e,t),i=this.tiles.get(r);i?i.push({x:e,y:t,r:n}):this.tiles.set(r,[{x:e,y:t,r:n}])}key(e,t){return Math.floor(e/1e3)*1e3+Math.floor(t/1e3)}near(e,t,n){let r=e-Math.floor(e/1e3)*1e3,i=t-Math.floor(t/1e3)*1e3;for(let a=r<ac?-1:0;a<=+(r>960);a++)for(let r=i<ac?-1:0;r<=+(i>960);r++)for(let i of this.tiles.get(this.key(e+a*1e3,t+r*1e3))??[])n(i.x,i.y,i.r)}each(e,t,n){this.near(e,t,(r,i,a)=>{let o=e-r,s=t-i,c=sc(s)*oc+sc(o),l=a.tops;for(let e=a.topAt[c];e<a.topAt[c+1];e++){let t=a.topIds[e]*9,r=l[t],i=l[t+1],c=l[t+3]-r,u=l[t+4]-i,d=l[t+6]-r,f=l[t+7]-i,p=c*f-u*d,m=((o-r)*f-(s-i)*d)/p,h=(c*(s-i)-u*(o-r))/p,g=.06/Math.abs(p);m<-g*Math.hypot(d,f)||h<-g*Math.hypot(c,u)||m+h>1+g*Math.hypot(d-c,f-u)||n(l[t+2]+m*(l[t+5]-l[t+2])+h*(l[t+8]-l[t+2]),a.lid[a.topIds[e]]===1)}})}at(e,t,n,r=.6){let i=this.ground(e,t)+rc,a=-1/0,o=-1/0,s=!1;return this.each(e,t,(e,t)=>{t?s=!0:e<=n+r&&e>a&&(a=e),!t&&e<i-.04&&e>o&&(o=e)}),i<=n+r&&i>=a&&(o===-1/0||s)?{z:i,deck:!1}:a>-1/0?{z:a,deck:!0}:o>-1/0?{z:o,deck:!0}:{z:i,deck:!1}}over(e,t,n,r=.6){let i=1/0;return this.each(e,t,e=>{e>n+r&&e<i&&(i=e)}),i}sides(e,t,n,r,i=.7,a=1.9){let o=[],s=new Set;for(let c=e-r;;c=Math.min(c+ic,e+r)){for(let l=t-r;this.near(c,l,(u,d,f)=>{let p=sc(l-d)*oc+sc(c-u),m=`${u},${d},${f.sides.length},${f.tops.length},${p}`;if(!s.has(m)){s.add(m);for(let s=f.sideAt[p];s<f.sideAt[p+1];s++){let c=f.sideIds[s]*6,l=f.sides;if(l[c+5]<n+i||l[c+4]>n+a)continue;let p=l[c]+u,m=l[c+1]+d,h=l[c+2]+u,g=l[c+3]+d,_=h-p,v=g-m,y=Math.min(1,Math.max(0,((e-p)*_+(t-m)*v)/(_*_+v*v)));Math.hypot(e-p-_*y,t-m-v*y)<=r&&o.push([p,m,h,g,l[c+4],l[c+5]])}}}),!(l>=t+r);l=Math.min(l+ic,t+r));if(c>=e+r)break}return o}hit(e,t,n=6e3){let r=Math.hypot(t[0],t[1]),i=8/Math.max(r,.05),a=n,o=0,s=!1;for(let r=0;r<a+i&&r<=n;r+=i){let n=e[0]+t[0]*r,c=e[1]+t[1]*r;e[2]+t[2]*(r-i)<250&&this.near(n,c,(r,i,o)=>{let l=sc(c-i)*oc+sc(n-r),u=o.tops;for(let n=o.topAt[l];n<o.topAt[l+1];n++){let c=o.topIds[n]*9,l=[u[c]+r-e[0],u[c+1]+i-e[1],u[c+2]-e[2]],d=[u[c+3]-u[c],u[c+4]-u[c+1],u[c+5]-u[c+2]],f=[u[c+6]-u[c],u[c+7]-u[c+1],u[c+8]-u[c+2]],p=[d[1]*f[2]-d[2]*f[1],d[2]*f[0]-d[0]*f[2],d[0]*f[1]-d[1]*f[0]],m=p[0]*t[0]+p[1]*t[1]+p[2]*t[2];if(Math.abs(m)<1e-9)continue;let h=(p[0]*l[0]+p[1]*l[1]+p[2]*l[2])/m;if(h<.1||h>=a)continue;let g=t[0]*h-l[0],_=t[1]*h-l[1],v=d[0]*f[1]-d[1]*f[0],y=(g*f[1]-_*f[0])/v,b=(d[0]*_-d[1]*g)/v;y<0||b<0||y+b>1||(a=h,s=!0)}});let l=n=>{let r=e[0]+t[0]*n,i=e[1]+t[1]*n,a=this.ground(r,i)+rc;return e[2]+t[2]*n<a&&!this.at(r,i,a).deck};if(r>0&&l(r)){let e=o,t=r;for(let n=0;n<24;n++){let n=(e+t)/2;l(n)?t=n:e=n}t<a&&(a=t,s=!0);break}o=r}return s?[e[0]+t[0]*a,e[1]+t[1]*a,e[2]+t[2]*a]:null}},lc=class{m;h;constructor(e,t){this.m=e,this.h=new Uint16Array(t.slice().buffer)}at(e,t){let{x0:n,y0:r,cell:i,gw:a,gh:o}=this.m,s=V((e-n)/i,0,a-1.001),c=V((t-r)/i,0,o-1.001),l=Math.floor(s),u=Math.floor(c),d=s-l,f=c-u,p=u*a+l,m=this.h[p],h=this.h[p+1],g=this.h[p+a],_=this.h[p+a+1];return(d>=f?m+d*(h-m)+f*(_-h):m+f*(g-m)+d*(_-g))/100-60}},uc=e=>e.replace(/[&<>"]/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`})[e]),dc={avenue:`ave`,street:`st`,road:`rd`,drive:`dr`,crescent:`cres`,central:`ctrl`,north:`nth`,south:`sth`,bukit:`bt`,jalan:`jln`,lorong:`lor`,upper:`upp`,block:`blk`,close:`cl`,place:`pl`},el=/^[\x00-\x7f]*$/,tl=/[^\p{L}\p{N}]+/u,nl=/[^a-z0-9]+/,rl=e=>{let t=e.toLowerCase();return(el.test(t)?t.replace(/['’.]/g,``).split(nl):t.normalize(`NFD`).replace(/[\u0300-\u036f'’.]/g,``).split(tl)).filter(Boolean).map(e=>dc[e]??e).join(` `)};function il(e,t,n,r=8){let i=rl(n);if(!i)return[];let a=i.split(` `).map(e=>` `+e),o=[];return t.forEach((t,n)=>{if(!a.every(e=>t.includes(e)))return;let r=e[n],s=rl(r[0]);o.push([(s===i?20:s.startsWith(i)?8:0)+r[5]-s.length*.02+(r[4]===`hdb`&&t.includes(` ${i} `)?4:0),r])}),o.sort((e,t)=>t[0]-e[0]).slice(0,r).map(e=>e[1])}function al({r:e,cam:t,plan:n,phone:r,say:i,invalidate:a,shut:o}){let s=e=>document.getElementById(e),c=!1,l=`linear-gradient(90deg,#2b3a67,#2f6f8f,#3fa38a,#a9c25a,#f0b44c,#e4572e)`,u=s(`legend`),d=u.lastElementChild,f=()=>{u.hidden=e.mode===0&&!c,d.innerHTML=``,u.hidden&&o();let t=(e,t,n=``)=>`<div class="bar" style="background:${l}"></div><div class="ends"><span>${e}</span><span>${t}</span></div>${n}`;e.mode===1&&(d.innerHTML=t(`Low`,`280 m`)),e.mode===2&&(d.innerHTML=t(`1960`,`2026`,`<div class="key" style="margin-top:6px"><i style="background:#aaa"></i>Not known (most private buildings)</div>`)),e.mode===3&&(d.innerHTML=b.map((e,t)=>m(e,p[t])).join(``)),c&&(d.innerHTML+=`<div class="zones"><div class="head"><b>Master Plan land use</b><button class="all">Show all</button></div><p>Choose land uses to highlight</p>${n.info.zones.map(([e,t])=>v(e,t,[e])).join(``)}</div>`),y(),D()},p=[`#2f7f79`,`#3b6fb6`,`#7fb069`,`#e0a83a`,`#b8b2a9`],m=(e,t)=>`<div class="key"><i style="background:${t}"></i>${uc(e)}</div>`,h=new Set,g=!1,_=!1,v=(e,t,n)=>`<button class="key" data-zones="${uc(n.join(`|`))}" aria-pressed="${n.every(e=>h.has(e))}"><i style="background:${t}"></i><span>${uc(e)}</span></button>`,y=()=>{document.body.classList.toggle(`picking`,h.size>0),d.querySelectorAll(`[data-zones]`).forEach(e=>e.setAttribute(`aria-pressed`,String(h.has(e.dataset.zones))))};async function x(){if(_=!0,!g){g=!0;try{for(;_;){_=!1;let t=n.info.zones.flatMap(([e],t)=>h.has(e)?[t+1]:[]),r=await n.levels(t);c&&!_&&(e.shadePlan(n.info,r,t),a())}}catch(e){console.error(e),i(`The highlight could not be drawn. Try again.`)}finally{g=!1}}}let S=e=>{let t=e.target.closest(`[data-zones], .all`),n=t?.dataset.zones?.split(`|`);if(t){if(!n)h.clear();else{let e=n.every(e=>h.has(e));for(let t of n)e?h.delete(t):h.add(t)}y(),D(),x()}};u.addEventListener(`click`,S),s(`strip`).addEventListener(`click`,S);let C=s(`strip`),w=C.firstElementChild,T=0,E=``;async function D(){let i=++T;if(C.hidden=u.hidden,C.hidden||!matchMedia(r).matches)return;let a=``;if(c){let e=[];for(let n=0;n<12;n++)for(let r=0;r<24;r++){let i=t.hit((n+.5)/12*t.w,(r+.5)/24*t.h);i&&e.push(i)}let r=await n.tally(e).catch(()=>[]);if(i!==T)return;let o=r.filter(([e,t])=>t!==`#ffffff`&&!h.has(e));a=(h.size?`<button class="all">Show all</button>`:``)+n.info.zones.filter(([e])=>h.has(e)).map(([e,t])=>v(e,t,[e])).join(``)+O(o).map(([e,t,n])=>v(e,t,n)).join(``)||`No zones here`}else if(e.mode===3)a=b.map((e,t)=>m(e,p[t])).join(``);else{let[t,n]=e.mode===1?[`Low`,`280 m`]:[`1960`,`2026`];a=`<span>${t}</span><div class="bar" style="background:${l}"></div><span>${n}</span>`}a!==E&&(w.innerHTML=E=a,w.scrollLeft=0)}let O=e=>{let t=new Map;for(let[n,r]of e)t.set(r,[...t.get(r)??[],n]);return[...t].map(([e,t])=>[t.map((e,t)=>t?e[0].toLowerCase()+e.slice(1):e).join(`, `),e,t])};return{get planned(){return c},show:f,strip:D,toggle:async()=>{try{if(c)c=!1,_=!0,h.clear(),await e.setPlan(null);else{i(`Loading the Master Plan…`,0);let t=await n.load();await e.setPlan({info:n.info,grids:t}),c=!0,i(``,0)}}catch(e){console.error(e),i(`The Master Plan could not be loaded. Check your connection and try again.`)}f(),a()}}}var ol=[.5,.6,.7,.8,.9,1],sl=class{scale=1;sharp;beat=1e3/60;gaps=[];late=0;calm=0;since=0;patience=90;missed=0;easy=0;trust=90;constructor(e){this.sharp=e}tick(e){e<4||e>100||(this.gaps.push(e),this.gaps.length===24&&(this.beat=Math.min(1e3/60,this.gaps.sort((e,t)=>e-t)[6]),this.gaps=[]))}begin(){!this.sharp&&this.scale===1&&this.easy>=this.trust&&(this.sharp=!0,this.easy=this.missed=0)}frame(e,t){if(e>250){this.late=this.calm=this.missed=0;return}let n=t>e*.8,r=n&&e>21;if(this.sharp){if(this.missed=Math.max(0,this.missed+(n&&e>this.beat*1.5?1:-.04)),this.missed<3)return;this.sharp=!1,this.missed=this.easy=this.late=this.calm=0,this.trust=Math.min(3e3,this.trust*2);return}this.easy=t<this.beat*.45?this.easy+1:Math.max(0,this.easy-2),this.late=Math.max(0,this.late+(r?1:-.04)),this.calm=r?0:this.calm+1;let i=ol.indexOf(this.scale);this.late>=3&&i>0?(this.patience=this.since<120?Math.min(1200,this.patience*2):90,this.scale=ol[i-(e>33&&i>1?2:1)],this.late=this.calm=this.since=0):this.calm>this.patience&&i<ol.length-1?(this.scale=ol[i+1],this.calm=this.since=0):this.since++}},cl=2e3,ll=52e3,ul=31e3,dl=class{c;g;img=new Image;constructor(e,t,n,r){this.c=e,this.g=e.getContext(`2d`),this.img.onload=r,this.img.src=t;let i=(t,r)=>{let i=e.getBoundingClientRect();n(cl+(t.clientX-i.left)/i.width*ll,51e3-(t.clientY-i.top)/i.height*ul,r)};e.onpointerdown=t=>{e.setPointerCapture(t.pointerId),i(t,!1)},e.onpointermove=e=>{e.buttons&&Math.hypot(e.movementX,e.movementY)>0&&i(e,!0)}}draw(e,t){let n=this.c,r=n.clientWidth,i=n.clientHeight,a=Math.min(devicePixelRatio,2);if(!r)return;(n.width!==Math.round(r*a)||n.height!==Math.round(i*a))&&(n.width=Math.round(r*a),n.height=Math.round(i*a));let o=this.g;o.setTransform(a,0,0,a,0,0),o.clearRect(0,0,r,i),this.img.complete&&this.img.naturalWidth&&(o.drawImage(this.img,0,0,r,i),t&&(o.fillStyle=`#0a1f1ab0`,o.fillRect(0,0,r,i)));let s=e=>(e-cl)/ll*r,c=e=>(51e3-e)/ul*i,l=s(e.cur.x),u=c(e.cur.y),d=s(e.eye[0]),f=c(e.eye[1]),p=Math.max(16,e.cur.dist/ll*r*1.4),m=e.cur.yaw-Math.PI/2;o.beginPath(),o.moveTo(d,f),o.arc(d,f,p,m-.42,m+.42),o.closePath(),o.fillStyle=t?`#3fbf8f66`:`#00684a59`,o.fill(),o.beginPath(),o.arc(l,u,4.5,0,7),o.fillStyle=`#d42e12`,o.fill(),o.lineWidth=2,o.strokeStyle=`#fff`,o.stroke()}};function eu(e,t){let n=.0066943799901413165,r=Math.PI/180,i=e*r,a=(1+22/60)*r,o=(t-(103+50/60))*r,s=e=>6378137*((1-n/4-3*n**2/64-5*n**3/256)*e-(3*n/8+3*n**2/32+45*n**3/1024)*Math.sin(2*e)+(15*n**2/256+45*n**3/1024)*Math.sin(4*e)-35*n**3/3072*Math.sin(6*e)),c=Math.sin(i),l=Math.cos(i),u=Math.tan(i)**2,d=6378137/Math.sqrt(1-n*c*c),f=n/.9933056200098587*l*l,p=o*l;return[28001.642+d*(p+(1-u+f)*p**3/6+(5-18*u+u*u)*p**5/120),38744.572+s(i)-s(a)+d*Math.tan(i)*(p*p/2+(5-u+9*f+4*f*f)*p**4/24)]}var tu=.6,nu=140,ru=.6,iu=1,au=1.9,ou=8,su=14,cu=class{feet=NaN;space=null;wish=[0,0];run=!1;pace=[0,0];near=[];segs=[];level=NaN;at=[NaN,NaN,0];cam;tiles;ground;surfaces;target=null;next=[];constructor(e,t,n,r=null){this.cam=e,this.tiles=t,this.ground=n,this.surfaces=r}gather(e,t){let n=this.tiles();if(n.length===this.at[2]&&Math.hypot(e-this.at[0],t-this.at[1])<nu/3)return this.sift(e,t);this.at=[e,t,n.length],this.near=[],this.level=NaN;let r=this.ground(e,t);n.forEach(n=>{if(Math.abs(n.x+500-e)>1100||Math.abs(n.y+500-t)>1100)return;let i=n.walls,a=n.x-512,o=n.y-512;for(let s=0;s<i.length;s+=4){let c=i[s],l=i[s+1],u=(c&65535)/32+a,d=(c>>>16)/32+o,f=(l&65535)/32+a,p=(l>>>16)/32+o;if(Math.min(u,f)>e+nu||Math.max(u,f)<e-nu||Math.min(d,p)>t+nu||Math.max(d,p)<t-nu)continue;let m=i[s+2],h=(m&65535)/100-60,g=(m>>>16)/100-60;this.near.push([u,d,f,p,n.key*1e6+i[s+3],h,g,Math.max(r-15,this.ground((u+f)/2,(d+p)/2))])}}),this.sift(e,t)}sift(e,t){let n=this.ground(e,t),r=Number.isNaN(this.feet)?0:Math.max(0,this.feet-n-.3);Math.abs(r-this.level)<.25||(this.level=r,this.segs=this.near.filter(([,,,,,e,t,n])=>{let i=r>1.5?this.feet:n+r;return e<=i+2.2&&t>=i+.9}))}inside(e,t){let n=new Set;for(let[r,i,a,o,s]of this.segs)i>t!=o>t&&e<r+(t-i)/(o-i)*(a-r)&&(n.delete(s)||n.add(s));return n.size>0}open(e,t){this.gather(e,t);for(let n=0;n<nu;n+=2)for(let r=0,i=Math.max(1,Math.ceil(n*1.5));r<i;r++){let a=r/i*2*Math.PI,o=e+Math.cos(a)*n,s=t+Math.sin(a)*n;if(!this.inside(o,s)&&this.push(o,s,tu)[2]===0)return[o,s]}return[e,t]}settle(){let e=this.cam.goal;this.space?.owns(e.x,e.y,this.feet)||(this.land(e.x,e.y,this.feet),this.surfaces?.at(e.x,e.y,this.feet).deck||(this.gather(e.x,e.y),this.inside(e.x,e.y)&&([e.x,e.y]=this.open(e.x,e.y))))}push(e,t,n){let r=0,i=[...this.surfaces&&this.feet>-99?this.surfaces.sides(e,t,this.feet,n):[],...this.space?.walls(this.feet)??[]];for(let[a,o,s,c]of i.length?[...this.segs,...i]:this.segs){let i=s-a,l=c-o,u=Math.min(1,Math.max(0,((e-a)*i+(t-o)*l)/(i*i+l*l||1))),d=e-a-i*u,f=t-o-l*u,p=Math.hypot(d,f);if(p<n){r++;let i=p>1e-6?(n-p)/p:0;e+=d*i,t+=f*i}}return[e,t,r]}land(e,t,n=NaN){let r=this.space&&!Number.isNaN(n)?this.space.floor(e,t,n):NaN;this.feet=Number.isNaN(r)?Number.isNaN(n)||!this.surfaces?this.ground(e,t):this.surfaces.at(e,t,n,1).z:r}floor(e,t){let n=this.space&&!Number.isNaN(this.feet)?this.space.floor(e,t,this.feet):NaN;if(!Number.isNaN(n))return n;if(!this.surfaces||Number.isNaN(this.feet))return this.ground(e,t);let r=this.surfaces.at(e,t,this.feet,1.5).z;return r<this.feet-1.5?this.feet:r}tread(e,t,n,r){let i=this.space?.tread(e,t,n,r,this.feet);if(i!==void 0)return i;let a=this.surfaces;if(!a)return this.ground(n,r);Number.isNaN(this.feet)&&this.land(e,t);let o=this.feet,s=Math.ceil(Math.hypot(n-e,r-t)/.12),c=a.at(e,t,o).deck;for(let i=1;i<=s;i++){let l=e+(n-e)*i/s,u=t+(r-t)*i/s,d=a.at(l,u,o,ru);if(c&&o-d.z>iu||a.over(l,u,d.z,ru)<d.z+au)return NaN;o=d.z}return o}move(e,t){let n=this.cam.goal,r=n.x,i=n.y,a=Math.max(1,Math.ceil(Math.hypot(e,t)/(tu*.8)));this.gather(n.x,n.y);for(let r=0;r<a;r++){let r=!!this.space?.owns(n.x,n.y,this.feet),i=(e,t)=>!r&&(this.push(e,t,tu*.98)[2]>0||this.crosses(n.x,n.y,e,t)),o=n.x+e/a,s=n.y+t/a;if(!r){[o,s]=this.push(o,s,tu);let e;if([o,s,e]=this.push(o,s,tu*.98),e>1||this.crosses(n.x,n.y,o,s))break}let c=this.tread(n.x,n.y,o,s);for(let e of Number.isNaN(c)?[.5,-.5,1,-1,1.4,-1.4]:[]){let t=o-n.x,r=s-n.y,a=Math.cos(e),l=Math.cos(e)*a,u=Math.sin(e)*a,d=n.x+t*l-r*u,f=n.y+t*u+r*l;if(c=i(d,f)?NaN:this.tread(n.x,n.y,d,f),!Number.isNaN(c)){o=d,s=f;break}}if(Number.isNaN(c))break;n.x=o,n.y=s,this.feet=c,this.sift(o,s)}return Math.hypot(n.x-r,n.y-i)}crosses(e,t,n,r){let i=(e,t,n,r,i,a)=>(n-e)*(a-t)-(r-t)*(i-e);return this.segs.some(([a,o,s,c])=>i(e,t,n,r,a,o)*i(e,t,n,r,s,c)<0&&i(a,o,s,c,e,t)*i(a,o,s,c,n,r)<0)}goTo(e,t){this.next=[],this.head(e,t)}route([e,...t]){e&&(this.next=t,this.head(...e))}head(e,t){let n=Math.hypot(e-this.cam.goal.x,t-this.cam.goal.y);this.target=[e,t,Math.min(this.run?18:9,Math.max(this.run?9:3,n/5))]}stop(){this.target=null,this.next=[]}stroll(e){let[t,n]=this.wish,r=this.pace,i=Math.max(1,Math.hypot(t,n)),a=(this.run?9:3)/i,o=1-Math.exp(-e*(t||n?ou:su));if(!this.cam.walk||this.cam.mount)return r[0]=r[1]=0,!1;if(t||n)this.stop();else if(Math.hypot(r[0],r[1])<.05)return r[0]=r[1]=0,!1;r[0]+=(t*a-r[0])*o,r[1]+=(n*a-r[1])*o;let s=Math.sin(this.cam.goal.yaw),c=Math.cos(this.cam.goal.yaw);return this.move((s*r[0]+c*r[1])*e,(c*r[0]-s*r[1])*e),!0}tick(e){let t=this.space&&this.cam.walk&&!this.cam.mount&&e>0&&!Number.isNaN(this.feet)?this.space.carry(this.cam.goal.x,this.cam.goal.y,this.feet):null,n=!!t&&this.move(t[0]*e,t[1]*e)>0;if(this.stroll(e))return!0;let r=this.target;if(!r)return n;let i=this.cam.goal,a=r[0]-i.x,o=r[1]-i.y,s=Math.hypot(a,o),c=Math.min(s,r[2]*e);if(s<.3){this.target=null;let e=this.next.shift();e&&this.head(...e)}else this.move(a/s*c,o/s*c)<c*.15&&this.stop();return this.target!==null}},lu=`modulepreload`,uu={},du={},ed=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},Q=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);r=function(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}(t.map(t=>{var r;t=function(e){return`/citymapper/`+e}(t,n);let i=(r=t,import.meta.resolve?new URL(import.meta.resolve(r)):new URL(r,import.meta.url)),o=i.pathname.endsWith(`.css`);return ed(uu,i.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=o?e.styles:e.all,n=o?du[i.href]:void 0;if(!n&&t.has(i.href))return;let r=document.createElement(`link`);if(r.rel=o?`stylesheet`:lu,o||(r.as=`script`),r.crossOrigin=``,r.href=i.href,a&&r.setAttribute(`nonce`,a),n&&delete du[i.href],n?.isConnected?n.replaceWith(r):document.head.appendChild(r),o)return new Promise((e,t)=>{let n=a=>{r.removeEventListener(`load`,n),r.removeEventListener(`error`,n),a.type===`error`?(du[i.href]=r,t(Error(`Unable to preload CSS for ${i}`))):e(a)};r.addEventListener(`load`,n),r.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},$=e=>document.getElementById(e),td={x:30150,y:29550,dist:2700,yaw:-.75,pitch:.5},nd={x:28500,y:35500,dist:47e3,yaw:0,pitch:1.05},rd=[[`Marina Bay`,`Skyline and waterfront`,td],[`Gardens by the Bay`,`Supertrees and conservatories`,{x:31420,y:29390,dist:520,yaw:-.5,pitch:.4}],[`Chinatown`,`Shophouses`,{x:29150,y:29700,dist:800,yaw:.4,pitch:.6}],[`Orchard Road`,`Shopping`,{x:27900,y:31750,dist:1300,yaw:1.9,pitch:.5}],[`Sentosa`,`Island resort`,{x:26300,y:26200,dist:3200,yaw:.5,pitch:.6}],[`Changi Airport`,`Jewel and terminals`,{x:45400,y:37900,dist:2300,yaw:.6,pitch:.55}],[`Punggol`,`Waterfront HDB town`,{x:36100,y:43300,dist:2400,yaw:.2,pitch:.55}],[`Bukit Timah Hill`,`Highest point, 164 m`,{x:21700,y:37100,dist:2600,yaw:.7,pitch:.4}],[`Pulau Ubin`,`Puaka Hill and the old quarries`,{x:41990,y:43330,dist:1100,yaw:2.4,pitch:.25}],[`Kallang`,`Indoor Stadium and Sports Hub`,{x:32560,y:31480,dist:480,yaw:.4,pitch:.42}],[`Our Tampines Hub`,`Community hub round a football pitch`,{x:39918,y:37250,dist:420,yaw:.4,pitch:.6}]],id=e=>{let t=e.slice(1).split(`,`).map(Number);return t.length>=5&&t.every(Number.isFinite)?t:null};function ad(e,t){let n=$(`fail`);n.hidden=!1,n.innerHTML=`<h2>${e}</h2><p>${uc(t)}</p>`}(async function(){if(!navigator.gpu)throw Error(`no-webgpu`);if(matchMedia(`(pointer: coarse)`).matches)for(let e of[`gesturestart`,`gesturechange`])addEventListener(e,e=>e.preventDefault(),{passive:!1});let e=await S(async()=>{let e=await fetch(z(`manifest.json`),{cache:`no-cache`});if(!e.ok||!e.headers.get(`content-type`)?.includes(`json`))throw Error(`The map data could not be reached. Check your connection and reload. (Running it yourself? Build the data first: see the README.)`);return e.json()}),t=new lc(e,await S(()=>T(z(`terrain.bin`,e.v),t=>{if(t.length!==e.gw*e.gh*2)throw Error(`The terrain data is incomplete.`);return t}))),n=$(`gl`),r=await us.create(n,e,t.h),i=new URLSearchParams(location.search),a=i.get(`at`)?.split(`,`).map(Number).filter(e=>Number.isFinite(e)),o=id(location.hash),s=new _(a&&a.length>=2?{x:a[0],y:a[1],dist:a[2]??td.dist,yaw:a[3]??td.yaw,pitch:a[4]??td.pitch}:o?{x:o[0],y:o[1],dist:o[2],yaw:o[3],pitch:o[4]}:td,(e,n)=>t.at(e,n)),c=new le($(`labels`)),l=i.has(`hour`)?Number(i.get(`hour`)):NaN,f=Math.min(24,Math.max(0,Number.isFinite(l)?l:o?.[5]??10)),p=!0,m=!1,h=0,g=0,v=!0,x=!1,C=0,w=0,D=0,O=0,k=new sl(!matchMedia(`(pointer: coarse)`).matches),A=Math.floor((Date.now()-Date.UTC(new Date().getUTCFullYear(),0,1))/864e5)+1,j=()=>{m||(m=!0,h=g=performance.now(),D=h,w=0,requestAnimationFrame(L))},M=()=>{p=!0,j()},te=e=>`${String(Math.floor(e)%24).padStart(2,`0`)}:${String(Math.floor(e%1*60+.01)).padStart(2,`0`)}`,N=()=>{r.sun=u(A,f),$(`clock`).textContent=te(f),document.documentElement.classList.toggle(`night`,r.sun[2]<-.02),M()},[P,ne]=[[5,1],[21,-1]].map(([e,t])=>{let n=e;for(;u(A,n)[2]<-.0145;)n+=t/120;return n}),re=()=>{s.w=innerWidth,s.h=innerHeight,document.documentElement.style.setProperty(`--tools`,`${Math.ceil($(`tools`).getBoundingClientRect().width)}px`),ie(),ta.strip(),M()},ie=()=>{let e=String(c.covered);return c.covered=[...document.querySelectorAll(`.search > :not(#results), .nav > *, .over, .time, .tools, #legend, #strip`)].map(e=>e.getBoundingClientRect()).filter(e=>e.width).map(e=>[e.left,e.top,e.right,e.bottom]),String(c.covered)!==e},F=performance.now();for(let e of[`pointermove`,`pointerdown`,`wheel`,`keydown`])addEventListener(e,()=>{F=performance.now(),(Z||lo)&&j()},{passive:!0,capture:!0});let ae=e=>e-F<(s.walk?18e4:3e4),oe=!1;function I(){!oe&&Z&&(oe=!0,setTimeout(()=>{if(oe=!1,m||!Z||document.hidden||!ae(performance.now()))return;let e=!1;for(let t=0;t<5;t++)e=Z.advance(.1,s)||e;e?j():I()},500))}function L(e){try{se(e)}catch(e){throw m=!1,e}}function se(e){if(k.tick(e-g),g=e,r.inflight>1){requestAnimationFrame(L);return}let n=e-h,i=Math.max(0,Math.min(.1,n/1e3));h=e,K?.advance(i);let a=B.land(),o=H.tick(i),l=r.weather.tick(i),u=r.weather.mood.rain>.004;u!==aa&&(aa=u,rs(),p=!0),ra.sheltered=!!K?.isInside||!!Z?.isRiding||r.inside;let _=!!Z&&(ae(e)||Z.isRiding||sa)&&Z.advance(i,s),y=s.update(i)||o||!!Z?.carried,b=Math.abs(r.weather.wet-en)>.04,S=y||p||r.weather.turning||b,T=sa&&Z?Z.nearestAudio(s.eye,s.right):null;if(oa&&sa){let e=s.cur.x,n=s.cur.y,a=s.walk&&!s.mount&&!Z?.isRiding&&Number.isFinite(ca)?Math.hypot(e-ca,n-la):0;ca=e,la=n;let o=Math.max(0,s.eye[2]-t.at(s.eye[0],s.eye[1]));oa.update(i,{ambience:{alt:o,rain:r.weather.mood.rain,wind:r.weather.mood.wind,storm:r.weather.mood.shelf,sheltered:ra.sheltered,walkStep:a},train:T,vehicle:K?K.audio():null,wet:r.weather.wet})}let E=e-F<(s.walk?18e4:12e4),ee=!!lo&&E&&!r.inside&&lo.advance(e,nt(),{hour:f,rain:r.weather.mood.rain,calls:R?.calls??[],clock:so()}),A=!!R&&(E||as||!!K)&&R.advance(e,nt(),K?.you()),j=!!ue&&ue.advance(Date.now()/1e3,s),te=A||ee||j||_||l||sa&&(!!T||!!K||r.weather.mood.rain>.004);if(S||te&&!r.smooth){p=!1,w++;let t=a;if(s.walk&&!s.mount){let e=B.ready(s.goal.x,s.goal.y);e&&!dt&&(H.settle(),t=!0),dt=e}e-ut>200&&(ut=e,B.look(),io(),oc(),oo(),ds(),ns()),y&&(C=0,F=e,v?(v=!1,k.begin()):k.frame(n,r.took),r.scale=k.scale,r.smooth=k.sharp),en=r.weather.wet,r.render(s),p=r.pending||t,x=c.draw(s,r.sun[2]<0,rt()),document.body.classList.toggle(`under`,r.inside),ur.draw(s,r.sun[2]<-.02),rn.style.transform=`rotate(${-s.cur.yaw}rad) scaleY(${.55+.45*Math.sin(Math.max(.2,s.cur.pitch))})`;let i=s.goal.pitch>1.4,o=i?`3D`:`2D`,l=i?`Tilt the view`:`Look straight down`;st!==o&&(st=o,an.textContent=o,an.title=l),function(){let{x:e,y:t,dist:n}=s.cur,r=n>22e3?`Singapore`:c.nearest(e,t,n>6e3)??`Singapore`;r!==ot&&(on.textContent=ot=r);let i=n*2*Math.tan(d/2)/s.h,a=i*90,o=10**Math.floor(Math.log10(a)),l=(a/o>=5?5:a/o>=2?2:1)*o,u=s.walk?``:`${l>=1e3?`${l/1e3} km`:`${l} m`}<i style="width:${Math.round(l/i)}px"></i>`;u!==it&&(V.innerHTML=it=u)}(),y&&e-D>400&&(O=w*1e3/(e-D),D=e,w=0,ei())}else(A||ee||ue?.due||_&&Z.due||u)&&te&&e-et>(A||u?tt:Math.max(tt,30))&&(et=e,r.animate(s));!S&&x&&(x=c.draw(s,r.sun[2]<0,rt())),S?C=Math.min(C,10):s.held?C=0:++C===8&&(v=!0,r.smooth||(r.scale=1,r.smooth=!0,p=!0));let N=y||p||x||C<10;N||te?requestAnimationFrame(L):(m=!1,I()),!N&&C<99&&(C=99,O=0,B.look(),io(),oc(),oo(),ds(),ns(),ei(),lt(),ta.strip(),ie()&&M())}let R,ue,de,et=0,tt=matchMedia(`(pointer: coarse)`).matches?30:12,nt=()=>{let[e,n,r]=s.eye,i=Math.hypot(s.fwd[0],s.fwd[1])||1;return{x:e,y:n,z:r-t.at(e,n),dx:s.fwd[0]/i,dy:s.fwd[1]/i,wide:Math.atan(Math.tan(s.fov/2)*s.w/s.h),px:s.h*Math.min(devicePixelRatio,2)/(2*Math.tan(s.fov/2))}},rt=()=>r.inside||s.walk&&!!Z?.inside&&!Number.isNaN(Z.inside.plan.floor(s.goal.x,s.goal.y,H.feet)),it=``,ot=``,st=``,ct=()=>{let e=s.goal;return`#`+[Math.round(e.x),Math.round(e.y),Math.round(e.dist),e.yaw.toFixed(3),e.pitch.toFixed(3),f].join(`,`)},lt=()=>{s.walk||history.replaceState(null,``,ct())},ut=0,dt=!1,en=0,tn=()=>{let e=s.ahead();return{eye:e.eye,planes:e.planes,x:e.cur.x,y:e.cur.y,dist:e.cur.dist,px:e.h*Math.min(devicePixelRatio,2)/(2*Math.tan(e.fov/2))}},nn=new cc((e,n)=>t.at(e,n)),B=new at(e,r,nn,tn,()=>{C=0,M(),ei()}),rn=document.querySelector(`#north svg`),an=$(`tilt`),on=$(`where`),V=$(`bar`),sn=$(`walk`),cn=$(`hint`),H=new cu(s,()=>B.tiles,(e,n)=>t.at(e,n),nn);s.floor=(e,t)=>H.floor(e,t);let ln=(e,n)=>{let r=s.ray(e,n);if(s.walk&&Z){let e=Z.trainSpace.hit(s.eye,r);if(e)return{x:e[0],y:e[1],z:e[2],deck:!1}}let i=H.space;if(s.walk&&i?.under(s.goal.x,s.goal.y,H.feet)){let e=Z?.inside?.plan.hit(s.eye,r);return e?{x:e[0],y:e[1],z:e[2],deck:!1}:null}let a=nn.hit(s.eye,r,s.walk?400:s.cur.dist*12);return a&&{x:a[0],y:a[1],z:a[2],deck:a[2]>t.at(a[0],a[1])+.7}},un=0,U=(e,t=5e3)=>{clearTimeout(un),cn.textContent=e,cn.hidden=!e,t&&(un=window.setTimeout(()=>{cn.hidden=!0},t))},W=matchMedia(`(pointer: coarse)`).matches;function dn(e,t){K&&cr(),s.walk&&(ss(),G(!1),Object.assign(s.goal,{dist:300,pitch:.5}),Object.assign(s.cur,s.goal)),lt();let n=s.goal;history.pushState(null,``,`#`+[e.x??n.x,e.y??n.y,e.dist??n.dist,e.yaw??n.yaw,e.pitch??n.pitch,f].map(e=>+e.toFixed(3)).join(`,`)),s.travel(e,t),M()}let er=e=>dn({x:e[2],y:e[3],dist:e[4]===`area`?5e3:e[4]===`subzone`?2200:Math.max(420,(e[6]-t.at(e[2],e[3]))*3.5),pitch:Math.min(.6,Math.max(.35,s.goal.pitch))});addEventListener(`popstate`,()=>{let e=id(location.hash);e&&(K&&cr(),s.walk&&(ss(),G(!1)),e[5]!==void 0&&(f=Math.min(24,Math.max(0,e[5])),li.value=String(f),N()),s.travel({x:e[0],y:e[1],dist:e[2],yaw:e[3],pitch:e[4]}),M())});let tr=!1,nr=``,rr=e=>{tr=e,n.classList.toggle(`place`,e),sn.setAttribute(`aria-pressed`,String(e||s.walk))};function G(e){s.walk=e,H.stop(),rr(!1),document.body.classList.toggle(`street`,e),sn.querySelector(`span`).textContent=e?`Exit`:`Walk`,e||(U(``,0),s.rise=0),ci()}function ir({x:e,y:n,z:r,deck:i}){lt(),H.land(e,n,i?r:NaN);let[a,o]=B.ready(e,n)&&!i?H.open(e,n):[e,n];s.rise=i?r-t.at(e,n):0,dt=!1,rr(!1),U(``,0),s.travel({x:a,y:o,dist:40,pitch:.12},()=>{G(!0),Object.assign(s.goal,{x:a,y:o,dist:120,pitch:.02}),Object.assign(s.cur,s.goal),U(W?`Slide the left stick to walk, and drag anywhere else to look. Run changes the pace.`:`Click a spot to walk there, or use W A S D. Drag to look, hold Shift to run, Esc to leave.`,8e3)}),M()}let ar=()=>{K?(cr(),s.travel({dist:420,pitch:.5}),M()):tr?(rr(!1),U(``,0)):s.walk&&(ss(),G(!1),s.interrupt(),Object.assign(s.goal,{dist:40,pitch:.12}),Object.assign(s.cur,s.goal),s.travel({dist:700,pitch:.55}),M())},K,or=!1,sr=$(`drive`);sr.hidden=!e.streets;let cr=()=>{if(!K)return;let{x:e,y:t,yaw:n}=K.car;K.destroy(),K=void 0,sr.setAttribute(`aria-pressed`,`false`),U(``,0),or&&R&&is(),or=!1,Object.assign(s.goal,{x:e,y:t,yaw:n,dist:40,pitch:.2}),Object.assign(s.cur,s.goal),s.rise=s.lift=0,M()};sr.onclick=async()=>{if(K)return ar();ss(),sr.disabled=!0;let i=s.walk,a={x:s.goal.x,y:s.goal.y,yaw:s.goal.yaw,z:i?H.feet:void 0};U(`Getting the car ready…`,0),q(``),rr(!1);try{let[{Drive:o},{decode:c},l]=await Promise.all([Q(()=>import(`./drive-X0UnvtCZ.js`),__vite__mapDeps([0,1,2,3,4,5,6,7])),Q(()=>import(`./traffic-CZr38xX2.js`).then(e=>e.t),__vite__mapDeps([2,3,4,5])),T(z(`traffic.bin`,e.streets.traffic),e=>e)]),u=c(l),{Roads:d}=await Q(async()=>{let{Roads:e}=await import(`./roads-BIuy5i9E.js`);return{Roads:e}},[]),f=new d(u).lane(a.x,a.y,a.yaw,a.z);if(!f)throw Error(`no road`);i&&G(!1),lt(),await new Promise(e=>{s.travel({x:f.x,y:f.y,yaw:s.cur.yaw+Math.atan2(Math.sin(f.yaw-s.cur.yaw),Math.cos(f.yaw-s.cur.yaw)),dist:40,pitch:.3},e),M(),setTimeout(e,6e3)});for(let e=0;e<200&&!B.ready(f.x,f.y);e++)B.look(),await new Promise(e=>setTimeout(e,100));s.interrupt(),K=new o({r,cam:s,surfaces:nn,net:u,touch:W,tiles:()=>B.tiles,ground:(e,n)=>t.at(e,n),arrived:(e,t)=>B.arrived(e,t),cars:()=>R,wake:()=>{C=0,j()},leave:ar,say:U}),K.place(f),sr.setAttribute(`aria-pressed`,`true`),M(),n.focus({preventScroll:!0}),U(W?`Hold the arrows to steer, and Go or Brake with the other thumb. Drag the view to look around.`:`W A S D or arrows to drive, Space for the handbrake. C changes the view, V the vehicle, R puts you back on the road.`,9e3),R||(or=!0,await os())}catch(e){console.error(e),K&&cr(),U(`Car mode could not be loaded. Check your connection and try again.`)}sr.disabled=!1},sn.onclick=()=>{tr||s.walk?ar():(rr(!0),s.goal.dist>2500&&dn({dist:1500,pitch:.8}),U(`${W?`Tap`:`Click`} a street to stand there`,0))},window.addEventListener(`keydown`,e=>{e.key===`Escape`&&!(e.target instanceof HTMLInputElement)&&!tl.open&&(nr?q(``):ar())});let lr=e=>{s.interrupt(),s.zoom(e,s.w/2,s.h/2),M()};$(`zin`).onclick=()=>lr(.55),$(`zout`).onclick=()=>lr(1.8),$(`home`).onclick=()=>dn(nd),$(`locate`).onclick=()=>{if(!navigator.geolocation)return U(`Your browser does not share location`);U(`Finding you…`,0),navigator.geolocation.getCurrentPosition(e=>{let{latitude:t,longitude:n}=e.coords;if(t<1.15||t>1.48||n<103.6||n>104.1)return U(`You are outside Singapore, so there is nothing to show at your location`);let[r,i]=eu(t,n);U(``,0),dn({x:r,y:i,dist:500,pitch:.6})},e=>U(e.code===1?`Allow location access in your browser to use this`:`Your location could not be found. Try again.`),{enableHighAccuracy:!0,timeout:1e4})};let ur=new dl($(`mini`),z(`overview.png`),(e,t,n)=>{n&&!s.walk?(s.fly({x:e,y:t}),M()):n||dn({x:e,y:t,dist:Math.min(s.walk?700:s.goal.dist,6e3)})},()=>M());if(!localStorage.getItem(`seen`)){U(W?`Drag to move. Pinch to zoom. Twist with two fingers to turn.`:`Drag to move. Scroll to zoom. Right-drag to turn and tilt.`,0);let e=()=>{localStorage.setItem(`seen`,`1`),setTimeout(()=>{!tr&&!s.walk&&U(``,0)},2500)};n.addEventListener(`pointerdown`,e,{once:!0}),n.addEventListener(`wheel`,e,{once:!0,passive:!0})}let dr=function(e,t){let n=e=>document.getElementById(e),r=n(`data`),i=r.children[0],a=r.children[1],o=n(`load`),s=o.firstElementChild,c=n(`stats`),l=!1,u=``,d=``,f=-1;return n=>{let p=e.remaining,m=t.stats,h=[],g=Math.round((1-p/e.inView)*100);o.hidden!==!p&&(o.hidden=!p),g!==f&&(f=g,o.setAttribute(`aria-valuenow`,String(g)),s.style.width=g+`%`),p&&h.push(`Loading ${g}%`),e.stuck&&h.push(`${e.stuck} map files are being retried`),function(t){let n=Math.ceil(e.got+e.left),o=e.stuck>0,s=!!t&&(n>(e.settled?5:1)||o);if(s!==l&&(l=s,r.hidden=!s),!s)return;let c=o?`Some of the map is not loading`:`Downloading this area: ${Math.min(n,Math.floor(e.got))} of ${n} MB`,d=o?`Still trying. If this stays, check your connection or reload the page.`:`Other areas load as you go to them. Each is saved in this browser, so it opens quicker next time.`,f=c+`
`+d;f!==u&&(u=f,i.textContent!==c&&(i.textContent=c),a.textContent!==d&&(a.textContent=d))}(p),n>1&&h.push(`${Math.round(n)} fps`),m.gpuMs&&h.push(`${m.gpuMs.toFixed(1)} ms GPU`),m.tris&&h.push(`${(m.tris/1e6).toFixed(1)}M triangles`);let _=h.join(`  ·  `);_!==d&&(c.textContent=d=_)}}(B,r),ei=()=>dr(O);r.onStats=ei;let ti=$(`card`),ni=new uo(z(``)),ri=async(e,t)=>{let n=ta.planned?await ni.at(e,t).catch(()=>null):null;return n&&`<div class="zone"><i style="background:${n.colour}"></i><span><b>${uc(n.zone)}</b>${n.ratio?`<br>Plot ratio ${uc(n.ratio)}`:``}</span></div>`},ii=()=>{ti.hidden=!1,ti.querySelector(`button`).onclick=()=>{ai++,ti.hidden=!0,oi(ls)}},ai=0,oi=(e,t=e+1)=>{r.selected=e,r.selectedEnd=t,M()};async function si(e,t=null){let n=++ai,r=e===0xffffffff?null:await B.lookup(e).catch(()=>null);if(n!==ai)return;if(!r){ti.hidden=!0,oi(ls);let e=t&&await ri(...t);if(!e||n!==ai)return;ti.innerHTML=`<button class="x" aria-label="Close">✕</button><h2>Land use</h2>${e}<p class="src">URA Master Plan 2025, updated ${uc(ni.info.updated)}. Indicative only.</p>`,ii();return}oi(r.from,r.to);let[i,a,o,s]=r.rec,[c,l,u,d,f,p]=r.meta,m=y[i>>>24&15],h=s&65535,g=a>>>24&15,_=g>=3?`<small>about</small> `:``,v=y[i>>>24&15]===`Structure`,x=[[`Height`,`${_}${((o&65535)/10).toFixed(+(g===0))} m`]];!v&&o>>>16&255&&x.push([`Storeys`,`${_}${o>>>16&255}`]),h&&x.push([v?`Opened`:`Completed`,String(h)]);let S=d.startsWith(`mrt:`)?`Modelled from photos by the sg-mrt project.`:v?`Modelled from photos on its mapped line.`:`${b[g]??`Modelled from photos`}. Outline from ${d.startsWith(`auto:`)?`${d.slice(5)}, machine-detected`:d?`OpenStreetMap`:`HDB`}.`,C=c||l||m,w=[c&&l,u,C!==m&&m].filter(Boolean).join(`, `);ti.innerHTML=`<button class="x" aria-label="Close">✕</button><h2>${uc(C)}</h2><p>${uc(w)}</p><dl>${x.map(([e,t])=>`<div><dt>${e}</dt><dd>${t}</dd></div>`).join(``)}</dl><div id="zoning"></div><p class="src">${uc(S)}</p><a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${f},${p}" target="_blank" rel="noreferrer">Compare with street photos</a>`,ii();let T=await ri(...eu(f,p));T&&n===ai&&($(`zoning`).innerHTML=T)}let ci=function(e,t,n,r,i){let a=new Set,o=new Map,s=0,c=!1,l=null,u=(e,n,r=!1)=>{let i=r?1.35/Math.min(t.w,t.h):.9/t.h;if(t.mount){let a=r?1:2.5;t.mount.look(-e*i*a,-n*i*a*.8)}else t.goal.yaw-=e*i,t.goal.pitch-=n*i*(r?.7:1)},d=(e,r)=>{if(t.mount)return;let i=Math.sin(t.goal.yaw),a=Math.cos(t.goal.yaw);n.move(i*e+a*r,a*e-i*r)},f=(e,n)=>{t.goal.yaw+=e*.005,t.goal.pitch+=n*.005},p=(e,n,r,i)=>{let a=t.goal,o=t.hit(r-e,i-n),s=t.hit(r,i);if(o&&s&&l)a.x+=o[0]-s[0],a.y+=o[1]-s[1];else{let t=a.dist*.0012,r=Math.sin(a.yaw),i=Math.cos(a.yaw);a.x-=(e*i-n*r)*t,a.y-=(-e*r-n*i)*t}},m={x:0,y:0},h=[],g=null,_=``,v=0,y=[],b=()=>{let[e,t]=[...o.values()];return{x:(e.x+t.x)/2,y:(e.y+t.y)/2,d:Math.max(10,Math.hypot(t.x-e.x,t.y-e.y)),a:Math.atan2(t.y-e.y,t.x-e.x)}},x=()=>{y=[],_=``,v=0,h=[...o.values()].map(e=>({...e})),g=o.size===2?b():null},S=()=>{let[e,t]=[...o.values()].map((e,t)=>({x:e.x-h[t].x,y:e.y-h[t].y})),n=Math.hypot(e.x,e.y),r=Math.hypot(t.x,t.y);if(Math.min(n,r)<4&&Math.max(n,r)<16)return;let i=e=>Math.abs(e.y)>Math.abs(e.x)*1.7;(_=Math.min(n,r)>=4&&e.y*t.y>0&&i(e)&&i(t)&&Math.abs(Math.sin(g.a))<.6?`tilt`:`pinch`)==`tilt`&&(g=b())},C=(e,n)=>{let i=n.x,a=n.y;if(n.x=e.clientX,n.y=e.clientY,o.size===1){if(s<=4){if(Math.hypot(n.x-m.x,n.y-m.y)<9)return;s=99}if(t.walk)u(n.x-i,n.y-a,!0);else for(t.drag(i,a,n.x,n.y),y.push({t:e.timeStamp,x:t.goal.x,y:t.goal.y});e.timeStamp-y[0].t>100;)y.shift()}else if(g&&o.size===2){if(t.walk&&(T.held||t.mount)){e.pointerId===[...o.keys()][0]&&u(n.x-i,n.y-a,!0),r();return}if(t.walk){let e=b();d((e.d-g.d)*.08,0),g=e,r();return}if(_||S(),!_)return;let s=b();if(_===`tilt`)t.goal.pitch+=(s.y-g.y)*.005;else{let e=(e=>Math.atan2(Math.sin(e),Math.cos(e)))(s.a-g.a),n=Math.abs(v)>.14;n||(v+=e),t.drag(g.x,g.y,s.x,s.y,g.d/s.d,n?-e:0)}g=s}r()},w=e=>{if(o.size){x();return}let n=y[0],i=y.at(-1),a=n&&i?(i.t-n.t)/1e3:0;n&&i&&a>.015&&e.type===`pointerup`&&e.timeStamp-i.t<60?t.release((i.x-n.x)/a,(i.y-n.y)/a):t.release(),s>4&&r()},T=new ee,E=document.createElement(`div`),D=document.createElement(`button`),O=!1,k=-1,A={x:0,y:0,t:0},j=!1;E.className=`stick`,E.innerHTML=`<div><svg viewBox="0 0 120 120" aria-hidden="true"><path d="M52 15l8-8 8 8M52 105l8 8 8-8M15 52l-8 8 8 8M105 52l8 8-8 8"/></svg><i></i></div>`,D.className=`run`,D.setAttribute(`aria-pressed`,`false`),D.innerHTML=`<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="15.5" cy="4" r="1.7"/><path d="M14 8l-4 4.5 3.5 3L12 21M10 12.5L8.5 16H4M14 8l-4-.5L7 10M14 8l2.5 3.5 3.5-.5"/></svg><span>Run</span>`,document.body.append(E,D);let M=E.firstElementChild,te=M.querySelector(`i`),N=()=>{let e=(...e)=>+e.some(e=>a.has(e)),r=t.walk&&!t.mount;n.wish=r?[T.y+e(`w`,`arrowup`)-e(`s`,`arrowdown`),T.x+e(`d`)-e(`a`)]:[0,0],n.run=r&&(a.has(`shift`)||O)},P=()=>{if(!T.held){M.style.transform=te.style.transform=``;return}let e=E.getBoundingClientRect();M.style.transform=`translate(${(T.ox-e.left-M.offsetLeft-M.offsetWidth/2).toFixed(1)}px, ${(T.oy-e.top-M.offsetTop-M.offsetHeight/2).toFixed(1)}px)`,te.style.transform=`translate(${T.dx.toFixed(1)}px, ${T.dy.toFixed(1)}px)`},ne=e=>{O=e,D.setAttribute(`aria-pressed`,String(e)),N()},re=()=>{k=-1,T.release(),E.classList.remove(`on`),P(),N()};E.addEventListener(`pointerdown`,i=>{if(!(T.held&&!i.isPrimary||!t.walk||t.mount)){t.interrupt(),n.stop(),k=i.pointerId;try{E.setPointerCapture(k)}catch{}A={x:i.clientX,y:i.clientY,t:i.timeStamp},j=!1,T.press(i.clientX,i.clientY),E.classList.add(`on`),P(),e.focus({preventScroll:!0}),e.classList.add(`mouse`),r()}}),E.addEventListener(`pointermove`,e=>{e.pointerId===k&&(T.slide(e.clientX,e.clientY),j||=Math.hypot(e.clientX-A.x,e.clientY-A.y)>9,P(),N(),r())}),E.addEventListener(`pointerup`,e=>{e.pointerId===k&&(re(),!j&&e.timeStamp-A.t<300&&i(e.clientX,e.clientY),r())});for(let e of[`pointercancel`,`lostpointercapture`])E.addEventListener(e,e=>{e.pointerId===k&&(re(),r())});D.addEventListener(`pointerdown`,e=>{e.preventDefault(),ne(!O),r()}),D.addEventListener(`keydown`,e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),ne(!O))});for(let e of[E,D])e.addEventListener(`touchstart`,e=>e.preventDefault(),{passive:!1});e.addEventListener(`touchstart`,e=>{t.walk&&e.preventDefault()},{passive:!1});let ie=()=>{a.clear(),re()};addEventListener(`blur`,ie),document.addEventListener(`visibilitychange`,ie),e.addEventListener(`pointerdown`,r=>{t.interrupt(),n.stop(),e.setPointerCapture(r.pointerId),o.set(r.pointerId,{x:r.clientX,y:r.clientY}),e.classList.add(`mouse`),e.focus({preventScroll:!0}),o.size===1?(s=0,c=r.button===2||r.ctrlKey||r.metaKey||r.shiftKey,l=t.hit(r.clientX,r.clientY),e.classList.add(`drag`)):s=99,r.pointerType===`touch`&&(t.grip(),m={x:r.clientX,y:r.clientY},x())}),e.addEventListener(`pointermove`,e=>{let n=o.get(e.pointerId);if(!n)return;if(e.pointerType===`touch`){C(e,n);return}let i=e.clientX-n.x,a=e.clientY-n.y;(s+=Math.abs(i)+Math.abs(a))>4&&(t.walk?u(i,a):c?f(i,a):p(i,a,e.clientX,e.clientY)),n.x=e.clientX,n.y=e.clientY,r()});let F=t=>{o.delete(t.pointerId)&&(t.pointerType===`touch`&&w(t),o.size||(e.classList.remove(`drag`),t.type===`pointerup`&&s<=4&&t.button===0&&!T.held&&i(t.clientX,t.clientY)))};e.addEventListener(`pointerup`,F),e.addEventListener(`pointercancel`,F),e.addEventListener(`contextmenu`,e=>e.preventDefault()),e.addEventListener(`wheel`,e=>{e.preventDefault(),t.interrupt(),n.stop();let i=e.deltaMode===1?e.deltaY*16:e.deltaY;t.walk?d(-Math.max(-120,Math.min(120,i))*.02,0):t.zoom(Math.exp(Math.max(-120,Math.min(120,i))*(e.ctrlKey?.01:.0022)),e.clientX,e.clientY),r()},{passive:!1}),e.addEventListener(`dblclick`,e=>{t.walk||(t.zoom(.4,e.clientX,e.clientY),r())});let ae=0,oe=`w a s d q e r f shift arrowup arrowdown arrowleft arrowright + = -`.split(` `),I=e=>{if(!a.size)return;let n=Math.min(.05,(e-ae)/1e3),i=t.goal,o=(...e)=>+e.some(e=>a.has(e));if(ae=e,t.walk){i.yaw+=(o(`e`,`arrowright`)-o(`q`,`arrowleft`))*n*1.5,i.pitch+=(o(`f`)-o(`r`))*n,r(),requestAnimationFrame(I);return}let s=(o(`w`,`arrowup`)-o(`s`,`arrowdown`))*i.dist*n*.9,c=(o(`d`,`arrowright`)-o(`a`,`arrowleft`))*i.dist*n*.9,l=Math.sin(i.yaw),u=Math.cos(i.yaw);i.x+=l*s+u*c,i.y+=u*s-l*c,i.yaw+=(o(`e`)-o(`q`))*n*1.4,i.pitch+=(o(`r`)-o(`f`))*n,i.dist*=Math.exp((o(`-`)-o(`+`,`=`))*n*1.6),r(),requestAnimationFrame(I)};return e.addEventListener(`keydown`,e=>{let r=e.key.toLowerCase();if(e.metaKey||e.ctrlKey||e.altKey||!oe.includes(r)||t.mount)return;e.preventDefault(),t.interrupt(),n.stop();let i=!a.size;a.add(r),N(),i&&(ae=performance.now(),requestAnimationFrame(I))}),e.addEventListener(`keyup`,e=>{a.delete(e.key.toLowerCase()),N()}),e.addEventListener(`blur`,()=>{a.clear(),N(),e.classList.remove(`mouse`)}),()=>{ne(!1),a.clear(),re()}}(n,s,H,M,async(e,t)=>{if(K)return;if(tr){let n=ln(e,t);n?ir(n):U(`That is the sky. Pick a spot on the ground.`,0);return}if(s.walk){let n=H.space?.along(s.goal.x,s.goal.y,H.feet,s.eye,s.ray(e,t)),r=n?null:ln(e,t);n?H.route(n):r&&H.goTo(r.x,r.y),M();return}let n=s.hit(e,t),i=c.hit(e,t);if(i)return er(i);await si(await r.pick(s,e,t),n)});n.addEventListener(`pointermove`,e=>{e.buttons||n.classList.toggle(`label`,!tr&&!s.walk&&!!c.hit(e.clientX,e.clientY))});let li=$(`hour`);li.value=String(f);let ui=e=>`calc(12px + (100% - 24px) * ${(e/24).toFixed(4)})`,di=(e,t)=>`${e} ${ui(t)}`;li.style.setProperty(`--sky`,`linear-gradient(90deg,${[di(`#16263f`,P-.9),di(`#e58a4e`,P),di(`#8cc4e6`,P+1.4),di(`#8cc4e6`,ne-1.4),di(`#e58a4e`,ne),di(`#16263f`,ne+.9)]})`);for(let[e,t]of[[`rise`,P],[`set`,ne]])$(e).textContent=te(t),$(e).style.left=ui(t),$(e).title=e===`rise`?`Sunrise`:`Sunset`;li.oninput=()=>{f=+li.value,N()};let ea=$(`mode`),ta=al({r,cam:s,plan:ni,phone:`(max-width: 700px), (max-height: 500px)`,say:U,invalidate:M,shut:()=>{nr===`key`&&q(``)}}),na=$(`layers`);function q(e){nr=e;for(let t of[`layers`,`key`])document.body.classList.toggle(`show-`+t,e===t);na.setAttribute(`aria-expanded`,String(e===`layers`)),$(`more`).setAttribute(`aria-expanded`,String(e===`key`)),M()}na.onclick=()=>q(nr===`layers`?``:`layers`),$(`more`).onclick=()=>q(`key`),$(`less`).onclick=()=>q(``),n.addEventListener(`pointerdown`,()=>{nr&&q(``)}),ea.onchange=()=>{q(``),r.mode=+ea.value,M(),ta.show()};let J=i.has(`mode`)?Number(i.get(`mode`)):NaN;Number.isInteger(J)&&J>=0&&J<=3&&(r.mode=J,ea.value=String(J),ta.show());let ra=new nc(r,r.weather,M),ia=$(`weather`),aa=!1,oa,sa=!1,ca=NaN,la=NaN,ua=i.get(`weather`);ua&&es.includes(ua)&&(r.weather.set(ua,!0),ia.value=ua),ia.onchange=()=>{q(``),r.weather.set(ia.value),M()};let da=$(`sound`);da.onclick=async()=>{if(q(``),sa=!sa,da.setAttribute(`aria-pressed`,String(sa)),sa){if(!oa){let{Soundscape:e}=await Q(async()=>{let{Soundscape:e}=await import(`./audio-CD53vWmW.js`);return{Soundscape:e}},[]);oa=new e}await oa.unlock(),oa.setMuted(!1),ca=s.cur.x,la=s.cur.y,j()}else oa?.setMuted(!0)};let eo=$(`plan`);eo.onclick=async()=>{eo.disabled=!0,q(``),await ta.toggle(),eo.disabled=!1,eo.setAttribute(`aria-pressed`,String(ta.planned))};let to=$(`cars`),Y=e.streets;to.hidden=!Y;let no=!1,ro,io=async()=>{if(!(no||!Y||!B.settled||s.cur.dist>9e3&&r.sun[2]>.1)){no=!0;try{let t=(e,t)=>T(z(e,t),e=>e),[{Lamps:n},i,a,o,s]=await Promise.all([Q(()=>import(`./lamps-kZ6MtBC0.js`),__vite__mapDeps([8,9,4,10])),t(`lamps.bin`,Y.lamps),Y.signals?Q(()=>import(`./signals-Bsni2iyb.js`),__vite__mapDeps([11,9,4,10,5])):void 0,Y.signals?t(`signals.bin`,Y.signals):void 0,Y.signs?.length?Q(()=>import(`./signs-CD8MMEfb.js`),__vite__mapDeps([12,10])):void 0]);if(r.scenery.push(new n(r,i,M)),s){let e=Y.boards?await t(`boards.json`,Y.boards).then(e=>JSON.parse(new TextDecoder().decode(e))).catch(e=>(console.error(e),[])):[];r.scenery.push(new s.Signs(r,[...Y.signs,...e],M))}e.nightlights&&t(`nightlights.bin`,e.nightlights).then(e=>{r.scenery.push(new n(r,e,M)),M()}).catch(console.error),e.parked&&Promise.all([Q(()=>import(`./parked-BHB9bhdU.js`),__vite__mapDeps([13,9,4,10,2,3,5,14,1])),t(`parked.bin`,e.parked)]).then(([{Parked:e},t])=>{r.scenery.push(new e(r,t,W||(navigator.hardwareConcurrency||4)<=4,M)),M()}).catch(console.error),e.furniture&&Promise.all([Q(()=>import(`./furniture-DFbd4Gz-.js`),__vite__mapDeps([15,9,4,10])),t(`furniture.bin`,e.furniture)]).then(([{Furniture:e},t])=>{r.scenery.push(new e(r,t,W||(navigator.hardwareConcurrency||4)<=4,M)),M()}).catch(console.error),a&&(ro=new a.Signals(r,o,so,M),r.scenery.push(ro),rs())}catch(e){console.error(e),setTimeout(()=>{no=!1},3e4)}}},ao=!1,oo=async()=>{if(B.settled&&(r.byDay(),!(ao||r.sun[2]>.1))){ao=!0;try{let{Reflections:e}=await Q(async()=>{let{Reflections:e}=await import(`./reflections-B5btfF1I.js`);return{Reflections:e}},[]);r.scenery.unshift(new e(r,M)),M()}catch(e){console.error(e),setTimeout(()=>{ao=!1},3e4)}}},so=()=>R?.count?R.clock:performance.now()/1e3,co=$(`people`);co.hidden=!e.life;let lo,X=!!e.life&&i.get(`people`)!==`0`,ts=!1;co.setAttribute(`aria-pressed`,String(X));let ns=async()=>{if(!(ts||lo||!X||!B.settled||s.eye[2]-t.at(s.eye[0],s.eye[1])>700)){ts=!0;try{let[{People:n},{decodeLife:i},a]=await Promise.all([Q(()=>import(`./people-Cj2HXD6Y.js`),__vite__mapDeps([16,17,10,5])),Q(()=>import(`./life-CR6w3uqR.js`),__vite__mapDeps([18,4])),T(z(`life.bin`,e.life),e=>e)]);X&&(lo=new n(r,i(a),(e,n)=>nn.at(e,n,t.at(e,n)+1,1.2).z,W?400:900,j),rs(),M(),!R&&!as&&!W&&(navigator.hardwareConcurrency||4)>4&&os())}catch(e){console.error(e),setTimeout(()=>{ts=!1},3e4);return}ts=!1}};co.onclick=()=>{q(``),X=!X,co.setAttribute(`aria-pressed`,String(X)),Z?.people(X),X?(ns(),s.cur.dist>900&&U(`Zoom in to see people on the streets`)):(lo?.destroy(),lo=void 0,rs()),M()};let rs=()=>{ro&&(ro.apart=!!R),r.setMoving(...[R&&ro?.lamps,ue,lo,R,Z,aa&&ra].filter(e=>!!e))},is=()=>{R?.destroy(),R=void 0,rs(),to.setAttribute(`aria-pressed`,`false`),M()},as=i.has(`cars`);to.onclick=()=>{q(``),or=!1,as=!0,R?is():os()};async function os(){to.disabled=!0;let t=e=>{console.error(e),is(),U(`The traffic could not be loaded. Check your connection and try again.`)};try{let{Vehicles:n}=await Q(async()=>{let{Vehicles:e}=await import(`./vehicles-BOW-3X5Q.js`);return{Vehicles:e}},__vite__mapDeps([14,1,2,3,4,5,10])),i=W||(navigator.hardwareConcurrency||4)<=4;R=new n(r,z(`traffic.bin`,Y.traffic),e.life&&z(`life.bin`,e.life),i?2200:5e3,i,j,t),rs(),to.setAttribute(`aria-pressed`,`true`),M(),s.goal.dist>6e3&&U(`Zoom in to see vehicles on the roads`)}catch(e){t(e)}to.disabled=!1}let ss=()=>{let e=Z?.inside,t=s.goal;if(!s.walk||!e?.plan.under(t.x,t.y,H.feet))return;let[n,r]=e.plan.doorstep(t.x,t.y);H.stop(),H.land(n,r),Object.assign(t,{x:n,y:r}),Object.assign(s.cur,t),s.rise=s.lift=0,dt=!1,M()},Z,cs=!1,ds=async()=>{if(!cs&&e.rail&&B.settled){cs=!0;try{let[{Rail:n},i]=await Promise.all([Q(()=>import(`./rail-CaywHocp.js`).then(e=>e.t),__vite__mapDeps([19,3,10])),E(z(`rail.bin`,e.rail))]);Z=new n(r,i,M,{walker:H,bare:(e,n)=>t.at(e,n),street:(e,t,n)=>nn.at(e,t,n,1).z,marked:(e,t,n)=>B.marked(e,t,n),book:t=>e.ways?E(z(t,e.ways)).catch(()=>null):Promise.resolve(null),peopled:()=>X,crowd:()=>lo?.crowd??null,mood:()=>({hour:f,rain:r.weather.mood.rain}),touch:W}),r.scenery.push(Z.still),rs(),M()}catch(e){console.error(e),setTimeout(()=>{cs=!1,M()},3e4)}}},ec=$(`ships`);ec.hidden=!e.ships;let tc,rc=!1,ic=async()=>{let[{Yard:t,Moored:n,Sailing:i},{decode:a},o]=await Promise.all([Q(()=>import(`./fleet-DqXHzzNh.js`),__vite__mapDeps([20,21,4,10])),Q(()=>import(`./ships-Bbxvg7vs.js`),__vite__mapDeps([21,4])),T(z(`ships.bin`,e.ships),e=>e)]);return{fleet:a(o),yard:new t(r,M),Moored:n,Sailing:i}},ac=()=>tc??=ic().catch(e=>{throw tc=void 0,e}),oc=async()=>{if(!(rc||!e.ships||!B.settled||s.cur.dist>16e3)){rc=!0;try{let{fleet:e,yard:t,Moored:n}=await ac();r.scenery.push(n.farms(t,e.farms)),M()}catch(e){console.error(e),setTimeout(()=>{rc=!1},3e4)}}},sc=()=>{let e=de?r.scenery.indexOf(de):-1;e>=0&&r.scenery.splice(e,1),de?.destroy(),ue?.destroy(),de=ue=void 0,rs(),ec.setAttribute(`aria-pressed`,`false`),M()};ec.onclick=async()=>{if(q(``),ue)return sc();ec.disabled=!0;try{let{fleet:e,yard:t,Moored:n,Sailing:i}=await ac();de=n.ships(t,e.still),r.scenery.push(de),ue=new i(t,e.movers,j),rs(),ec.setAttribute(`aria-pressed`,`true`),M(),setTimeout(()=>{ue&&de&&ue.drawn+de.drawn<5&&U(`Ships are on. Zoom out, or move to the coast, to see them.`,8e3)},600)}catch(e){console.error(e),sc(),U(`The ships could not be loaded. Check your connection and try again.`)}ec.disabled=!1};let dc=$(`north`),el=0;dc.onpointerdown=e=>{el=0,dc.setPointerCapture(e.pointerId)},dc.onpointermove=e=>{e.buttons&&((el+=Math.abs(e.movementX)+Math.abs(e.movementY))<4||(s.interrupt(),s.goal.yaw-=e.movementX*.012,s.goal.pitch+=e.movementY*.008,M()))},dc.onclick=()=>{el<4&&(s.fly({yaw:Math.round(s.goal.yaw/(2*Math.PI))*2*Math.PI}),M()),el=0},an.onclick=()=>{s.fly({pitch:s.goal.pitch>1.4?.55:1.57}),M()};let tl=$(`info`);if(tl.firstElementChild.innerHTML=function(e){let t=e.heightSources.reduce((e,t)=>e+t,0);return`<h2>Where this map comes from</h2><p>${t.toLocaleString()} building shapes in Singapore's own survey grid (SVY21). Click any building to see which source its height uses.</p>
    <h3>Building heights</h3><table>${e.heightSources.map((e,n)=>`<tr><td>${b[n]}</td><td>${(e/t*100).toFixed(0)}%</td></tr>`).join(``)}</table>
    <h3>Data, by date last updated</h3><table>${e.sources.map(([e,t])=>`<tr><td>${e}</td><td>${t}</td></tr>`).join(``)}</table>
    <p><small>The Master Plan layer is <a href="https://data.gov.sg/datasets/d_7a03324bed531cdff76a16239b0e84e1/view" target="_blank" rel="noreferrer">URA's Master Plan 2025 land use, with amendments</a>. It is indicative, drawn here on a 5 m grid. For decisions, check <a href="https://eservice.ura.gov.sg/maps/index.html?service=mp" target="_blank" rel="noreferrer">URA's own map</a>.</small></p>
    <h3>What is illustrative</h3><p>Vehicles are simulated, not live: they keep to mapped lanes, speed limits, traffic lights and pedestrian crossings. Street lamps and traffic lights stand where LTA records them, or at the nearest edge of the road drawn there; their height and style are typical, and the lights' timings are made up. People are made up too: where they walk follows the mapped roads, and how many there are is a guess from what stands near by and the hour. Buses stop at the mapped bus stops, but follow no real service. Where LTA has no lamps, as on Sentosa, in the ports and on private roads, their places are guessed too.</p><p>Ships and boats are illustrative too, and do not follow real vessels. Anchorages, ferry lines, marinas, fish farms and bases are where OpenStreetMap maps them; which vessels are there is made up, and the patrols and tours follow invented courses.</p><p>MRT and LRT routes, stations and station exits come from OpenStreetMap and LTA. Trains are simplified models of each stock, and their timings, stopping times and which stock runs a trip are illustrative, not a timetable. Underground trains are seen from their stations; how deep they run is a guess from the mapped layer, not surveyed.</p><p>Road edges and lane markings are LTA's survey where it has them. Bridge heights and tunnel depths are worked out from what crosses what, not surveyed. Windows and most trees are generated from the data. Roadside, park and estate trees are planted where such trees usually stand, with rain trees along the wide roads. Landmarks and the best-known bridges are modelled from photos. Satellite-measured heights are typically within about 2 m, and less certain above 80 m.</p>
    <p><small>Contains information from HDB, SLA, URA and LTA accessed from data.gov.sg under the Singapore Open Data Licence. © OpenStreetMap contributors (ODbL). Google Open Buildings 2.5D Temporal (CC BY 4.0). Copernicus DEM © DLR and Airbus, provided under COPERNICUS by the European Union and ESA. Typefaces: Hanken Grotesk and, on the town signs, Alegreya Sans (SIL Open Font License). Stations use code from <a href="https://github.com/satviksinha/sg-mrt" target="_blank" rel="noreferrer">sg-mrt</a>, © 2026 Satvik Sinha (MIT). <a href="/citymapper/licences.txt" target="_blank">All licences</a>.</small></p>`}(e),$(`about`).onclick=()=>tl.showModal(),i.get(`cars`)===`1`&&Y&&os(),i.get(`ships`)===`1`&&e.ships&&ec.click(),i.get(`drive`)===`1`&&Y){if(sr.click(),i.get(`view`)===`cockpit`){let e=setInterval(()=>{K&&(clearInterval(e),K.isInside||K.turnView())},100);setTimeout(()=>clearInterval(e),15e3)}}else i.get(`walk`)===`1`&&sn.click();addEventListener(`resize`,re),new ResizeObserver(()=>{ie()&&M()}).observe(ti),re(),N(),r.device.lost.then(e=>{if(e.reason===`destroyed`)return;lt();let t=+(sessionStorage.getItem(`lost`)??0);sessionStorage.setItem(`lost`,String(Date.now())),Date.now()-t>6e4?location.reload():ad(`The graphics card stopped responding`,`Close other heavy tabs or apps, then reload the page.`)}),r.device.addEventListener(`uncapturederror`,e=>console.error(`GPU`,e.error.message));let nl=await S(()=>E(z(`search.bin`,e.v))).catch(e=>(console.error(e),[]));c.set(nl),M(),Promise.all([`600 13px 'Hanken Grotesk'`,`650 13px 'Hanken Grotesk'`,`700 13px 'Hanken Grotesk'`,`700 18px 'Alegreya Sans'`].map(e=>document.fonts.load(e))).then(()=>{c.remeasure(),M()});let ol=new Map(rd.map(([e,t,n])=>[[e,t,n.x,n.y,`tour`,0,0],n]));(function(e,t,n,r,i){let a,o=()=>a??=n.map(e=>` ${rl(e[0]+` `+e[1])} `),s=[],c=0,l=()=>{e.value.trim()||(s=r),t.hidden=!1,e.setAttribute(`aria-expanded`,String(!t.hidden)),t.innerHTML=s.length?s.map((e,t)=>{let[n,r]=ce(e);return`<li role="option" id="r${t}" data-i="${t}" aria-selected="${t===c}"><span>${n}</span><small>${uc(r)}</small></li>`}).join(``):`<li>No matches</li>`,s.length?e.setAttribute(`aria-activedescendant`,`r`+c):e.removeAttribute(`aria-activedescendant`)},u=n=>{let r=s[n];r&&(e.value=r[0],t.hidden=!0,e.setAttribute(`aria-expanded`,`false`),e.blur(),i(r))};e.onfocus=()=>{e.select(),c=0,s=il(n,o(),e.value),l()},e.oninput=()=>{s=il(n,o(),e.value),c=0,l()},e.onkeydown=n=>{n.key===`ArrowDown`||n.key===`ArrowUp`?(n.preventDefault(),s.length&&(c=(c+(n.key===`ArrowDown`?1:-1)+s.length)%s.length),l()):n.key===`Enter`?u(c):n.key===`Escape`&&(t.hidden=!0,e.blur())},e.onblur=()=>setTimeout(()=>{t.hidden=!0,e.setAttribute(`aria-expanded`,`false`)},150),t.onpointerdown=e=>{e.preventDefault();let t=e.target.closest(`li`);t?.dataset.i&&u(+t.dataset.i)};let d=()=>o();setTimeout(()=>{`requestIdleCallback`in window?requestIdleCallback(d,{timeout:2e3}):d()},500)})($(`q`),$(`results`),nl,[...ol.keys()],e=>{let t=ol.get(e);t?dn(t):er(e)}),Object.assign(window,{__city:{cam:s,r,loader:B,invalidate:M,choose:si,walker:H,surfaces:nn,spot:ln,land:ir,ground:(e,n)=>t.at(e,n),plan:ni,get cars(){return R},get people(){return lo},get ships(){return ue},get moored(){return de},get drive(){return K},get rail(){return Z}}})})().catch(e=>{console.error(e),e.message===`no-webgpu`?ad(`This map needs WebGPU`,`Open it in a current version of Chrome, Edge, Safari or Firefox with hardware acceleration turned on.`):ad(`The map could not start`,e.message)});export{i as _,ai as a,c as b,ii as c,nr as d,or as f,V as g,e as h,cr as i,ri as l,t as m,Z as n,oi as o,cn as p,di as r,si as s,Q as t,dn as u,o as v,s as x,a as y};