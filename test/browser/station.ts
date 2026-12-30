// Walks from a street exit into Bayfront, down to each platform and back, with the walker's own movement, and saves pictures. URL=... OUT=dir node test/browser/station.ts
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const out = process.env['OUT'] ?? 'data/shots/station'; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1280, height: 800 } });
const p = await b.newPage(), bad: string[] = []; let failed = 0; p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') bad.push(m.text().slice(0, 300)); });
const got: string[] = []; p.on('request', (q) => { if (/station\/(interior|build|plan)/.test(q.url())) got.push(q.url()); });
const check = (what: string, ok: boolean, seen: unknown = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', what, JSON.stringify(seen)); };
const wait = (ms: number) => new Promise((f) => setTimeout(f, ms));
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });
await p.evaluate(() => (document.getElementById('rail') as HTMLButtonElement).click());
await wait(3000); check('nothing of the station is fetched from far off', !got.length, got);

/** In the station's own frame: stand, walk a list of points with real steps, look. */
await p.evaluate(async () => {
  const w = window as any, { cam, walker, invalidate } = w.__city, site = await import('/src/rail/station/site.ts' as string), S = site.BAYFRONT;
  w.st = {
    world: (u: number, v: number) => site.toWorld(S, u, v), local: () => [...site.toLocal(S, cam.goal.x, cam.goal.y), walker.feet],
    stand(x: number, y: number) { walker.stop(); cam.interrupt(); cam.walk = true; document.body.classList.add('street'); walker.land(x, y); Object.assign(cam.goal, { x, y, dist: 120, pitch: .02 }); Object.assign(cam.cur, cam.goal); cam.rise = cam.lift = 0; invalidate(); },
    look(u: number, v: number, pitch = .05) { const [x, y] = site.toWorld(S, u, v); cam.goal.yaw = Math.atan2(x - cam.goal.x, y - cam.goal.y); cam.goal.pitch = pitch; Object.assign(cam.cur, cam.goal); invalidate(); },
    /** Walk toward each point in turn; false, with where it stuck, if one cannot be reached. */
    async walk(points: [number, number][]) {
      for (const [u, v] of points) {
        const [x, y] = site.toWorld(S, u, v); let stuck = 0;
        for (let i = 0; i < 4000; i++) {
          const g = cam.goal, d = Math.hypot(x - g.x, y - g.y); if (d < .15) break;
          g.yaw = Math.atan2(x - g.x, y - g.y); const moved = walker.move((x - g.x) / d * Math.min(d, .3), (y - g.y) / d * Math.min(d, .3)); stuck = moved < .02 ? stuck + 1 : 0; invalidate();
          if (i % 8 === 0) await new Promise(requestAnimationFrame);
          if (stuck > 5 || i === 3999) return { ok: false, to: [u, v], at: w.st.local() };
        }
      }
      return { ok: true, at: w.st.local() };
    },
  };
});
const st = <T = any>(code: string) => p.evaluate(`window.st.${code}`) as Promise<T>;
const shot = async (name: string) => { await wait(900); await p.screenshot({ path: `${out}/${name}.png` }); };
/** `z` is the floor it should end on; none means the street. */
const walk = async (name: string, points: [number, number][], z?: number | 'street') => {
  const r = await st(`walk(${JSON.stringify(points)})`), ground = await p.evaluate(() => { const c = (window as any).__city; return c.ground(c.cam.goal.x, c.cam.goal.y) as number; });
  check(name, r.ok && (z === undefined || Math.abs(r.at[2] - (z === 'street' ? ground : z)) < (z === 'street' ? .6 : .2)), r);
};

