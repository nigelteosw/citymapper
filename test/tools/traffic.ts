// Runs the traffic alone and reports speeds by road, clashes, and time per step. node test/tools/traffic.ts [vehicles]
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decode, KINDS, Traffic } from '../../src/street/traffic.ts';
const raw = new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL('../../public/city/traffic.bin', import.meta.url)))), t0 = performance.now(), net = decode(raw);
console.log('decoded in', (performance.now() - t0).toFixed(0), 'ms;', net.roads, 'roads');
for (const [name, x, y, z] of [['downtown', 30150, 29550, 1300], ['heartland', 38000, 38000, 600], ['street', 29900, 30300, 20], ['jurong', 15000, 35500, 900]] as const) {
  const t = new Traffic(net, +(process.argv[2] ?? 5000)), eye = { x, y: y - 1000, z, dx: 0, dy: 1, wide: .6, px: 2345 }, out = new Float32Array(5e5); const ms: number[] = [];
  for (let k = 0; k < 900; k++) { const a = performance.now(); t.step(eye); t.write(out, eye, 300); ms.push(performance.now() - a); if (k === 0) console.log(name, 'starts with', t.count, 'in', ms[0]!.toFixed(1), 'ms'); }
  const all = t.list(), by = [0, 1, 2].map((c) => all.filter((v) => net.cls[v.road] === c)), mean = (v: number[]) => Math.round(v.reduce((a, b) => a + b, 0) / (v.length || 1));
  let clash = 0; const grid = new Map<string, typeof all>(); for (const v of all) { const k = `${Math.floor(v.x / 8)},${Math.floor(v.y / 8)}`; grid.set(k, [...grid.get(k) ?? [], v]); }
  for (const v of all) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of grid.get(`${Math.floor(v.x / 8) + a},${Math.floor(v.y / 8) + b}`) ?? []) if (q.id > v.id && Math.abs(q.z - v.z) < 2 && Math.hypot((v.x + v.rx - q.x - q.rx) / 2, (v.y + v.ry - q.y - q.ry) / 2) < 1.7) clash++;
  ms.splice(0, 1); ms.sort((a, b) => a - b);
  console.log(name.padEnd(10), all.length, 'after 3 min, range', Math.round(t.range), '| moving km/h local/main/express', by.map((v) => mean(v.filter((q) => q.kmh > 3).map((q) => q.kmh))).join(' / '), '| on 80 and 90 km/h roads', mean(all.filter((v) => net.kmh[v.road]! >= 80).map((v) => v.kmh)), 'cars there', mean(all.filter((v) => net.kmh[v.road]! >= 80 && v.kind < 3).map((v) => v.kmh)), '| count', by.map((v) => v.length).join(' / '), '| stopped', all.filter((v) => v.kmh < 3).length, 'over 60 s', all.filter((v) => v.still > 60).length, '| overlapping', clash, '| ms median', ms[450]!.toFixed(2), 'worst', ms.at(-1)!.toFixed(1), KINDS.map((_, k) => all.filter((v) => v.kind === k).length).join(','));
}
