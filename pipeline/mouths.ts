// Where every station's ways in really open, and which way they face: the planner (vendor/sg-mrt) moves them clear of roads and buildings, so LTA's own points are a
// few metres off. station_exteriors.py stands the entrances there, so that the one seen from afar is where the real one appears on coming near, and the city keeps
// trees, lamps and buildings out of the same ground. Run after waysin.ts; needs public/city/{terrain,rail}.bin; writes data/work/mouths.json. node pipeline/mouths.ts
import { existsSync, writeFileSync } from 'node:fs';
import { load } from '../test/tools/stationdata.ts';
import { mapOf, plan as lay } from '../src/rail/station/refit.ts';
import { mouth } from '../src/rail/station/mouth.ts';

if (!existsSync('public/city/rail.bin')) { console.log('No rail.bin yet: the ways in stay where LTA has them.'); process.exit(0); }
const { kit, net, facts, rail, ground } = await load(), data = rail(), out: Record<string, unknown[]> = {}, r = (v: number) => +v.toFixed(2);
for (const slug of Object.keys(net.stations)) {
  const { plan } = lay(kit, net, facts, slug, data.routes, ground), m = mapOf(plan);
  out[slug] = plan.exits.filter((e) => !e.lost).map((e) => {
    const { s, t, y, yaw } = e.top, [x, Y] = m.out(s, t), [x1, y1] = m.out(s + Math.cos(yaw), t + Math.sin(yaw));
    return [e.code || e.id, e.style, r(x), r(Y), r(y + m.ground), +Math.atan2(y1 - Y, x1 - x).toFixed(4), mouth(plan, e)?.map(([a, b]) => m.out(a, b).map(r)) ?? null];
  });
}
writeFileSync('data/work/mouths.json', JSON.stringify(out)); const all = Object.values(out).flat() as [string, string][], kinds: Record<string, number> = {}; for (const e of all) kinds[e[1]] = (kinds[e[1]] ?? 0) + 1;
console.log(`${Object.keys(out).length} stations, ${all.length} ways in:`, kinds);
