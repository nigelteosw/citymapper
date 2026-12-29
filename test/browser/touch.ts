// Touch gestures with real input on a phone-sized screen. URL=... node test/browser/touch.ts
// Slip is how far, in pixels, the ground has moved from under the fingers that hold it.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } });
const p = await b.newPage(), errors: string[] = []; p.on('pageerror', (e) => errors.push(String(e)));
await p.goto(process.env['URL']!); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
const cdp = await p.createCDPSession(), wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
type P = [number, number];
const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', pts: P[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
const pose = () => p.evaluate(() => ({ ...(window as any).__city.cam.cur }));
const reset = async () => { await p.evaluate(() => { const c = (window as any).__city; c.cam.interrupt(); Object.assign(c.cam.goal, { x: 30150, y: 29550, dist: 2700, yaw: -.75, pitch: .8 }); Object.assign(c.cam.cur, c.cam.goal); c.invalidate(); }); await wait(400); };
const ground = ([x, y]: P) => p.evaluate((x, y) => (window as any).__city.cam.hit(x, y) as P, x, y);
const slip = (g: P, [x, y]: P) => p.evaluate((g, x, y) => { const c = (window as any).__city.cam, s = c.project(g[0], g[1], c.z); return Math.hypot(s[0] - x, s[1] - y); }, g, x, y);
const drag = async (path: (t: number) => P[], steps = 20) => { await send('touchStart', path(0)); for (let i = 1; i <= steps; i++) { await send('touchMove', path(i / steps)); await wait(12); } };
const failed: string[] = [], check = (ok: boolean, what: string) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed.push(what); };

await reset(); let g = await ground([200, 400]);
await drag((t) => [[200 - 80 * t, 400 + 200 * t]]); let s = await slip(g, [120, 600]); check(s < 25, `one finger, still moving: slip ${s.toFixed(0)} px`);
const before = await pose(); await send('touchEnd', []); await wait(700); let q = await pose();
check(Math.hypot(q.x - before.x, q.y - before.y) > 100, `flick carries on ${Math.hypot(q.x - before.x, q.y - before.y).toFixed(0)} m`);

await reset(); await drag((t) => [[200, 400 + 150 * t]]); await wait(300); const still = await pose(); await send('touchEnd', []); await wait(400); q = await pose();
check(Math.hypot(q.x - still.x, q.y - still.y) < 2, 'stopping before lifting does not carry on');

await reset(); let a = await pose(); g = await ground([195, 420]);
await drag((t) => [[165 - 80 * t, 370 - 110 * t], [225 + 80 * t, 470 + 110 * t]]); await wait(300); s = await slip(g, [195, 420]); q = await pose();
check(q.dist < a.dist * .5, `pinch zooms to ${(q.dist / a.dist).toFixed(2)}`); check(s < 12, `pinch: slip ${s.toFixed(0)} px`);
check(Math.abs(q.yaw - a.yaw) + Math.abs(q.pitch - a.pitch) < .02, `pinch does not turn or tilt (${(q.yaw - a.yaw).toFixed(3)}, ${(q.pitch - a.pitch).toFixed(3)})`); await send('touchEnd', []);

await reset(); a = await pose(); g = await ground([195, 420]);
await drag((t) => [[140 + 90 * t, 360 + 30 * t], [250 + 90 * t, 480 + 30 * t]]); await wait(300); s = await slip(g, [285, 450]); check(s < 12, `two fingers pan: slip ${s.toFixed(0)} px`); await send('touchEnd', []);

await reset(); a = await pose();
await drag((t) => [[195 - 80 * Math.cos(t), 420 - 80 * Math.sin(t)], [195 + 80 * Math.cos(t), 420 + 80 * Math.sin(t)]]); await wait(300); q = await pose(); check(a.yaw - q.yaw > .7, `twist turns ${(q.yaw - a.yaw).toFixed(2)}`); await send('touchEnd', []);

await reset(); a = await pose();
await drag((t) => [[130, 400 - 120 * t], [260, 405 - 120 * t]]); await wait(300); q = await pose(); check(Math.abs(q.pitch - a.pitch) > .2 && Math.abs(q.dist / a.dist - 1) < .02, `two fingers up tilts ${(q.pitch - a.pitch).toFixed(2)}`); await send('touchEnd', []);

// Land uses can be picked from the one-line legend, and all shown again.
await reset(); await p.evaluate(() => document.getElementById('plan')!.click()); await p.waitForSelector('#strip [data-zones]', { visible: true, timeout: 30000 });
const picked = () => p.evaluate(() => [document.body.classList.contains('picking'), document.querySelectorAll('#legend [aria-pressed=true]').length] as const);
await p.tap('#strip [data-zones]'); await p.waitForSelector('#strip .all', { visible: true }); let on = await picked(); check(on[0] && on[1] > 0, `a tap on the legend highlights ${on[1]} land use(s)`);
await wait(900); if (process.env['OUT']) await p.screenshot({ path: process.env['OUT'] + '/pick-strip.png' });
await p.tap('#more'); await wait(300); await p.tap('#legend [data-zones="Park"]'); await wait(900); check((await picked())[1] === on[1] + 1, 'the whole legend adds another'); if (process.env['OUT']) await p.screenshot({ path: process.env['OUT'] + '/pick-key.png' });
await p.tap('#legend .all'); await wait(300); on = await picked(); check(!on[0] && !on[1], 'Show all clears them'); await p.evaluate(() => document.getElementById('plan')!.click()); await wait(400);

// Frames that the GPU is slow to finish make the app lower its resolution, as a phone would.
await reset(); await p.evaluate(() => { const r = (window as any).__city.r, f = r.render; Object.defineProperty(r, 'took', { get: () => 32, set() {} }); r.render = function (k: unknown) { const t = performance.now(); while (performance.now() - t < 30); f.call(r, k); }; });
const smooth = () => p.evaluate(() => (window as any).__city.r.smooth as boolean);
const scale = () => p.evaluate(() => (window as any).__city.r.scale as number);
await drag((t) => [[200, 400 + 60 * t]], 40); const low = await scale(); check(!await smooth(), 'edges are not smoothed while moving'); await wait(700); const rest = await scale(); check(low < 1 && rest < 1, `resolution holds while a finger rests (${low}, then ${rest})`);
await send('touchEnd', []); await wait(600);
check(await scale() === 1 && await smooth(), 'full resolution and smooth edges after lifting');
await b.close(); assert.deepEqual(errors, []); assert.deepEqual(failed, []);
