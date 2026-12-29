// Processor time the traffic simulation takes for a step, in the browser's worker as a visitor would have it. URL=... node test/tools/trafficstep.ts [seconds]   PHONE=1 for a phone's screen and number of vehicles
import puppeteer from 'puppeteer-core';
const phone = !!process.env['PHONE'], b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: phone ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 2 } });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('[error]', String(e)));
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
const views = { downtown: [30150, 29550, 900, .6, .5], heartland: [38000, 38000, 1500, 1, .4] };
for (const [name, a] of Object.entries(views)) console.log(phone ? 'phone  ' : 'desktop', name.padEnd(10), await p.evaluate(async (a, s) => {
  const c = (window as any).__city, o = { x: a[0], y: a[1], dist: a[2], yaw: a[3], pitch: a[4] }, wait = (ms: number) => new Promise((f) => setTimeout(f, ms)); Object.assign(c.cam.goal, o); Object.assign(c.cam.cur, o); c.invalidate(); if (!c.cars) { document.getElementById('cars')!.click(); while (!c.cars?.count) await wait(20); }
  const t: number[] = []; let last = -1; const end = performance.now() + s * 1000; while (performance.now() < end) { if (c.cars.ms !== last) t.push(last = c.cars.ms); await wait(15); }
  const q = (v: number[], f: number) => [...v].sort((x, y) => x - y)[Math.floor(v.length * f)]!.toFixed(1), late = t.slice(t.length >> 1); return `${c.cars.count} vehicles, ms a step: median ${q(late, .5)}, p95 ${q(late, .95)}, worst ${q(t, .999)}`;
}, a, +(process.argv[2] ?? 20)));
await b.close();
