/** The map's data and sg-mrt's, read from disk for tests and tools. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fakePage } from './bench-canvas.ts';
import { Terrain } from '../../src/land/terrain.ts';
import type { RailData } from '../../src/rail/rail.ts';
import type { Facts, Net } from '../../vendor/sg-mrt/index.js';
const raw = (f: string) => { const b = readFileSync(f); return b[0] === 31 ? gunzipSync(b) : b; }, json = (f: string) => JSON.parse(raw(f).toString());
export async function load() {
  fakePage(); const kit = await import('../../vendor/sg-mrt/index.js'), net = json('public/sg-mrt/data/network.json') as Net, facts: Facts = {};
  for (const l of ['NS', 'EW', 'NE', 'CC', 'DT', 'TE', 'LRT']) facts[l] = json(`public/sg-mrt/data/facts/${l}.json`);
  const terrain = new Terrain(json('public/city/manifest.json'), raw('public/city/terrain.bin')); kit.useLines(kit.LINES); kit.useData(net, facts);
  return { kit, net, facts, rail: () => json('public/city/rail.bin') as RailData, ground: (x: number, y: number) => terrain.at(x, y) };
}
