// Pictures of the ships and fish farms. URL=... node test/tools/sea.ts <outdir> [scale] [name or name=x,y,distance,yaw,pitch,hour ...]
// A kind's number in KINDS and # in place of x and y goes to the first of that kind under way: b=19,#,60,.5,.3,10
import puppeteer from 'puppeteer-core';
const [out, scale, ...only] = process.argv.slice(2);
const V: Record<string, [number, number, number, number, number, number]> = {   // x, y, distance, yaw, pitch, hour
  tuas: [5400, 26650, 1500, 1.2, .5, 10], ultra: [5400, 27010, 420, .5, .35, 10], cruise: [31000, 27600, 700, 5.6, .35, 10], harbourfront: [26060, 27300, 600, .3, .4, 10], navy: [49400, 33300, 700, .4, .5, 10], anchorage: [41500, 29800, 2600, 2.6, .3, 10], eastcoast: [38500, 30700, 900, 2.9, .06, 18.6],
  marina: [28850, 25200, 420, .2, .5, 10], farms: [42450, 42250, 650, .6, .4, 10], farm: [42620, 42200, 130, .7, .4, 10], ubin: [44600, 41900, 500, .9, .4, 10], sail: [43000, 31900, 500, .3, .3, 10], gas: [11000, 23400, 600, 5.7, .45, 10], brani: [28150, 26420, 260, .4, .45, 10], island: [28500, 30500, 30000, 0, .8, 10], night: [41500, 29800, 2600, 2.6, .3, 21], yards: [7500, 32500, 1100, .8, .55, 10], bukom: [18500, 24650, 700, .2, .4, 10],
};
const wanted = only.map((o) => { const [n, at] = o.split('='); if (at) V[n!] = at.split(',').map((k) => k === '#' ? NaN : +k) as (typeof V)[string]; return n; });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1200, height: 750, deviceScaleFactor: +(scale ?? 1) } });
const p = await b.newPage(); p.on('pageerror', (e) => console.log(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') console.log(m.text().slice(0, 900)); });
await p.goto(process.env['URL'] ?? 'http://localhost:5199/'); await p.waitForFunction('window.__city?.loader.remaining === 0', { timeout: 60000 }); await p.addStyleTag({ content: '.search,.tools,.nav,.time,.over,#hint,#data{display:none!important}' });
await p.evaluate(() => document.getElementById('ships')!.click()); await p.waitForFunction('window.__city.ships', { timeout: 20000 });
for (const [n, [x, y, dist, yaw, pitch, hour]] of Object.entries(V)) {
  if (wanted.length && !wanted.includes(n)) continue;
  await p.evaluate(async (a, hour) => { const c = (window as any).__city; if (a.y == null) { const s = c.ships.all.find((k: any) => k.m.kind === a.x && k.at.way > .8 && k.at.size === 1); a.x = s.at.x; a.y = s.at.y; } Object.assign(c.cam.goal, a); Object.assign(c.cam.cur, a); c.loader.look(); while (c.loader.remaining) await new Promise((r) => setTimeout(r, 50)); const h = document.getElementById('hour') as HTMLInputElement; h.value = String(hour); h.oninput!(new Event('input') as InputEvent); }, { x, y, dist, yaw, pitch }, hour);
  await new Promise((r) => setTimeout(r, 900)); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 88 });
  console.log(n, JSON.stringify(await p.evaluate(() => { const { ships: s, moored: m } = (window as any).__city; return { moored: m.drawn, triangles: m.triangles, sailing: s.drawn, moving: s.triangles }; })));
}
await b.close();
