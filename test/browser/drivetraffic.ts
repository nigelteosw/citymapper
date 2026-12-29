// Stops in live traffic, runs into it, and drives over a flyover. URL=... node test/browser/drivetraffic.ts <outdir> [queue|ram|flyover]
import puppeteer from 'puppeteer-core';
const out = process.argv[2]!, part = process.argv[3], b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1.5 } });
const p = await b.newPage(), bad: string[] = []; let failed = 0; p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => { if (['error', 'warn'].includes(m.type())) bad.push(m.text().slice(0, 900)); });
const check = (what: string, ok: boolean, seen: unknown) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, JSON.stringify(seen)); }, wait = (ms: number) => new Promise((f) => setTimeout(f, ms)), shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` });
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
await p.click('#drive'); await p.waitForFunction('window.__city.drive', { timeout: 30000 }); await wait(3000);
/** On the long straight piece of wide road nearest to a busy place, that is this far above the ground. */
const go = (low: number, high: number, [x, y] = [30000, 35000]) => p.evaluate((low, high, x, y) => {
  const { drive: d, ground } = (window as any).__city, n = d.roads.net; let best = 1e9, found: any = null;
  for (let e = 0; e < n.roads; e++) { if (n.kmh[e] < 50 || !n.oneway[e] || n.lanes[e] < 2) continue; const a = n.first[e], z = n.first[e + 1] - 1, len = Math.hypot(n.px[z] - n.px[a], n.py[z] - n.py[a]); if (len < 110 || n.length[e] > len * 1.006) continue; const m = a + ((z - a) >> 1), up = [a, m, z].map((k) => n.pz[k] - ground(n.px[k], n.py[k])); if (Math.min(...up) < low || Math.max(...up) > high) continue; const far = Math.hypot(n.px[m] - x, n.py[m] - y); if (far > best) continue;
    const dx = (n.px[z] - n.px[a]) / len, dy = (n.py[z] - n.py[a]) / len; best = far; const at = d.roads.lane(n.px[a] + dx * 40, n.py[a] + dy * 40, Math.atan2(dx, dy), n.pz[a] + (n.pz[z] - n.pz[a]) * 40 / len); found = { ...at, len, up }; }
  if (found) d.place(found); return found;
}, low, high, x, y);
const about = () => p.evaluate(() => { const c = (window as any).__city, d = c.drive.car, s = Math.sin(d.yaw), q = Math.cos(d.yaw), o = c.cars.around(d.x, d.y, 120).filter((v: any) => Math.abs(v.z - d.z) < 2.5).map((v: any) => ({ u: +((v.x - d.x) * s + (v.y - d.y) * q).toFixed(1), l: +((v.x - d.x) * q - (v.y - d.y) * s).toFixed(1), v: +v.v.toFixed(1), long: +v.long.toFixed(1) })); return { x: d.x, y: d.y, z: d.z, v: d.speed, o, fine: c.cars.fine, ms: c.r.stats.gpuMs, scale: c.r.scale, smooth: c.r.smooth }; });
const settle = async () => { await wait(1500); await p.waitForFunction('window.__city.loader.remaining === 0', { timeout: 60000 }); };

let a: any = null;      // the queue forms on a busy lane, where someone always comes within half a minute
if (!part || part === 'queue') {
console.log(await go(-1, 1.5, [31000, 36500])); await settle(); let queue: any = null;
for (let i = 0; i < 24; i++) { await wait(2500); const a = await about(); queue = a.o.filter((v: any) => Math.abs(v.l) < 1.6 && v.u < 0).sort((x: any, y: any) => y.u - x.u); if (queue.length > 1 && queue[0].v < .2 && queue[0].u > -25) break; }
a = await about(); await p.evaluate(() => { const l = (window as any).__city.drive.mount; l.look(Math.PI * .8, .05); }); await wait(200); await shot('t-1-queue'); await p.evaluate(() => { const l = (window as any).__city.drive; l.look.yaw = .5; l.look.pitch = -.2; l.look.at = l.now; l.h.wake(); }); await wait(200); await shot('t-1-low');
check('traffic stops behind you', queue?.length > 0 && queue[0].v < .3 && queue[0].u > -25, queue?.slice(0, 3)); check('nothing drives through you', !a.o.some((v: any) => Math.abs(v.l) < 1.5 && Math.abs(v.u - .1) < v.long + 1.7), a.o.filter((v: any) => Math.abs(v.u) < 9)); check('vehicles beside you are drawn in full', a.fine > 0, a.fine);
}
if (!part || part === 'ram') {
let behind = false;      // the first to stop may be a bus halfway through a change of lane, with nothing straight behind you: then try the next busy lane
for (const at of [[31000, 36500], [30000, 33500], [33000, 37500], [27500, 38000]] as [number, number][]) {
  await go(-1, 1.5, at); await settle(); for (let i = 0; i < 12 && !behind; i++) { await wait(2000); a = await about(); behind = a.o.some((v: any) => Math.abs(v.l) < 1 && v.u < 0 && -v.u - v.long - 2.25 < 5 && v.v < .2); }
  if (behind) break;
}
await p.evaluate(() => { const w = window as any; w.gaps = []; let t = performance.now(); const f = () => { const n = performance.now(); w.gaps.push(n - t); t = n; if (w.gaps.length < 3000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
let least = 9, seen: any = null; await p.keyboard.down('s'); for (let i = 0; i < 16; i++) { await wait(120); a = await about(); for (const v of a.o) if (Math.abs(v.l) < 1.2 && v.u < 0) { const g = -v.u - v.long - 2.25; if (g < least) { least = g; seen = { ...v, mine: a.v }; } } } await shot('t-2-ram'); await p.keyboard.up('s');
check('reversing into the car behind stops you against it', least < .6 && least > -.5, { least, seen }); const x = a; await p.keyboard.down('w'); await wait(6000); await shot('t-3-among'); await p.keyboard.up('w'); a = await about(); check('and you can drive off again', Math.hypot(a.x - x.x, a.y - x.y) > 40, a.v);
const g = await p.evaluate(() => { const g = (window as any).gaps.slice(5).sort((a: number, b: number) => a - b); return { n: g.length, half: g[g.length >> 1], p95: g[Math.floor(g.length * .95)], worst: g.at(-1) }; }); console.log('frames', JSON.stringify(g), 'gpu', a.ms, a.scale, a.smooth);
}
if (!part || part === 'flyover') {
const f = await go(5, 30); console.log(f); await settle(); await p.keyboard.down('w'); const zs: number[] = []; for (let i = 0; i < 14; i++) { await wait(250); const q = await about(); zs.push(+(q.z).toFixed(1)); if (i === 8) await shot('t-4-flyover'); } await p.keyboard.up('w');
check('it stays up on a flyover', !!f && Math.min(...zs) > f.z - 4, zs);
}
check('no errors', !bad.length, bad.slice(0, 4)); await b.close(); process.exit(failed ? 1 : 0);
