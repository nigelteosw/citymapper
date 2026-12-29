// Screenshots of traffic and lamps. URL=... node test/tools/streets.ts <outdir> [name=x,y,dist,yaw,pitch,hour]...   PHONE=1 for a phone's screen, OFF=1 without vehicles
import puppeteer from 'puppeteer-core';
const [out, ...views] = process.argv.slice(2), phone = !!process.env['PHONE'];
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: phone ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1440, height: 900, deviceScaleFactor: 2 } });
const p = await b.newPage(); p.on('console', (m) => { if (m.type() !== 'debug' && !m.text().includes('[vite]')) console.log('[page]', m.text().slice(0, 1500)); }); p.on('pageerror', (e) => console.log('[error]', String(e)));
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
if (!process.env['OFF']) await p.evaluate(() => (document.getElementById('cars') as HTMLButtonElement).click());
for (const v of views) {
  const [name, s] = v.split('=') as [string, string], a = s.split(',').map(Number);
  await p.evaluate(async (a) => {
    const c = (window as any).__city, pose = { x: a[0], y: a[1], dist: a[2], yaw: a[3], pitch: a[4] }; Object.assign(c.cam.goal, pose); Object.assign(c.cam.cur, pose); c.invalidate(); c.loader.look(); while (c.loader.remaining) await new Promise((r) => setTimeout(r, 50));
    const h = document.getElementById('hour') as HTMLInputElement; h.value = String(a[5] ?? 10); h.oninput!(new Event('input') as InputEvent);
  }, a);
  await new Promise((r) => setTimeout(r, 2500)); await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, await p.evaluate(() => { const { cars, r } = (window as any).__city; return JSON.stringify({ vehicles: cars?.count, near: cars?.near, range: Math.round(cars?.range), step: cars?.ms, lamps: r.scenery[0]?.drawn, gpu: r.stats.gpuMs, tris: cars?.triangles }); }));
}
await b.close();
