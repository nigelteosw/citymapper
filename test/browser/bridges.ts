// Walks over bridges with real input. URL=... node test/browser/bridges.ts <outdir>
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const out = process.argv[2]!, b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1280, height: 800, deviceScaleFactor: 1 } });
const p = await b.newPage(), errors: string[] = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto(process.env['URL']!); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 60000 });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Height of the eye over the bare ground, and where it is. */
const eye = () => p.evaluate(() => { const c = (window as any).__city, [x, y, z] = c.cam.eye; return { x, y, up: z - c.ground(x, y), feet: c.walker.feet - c.ground(x, y), walk: c.cam.walk }; });
const stand = async (x: number, y: number, yaw: number) => {
  await p.keyboard.press('Escape'); await wait(1500);
  await p.evaluate((a) => { const c = (window as any).__city; Object.assign(c.cam.goal, a); Object.assign(c.cam.cur, a); c.invalidate(); c.loader.look(); }, { x, y, dist: 220, yaw, pitch: 1.1 });
  await wait(300); await p.waitForFunction('window.__city.loader.remaining === 0', { timeout: 60000 }); await wait(200);
  await p.click('#walk'); const at = await p.evaluate(([x, y]) => { const c = (window as any).__city, f = c.surfaces.at(x, y, 1e3); return c.cam.project(x, y, f.z); }, [x, y] as const) as number[];
  await p.mouse.click(at[0]!, at[1]!); await p.waitForFunction('window.__city.cam.walk', { timeout: 8000 }); await wait(700);
};
const spots = JSON.parse(process.env['SPOTS'] ?? '[]') as [string, number, number, number, number][];
for (const [name, x, y, yaw, seconds] of spots) {
  await stand(x, y, yaw); const a = await eye(); await p.screenshot({ path: `${out}/${name}-1.png` }); await p.focus('#gl'); await p.keyboard.down('w'); await wait(seconds * 1000); await p.keyboard.up('w'); await wait(500); const c = await eye(); await p.screenshot({ path: `${out}/${name}-2.png` });
  console.log(name, 'stood', a.feet.toFixed(1), 'm up, eye', a.up.toFixed(1), '; walked', Math.hypot(a.x - c.x, a.y - c.y).toFixed(0), 'm to', c.feet.toFixed(1), 'm up');
}
assert.deepEqual(errors, []); await b.close();
