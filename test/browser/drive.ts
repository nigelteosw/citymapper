// Drives the real app with real keys. URL=... node test/browser/drive.ts <outdir>
import puppeteer from 'puppeteer-core';
const out = process.argv[2]!, b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 1.5 } });
const p = await b.newPage(), bad: string[] = []; let failed = 0; p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => { if (['error', 'warn'].includes(m.type())) bad.push(m.text().slice(0, 1500)); });
const check = (what: string, ok: boolean, seen: unknown) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, JSON.stringify(seen)); }, wait = (ms: number) => new Promise((f) => setTimeout(f, ms)), shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` });
const car = () => p.evaluate(() => { const c = (window as any).__city, d = c.drive?.car; return d && { x: d.x, y: d.y, z: d.z, yaw: d.yaw, v: d.speed * 3.6, kind: d.kind, ms: c.r.stats.gpuMs, scale: c.r.scale, smooth: c.r.smooth }; });
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
await p.click('#drive'); await p.waitForFunction('window.__city.drive', { timeout: 30000 }).catch(() => {}); await wait(3500); const a = await car(); if (!a) { console.log('did not start', bad); process.exit(1); }
await shot('1-parked'); await p.keyboard.down('w'); await wait(2500); await shot('2-behind'); const c = await car(); check('it drives', Math.hypot(c.x - a.x, c.y - a.y) > 8, c);
await p.keyboard.press('c'); await wait(700); await shot('3-inside'); await p.keyboard.up('w'); await p.keyboard.down('a'); await wait(500); await shot('4-turning'); await p.keyboard.up('a'); await p.keyboard.down('s'); await wait(2500); await p.keyboard.up('s'); check('it brakes and reverses', (await car()).v < 20, await car());
await p.keyboard.press('c'); await p.keyboard.press('r'); await wait(600); await shot('5-reset');
for (let i = 1; i < 8; i++) { await p.keyboard.press('v'); await wait(700); await shot(`kind-${(await car()).kind}`); await p.keyboard.press('c'); await wait(300); await shot(`seat-${(await car()).kind}`); await p.keyboard.press('c'); }
await p.keyboard.press('v'); await p.evaluate(() => { const h = document.getElementById('hour') as HTMLInputElement; h.value = '20.5'; h.oninput!(new Event('input') as InputEvent); }); await wait(900); await shot('6-night'); await p.keyboard.press('c'); await wait(400); await shot('7-night-inside');
// The camera has to tilt with a slope, in both views.
const tilt = await p.evaluate(async () => {
  const d = (window as any).__city.drive, n = d.roads.net, W = (ms: number) => new Promise((f) => setTimeout(f, ms)); let best: number[] = [], most = 0;
  for (let e = 0; e < n.roads; e++) for (let i = n.first[e]; i < n.first[e + 1] - 1; i++) { const dx = n.px[i + 1] - n.px[i], dy = n.py[i + 1] - n.py[i], L = Math.hypot(dx, dy), g = Math.abs(n.pz[i + 1] - n.pz[i]) / L; if (L > 25 && g > most && g < .12) { most = g; best = [(n.px[i] + n.px[i + 1]) / 2, (n.py[i] + n.py[i + 1]) / 2, Math.atan2(dx, dy), (n.pz[i] + n.pz[i + 1]) / 2]; } }
  // uphill, then downhill
  const see = async (turn: number) => { d.place({ ...d.roads.lane(best[0], best[1], best[2], best[3]), yaw: best[2]! + turn }); await W(3500); return { slope: Math.atan2(d.car.front - d.car.rear, d.car.base), pitch: d.mount.pitch, near: d.mount.near }; }, a = [await see(0), await see(Math.PI)]; d.turnView(); const b = [await see(0), await see(Math.PI)]; d.turnView(); return [a, b];
});
for (const [i, [q, r]] of tilt.entries()) { const s = q!.slope - r!.slope, t = r!.pitch - q!.pitch; check(`the camera tilts with a slope, view ${i}`, Math.abs(s) > .03 && t / s > .5 && t / s < 1.2 && (q!.near < .1) !== (tilt[1 - i]![0]!.near < .1), { slope: s, tilt: t, near: q!.near }); }
await p.keyboard.press('Escape'); await wait(1500); check('leaving puts everything back', await p.evaluate(() => { const c = (window as any).__city; return !c.drive && !c.cam.mount && !c.cam.walk && !c.cars && !document.querySelector('.driving'); }), null);
check('no errors', !bad.length, bad.slice(0, 4)); await b.close(); process.exit(failed ? 1 : 0);
