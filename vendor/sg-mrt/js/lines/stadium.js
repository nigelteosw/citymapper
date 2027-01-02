// Ours: Stadium (CC6, WOHA Architects), from the architect's photos. Its outside is part of the city (pipeline/station_exteriors.py); here is the hall within
// it, the deep hall over the platform, and what hangs in the two mouths. s runs along the platform, west to east, t to its right.
import { entranceBoard } from '../parts/signs.js';
const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => (x = clamp(x), x*x*(3-2*x));
// the shell, as build_stadium_station has it
const WEST = -119.5, EAST = 113, mouth = s => ease((Math.abs(s)-52)/58), top = s => 9.35+1.9*ease((Math.abs(s)-58)/60)+(s > 0 ? .5*mouth(s) : 0);
const foot = (s, d) => d > 0 ? 11.5+1.2*Math.max(0, s)/113 : -11-(s < 0 ? 6 : 4.4)*(Math.abs(s)/116)**2, lean = s => .45+2.1*mouth(s), thick = s => .5+1.9*mouth(s);
const inner = (s, d, h) => foot(s, d)-d*(thick(s)+(lean(s)+.9*mouth(s))*Math.max(0, h)/top(s)), outer = (s, d, h) => foot(s, d)-d*lean(s)*Math.max(0, h)/top(s);
const LOW = 5.3, under = (s, end, lip) => LOW+(top(lip)-.15-LOW)*clamp((s-end)/(lip-end))**.9;

