// Serves dist/ (built with --base=/citymapper/) with faults, and checks the map still completes. node test/browser/stability.ts [screenshot]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const root = new URL('../../dist/', import.meta.url).pathname, TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
let faults = true, down = false, slow = 0, served = 0; const seen = new Map<string, number>();
const server = http.createServer(async (q, s) => {
  const p = new URL(q.url!, 'http://x').pathname.replace('/citymapper/', '') || 'index.html', f = path.join(root, p), n = (seen.get(p) ?? 0) + 1; seen.set(p, n);
  const tile = /^city\/\d+_(\d+)\.\d\.bin$/.exec(p);
  if (down || !fs.existsSync(f)) { s.writeHead(down ? 503 : 404).end(); return; }
  if (faults && tile && +tile[1]! % 3 === 0 && n <= 4) { if (n % 2) s.writeHead(404).end(); else s.writeHead(200).end('<html>not a tile</html>'); return; }
  if (tile) { served++; if (slow) await new Promise((r) => setTimeout(r, slow)); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }).end(fs.readFileSync(f));
});
await new Promise<void>((r) => server.listen(0, r)); const url = `http://localhost:${(server.address() as AddressInfo).port}/citymapper/`;
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-unsafe-webgpu', '--use-angle=metal'], defaultViewport: { width: 1280, height: 800 } });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('[error]', String(e)));
const whole = () => p.waitForFunction('window.__city?.loader.settled && window.__city.loader.queue.length === 0', { timeout: 90000 });
const complete = async () => assert.ok(await p.evaluate(() => { const c = (window as any).__city, l = c.loader; return l.remaining === 0 && l.have.size === l.tiles.length && l.have.size === c.r.loaded; }), 'everything in view is on the GPU, and no file twice');
slow = 25; await p.goto(url); await p.waitForSelector('#data:not([hidden])', { timeout: 20000 }); await new Promise((r) => setTimeout(r, 1200));
console.log('notice:', await p.$eval('#data', (e) => (e as HTMLElement).innerText.replace('\n', ' | '))); if (process.argv[2]) await p.screenshot({ path: process.argv[2] as `${string}.png` });
await whole(); await complete(); assert.ok(await p.$eval('#data', (e) => (e as HTMLElement).hidden)); console.log('ok: recovers from missing and corrupt tiles');
served = 0; faults = false; slow = 0; await p.reload(); await whole(); await complete(); assert.equal(served, 0); assert.ok(await p.$eval('#data', (e) => (e as HTMLElement).hidden)); console.log('ok: second visit downloads no tiles and shows no notice');
await p.evaluate(() => caches.delete('city')); slow = 20; await p.reload(); await p.waitForFunction('window.__city?.loader.tiles.length > 100'); down = true; await new Promise((r) => setTimeout(r, 7000));
console.log('offline:', await p.$eval('#data', (e) => (e as HTMLElement).innerText.replace('\n', ' | '))); down = false; await whole(); await complete(); console.log('ok: resumes after an outage');
await b.close(); server.close();
