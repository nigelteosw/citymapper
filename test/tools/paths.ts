// Writes the curve that traffic drives for every way through every junction, for pipeline/roads/audit.py. node test/tools/paths.ts out.bin [traffic.ts] [traffic.bin]
// Each is float32: road in and road out (2 * road, + 1 against the way it is drawn), junction, class, angle, number of points, then x, y, z of each.
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';

const [, , out, code = '../../src/street/traffic.ts', data = new URL('../../public/city/traffic.bin', import.meta.url).pathname] = process.argv, { decode, Traffic } = await import(code) as typeof import('../../src/street/traffic.ts');
const net = decode(new Uint8Array(gunzipSync(fs.readFileSync(data)))), t = new Traffic(net, 4) as any, outs = net.outs.slice(), all: number[] = [], KM = [0, 0, 0]; let ways = 0;
for (let e = 0; e < net.roads; e++) if (!net.still?.[e]) KM[net.cls[e]!]! += net.length[e]! / 1000;
t.kind[0] = 0;
for (let d = 0; d < 2 * net.roads; d++) {
  const e = d >> 1, node = net.to[d]!, a = net.outAt[node]!, b = net.outAt[node + 1]!; if (d & 1 && net.oneway[e] || net.still?.[e]) continue;
  for (let k = a; k < b; k++) {
    const q = outs[k]!; if (q === (d ^ 1) || net.bans?.has(d * 2 * net.roads + q)) continue; const n = t.ways(d) as number;
    t.at(d, net.length[e], 0); const x = t.p[3], y = t.p[4]; t.at(q, 0, 0); const angle = Math.atan2(x * t.p[4] - y * t.p[3], x * t.p[3] + y * t.p[4]);
    net.outs.fill(q, a, b); t.link[0] = d; t.lane[0] = Math.abs(angle) < .5 ? n >> 1 : angle > 0 ? 0 : n - 1; t.side[0] = t.across(d, t.lane[0]); t.v[0] = 8; t.plan(0); t.align?.(0);
    const s = net.length[e]! - net.stop[d]!, m = Math.max(2, Math.ceil(t.turn[0]) + 1); all.push(d, q, node, Math.max(...outs.subarray(a, b).map((v) => net.cls[v >> 1]!), net.cls[e]!), angle, m);
    for (let i = 0; i < m; i++) { t.s[0] = s + 1e-3 + (t.turn[0] - 2e-3) * i / (m - 1); t.place(0); all.push(t.p[0], t.p[1], t.p[2]); }
    ways++;
  }
  for (let k = a; k < b; k++) net.outs[k] = outs[k]!;
}
fs.writeFileSync(out!, new Uint8Array(Float32Array.from(all).buffer)); console.log('ways through junctions', ways, 'km of road driven', KM.map(Math.round).join(' '));
