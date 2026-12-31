// Headless traffic gridlock soak test: simulates hours of Singapore traffic across hotspots and
// dumps JSONL snapshots whenever vehicles stall beyond STALL seconds so gridlock causes are obvious.
// Usage: node test/tools/soak.ts [snapshots.jsonl]   env MINUTES=15 VEHICLES=4000 STALL=45
import fs from 'node:fs';
import zlib from 'node:zlib';
import { decode, KINDS, Traffic } from '../../src/street/traffic.ts';

const outPath = process.argv[2];
const MINUTES = +(process.env['MINUTES'] || 10);
const VEHICLES = +(process.env['VEHICLES'] || 4000);
const STALL = +(process.env['STALL'] || 45);
const STEPS_PER_SEC = 5; // Traffic.step advances 0.2 s per call

const SPOTS: readonly [string, number, number, number][] = [
  ['downtown',  30150, 29550, 1100],
  ['orchard',   27900, 31750, 900],
  ['chinatown', 29150, 29700, 800],
  ['heartland', 38000, 38000, 900],
  ['jurong',    15000, 35500, 1000],
];

const raw = new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL('../../public/city/traffic.bin', import.meta.url))));
const net = decode(raw);
const totalSteps = Math.round(MINUTES * 60 * STEPS_PER_SEC);
if (outPath) fs.writeFileSync(outPath, '');

console.log(`Soak test: ${SPOTS.length} spots × ${MINUTES} sim min (${totalSteps} steps), max ${VEHICLES} vehicles, stall > ${STALL} s`);

let totalSnapshots = 0;
let worstStill = 0;

for (const [name, x, y, z] of SPOTS) {
  const traffic = new Traffic(net, VEHICLES);
  const eye = { x, y: y - 800, z, dx: 0, dy: 1, wide: 0.65, px: 2200 };
  const reported = new Set<number>();
  const hotspotRoads = new Map<number, number>();
  let snaps = 0;
  const t0 = performance.now();

  for (let step = 0; step < totalSteps; step++) {
    traffic.step(eye);
    // Sample every 5 seconds of sim time
    if (step % 25 !== 0) continue;
    const simSec = Math.round(step / STEPS_PER_SEC);
    const list = traffic.list();
    for (const v of list) {
      if (v.still > worstStill) worstStill = v.still;
      if (v.still < STALL || reported.has(v.id)) continue;
      reported.add(v.id);
      hotspotRoads.set(v.road, (hotspotRoads.get(v.road) ?? 0) + 1);
      const nearby = list
        .filter((o) => o.id !== v.id && Math.abs(o.z - v.z) < 3 && Math.hypot(o.x - v.x, o.y - v.y) < 35)
        .map((o) => ({
          id: o.id,
          kind: KINDS[o.kind]?.name ?? o.kind,
          road: o.road,
          kmh: +o.kmh.toFixed(1),
          still: Math.round(o.still),
          dx: Math.round(o.x - v.x),
          dy: Math.round(o.y - v.y),
          dist: +Math.hypot(o.x - v.x, o.y - v.y).toFixed(1),
        }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 10);

      const snap = {
        spot: name,
        t: simSec,
        stalled: {
          id: v.id,
          kind: KINDS[v.kind]?.name ?? v.kind,
          road: v.road,
          cls: net.cls[v.road],
          limit: net.kmh[v.road],
          x: Math.round(v.x),
          y: Math.round(v.y),
          z: +v.z.toFixed(1),
          kmh: +v.kmh.toFixed(1),
          still: Math.round(v.still),
        },
        nearby,
      };
      snaps++;
      totalSnapshots++;
      if (outPath) fs.appendFileSync(outPath, JSON.stringify(snap) + '\n');
    }
  }

  const topRoads = [...hotspotRoads.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r, c]) => `road#${r}(${c})`).join(', ');
  const elapsed = ((performance.now() - t0) / 1000).toFixed(1);
  console.log(`${name.padEnd(10)} ${elapsed.padStart(5)} s | vehicles ${String(traffic.count).padStart(4)} | stalls>${STALL}s: ${String(snaps).padStart(3)} | top roads: ${topRoads || 'none'}`);
}

console.log(`Done: ${totalSnapshots} stall snapshots, worst stall ${Math.round(worstStill)} s${outPath ? `, written to ${outPath}` : ''}`);
