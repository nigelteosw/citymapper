// Orbits several viewpoints and reports frame rate and GPU time. node test/tools/bench.ts
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--window-size=1440,900', '--disable-frame-rate-limit', '--disable-gpu-vsync'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 } });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('[error]', String(e)));
await p.goto(process.env['URL'] ?? 'http://localhost:5199/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
const views = { street: [29900, 30300, 300, 0, .12], downtown: [30150, 29550, 2700, -.75, .5], oblique: [29500, 31000, 6000, .3, .25], heartland: [38000, 38000, 1500, 1, .4], island: [28000, 37000, 45000, 0, .9], topdown: [30000, 31000, 5000, 0, 1.57], station: [35600, 33560, 300, .6, .6] };
for (const [name, a] of Object.entries(views)) {
  const r = await p.evaluate(async (a, fixed) => {
    const c = (window as any).__city, g = c.cam.goal; const s = { x: a[0], y: a[1], dist: a[2], yaw: a[3], pitch: a[4] }; Object.assign(g, s); Object.assign(c.cam.cur, s); c.loader.look(); while (c.loader.remaining) await new Promise((r) => setTimeout(r, 50));
    const gpu: number[] = [], sc: number[] = [], cpu: number[] = []; let n = 0; const t0 = performance.now(), render = c.r.render.bind(c.r);
    c.r.render = (cam: unknown) => { if (fixed) c.r.scale = 1; const t = performance.now(); render(cam); cpu.push(performance.now() - t); };
    while (performance.now() - t0 < 2500) { g.yaw += .006; c.invalidate(); await new Promise(requestAnimationFrame); n++; gpu.push(c.r.stats.gpuMs); sc.push(c.r.scale); }
    c.r.render = render; const med = (v: number[]) => v.slice(v.length >> 1 >> 1).sort((x, y) => x - y)[Math.floor(v.length * .75 / 2)]!;
    return { fps: Math.round(n / 2.5), gpu: +med(gpu).toFixed(1), cpu: +med(cpu).toFixed(2), scale: +med(sc).toFixed(2), Mtris: +(c.r.stats.tris / 1e6).toFixed(1) };
  }, a, !process.env['ADAPT']);
  console.log(name.padEnd(10), JSON.stringify(r));
}
await b.close();
