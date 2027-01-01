// Nothing flashes: map names do not blink as the view moves, and no vehicle is drawn around the camera. URL=... node test/browser/steady.ts
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1200, height: 750, deviceScaleFactor: 2 } });
const p = await b.newPage(), errors: string[] = [], failed: string[] = []; p.on('pageerror', (e) => errors.push(String(e)));
const check = (ok: boolean, what: string) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed.push(what); };
await p.evaluateOnNewDocument(() => {   // note which names are painted in each frame
  const w = window as any, f = CanvasRenderingContext2D.prototype, clear = f.clearRect, text = f.fillText; w.names = [];
  f.clearRect = function (...a) { if (this.canvas.id === 'labels') w.names = []; clear.apply(this, a); };
  f.fillText = function (s, ...a) { if (this.canvas.id === 'labels') w.names.push(s); text.call(this, s, ...a); };
});
await p.goto(process.env['URL'] ?? 'http://localhost:5173/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 90000 });

const VIEWS: Record<string, [number[], number[], number]> = {   // where from, how much each number moves a frame, and how many blinks are let pass
  pan: [[30150, 29550, 2700, -.75, .5], [4, 0, 1, 0], 15], turn: [[30150, 29550, 2700, -.75, .5], [0, 0, 1, .004], 20],
  far: [[30000, 33000, 9000, 0, .7], [0, 14, 1, 0], 10], zoom: [[30000, 33000, 5000, .3, .6], [0, 0, 1.004, 0], 40],
};
for (const [name, [from, by, most]] of Object.entries(VIEWS)) {
  const n = await p.evaluate(async (a, d) => {
    const w = window as any, c = w.__city, g = c.cam.goal, raf = () => new Promise(requestAnimationFrame); c.cam.interrupt(); Object.assign(g, { x: a[0], y: a[1], dist: a[2], yaw: a[3], pitch: a[4] }); Object.assign(c.cam.cur, g); c.invalidate(); await new Promise((r) => setTimeout(r, 800));
    const seen = new Map<string, { on: boolean; at: number }>(); let blinks = 0;
    for (let i = 0; i < 300; i++) {
      g.x += d[0]!; g.y += d[1]!; g.dist *= i < 150 ? d[2]! : 1 / d[2]!; g.yaw += d[3]!; c.invalidate(); await raf(); const now = new Set<string>(w.names);
      for (const k of now) { const s = seen.get(k); if (!s?.on) { if (s && i - s.at < 30) blinks++; seen.set(k, { on: true, at: i }); } }
      for (const [k, s] of seen) if (s.on && !now.has(k)) { if (s.at && i - s.at < 30) blinks++; seen.set(k, { on: false, at: i }); }
    }
    return blinks;
  }, from, by);
  check(n <= most, `names blink ${n} times in five seconds: ${name}`);
}

// One vehicle by itself, seen from inside it and from behind.
await p.evaluate(() => { const c = (window as any).__city; Object.assign(c.cam.goal, { x: 30300, y: 32600, dist: 300, yaw: 0, pitch: .4 }); Object.assign(c.cam.cur, c.cam.goal); c.invalidate(); });
await p.click('#drive'); await p.waitForFunction('window.__city.drive?.car && window.__city.cars?.bodies.pipes && window.__city.loader.remaining === 0 && window.__city.cars.around(window.__city.drive.car.x, window.__city.drive.car.y, 150).length > 3', { timeout: 60000 });
const drawn = await p.evaluate(async () => {
  window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 200));
  const c = (window as any).__city, { r, cam, cars } = c, m = c.drive.mount, g = Object.assign(document.createElement('canvas'), { width: 400, height: 250 }).getContext('2d', { willReadFrequently: true })!, words = cars.seen.length / cars.near, pipes = cars.bodies.pipes;
  const look = (n: number) => { cars.count = cars.near = n; for (let i = 0; i < 4; i++) { cam.update(0); r.render(cam); } g.drawImage(r.canvas, 0, 0, 400, 250); return g.getImageData(0, 0, 400, 250).data; };
  const all = cars.seen, you = c.drive.car, o = cars.around(you.x, you.y, 150).sort((a: any, b: any) => Math.hypot(b.x - you.x, b.y - you.y) - Math.hypot(a.x - you.x, a.y - you.y))[0];
  let at = 0, best = 1e9; for (let i = 0; i < all.length; i += words) { const d = Math.hypot(all[i] - o.x, all[i + 1] - o.y); if (d < best) { best = d; at = i; } }
  r.device.queue.writeBuffer(cars.cars, 0, all, at, words); cars.seen = all.slice(at, at + words); const out: Record<string, number> = {};
  for (const [name, fine] of [['close-up', 1], ['simple', 0]] as const) for (const [where, back] of [['inside', 0], ['behind', 11]] as const) {
    cars.bodies.pipes = fine ? pipes : undefined; m.eye = [o.x - o.dx * back, o.y - o.dy * back, o.z + 1.6]; m.yaw = Math.atan2(o.dx, o.dy); m.pitch = 0; const a = look(0), b = look(1); let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i]! - b[i]!) > 12) n++; out[`${name}, ${where}`] = n;
  }
  // Coming closer a foot at a time, zoomed so that it stays the same size, it must never change shape at a stroke.
  const wide = m.fov, near = (back: number) => {
    m.eye = [o.x - o.dx * back, o.y - o.dy * back, o.z + 2.2]; m.yaw = Math.atan2(o.dx, o.dy); m.pitch = 1.5 / back; m.fov = 3.2 / back; const bare = look(0), seen = look(1);
    return seen.map((v: number, i: number) => { const q = i - i % 4; return Math.abs(seen[q]! - bare[q]!) + Math.abs(seen[q + 1]! - bare[q + 1]!) + Math.abs(seen[q + 2]! - bare[q + 2]!) > 30 ? v : 0; });   // the vehicle alone
  };
  cars.bodies.pipes = pipes; out.jump = 0;
  for (const [from, to, step] of [[200, 135, .6], [33, 18, .3]] as const) {   // the two places where the look changes, on the sharpest picture
    let was = near(from);
    for (let back = from - step; back > to; back -= step) { const now = near(back); let n = 0, all = 0; for (let i = 0; i < now.length; i += 4) { if (now[i + 3]) all++; if (Math.abs(now[i]! - was[i]!) + Math.abs(now[i + 1]! - was[i + 1]!) + Math.abs(now[i + 2]! - was[i + 2]!) > 45) n++; } out.jump = Math.max(out.jump, 100 * n / all); was = now; }
  }
  m.fov = wide;
  return out;
});
const { jump, ...views } = drawn; check(jump! < 20, `coming closer, ${jump!.toFixed(1)}% of a vehicle changes in one step at most`);
for (const [k, n] of Object.entries(views)) check(k.endsWith('inside') ? n < 200 : n > 1000, `a ${k}: changes ${n} of 400000 values`);
await b.close(); assert.deepEqual(errors, []); assert.deepEqual(failed, []);
