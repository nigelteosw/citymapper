// Time to finish each frame while moving, at 2880x1800 full resolution, one frame at a time. URL=... node test/tools/smooth.ts [parts]
// "parts" also shows what the median frame costs with one layer left out; "live" runs the app's own loop instead, as a person would see it.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 } });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('[error]', String(e)));
await p.goto(process.env['URL']!); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 }); await new Promise((r) => setTimeout(r, 1500));
const views: Record<string, number[]> = { street: [29900, 30300, 300, 0, .12], downtown: [30150, 29550, 2700, -.75, .5], heartland: [38000, 38000, 1500, 1, .4], oblique: [29500, 31000, 6000, .3, .25], island: [28000, 37000, 45000, 0, .9] };
const run = (a: number[], move: string, off: string, frames: number) => p.evaluate(async (a, move, off, frames) => {
  const { cam, r } = (window as any).__city, set = (o: object) => { Object.assign(cam.goal, o); Object.assign(cam.cur, cam.goal); cam.update(0); };
  const lit = [...r.lit], shadow = [...r.shadow], kinds: Record<string, number[]> = { walls: [0], roofs: [1], ground: [2], trees: [3, 4, 5] };
  if (kinds[off]) for (const k of kinds[off]!) r.lit[k] = null; if (off === 'shadows') r.shadow.fill(null); if (off === 'everything') r.lit.fill(null);
  const { loader } = (window as any).__city; set({ x: a[0], y: a[1], dist: a[2], yaw: a[3], pitch: a[4] }); loader.look(); while (loader.remaining) await new Promise((r) => setTimeout(r, 50));
  const t: number[] = []; r.scale = 1;
  for (let i = -8; i < frames; i++) {
    const k = i / 60;   // same path whatever the speed: a second of brisk movement at 60 fps
    set({ x: a[0]! + (move === 'pan' ? a[2]! * k * .8 * Math.sin(a[3]!) : 0), y: a[1]! + (move === 'pan' ? a[2]! * k * .8 * Math.cos(a[3]!) : 0), dist: a[2]! * (move === 'zoom' ? 2 ** Math.sin(k * 3) : 1), yaw: a[3]! + (move === 'turn' ? k * .8 : 0), pitch: a[4] });
    const s = performance.now(); r.render(cam); await r.device.queue.onSubmittedWorkDone(); if (i >= 0) t.push(performance.now() - s);
  }
  r.lit = lit; r.shadow = shadow; t.sort((x, y) => x - y); const q = (f: number) => +t[Math.min(t.length - 1, Math.floor(t.length * f))]!.toFixed(1);
  return { median: q(.5), p95: q(.95), worst: q(1) };
}, a, move, off, frames);
if (process.argv[2] === 'live') {
  for (const [n, a] of Object.entries(views)) console.log(n.padEnd(10), JSON.stringify(await p.evaluate(async (a) => {
    const c = (window as any).__city, g = c.cam.goal; Object.assign(g, { x: a[0], y: a[1], dist: a[2], yaw: a[3], pitch: a[4] }); Object.assign(c.cam.cur, g); c.loader.look(); while (c.loader.remaining) await new Promise((r) => setTimeout(r, 50));
    const drawn: number[] = [], render = c.r.render; c.r.render = function (k: unknown) { drawn.push(performance.now()); render.call(c.r, k); };
    const t0 = performance.now(); let scale = 0, n = 0;
    while (performance.now() - t0 < 5000) { const k = (performance.now() - t0) / 1000; g.yaw = a[3]! + k * .5; g.x = a[0]! + a[2]! * .4 * Math.sin(k); g.dist = a[2]! * 2 ** Math.sin(k * 1.3); c.invalidate(); await new Promise(requestAnimationFrame); scale += c.r.scale; n++; }
    c.r.render = render; const d = drawn.slice(1).map((t, i) => t - drawn[i]!).slice(30).sort((x, y) => x - y);   // the first half second is the app settling on a resolution
    return { fps: Math.round(1000 / (d.reduce((x, y) => x + y) / d.length)), p95: +d[Math.floor(d.length * .95)]!.toFixed(1), worst: +d.at(-1)!.toFixed(1), late: d.filter((x) => x > 25).length, of: d.length, resolution: +(scale / n).toFixed(2) };
  }, a)));
  await b.close(); process.exit();
}
for (const [n, a] of Object.entries(views)) {
  const o: string[] = []; for (const m of ['turn', 'pan', 'zoom']) { const s = await run(a, m, '', 90); o.push(`${m} ${s.median} / ${s.p95} / ${s.worst}`); }
  console.log(n.padEnd(10), o.join('   '), '  (ms: median / p95 / worst)');
  if (process.argv[2]) { const q: string[] = []; for (const k of ['walls', 'roofs', 'ground', 'trees', 'shadows', 'everything']) q.push(`no ${k} ${(await run(a, 'turn', k, 30)).median}`); console.log('   ', q.join(' | ')); }
}
await b.close();
