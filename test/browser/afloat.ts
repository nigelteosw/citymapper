// Ships keep moving while the view rests, are redrawn only as often as they shift on the screen, and leave nothing behind when switched off; and what they cost. URL=... node test/browser/afloat.ts
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 } });
const p = await b.newPage(), bad: string[] = []; let failed = 0; p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') bad.push(m.text().slice(0, 300)); });
const check = (what: string, ok: boolean, seen: unknown) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, JSON.stringify(seen)); }, wait = (ms: number) => new Promise((f) => setTimeout(f, ms));
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
await p.evaluate(() => {
  const w = window as any, { r } = w.__city; w.n = { render: 0, animate: 0, made: 0, freed: 0 };
  for (const k of ['render', 'animate'] as const) { const f = r[k]; r[k] = function (...a: unknown[]) { w.n[k]++; return f.apply(r, a); }; }
  const f = r.device.createBuffer.bind(r.device); r.device.createBuffer = (d: any) => { const o = f(d), end = o.destroy.bind(o); w.n.made++; o.destroy = () => { w.n.freed++; end(); }; return o; };
});
const click = () => p.evaluate(() => document.getElementById('ships')!.click());
const go = async (x: number, y: number, dist: number, pitch = .4) => { await p.evaluate(async (o) => { const c = (window as any).__city; Object.assign(c.cam.goal, o); Object.assign(c.cam.cur, o); c.invalidate(); c.loader.look(); await new Promise((r) => setTimeout(r, 300)); while (c.loader.remaining) await new Promise((r) => setTimeout(r, 50)); }, { x, y, dist, pitch, yaw: .6 }); await wait(2500); };
const frames = async (ms = 2000) => { await p.evaluate(() => { const { n } = window as any; n.render = n.animate = 0; }); await wait(ms); return p.evaluate(() => { const { n, __city: { ships: s, moored: m } } = window as any; return { render: n.render, animate: n.animate, sailing: s?.drawn, moored: m?.drawn, triangles: s && s.triangles + m.triangles }; }); };
await go(41500, 29800, 1500); let f = await frames(1000); check('off and at rest, nothing is drawn', f.render + f.animate === 0, f);
await click(); await p.waitForFunction('window.__city.ships', { timeout: 20000 }); const mover = await p.evaluate(() => { const s = (window as any).__city.ships.all.find((k: any) => k.m.kind < 4 && k.at.size === 1 && k.at.way > .8); return [s.at.x, s.at.y]; });
await go(mover[0]!, mover[1]!, 700); f = await frames(); check('close to a ship under way, the city stays still and the ship moves', f.render <= 1 && f.animate > 40, f);
await go(41500, 29800, 16000, .8); f = await frames(); check('far off, ships are redrawn less often than every frame', f.render <= 1 && f.sailing > 5 && f.animate < 120, f); const far = await p.evaluate(() => { const s = (window as any).__city.ships; return new Promise<number>((done) => { let n = 0, k = 0; const own = s.advance.bind(s); s.advance = (...a: unknown[]) => { const v = own(...a); n += s.moved; if (++k === 120) { delete s.advance; done(n / k); } return v; }; }); });
check('and only some of the 155 are worked out in each frame', far < 40, Math.round(far * 10) / 10);
// What is drawn over the kept picture at rest must look as it does when everything is drawn afresh: no part of a ship may show through another.
const worst = await p.evaluate(async () => {
  const c = (window as any).__city, { r, cam, loader, ships } = c, wait = (ms: number) => new Promise((f) => setTimeout(f, ms)), k = document.createElement('canvas'); k.width = 720; k.height = 450; const x = k.getContext('2d', { willReadFrequently: true })!;
  const shot = () => { x.drawImage(r.canvas, 0, 0, 720, 450); return x.getImageData(0, 0, 720, 450).data; }, far = (a: Uint8ClampedArray, b: Uint8ClampedArray) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) > 30) n++; return n; };
  let worst = { share: -1, kind: 0, yaw: 0 }; for (const kind of new Set<number>(ships.all.map((s: any) => s.m.kind))) for (const yaw of [.4, 1.6, 4.7]) {
    const s = ships.all.find((s: any) => s.m.kind === kind), aim = async (ms: number) => { const o = { x: s.at.x, y: s.at.y, dist: Math.max(30, s.long * 1.6), yaw: Math.atan2(s.at.sin, s.at.cos) + yaw, pitch: .5 }; Object.assign(cam.goal, o); Object.assign(cam.cur, o); c.invalidate(); await wait(ms); };
    await aim(100); loader.look(); await wait(150); while (loader.remaining) await wait(30); await aim(250); r.smooth = true;
    r.render(cam); for (let i = 1; i < 9; i++) { ships.advance(Date.now() / 1000 + i * 3, cam); r.animate(cam); } const rest = shot(), moving = r.moving;   // some frames on, so that depth left behind by an earlier one would show
    r.moving = []; r.render(cam); const without = shot(); r.scenery.push(ships); r.render(cam); const afresh = shot(); r.scenery.pop(); r.moving = moving; r.fresh = false;
    const share = far(rest, afresh) / Math.max(1, far(afresh, without)); if (share > worst.share) worst = { share, kind, yaw };
  } return worst;
});
check('at rest no part of a ship shows through another', worst.share >= 0 && worst.share < .005, worst);
// A ship must keep its colours where its simpler shape takes over: the picture just before against the one just after.
const swap = await p.evaluate(async () => {
  const c = (window as any).__city, { r, cam, loader, moored } = c, wait = (ms: number) => new Promise((f) => setTimeout(f, ms)), k = document.createElement('canvas'); k.width = k.height = 220; const x = k.getContext('2d', { willReadFrequently: true })!, moving = r.moving, n = moored.kinds.indexOf(0) * 8, long = 400 * moored.items[n + 4], px = cam.h * devicePixelRatio / (2 * Math.tan(cam.fov / 2)), out: Record<string, number> = {};
  const at = (dist: number) => { const o = { x: moored.items[n], y: moored.items[n + 1], dist, yaw: Math.atan2(moored.items[n + 3], moored.items[n + 2]) + 1.1, pitch: .5 }; Object.assign(cam.goal, o); Object.assign(cam.cur, o); cam.update(0); }, shot = () => { r.render(cam); while (r.pending) r.render(cam); x.drawImage(r.canvas, cam.w * devicePixelRatio / 2 - 110, cam.h * devicePixelRatio / 2 - 110, 220, 220, 0, 0, 220, 220); return x.getImageData(0, 0, 220, 220).data; };
  for (const size of [190, 34]) {
    const d = long * px / size; at(d); c.invalidate(); loader.look(); await wait(400); while (loader.remaining) await wait(50); await wait(400); r.smooth = true; r.moving = []; at(d * .9995); const near = shot(), many = moored.triangles; at(d * 1.0005); const far = shot(), few = moored.triangles, i = r.scenery.indexOf(moored); r.scenery.splice(i, 1); const off = shot(); r.scenery.splice(i, 0, moored); r.moving = moving; r.fresh = false; if (few >= many) return { size, many, few };
    const diff = (a: Uint8ClampedArray, b: Uint8ClampedArray, j: number) => (Math.abs(a[j]! - b[j]!) + Math.abs(a[j + 1]! - b[j + 1]!) + Math.abs(a[j + 2]! - b[j + 2]!)) / 3; let area = 0, sum = 0; for (let j = 0; j < off.length; j += 4) if (diff(far, off, j) > 10) { area++; sum += diff(near, far, j); } out[size] = +(sum / area).toFixed(1);
  }
  c.invalidate(); return out;
});
check('a container ship keeps its colours where simpler shapes take over', !("size" in swap) && swap[190]! < 16 && swap[34]! < 16, swap);
await go(30150, 38000, 500); f = await frames(); check('inland, with no water in sight, nothing is drawn', f.render + f.animate === 0, f);
for (const [name, x, y, dist, pitch] of [['close to Tuas Port', 5400, 26700, 700, .4], ['the anchorage', 41500, 29800, 2600, .3], ['the whole Strait', 41500, 27000, 14000, .6]] as const) {
  await go(x, y, dist, pitch);
  const out = await p.evaluate(async () => {
    const c = (window as any).__city, { cam, r, ships, moored } = c, scenery = [...r.scenery], moving = r.moving, animate = r.animate; r.animate = () => {}; const med = (v: number[]) => [...v].sort((x, y) => x - y)[v.length >> 1]!, t: number[][] = [[], [], [], []], cpu: number[] = [];
    const burst = async (draw: () => void) => { const s = performance.now(); let cpu = 0; for (let i = 0; i < 12; i++) { const q = performance.now(); draw(); cpu += performance.now() - q; if (i % 3 === 2) await r.device.queue.onSubmittedWorkDone(); } return [(performance.now() - s) / 12, cpu / 12]; };
    for (let round = 0; round < 9; round++) for (const on of [0, 1]) for (const smooth of [0, 1]) { r.scenery.length = 0; r.scenery.push(...scenery.filter((l) => on || l !== moored)); r.moving = on ? moving : []; r.smooth = !!smooth; r.render(cam); await r.device.queue.onSubmittedWorkDone(); const v = await burst(() => r.render(cam)); if (round) t[smooth * 2 + on]!.push(v[0]!); }
    const alone: number[] = []; for (let i = 0; i < 8; i++) { const v = await burst(() => animate.call(r, cam)); alone.push(v[0]!); cpu.push(v[1]!); } r.animate = animate; c.invalidate();
    return { 'moving, without and with ships': t.slice(0, 2).map((v) => +med(v).toFixed(2)), 'just come to rest': t.slice(2).map((v) => +med(v).toFixed(2)), 'each frame at rest': +med(alone).toFixed(2), 'CPU': +med(cpu).toFixed(2), still: moored.drawn, sailing: ships.drawn, triangles: moored.triangles + ships.triangles };
  });
  console.log('ms a frame,', name, JSON.stringify(out));
}
await click(); await wait(1500); f = await frames(1000); check('switching off stops all drawing', f.render + f.animate === 0, f);
const count = () => p.evaluate(() => { const { made, freed } = (window as any).n; return made - freed; }), before = await count(), layers = await p.evaluate(() => (window as any).__city.r.scenery.length);
for (let i = 0; i < 6; i++) { await click(); await wait(i % 2 ? 60 : 700); await click(); await wait(100); } await wait(1500);
check('switching six more times leaves nothing behind', await count() === before && await p.evaluate((n) => !(window as any).__city.ships && (window as any).__city.r.scenery.length === n, layers), { before, after: await count() });
check('no errors', !bad.length, bad); await b.close(); process.exit(failed ? 1 : 0);