export function stadium(k, plan, T, rnd) {
  const { M, mat } = T, id = 'P:CC', hall = T.room('CC'), deep = T.room(id), R0 = plan.bodies[0].hall, G = rnd(1234567);
  const rib = mat(M.slats, '#8d867c', { size: [.3, .3], rough: .5 }), board = mat(M.panel, '#857e74', { size: [3.6, .3], rough: .5 }), black = mat(M.gloss, '#1c1d1f', { rough: .5 }), steel = M.steel, blade = mat(M.panel, '#6a655e', { size: [3.6, .3], rough: .45 });
  // the deep hall: ribbed walls lean together from the edges of the platform to a strip of daylight, with a long louvred window half way up
  const S = 29.5, B = 5.5, N = 20, tip = (x, d) => d < 0 ? -1.5 : 1.6+1.5*(x/S)**2, q = (x, d, y) => d*B+(tip(x, d)-d*B)*clamp(y/hall.h);
  T.in('CC', R => { for (const d of [-1, 1]) { const strip = (a, b, y0, y1, mt, off = 0) => { const P = (x, y) => [x, y, q(x, d, y)-d*off], Q = [P(a, y0), P(b, y0), P(b, y1), P(a, y1)], Y = [0, y0], L = b-a; k.quad(...(d < 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), mt, { uv: d < 0 ? [[y0, a], [y0, b], [y1, b], [y1, a]] : [[y0, b], [y0, a], [y1, a], [y1, b]] }); };
      for (let i = 0; i < N; i++) { const a = -S+2*S*i/N, b = -S+2*S*(i+1)/N, win = i > 1 && i < N-2, y = win ? [[0, 1.5], [3.9, R.h]] : [[0, R.h]]; for (const [y0, y1] of y) strip(a, b, y0, y1, rib);
        if (win) { strip(a+.07, b-.07, 1.5, 3.9, mat(M.lampSoft, '#dff0ee', { glow: 1.15 })); for (let v = 1.5; v < 3.9; v += .4) strip(a, b, v, v+.17, blade, .09); strip(a-.07, a+.07, 1.4, 4, black, .12); }
        k.quad([a, 0, q(a, d, 0)+d*.02], [b, 0, q(b, d, 0)+d*.02], [b, R.h, q(b, d, R.h)+d*.02], [a, R.h, q(a, d, R.h)+d*.02], board, { two: true }); k.solid((a+b)/2, q((a+b)/2, d, 0)-d*.1, b-a, .3, 0, 3); }
      for (const x of [-S, S]) { const e = Math.sign(x), far = d > 0 ? R0[3] : R0[1], P = [[x, 0, q(x, d, 0)], [x, 0, far], [x, R.h, far], [x, R.h, q(x, d, R.h)]]; k.quad(...(e*d < 0 ? P : [P[1], P[0], P[3], P[2]]), board, { two: true }); k.beam([x+e*.06, 0, q(x, d, 0)], [x+e*.06, R.h, q(x, d, R.h)], .16, .16, black); k.solid(x, (q(x, d, 0)+far)/2, .16, Math.abs(far-q(x, d, 0)), 0, 3); } } }); // the ends close the hall off: nobody walks from one hall to the other at the street
  T.sky('CC', [-29, -.9, 29, .9], { glow: 2.2, bars: 3.1, color: '#e9f2f4', rim: .3 });
  // the sides of the opening, under the hall's floor, go on in the same ribs
  T.in(id, () => { const y0 = deep.h, y1 = hall.y-deep.y, half = 28.4; for (const d of [-1, 1]) { const P = [[-half, y0, d*(B-.03)], [half, y0, d*(B-.03)], [half, y1, d*(B-.03)], [-half, y1, d*(B-.03)]]; k.quad(...(d < 0 ? P : [P[1], P[0], P[3], P[2]]), rib, { uv: [[y0, 0], [y0, 2*half], [y1, 2*half], [y1, 0]] }); } });
  // over and beside the doors a patchwork of glowing glass and dark panels, two rows, no two alike
  const glow = [mat(M.lampSoft, '#e9ea9c', { glow: 1.2 }), mat(M.lampSoft, '#cddc92', { glow: .95 }), mat(M.lampSoft, '#8fc3a0', { glow: .7 })], dim = [mat(M.gloss, '#3c403f', { rough: .35 }), mat(M.gloss, '#2b2e2e', { rough: .35 })];
  T.over(id, 0, (H, h) => [[.33, H+.03], [.33, h]], dim[1]);
  T.doors(id, (L, H, h) => { const y0 = H+.08, y1 = h-.06, mid = (y0+y1)/2; for (const row of [0, 1]) { let x = -L/2+.4, n = row, bend = 0; while (x < L/2-.8) { const w = Math.min(1.1+G()*1.5, L/2-.4-x), lit = (n++)%2 == 0, skew = (G()-.5)*.34, a = mid+bend, b = mid+skew, z = .37+G()*.1, [lo0, hi0, lo1, hi1] = row ? [a, y1, b, y1] : [y0, a, y0, b], mt = lit ? glow[Math.floor(G()*3)] : dim[Math.floor(G()*2)]; bend = skew; const g = .035; k.quad([x+g, lo0+g, z], [x+w-g, lo1+g, z], [x+w-g, hi1-g, z], [x+g, hi0-g, z], mt); x += w; } } });
  // the floor: long tiles of green, turquoise and royal blue at slight angles, thin dark strips between some
  const tiles = ['#04553f', '#04553f', '#066a60', '#055c74', '#0b2f8a', '#0b2f8a', '#1046a4'].map(c => mat(M.granite, c, { size: [9, 9], rough: .45 })); let j = 0;
  for (let t = -5.96; t < 5.9; t += 1.49, j++) { let x = -35.5, tilt = 0; while (x < 35.4) { const L = 1.7+G()*2.2, e = Math.min(35.5, x+L), next = e >= 35.5 ? 0 : (G()-.5)*.7; T.inlay(id, [[x+tilt, t], [e+next, t], [e-next, t+1.49], [x-tilt, t+1.49]], tiles[Math.floor(G()*7)], .0021); if (G() < .22) T.inlay(id, [[x+.2, t+.7], [x+.2+L*.8, t+.64], [x+.2+L*.8, t+.74], [x+.2, t+.8]], black, .0036); x = e; tilt = next; } }
  // the hall at the street: pale floor with dark stones, boards on the walls
  const bk = mat(M.granite, '#4a4744'); for (const [a, b] of [[-49, -32], [32, 49]]) T.blocks('CC', [a, -9, b, 9], { step: [4.2, 3.4], size: [2.6, .9], shift: .5, mt: bk });
  T.clad('CC', board, { y0: 3.1 });
  // ---- the two mouths, under the one long ceiling of the shell
  T.Z(plan.levels.find(l => l.kind == 'walkway')); const lamp = mat(M.lamp, null, { glow: 2.6 }), glass = { alpha: .16, color: '#8fb3ac' };
  for (const e of plan.exits) { const d = Math.sign(e.top.s), lip = d > 0 ? EAST : WEST, end = d > 0 ? 52.65 : -52.4, fy = s => T.ground?.(s) ?? hall.y+(e.top.y-hall.y)*clamp((s-end)/(e.top.s-end));
    for (const side of [-1, 1]) for (let i = 0; i < 10; i++) { const a = end+(lip-end)*i/10, b = end+(lip-end)*(i+1)/10, m = (a+b)/2, t = (foot(m, side)+inner(m, side, 0))/2; k.solid(m, t, Math.abs(b-a)+.2, thick(m)+.2, -1.5, 4, Math.atan2(foot(b, side)-foot(a, side), b-a)); }
    for (let i = 0; i < 8; i++) for (let n = 0; n < 4; n++) { const s = end+(lip-end)*(i+.7)/8.4, y = under(s, end, lip), a = inner(s, -1, y), b = inner(s, 1, y), f = (n+.5+(i%2 ? .18 : -.18))/4; k.instance('stadium-spot', s, y-.03, a+(b-a)*f, 0, g => g.cyl(0, 0, -.03, .01, .15, .15, lamp, { n: 12, cap0: true })); }
    // the glass screen before the gates, open in the middle
    const a = inner(end, -1, 2)+.05, b = inner(end, 1, 2)-.05; for (const [p, r] of [[a, -5.2], [5.2, b]]) { const n = Math.max(1, Math.round((r-p)/1.5)); for (let i = 0; i < n; i++) { const x = p+(r-p)*i/n, z = p+(r-p)*(i+1)/n; k.glass([end, hall.y, x], [end, hall.y, z], [end, 3.35, z], [end, 3.35, x], glass); k.box(end, hall.y, x, .08, 3.2, .06, steel); } k.box(end, hall.y, r, .1, 3.2, .1, steel); k.solid(end, (p+r)/2, .15, r-p, 0, 3); }
    for (const v of [-2.6, 0, 2.6]) k.box(end, hall.y+2.55, v, .06, .65, .05, steel); k.at(end+d*.12, 2.98, 0, d > 0 ? -PI/2 : PI/2, () => k.at(0, 0, 0, PI, () => entranceBoard(k, { station: 'stadium', codes: ['CC6'], exit: e.code, w: 6.4, h: .56 })));
    // on the hollow side: a wall of pictures and the doors of the staff rooms, let into the boards
    const wall = (s0, w, h, y, draw, name) => { const s = s0, t = inner(s, -1, y), yaw = Math.atan2(inner(s+1, -1, y)-inner(s-1, -1, y), 2); k.at(s, fy(s), t+.1, yaw, () => { if (draw) { k.box(0, y-h/2-.12, -.04, w+.24, h+.24, .16, black); k.sign(k.text.cell(name, w, h, draw, { ppm: 70 }), 0, y, .06, w, h, { glow: .9 }); } else { k.box(0, 0, -.05, w, h, .2, mat(M.gloss, '#2c2a29', { rough: .6 })); k.box(0, h, -.02, w+.2, .1, .3, steel); for (let i = 1; i < 3; i++) k.box(-w/2+w*i/3, 0, .06, .04, h, .03, steel); } }); };
    wall(end+d*17, 8.5, 2.6, 1.75, (g, W, H) => { const c = g.createLinearGradient(0, 0, W, H); c.addColorStop(0, '#0d2f6b'); c.addColorStop(1, '#1579a8'); g.fillStyle = c; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffffff30'; g.lineWidth = H*.05; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(W*.86, H*.9, H*(.3+i*.2), 0, 7); g.stroke(); } g.fillStyle = '#fff'; g.font = `700 ${H*.24}px "Noto Sans",Arial,sans-serif`; g.fillText('Match day starts here', W*.05, H*.44); g.font = `400 ${H*.13}px "Noto Sans",Arial,sans-serif`; g.fillText('Two minutes\u2019 walk to your seat', W*.05, H*.68); }, 'stadium-pictures');
    wall(end+d*29, 5.4, 2.7, 1.35, null); wall(end+d*8, 3.2, 2.7, 1.35, null);
    // the station's name, long and green on the straight flank beside the mouth
    { const s = lip-d*9, y = 2.9, t = outer(s, 1, y)+.07; k.at(s, fy(lip)+y, t, 0, () => entranceBoard(k, { station: 'stadium', codes: ['CC6'], exit: e.code, w: 6, h: .62, wall: true })); }
    // rails beside the hollow wall
    for (const v of [.5, .95]) { let p = null; for (let i = 0; i <= 6; i++) { const s = end+(lip-end)*(.45+.5*i/6), c = [s, fy(s)+v, inner(s, -1, 0)+2.2]; if (p) k.beam(p, c, .05, .05, steel); if (v > .9) k.cyl(s, c[2], fy(s), fy(s)+.95, .03, .03, steel, { n: 8 }); p = c; } }
  }
}
