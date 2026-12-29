// Serves dist/ (built with --base=/citymapper/) over one slow line and checks, on a phone-sized screen, that what is looked at comes first and
// that places not loaded yet can be searched for, walked in and zoned. node test/browser/streaming.ts [outdir]; MBIT=20 by default
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root = new URL('../../dist/', import.meta.url).pathname, TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const rate = +(process.env['MBIT'] ?? 20) * 125; let free = 0, sent = 0;   // bytes a millisecond
const server = http.createServer((q, s) => {
  const f = path.join(root, new URL(q.url!, 'http://x').pathname.replace('/citymapper/', '') || 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404).end(); return; }
  const b = fs.readFileSync(f), now = performance.now(); sent += b.length; free = Math.max(free, now + 60) + b.length / rate;
  setTimeout(() => s.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }).end(b), free - now);
});
await new Promise<void>((r) => server.listen(0, r));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } });
const p = await b.newPage(), errors: string[] = []; p.on('pageerror', (e) => errors.push(String(e)));
const out = process.argv[2], shot = async (n: string) => { if (out) await p.screenshot({ path: `${out}/stream-${n}.png` }); }, wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let t0 = Date.now(), s0 = 0; const lap = (what: string) => console.log(what.padEnd(34), `${((Date.now() - t0) / 1000).toFixed(1)} s, ${((sent - s0) / 1e6).toFixed(1)} MB`), start = () => { t0 = Date.now(); s0 = sent; };
const full = () => p.waitForFunction('window.__city?.loader.settled && window.__city.loader.remaining === 0', { timeout: 60000 });
const ready = (x: number, y: number) => p.waitForFunction((x, y) => (window as any).__city?.loader.ready(x, y), { timeout: 60000 }, x, y);
await p.goto(`http://localhost:${(server.address() as AddressInfo).port}/citymapper/`);
await full(); lap('first visit, view complete'); assert.ok(sent < 25e6, 'a first visit is a fraction of the city'); await shot('first');

// a place across the island, straight from search
start(); assert.equal(await p.evaluate(() => (window as any).__city.loader.ready(36100, 43300)), false);
await p.type('#q', '823168'); await wait(200); await p.keyboard.press('Enter'); await wait(300); await full(); lap('search to a place not loaded'); await wait(2500);
const at = await p.evaluate(() => ({ ...(window as any).__city.cam.goal })); assert.ok(Math.hypot(at.x - 36100, at.y - 43300) < 3000, `in Punggol: ${at.x},${at.y}`); await shot('search');
await p.evaluate(() => { const c = (window as any).__city; c.cam.w = innerWidth; c.invalidate(); });
await p.touchscreen.tap(195, 422); await p.waitForSelector('#card:not([hidden])', { timeout: 8000 }); console.log('card:', (await p.$eval('#card h2', (e) => e.textContent)));
await p.evaluate(() => (document.querySelector('#card button') as HTMLElement).click());

// stand in the middle of a building before its walls are here
const bad = await p.evaluate(async () => {
  const c = (window as any).__city; Object.assign(c.cam.goal, { x: 14300, y: 34380, dist: 600, yaw: 0, pitch: 1.2 }); Object.assign(c.cam.cur, c.cam.goal); c.invalidate();
  return c.loader.ready(14300, 34380) as boolean;
});
assert.equal(bad, false); start(); await p.click('#walk'); await p.touchscreen.tap(195, 422);
await p.waitForFunction('window.__city.cam.walk', { timeout: 10000 }); await ready(14300, 34380); lap('walk in a place not loaded'); await wait(800);
assert.deepEqual(await p.evaluate(() => { const c = (window as any).__city, g = c.cam.goal, inside = (x: number, y: number) => { c.walker.gather(x, y); return c.walker.inside(x, y) as boolean; }; return [inside(14300, 34380), inside(g.x, g.y)]; }), [true, false], 'chose the inside of a building, and ended up beside it'); await full(); await shot('walk');
await p.click('#walk'); await wait(2500);

// the whole island, zoned
start(); await p.evaluate(() => (document.getElementById('home') as HTMLElement).click()); await wait(300); await full(); lap('whole island'); await wait(3000); await shot('island');
await p.evaluate(() => (document.getElementById('plan') as HTMLElement).click()); await p.waitForFunction(`document.getElementById('plan').getAttribute('aria-pressed') === 'true'`, { timeout: 30000 }); await wait(1200); await shot('plan');
assert.deepEqual(errors, []); console.log('ok: first view, search, card, walk, island, Master Plan'); await b.close(); server.close();
