// Opens stations by name, looks at each from above, from the street at its first way in, and from its platforms, and saves pictures.
// URL=... OUT=dir node test/browser/stations.ts "Toa Payoh" Eunos ...
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const out = process.env['OUT'] ?? 'data/shots/stations', names = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1280, height: 800 } });
const p = await b.newPage(), bad: string[] = []; let failed = 0; p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') bad.push(m.text().slice(0, 600)); });
const check = (what: string, ok: boolean, seen: unknown = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, JSON.stringify(seen)); }, wait = (ms: number) => new Promise((f) => setTimeout(f, ms));
const shot = async (name: string) => { await wait(1200); await p.screenshot({ path: `${out}/${name}.png` }); };
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
await p.waitForFunction('window.__city.rail', { timeout: 20000 });
for (const name of names) {
  const tag = name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), at = await p.evaluate(async (name: string) => { const c = (window as any).__city; const d = c.rail.data.stations.find((s: any) => s.name === name); return d && [d.x, d.y]; }, name); if (!at) { check(`${name}: known`, false); continue; }
  await p.evaluate(([x, y]: number[]) => { const { cam, walker, invalidate } = (window as any).__city; walker.stop(); cam.walk = false; document.body.classList.remove('street'); cam.rise = cam.lift = 0; Object.assign(cam.goal, { x, y, dist: 330, pitch: .7, yaw: .6 }); Object.assign(cam.cur, cam.goal); invalidate(); }, at);
  const t0 = Date.now(), had = bad.length, ok = await Promise.race([(async () => { while (bad.length === had && Date.now() - t0 < 25000) await wait(200); await wait(300); return false; })(), p.waitForFunction((name: string) => { const r = (window as any).__city.rail; return r.inside?.ready && r.data.stations[r.at].name === name; }, { timeout: 25000 }, name).then(() => true, () => false)]); check(`${name}: opens`, ok, `${Date.now() - t0} ms`); if (!ok) continue;
  await p.waitForFunction('window.__city.loader.remaining === 0', { timeout: 30000 }).catch(() => {}); await shot(`${tag}-0-above`);
  const views = await p.evaluate(() => { const R = (window as any).__city.rail.inside.plan, P = R.plan, m = R.m, e = R.doors.find((q: any) => q.style !== 'door' && q.style !== 'lift') ?? R.doors[0];
    const o = m.out(e.top.s + Math.cos(e.top.yaw) * 7, e.top.t + Math.sin(e.top.yaw) * 7), i = m.out(e.top.s, e.top.t), v: any[] = [{ n: 'street-' + e.id, door: e.style === 'door', on: m.out(e.top.s - Math.cos(e.top.yaw) * 14, e.top.t - Math.sin(e.top.yaw) * 14), x: o[0], y: o[1], to: i, z: null }];
    for (const q of P.platforms.slice(0, 2)) { const w = q.width / 2 - 1.5, a = m.out(q.s + Math.cos(q.yaw) * 30 - Math.sin(q.yaw) * w, q.t + Math.sin(q.yaw) * 30 + Math.cos(q.yaw) * w), z = m.out(q.s - Math.cos(q.yaw) * 30, q.t - Math.sin(q.yaw) * 30); v.push({ n: 'platform-' + q.id.replace(/\W/g, ''), x: a[0], y: a[1], to: z, z: q.y + m.ground }); }
    for (const l of P.levels.filter((q: any) => q.kind === 'concourse' || q.kind === 'hall').slice(0, 1)) { const r = l.pieces?.[0]?.ring; if (r) { const s = r.reduce((a: number, q: number[]) => a + q[0]!, 0) / r.length, t = r.reduce((a: number, q: number[]) => a + q[1]!, 0) / r.length, a = m.out(s, t), z = m.out(s + 20, t); v.push({ n: 'hall', x: a[0], y: a[1], to: z, z: l.y + m.ground }); } }
    return v; });
  for (const v of views) {
    await p.evaluate((v: any) => { const { cam, walker, invalidate } = (window as any).__city; walker.stop(); cam.interrupt(); cam.walk = true; document.body.classList.add('street'); walker.land(v.x, v.y, v.z ?? undefined); if (v.z !== null) walker.feet = v.z; Object.assign(cam.goal, { x: v.x, y: v.y, dist: 120, pitch: .04, yaw: Math.atan2(v.to[0] - v.x, v.to[1] - v.y) }); Object.assign(cam.cur, cam.goal); cam.rise = cam.lift = 0; invalidate(); }, v);
    await shot(`${tag}-${v.n}`);
    if (v.on && !v.door) {   // in at the entrance with the walker's own steps
      const r = await p.evaluate(async (v: any) => { const { cam, walker, invalidate } = (window as any).__city, g = cam.goal, from = [g.x, g.y, walker.feet]; for (const [x, y] of [v.to, v.on]) for (let i = 0; i < 200; i++) { const d = Math.hypot(x - g.x, y - g.y); if (d < .2) break; walker.move((x - g.x) / d * Math.min(d, .25), (y - g.y) / d * Math.min(d, .25)); invalidate(); if (i % 10 === 0) await new Promise(requestAnimationFrame); } return { walked: +Math.hypot(g.x - from[0], g.y - from[1]).toFixed(1), rose: +(walker.feet - from[2]).toFixed(1) }; }, v);
      check(`${name}: walks in`, r.walked > 10, r); await shot(`${tag}-in`);
    } console.log('    ', v.n, await p.evaluate(() => { const c = (window as any).__city; return `feet ${c.walker.feet.toFixed(1)}, inside ${c.rail.inside?.plan.under(c.cam.eye[0], c.cam.eye[1], c.walker.feet)}`; }));
  }
}
check('no errors', !bad.length, [...new Set(bad)].slice(0, 6)); await b.close(); process.exit(failed ? 1 : 0);
