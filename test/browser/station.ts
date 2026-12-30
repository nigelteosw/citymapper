// Walks from every street exit into Bayfront, to each platform and back, by ways the station's own plan gives, with the walker's own movement,
// and saves pictures. URL=... OUT=dir node test/browser/station.ts
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const out = process.env['OUT'] ?? 'data/shots/station'; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1280, height: 800 } });
const p = await b.newPage(), bad: string[] = []; let failed = 0; p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') bad.push(m.text().slice(0, 300)); });
const got: string[] = []; p.on('request', (q) => { if (/station\/(interior|build|plan|worker|space)/.test(q.url())) got.push(q.url()); });
const check = (what: string, ok: boolean, seen: unknown = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, JSON.stringify(seen)); };
const wait = (ms: number) => new Promise((f) => setTimeout(f, ms));
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
await p.evaluate(() => (document.getElementById('rail') as HTMLButtonElement).click());
await wait(3000); check('nothing of the station is fetched from far off', !got.length, got);

await p.evaluate(() => {
  const w = window as any, { cam, walker, invalidate } = w.__city;
  const S = () => walker.space, G = () => S().plan.station.groups[0];
  /** Map metres of a spot in the first platforms' frame. */
  const world = (u: number, v: number) => { const g = G(), c = Math.cos(g.h), n = Math.sin(g.h); return [S().ox + g.c[0] + u * c - v * n, S().oy + g.c[1] + u * n + v * c]; };
  const local = (x: number, y: number) => { const g = G(), c = Math.cos(g.h), n = Math.sin(g.h), dx = x - S().ox - g.c[0], dy = y - S().oy - g.c[1]; return [dx * c + dy * n, dy * c - dx * n]; };
  w.st = {
    world, here: () => [...local(cam.goal.x, cam.goal.y), walker.feet],
    stand(x: number, y: number) { walker.stop(); cam.interrupt(); cam.walk = true; document.body.classList.add('street'); walker.land(x, y); Object.assign(cam.goal, { x, y, dist: 120, pitch: .02 }); Object.assign(cam.cur, cam.goal); cam.rise = cam.lift = 0; invalidate(); },
    look(x: number, y: number, pitch = .05) { cam.goal.yaw = Math.atan2(x - cam.goal.x, y - cam.goal.y); cam.goal.pitch = pitch; Object.assign(cam.cur, cam.goal); invalidate(); },
    /** Walk toward each map point in turn; false, with where it stuck, if one cannot be reached. */
    async walk(points: [number, number][]) {
      for (const [x, y] of points) {
        let stuck = 0;
        for (let i = 0; i < 6000; i++) {
          const g = cam.goal, d = Math.hypot(x - g.x, y - g.y); if (d < .08) break;
          g.yaw = Math.atan2(x - g.x, y - g.y); const moved = walker.move((x - g.x) / d * Math.min(d, .3), (y - g.y) / d * Math.min(d, .3)); stuck = moved < Math.min(d, .02) ? stuck + 1 : 0; invalidate();
          if (i % 16 === 0) await new Promise(requestAnimationFrame);
          if (stuck > 5 || i === 5999) return { ok: false, to: local(x, y), at: w.st.here() };
        }
      }
      return { ok: true, at: w.st.here() };
    },
    /** Find a way to a spot of the first platforms' frame at floor z, and walk it. */
    async go(u: number, v: number, z: number) {
      const [x, y] = world(u, v), way = S().route(cam.goal.x, cam.goal.y, walker.feet, (p: number, q: number, h: number) => Math.abs(h - z) < .1 && Math.hypot(p - x, q - y) < .6);
      return way ? w.st.walk(way) : { ok: false, to: [u, v, z], at: w.st.here(), why: 'no way' };
    },
  };
});
const st = <T = any>(code: string) => p.evaluate(`window.st.${code}`) as Promise<T>;
const shot = async (name: string) => { await wait(900); await p.screenshot({ path: `${out}/${name}.png` }); };
const look = async (u: number, v: number, pitch = .05) => { const [x, y] = await st(`world(${u}, ${v})`); await st(`look(${x}, ${y}, ${pitch})`); };
const go = async (name: string, u: number, v: number, z: number) => { const r = await st(`go(${u}, ${v}, ${z})`); check(name, r.ok && Math.abs(r.at[2] - z) < .2, r); };
const walk = async (name: string, points: [number, number][]) => { const r = await st(`walk(${JSON.stringify(points)})`); check(name, r.ok, r); };
const onStreet = async (name: string) => { const r = await p.evaluate(() => { const c = (window as any).__city; return { feet: c.walker.feet as number, ground: c.ground(c.cam.goal.x, c.cam.goal.y) as number }; }); check(name, Math.abs(r.feet - r.ground) < .6, r); };

