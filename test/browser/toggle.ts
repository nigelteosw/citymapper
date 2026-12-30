// Vehicles keep moving while the view rests, draw nothing when out of sight, and leave nothing behind when switched off. URL=... node test/browser/toggle.ts
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1440, height: 900 } });
const p = await b.newPage(), bad: string[] = []; let failed = 0; p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') bad.push(m.text().slice(0, 300)); });
const got: string[] = []; p.on('request', (q) => { if (/traffic|vehicles/.test(q.url())) got.push(q.url()); });
const check = (what: string, ok: boolean, seen: unknown) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, JSON.stringify(seen)); };
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
await p.evaluate(() => {
  const w = window as any, { r } = w.__city; w.n = { render: 0, animate: 0, made: 0, freed: 0 };
  for (const k of ['render', 'animate'] as const) { const f = r[k]; r[k] = function (...a: unknown[]) { w.n[k]++; return f.apply(r, a); }; }
  for (const k of ['createBuffer', 'createTexture'] as const) { const f = r.device[k].bind(r.device); r.device[k] = (d: any) => { const o = f(d), end = o.destroy.bind(o); w.n.made++; o.destroy = () => { w.n.freed++; end(); }; return o; }; }
  w.go = (o: object) => { w.__city.cam.interrupt(); /* a click may have set off a flight */ Object.assign(w.__city.cam.goal, o); Object.assign(w.__city.cam.cur, o); w.__city.invalidate(); };
});
const wait = (ms: number) => new Promise((f) => setTimeout(f, ms)), click = () => p.evaluate(() => document.getElementById('cars')!.click());
const frames = async (ms: number) => { await p.evaluate(() => { const { n } = window as any; n.render = n.animate = 0; }); await wait(ms); return p.evaluate(() => { const { render, animate } = (window as any).n; return { render, animate }; }); };
// trains are always on: from afar they are redrawn only as often as they can be seen to move. Then they are held still, to look at the vehicles alone.
await p.waitForFunction('window.__city.rail?.drawn', { timeout: 20000 }); await p.evaluate(() => (window as any).go({ dist: 45000 })); await wait(4000); let f = await frames(2000); check('trains far off are seldom redrawn', f.render === 0 && f.animate < 12, f);
await p.evaluate(() => (window as any).go({ x: 30150, y: 29550, dist: 900 })); await wait(3500); f = await frames(1000); check('trains under the ground are not drawn at all', f.render + f.animate === 0, f);
const gone = () => p.evaluate(() => (window as any).__city.rail.trains.reduce((a: number, t: any) => a + (t.v > 0 ? t.s : 0), 0)); const g0 = await gone(); await wait(1500); const g1 = await gone(); check('but go on, so that one can arrive', g0 !== g1, [g0, g1]);
const near = () => p.evaluate(() => { const w = window as any, R = w.__city.rail, t = R.trains.find((t: any) => t.v > 8 && R.out(t)), at = R.where(t); w.go({ x: at.x, y: at.y, dist: 900 }); });
await near(); await wait(2500); f = await frames(1000); check('and often from near', f.animate > 20, f);
console.log('     one repaint of the trains takes the GPU', await p.evaluate(() => (window as any).__city.r.stats.gpuMs.toFixed(2)), 'ms');
await wait(31000); f = await frames(2000); check('and not at all once the map is left alone', f.render + f.animate === 0, f);
await near(); await p.mouse.move(500, 300); await p.mouse.move(520, 310); await wait(2500); f = await frames(1000); check('until it is used again', f.animate > 15, f);
await p.evaluate(() => { (window as any).__city.rail.advance = () => false; }); await wait(1500); f = await frames(1000); check('nothing is drawn while off and at rest', f.render + f.animate === 0, f); check('nothing for vehicles is fetched while off', !got.length, got);
await p.evaluate(() => (window as any).go({ x: 30150, y: 29550, dist: 900 })); await click(); await p.waitForFunction('window.__city.cars?.count > 500', { timeout: 20000 }); await wait(2000);
f = await frames(2000); check('at rest only vehicles are drawn', f.render <= 1 && f.animate > 60, f);
for (let i = 0; i < 5; i++) { await p.mouse.move(700, 400); await p.mouse.down(); await p.mouse.move(760, 430, { steps: 5 }); await p.mouse.up(); await wait(250); }
await wait(2500); f = await frames(1000); check('vehicles go on after moving about', f.render <= 1 && f.animate > 30, f);
await p.mouse.move(700, 400); await p.mouse.down(); await wait(600); f = await frames(1000); check('and under a resting finger', f.render + f.animate > 20, f); await p.mouse.up();
await p.evaluate(() => (window as any).go({ dist: 45000 })); await wait(4000); f = await frames(1000); check('nothing is drawn from too far off to see them', f.render + f.animate === 0, f);
await p.evaluate(() => (window as any).go({ dist: 900 })); await wait(3500); f = await frames(1000); check('and they are back on coming closer', f.animate > 30, f);
await click(); await wait(2000); f = await frames(1000); check('switching off stops all drawing', f.render + f.animate === 0, f);
const count = () => p.evaluate(() => { const { made, freed } = (window as any).n; return made - freed; }), before = await count(), workers = p.workers().length;
for (let i = 0; i < 6; i++) { await click(); await wait(i % 2 ? 60 : 900); await click(); await wait(100); } await wait(1500); const after = await count();
check('switching six more times leaves nothing behind', after === before && p.workers().length === workers && await p.evaluate(() => !(window as any).__city.cars), { before, after, workers: p.workers().length });
check('no errors', !bad.length, bad); await b.close(); process.exit(failed ? 1 : 0);
