// What street lamps and vehicles add to a frame, at 2880x1800, taking turns so that the GPU's clock affects all alike. URL=... node test/cost.ts   PHONE=1 for a phone's screen
import puppeteer from 'puppeteer-core';
const phone = !!process.env['PHONE'], b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: phone ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 2 } });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('[error]', String(e)));
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 }); await p.evaluate(() => document.getElementById('cars')!.click());
const views = { street: [29900, 30300, 300, 0, .12, 10], 'street, night': [29900, 30300, 300, 0, .12, 21], downtown: [30150, 29550, 2700, -.75, .5, 10], heartland: [38000, 38000, 1500, 1, .4, 10], 'heartland, night': [38000, 38000, 1500, 1, .4, 21], oblique: [29500, 31000, 6000, .3, .25, 10] };
console.log('GPU and CPU ms for a frame: city | + lamps | + lamps and vehicles.   Then vehicles alone, over a city at rest');
for (const [name, a] of Object.entries(views)) console.log(name.padEnd(17), await p.evaluate(async (a) => {
  const c = (window as any).__city, { cam, r, loader } = c, pose = { x: a[0], y: a[1], dist: a[2], yaw: a[3], pitch: a[4] }, h = document.getElementById('hour') as HTMLInputElement, wait = (ms: number) => new Promise((f) => setTimeout(f, ms));
  h.value = String(a[5]); h.oninput!(new Event('input') as InputEvent); Object.assign(cam.goal, pose); Object.assign(cam.cur, pose); cam.update(0); c.invalidate(); loader.look(); while (loader.remaining) await wait(50); await wait(2500);
  const lamps = [...r.scenery], cars = r.moving, own = r.animate; r.animate = () => {};
  const set = (k: number) => { r.scenery.length = 0; if (k) r.scenery.push(...lamps); r.moving = k > 1 ? cars : undefined; };
  const burst = async (draw: () => void) => { const t = performance.now(); let cpu = 0; for (let i = 0; i < 12; i++) { const s = performance.now(); draw(); cpu += performance.now() - s; if (i % 3 === 2) await r.device.queue.onSubmittedWorkDone(); } return [(performance.now() - t) / 12, cpu / 12]; };
  const med = (v: number[]) => [...v].sort((x, y) => x - y)[v.length >> 1]!.toFixed(2), show = (t: number[][][]) => t.map((v) => med(v.map((x) => x[0]!))).join(' | '), out: string[] = [];
  for (const smooth of [false, true]) {
    r.smooth = smooth; r.scale = 1; const t: number[][][] = [[], [], []];
    for (let round = 0; round < 9; round++) for (const k of [0, 1, 2]) { set(k); r.render(cam); await r.device.queue.onSubmittedWorkDone(); const v = await burst(() => r.render(cam)); if (round) t[k]!.push(v); }
    out.push(`${smooth ? 'at rest' : 'moving'} ${show(t)}`);
  }
  const t: number[][] = []; for (let i = 0; i < 8; i++) t.push(await burst(() => own.call(r, cam))); r.animate = own; c.invalidate();
  return `${out.join('   ')}   vehicles alone ${med(t.map((v) => v[0]!))} (CPU ${med(t.map((v) => v[1]!))})   ${c.cars.count} vehicles, ${lamps[0]?.drawn} lamps`;
}, a));
await b.close();
