// Writes the finished road network (public/city/traffic.bin) as plain columns, for pipeline/compare_osm.py.  node test/tools/netdump.ts <out folder>
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decode } from '../../src/street/traffic.ts';
const out = process.argv[2]!, b = fs.readFileSync(new URL('../../public/city/traffic.bin', import.meta.url)), n = decode(new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b));
for (const k of ['first', 'px', 'py', 'pz', 'length', 'cls', 'kmh', 'lanes', 'oneway', 'still', 'half', 'to', 'outAt', 'outs'] as const) { const a = n[k] as Int32Array; fs.writeFileSync(`${out}/${k}.bin`, new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); }
fs.writeFileSync(`${out}/bans.bin`, new Uint8Array(new Float64Array(n.bans).buffer)); fs.writeFileSync(`${out}/info.json`, JSON.stringify({ roads: n.roads, nodes: n.nodes, bans: n.bans.size }));