// the exits as built, from the loaded plan
await p.evaluate(() => { const { cam, invalidate } = (window as any).__city; Object.assign(cam.goal, { x: 30872, y: 29383, dist: 400, pitch: .9 }); Object.assign(cam.cur, cam.goal); invalidate(); });
await p.waitForFunction('window.__city.walker.space?.exits?.length', { timeout: 20000 }); await wait(1500);
check('the station is fetched on coming near', got.length > 0);
const exits = await p.evaluate(() => (window as any).__city.walker.space.exits as { code: string; head: number; foot: number; out: number; v: number; g: number }[]);
for (const e of exits) {
  // from the street, a few steps outside the entrance, walk in and down
  const [x, y] = await st(`world(${e.head + e.out * 6}, ${e.v})`); await st(`stand(${x}, ${y})`); await st(`look(${e.foot}, ${e.v}, 0.16)`); await wait(1200); await shot(`${e.code}-1-street`);
  await walk(`exit ${e.code}: in at the street and part way down`, [[e.head, e.v], [e.head - e.out * 4, e.v]]); await st(`look(${e.foot}, ${e.v}, 0.42)`); await shot(`${e.code}-2-stairs`);
  await walk(`exit ${e.code}: to the concourse`, [[e.foot - e.out * 1.5, e.v]], -2.5); await st(`look(${e.foot - e.out * 30}, ${e.v}, 0.02)`); await shot(`${e.code}-3-foot`);
  await walk(`exit ${e.code}: and back to the street`, [[e.foot, e.v], [e.head + e.out * 4, e.v]], 'street');
}
// each way in seen from above
for (const e of exits) {
  const [x, y] = await st(`world(${(e.head + e.foot) / 2}, ${e.v})`);
  await p.evaluate((x: number, y: number) => { const { cam, invalidate } = (window as any).__city; cam.walk = false; document.body.classList.remove('street'); cam.rise = cam.lift = 0; Object.assign(cam.goal, { x, y, dist: 90, pitch: .9, yaw: 0 }); Object.assign(cam.cur, cam.goal); invalidate(); }, x, y); await wait(1500); await shot(`${e.code}-0-above`);
}
// from exit B to both platform levels and back
const B = exits.find((e) => e.code === 'B')!, [bx, by] = await st(`world(${B.head + 3}, ${B.v})`); await st(`stand(${bx}, ${by})`);
await walk('to the concourse from B', [[B.head, B.v], [B.foot - 1, B.v], [65, B.v], [63, 0]], -2.5); await st('look(36, 0, 0.0)'); await shot('10-rotunda');
await st('look(58, -4, -0.6)'); await shot('10-rotunda-ceiling');
await walk('through both gate lines to the art wall', [[46, 0], [30, 0], [14, 0], [10, 7], [-22, 7], [-24, 0], [-46, 0], [-52, 0]], -2.5); await st('look(-62, 10, 0.0)'); await shot('15-art-wall');
await walk('back to the rotunda', [[-46, 0], [-24, 0], [-22, 7], [10, 7], [14, 0], [46, 0], [63, 0]], -2.5);
await walk('to the fare gates', [[45, 0], [40, 0]], -2.5); await st('look(20, 0, 0.05)'); await shot('11-gates'); await st('look(41, 12, 0.08)'); await shot('12-service');
await walk('through a gate', [[36, 0], [30, 0], [14, 0]], -2.5); await st('look(-6, 0, 0.12)'); await shot('13-over-the-escalators');
await walk('round to the head of the escalator', [[12, 6], [8, 2]], -2.5); await st('look(-6, 2, 0.45)'); await shot('14-escalator-head');
await walk('down to the upper platforms', [[5, 2], [-9, 2]], -9.5); await st('look(20, 0, 0.12)'); await shot('20-upper');
await walk('along to platform A', [[-10, 5.5], [-30, 5]], -9.5); await st('look(20, 6.5, 0.02)'); await shot('21-platform-A');
await walk('across to platform B', [[-16, 5], [-10, 5], [-9, -5], [-30, -5]], -9.5); await st('look(10, -6.5, 0.05)'); await shot('22-platform-B');
// wait for a train to be standing there
// a train comes to each platform
const standing = (side: number, level: number) => p.waitForFunction((side: number, level: number) => {
  const room = (window as any).__city.r.indoors((window as any).__city.cam), w = window as any; if (!room) return false;
  const c = room.carData as Float32Array, mid: number[] = []; for (let i = 0; i < room.cars; i++) if (Math.abs(c[i * 12 + 2]! + 1.1 - level) < .2 && Math.sign(room.plan.local(c[i * 12]!, c[i * 12 + 1]!)[1]) === side && Math.abs(room.plan.local(c[i * 12]!, c[i * 12 + 1]!)[0]) < 1) mid.push(c[i * 12]!);
  if (!mid.length || w.was !== mid[0]) { w.was = mid[0]; return false; } return true;
}, { timeout: 90000, polling: 400 }, side, level).then(() => true, () => false);
check('a train stands at platform B', await standing(-1, -9.5)); await st('look(0, -8, 0.02)'); await shot('23-train-at-B');
check('a train stands at platform A', await standing(1, -9.5)); await st('look(0, 8, 0.02)'); await shot('24-train-at-A');
await walk('to the head of the lower escalator', [[-19, -4.5], [-17, 0]], -9.5); await st('look(-32, 0, 0.45)'); await shot('25-escalator-down');
await walk('down to the lower platforms', [[-20, 0], [-34, 0]], -16.5); await st('look(0, 0, 0.02)'); await shot('30-lower');
await walk('lower: platform C', [[-34, 4.5], [0, 4.5]], -16.5); await st('look(30, 6.5, 0.02)'); await shot('31-platform-C');
await walk('lower: platform D', [[10, -4.5], [0, -4.5]], -16.5); await st('look(-30, -6.5, 0.02)'); await shot('32-platform-D');
check('a train stands at platform C', await standing(1, -16.5)); await walk('to the doors', [[4, 3]], -16.5); await st('look(16, 7, 0.02)'); await shot('34-train-at-C');
check('a train stands at platform D', await standing(-1, -16.5)); await walk('to the other side', [[4, -3]], -16.5); await st('look(16, -7, 0.02)'); await shot('35-train-at-D');
await walk('lower: up the far stairs', [[18, -4.5], [36, -4], [35, 0], [18, 0]], -9.5); await st('look(0, 0, 0.1)'); await shot('33-up-the-stairs');
await walk('up to the concourse', [[14, 5], [-8, 5], [-9, -2], [-7, -2], [7, -2]], -2.5);
await walk('out through the gate and up exit B', [[30, 0], [40, 0], [63, 0], [65, B.v], [B.foot, B.v], [B.head + 4, B.v]], 'street');
await st(`look(${B.head - 20}, ${B.v}, 0.05)`); await shot('40-back-at-the-street');
// walls hold
await st(`stand(${bx}, ${by})`);
await walk('down again', [[B.head, B.v], [B.foot - 1, B.v], [65, B.v], [63, 0], [30, 0], [12, 6], [5, 2], [-9, 2]], -9.5);
const through = await st('walk([[-10, 20]])'); check('the screen doors stop a walker', !through.ok && Math.abs(through.at[1]) < 6.6, through);
// a click on the floor walks there, and Escape leaves for the street
await st('look(-30, 2, 0.3)'); await wait(600);
const spot = await p.evaluate(() => (window as any).__city.spot(640, 520)); check('a click finds the floor underground', !!spot && Math.abs(spot.z + 9.5) < .1, spot);
const was = await st<number[]>('local()'); await p.mouse.click(640, 520); await wait(2500); const now = await st<number[]>('local()');
check('and walks there', Math.hypot(now[0]! - was[0]!, now[1]! - was[1]!) > 1 && Math.abs(now[2]! + 9.5) < .1, { was, now });
await p.keyboard.press('Escape'); await wait(3000);
const gone = await p.evaluate(() => { const c = (window as any).__city; return { walk: c.cam.walk, inside: c.r.inside }; }); check('Escape underground leaves for the street', !gone.walk && !gone.inside, gone);
{ const [x, y] = await st(`world(${B.head + 3}, ${B.v})`); await st(`stand(${x}, ${y})`); await walk('and down once more', [[B.head, B.v], [B.foot - 1, B.v], [65, B.v], [63, 0], [30, 0], [12, 6], [5, 2], [-9, 2]], -9.5); }
// Rail off underground brings the walker up to the street
await p.evaluate(() => (document.getElementById('rail') as HTMLButtonElement).click()); await wait(2500);
const after = await p.evaluate(() => { const c = (window as any).__city; return { walk: c.cam.walk, feet: c.walker.feet, ground: c.ground(c.cam.goal.x, c.cam.goal.y), space: !!c.walker.space, inside: c.r.inside }; });
check('switching Rail off inside returns to the street', after.walk && !after.space && !after.inside && Math.abs(after.feet - after.ground) < 1, after);
await shot('50-rail-off');
check('no errors', !bad.length, bad); await b.close(); process.exit(failed ? 1 : 0);
