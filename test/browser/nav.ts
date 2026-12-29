// Navigation with real input. URL=... node test/browser/nav.ts <outdir>
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const out = process.argv[2]!, b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1280, height: 800, deviceScaleFactor: 2 } });
const ctx = b.defaultBrowserContext(); await ctx.overridePermissions(new URL(process.env['URL']!).origin, ['geolocation']);
const p = await b.newPage(), errors: string[] = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.setGeolocation({ latitude: 1.3521, longitude: 103.9448 });
await p.goto(process.env['URL']!); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 60000 });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), pose = () => p.evaluate(() => ({ ...(window as any).__city.cam.goal, walk: (window as any).__city.cam.walk })), shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` });
assert.equal(await p.$eval('#hint', (e) => (e as HTMLElement).hidden), false, 'hint shown'); await shot('nav1');
await p.click('#q'); await wait(150); await shot('nav2'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await wait(2500);
const g = await pose(); assert.ok(Math.abs(g.x - 31420) < 5, 'suggested place'); await p.goBack(); await wait(3500); assert.ok(Math.abs((await pose()).x - 30150) < 5, 'Back returns');
const m = (await (await p.$('#mini'))!.boundingBox())!; await p.mouse.click(m.x + m.width * .84, m.y + m.height * .43); await wait(3500); assert.ok((await pose()).x > 44000, 'minimap');
const d = (await pose()).dist; await p.click('#zin'); await wait(500); assert.ok((await pose()).dist < d * .7, 'zoom button');
await p.click('#locate'); await wait(3500); const l = await pose(); assert.ok(Math.hypot(l.x - 40410, l.y - 37130) < 200, 'locate ' + l.x + ',' + l.y);
await p.click('#walk'); await p.mouse.click(620, 430); await wait(3000); const w = await pose(); assert.ok(w.walk, 'walking'); await shot('nav3');
await p.focus('#gl'); await p.keyboard.down('w'); await wait(1200); await p.keyboard.up('w'); const w2 = await pose(); console.log('walked', Math.hypot(w2.x - w.x, w2.y - w.y).toFixed(1), 'm');
await p.keyboard.press('Escape'); await wait(1800); assert.ok(!(await pose()).walk, 'left street');
assert.deepEqual(errors, []); console.log('ok: hint, places, back, minimap, zoom, locate, walk, leave'); await b.close();