// the exits as built, from the loaded plan
await p.evaluate(() => { const { cam, invalidate } = (window as any).__city; Object.assign(cam.goal, { x: 30872, y: 29383, dist: 400, pitch: .9 }); Object.assign(cam.cur, cam.goal); invalidate(); });
await p.waitForFunction('window.__city.walker.space?.plan', { timeout: 60000 }); await wait(2000);
check('the station is fetched on coming near', got.length > 0);
const info = await p.evaluate(() => { const c = (window as any).__city, s = c.walker.space; return { ways: s.plan.ways.map((e: any) => ({ code: e.code, head: [e.head[0] + s.ox, e.head[1] + s.oy], d: e.d, foot: [e.foot[0] + s.ox, e.foot[1] + s.oy] })), b1: s.plan.concourse as number, triangles: 0 }; });
check('every exit and the mall link are built', info.ways.length === 6, info.ways.map((e: { code: string }) => e.code));
type Out = { code: string; head: number[]; d: number[]; foot: number[] };
const past = (e: Out, d: number): [number, number] => [e.head[0]! + e.d[0]! * d, e.head[1]! + e.d[1]! * d];
const B: Out = info.ways.find((e: Out) => e.code === 'B')!;
const platforms: [string, number, number, number][] = [['A', -28, 5.5, -9.5], ['B', -28, -5.5, -9.5], ['C', 8, 5.5, -16.5], ['D', 8, -5.5, -16.5]];
for (const e of info.ways) {
  const [x, y] = past(e, 6); await st(`stand(${x}, ${y})`); await st(`look(${e.foot[0]}, ${e.foot[1]}, 0.16)`); await wait(1200); await shot(`${e.code}-1-street`);
  await walk(`exit ${e.code}: in at the street and part way down`, [past(e, 0), past(e, -4)]); await st(`look(${e.foot[0]}, ${e.foot[1]}, 0.42)`); await shot(`${e.code}-2-stairs`);
  await walk(`exit ${e.code}: to the foot of the stairs`, [past(e, -Math.hypot(e.head[0]! - e.foot[0]!, e.head[1]! - e.foot[1]!) - 1.5)]); await st(`look(${e.foot[0]! - e.d[0]! * 20}, ${e.foot[1]! - e.d[1]! * 20}, 0.02)`); await shot(`${e.code}-3-foot`);
  for (const [name, u, v, z] of platforms) await go(`exit ${e.code} to platform ${name}`, u, v, z);
  await go(`exit ${e.code}: back to the concourse`, 22, 5, info.b1);
  await walk(`exit ${e.code}: across to the foot`, await p.evaluate((x: number, y: number, z: number) => { const c = (window as any).__city; return c.walker.space.route(c.cam.goal.x, c.cam.goal.y, c.walker.feet, (p: number, q: number, h: number) => Math.abs(h - z) < .1 && Math.hypot(p - x, q - y) < .6) ?? [[x, y]]; }, ...past(e, -Math.hypot(e.head[0]! - e.foot[0]!, e.head[1]! - e.foot[1]!) - 1), info.b1));
  await walk(`exit ${e.code}: and up to the street`, [past(e, -Math.hypot(e.head[0]! - e.foot[0]!, e.head[1]! - e.foot[1]!)), past(e, 3)]); await onStreet(`exit ${e.code}: standing on the street`);
}
// each way in seen from above
for (const e of info.ways) {
  await p.evaluate((x: number, y: number) => { const { cam, invalidate } = (window as any).__city; cam.walk = false; document.body.classList.remove('street'); cam.rise = cam.lift = 0; Object.assign(cam.goal, { x, y, dist: 90, pitch: .9, yaw: 0 }); Object.assign(cam.cur, cam.goal); invalidate(); }, ...past(e, -8)); await wait(1500); await shot(`${e.code}-0-above`);
}
// a look round, from exit B
const [bx, by] = past(B, 1); await st(`stand(${bx}, ${by})`);
await go('to the rotunda', 63, 0, -2.5); await look(36, 0, 0); await shot('10-rotunda'); await look(58, -4, -.6); await shot('10-rotunda-ceiling');
await go('to the fare gates', 42, 0, -2.5); await look(20, 0); await shot('11-gates'); await look(41, 12, .08); await shot('12-service');
await go('over the escalators', 14, 0, -2.5); await look(-6, 0, .12); await shot('13-over-the-escalators');
await go('to the art wall', -52, 0, -2.5); await look(-62, 10, 0); await shot('15-art-wall');
await go('into the gallery under The Shoppes', -39, 30, -2.5); await look(-39, 60); await shot('16-mall-gallery');
await go('to the mall lobby', -32, 52, -2.5); await look(-52, 56); await shot('17-mall-lobby');
await go('to the head of the upper escalator', 8, 2, -2.5); await look(-6, 2, .45); await shot('14-escalator-head');
await go('down to the upper platforms', -9, 2, -9.5); await look(20, 0, .12); await shot('20-upper');
await go('platform A', -30, 5, -9.5); await look(20, 6.5, .02); await shot('21-platform-A');
await go('platform B', -30, -5, -9.5); await look(10, -6.5); await shot('22-platform-B');
// a train comes to each platform
const standing = (side: number, level: number) => p.waitForFunction((side: number, level: number) => {
  const w = window as any, room = w.__city.r.indoors(w.__city.cam); if (!room) return false;
  const c = room.carData as Float32Array, mid: number[] = [];
  for (let i = 0; i < room.cars; i++) { const g = room.plan.plan.station.groups[0], dx = c[i * 12]! - room.plan.ox - g.c[0], dy = c[i * 12 + 1]! - room.plan.oy - g.c[1], u = dx * Math.cos(g.h) + dy * Math.sin(g.h), v = dy * Math.cos(g.h) - dx * Math.sin(g.h); if (Math.abs(c[i * 12 + 2]! + 1.1 - level) < .2 && Math.sign(v) === side && Math.abs(u) < 1) mid.push(c[i * 12]!); }
  if (!mid.length || w.was !== mid[0]) { w.was = mid[0]; return false; } return true;
}, { timeout: 90000, polling: 400 }, side, level).then(() => true, () => false);
check('a train stands at platform B', await standing(-1, -9.5)); await look(0, -8, .02); await shot('23-train-at-B');
check('a train stands at platform A', await standing(1, -9.5)); await look(0, 8, .02); await shot('24-train-at-A');
await go('to the head of the lower escalator', -18, 0, -9.5); await look(-32, 0, .45); await shot('25-escalator-down');
await go('down to the lower platforms', -34, 0, -16.5); await look(0, 0, .02); await shot('30-lower');
await go('platform C', 0, 4.5, -16.5); await look(30, 6.5, .02); await shot('31-platform-C');
await go('platform D', 0, -4.5, -16.5); await look(-30, -6.5, .02); await shot('32-platform-D');
check('a train stands at platform C', await standing(1, -16.5)); await go('to the doors', 4, 3, -16.5); await look(16, 7, .02); await shot('34-train-at-C');
check('a train stands at platform D', await standing(-1, -16.5)); await go('to the other side', 4, -3, -16.5); await look(16, -7, .02); await shot('35-train-at-D');
// walls hold
await go('up again', -9, 2, -9.5);
const through = await st(`walk([window.st.world(-10, 20)])`); check('the screen doors stop a walker', !through.ok && Math.abs(through.at[1]) < 6.6, through);
// a click on the floor walks there, and Escape leaves for the street
await look(20, 6, .3); await wait(600);
const spot = await p.evaluate(() => (window as any).__city.spot(640, 520)); check('a click finds the floor underground', !!spot && Math.abs(spot.z + 9.5) < .1, spot);
const was = await st<number[]>('here()'); await p.mouse.click(640, 520); await wait(2500); const now = await st<number[]>('here()');
check('and walks there', Math.hypot(now[0]! - was[0]!, now[1]! - was[1]!) > 1 && Math.abs(now[2]! + 9.5) < .1, { was, now });
await p.keyboard.press('Escape'); await wait(3000);
const gone = await p.evaluate(() => { const c = (window as any).__city; return { walk: c.cam.walk, inside: c.r.inside }; }); check('Escape underground leaves for the street', !gone.walk && !gone.inside, gone);
{ const [x, y] = past(B, 1); await st(`stand(${x}, ${y})`); await go('and down once more', -9, 2, -9.5); }
// Rail off underground brings the walker up to the street
await p.evaluate(() => (document.getElementById('rail') as HTMLButtonElement).click()); await wait(2500);
const after = await p.evaluate(() => { const c = (window as any).__city; return { walk: c.cam.walk, feet: c.walker.feet, ground: c.ground(c.cam.goal.x, c.cam.goal.y), space: !!c.walker.space, inside: c.r.inside }; });
check('switching Rail off inside returns to the street', after.walk && !after.space && !after.inside && Math.abs(after.feet - after.ground) < 1, after);
await shot('50-rail-off');
check('no errors', !bad.length, bad); await b.close(); process.exit(failed ? 1 : 0);
