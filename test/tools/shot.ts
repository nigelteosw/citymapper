// Drives the real app in Chrome on the real GPU. node test/tools/shot.ts <outdir> [name=x,y,dist,yaw,pitch,hour[,mode]]...
import puppeteer from 'puppeteer-core';
const [out, ...views] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal', '--window-size=1440,900'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 } });
const p = await b.newPage();
p.on('console', (m) => { if (m.type() !== 'debug' && !m.text().includes('[vite]')) console.log('[page]', m.text().slice(0, 1500)); }); p.on('pageerror', (e) => console.log('[error]', String(e)));
const t0 = Date.now();
await p.goto(process.env['URL'] ?? 'http://localhost:5199/');
await p.waitForFunction('window.__city', { timeout: 20000 }).catch(() => console.log('app did not start'));
await p.waitForFunction('window.__city.loader.remaining === 0', { timeout: 90000 }).catch(() => console.log('tiles did not finish'));
console.log('first view loaded after', Date.now() - t0, 'ms');
for (const v of views) {
  const [name, s] = v.split('=') as [string, string], a = s.split(',').map(Number);
  await p.evaluate(async (a) => {
    const c = (window as any).__city; const pose = { x: a[0], y: a[1], dist: a[2], yaw: a[3], pitch: a[4] }; Object.assign(c.cam.goal, pose); Object.assign(c.cam.cur, pose); c.loader.look(); while (c.loader.remaining) await new Promise((r) => setTimeout(r, 50));
    const h = document.getElementById('hour') as HTMLInputElement; h.value = String(a[5] ?? 10); h.oninput!(new Event('input') as InputEvent);
    const m = document.getElementById('mode') as HTMLSelectElement; m.value = String(a[6] ?? 0); m.onchange!(new Event('change'));
  }, a);
  await new Promise((r) => setTimeout(r, 900));
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, await p.$eval('#stats', (e) => e.textContent));
}
await b.close();
