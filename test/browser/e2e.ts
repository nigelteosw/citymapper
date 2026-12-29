// Real input against the running app. URL=... node test/browser/e2e.ts <screenshot>
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1280, height: 800, deviceScaleFactor: 2 } });
const p = await b.newPage(), errors: string[] = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let bytes = 0; p.on('response', (r) => { bytes += +(r.headers()['content-length'] ?? 0); });
const t0 = Date.now(); await p.goto(process.env['URL']!); await p.waitForFunction('window.__city?.r.stats.tris > 1e5'); console.log('first view drawn', Date.now() - t0, 'ms,', (bytes / 1e6).toFixed(1), 'MB');
await p.waitForFunction('window.__city.loader.remaining === 0'); console.log('view complete', Date.now() - t0, 'ms,', (bytes / 1e6).toFixed(1), 'MB');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), pose = () => p.evaluate(() => ({ ...(window as any).__city.cam.goal }));
await p.type('#q', 'pinnacle duxton'); await wait(100); await p.keyboard.press('Enter'); await wait(1500);
await p.mouse.click(640, 400); await p.waitForSelector('#card:not([hidden])', { timeout: 5000 }); await wait(300);
console.log('card:', (await p.$eval('#card', (e) => (e as HTMLElement).innerText)).replace(/\n+/g, ' | ')); await p.screenshot({ path: process.argv[2]! as `${string}.png` });
const a = await pose(); await p.mouse.move(640, 500); await p.mouse.down(); await p.mouse.move(740, 540, { steps: 6 }); await p.mouse.up(); const c = await pose(); assert.ok(Math.hypot(a.x - c.x, a.y - c.y) > 20, 'pan');
await p.mouse.down({ button: 'right' }); await p.mouse.move(840, 560, { steps: 6 }); await p.mouse.up({ button: 'right' }); const d = await pose(); assert.ok(Math.abs(d.yaw - c.yaw) > .2, 'orbit');
await p.mouse.wheel({ deltaY: 400 }); await wait(100); const e = await pose(); assert.ok(e.dist > d.dist * 1.1, 'zoom');
await p.waitForFunction('window.__city.loader.queue.length === 0', { timeout: 60000 }); await wait(1500); const idle = await p.evaluate(async () => { const r = (window as any).__city.r, f = r.render.bind(r); let n = 0; r.render = (x: unknown) => { n++; f(x); }; await new Promise((s) => setTimeout(s, 1000)); r.render = f; return n; }); assert.equal(idle, 0, 'no frames drawn at rest');
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }); await wait(500); await p.screenshot({ path: process.argv[2]!.replace('.png', '-phone.png') as `${string}.png` });
assert.deepEqual(errors, []); console.log('ok: search, pick, pan, orbit, zoom, idle, no errors'); await b.close();
