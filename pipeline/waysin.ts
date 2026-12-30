// Walks every station from the street to its platforms, as it is planned at this map's heights, and settles what the planner cannot know beforehand:
// `keep`, which height to take for the street (src/rail/station/refit.ts), and `fixed`, ways in that must stay at their usual spot although the ground there is
// blocked, because the move to clear ground (vendor/sg-mrt/js/station/mouths.js) cuts something off. The plan with the fewest ways in and platforms cut off wins,
// the plainest first. Run after surroundings.py and rail.py, before shells.ts; writes public/sg-mrt/data/network.json. node pipeline/waysin.ts
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { load } from '../test/tools/stationdata.ts';
import { unreached } from '../test/tools/flood.ts';
import { plan as lay, type Keep } from '../src/rail/station/refit.ts';
import { Rooms } from '../src/rail/station/space.ts';

type Found = { slug: string; keep?: Keep; fixed?: string[]; miss: string[] };
const FILE = 'public/sg-mrt/data/network.json', JOBS = 7, part = process.argv[2] ? +process.argv[2] : -1;
if (part < 0) {
  const all = (await Promise.all(Array.from({ length: JOBS }, (_, i) => new Promise<Found[]>((done, fail) => { let s = ''; const p = spawn(process.execPath, [import.meta.filename, `${i}`], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', (d) => { s += d; }); p.on('close', (code) => (code ? fail(Error(`part ${i} failed`)) : done(JSON.parse(s) as Found[]))); })))).flat();
  const file = JSON.parse(readFileSync(FILE, 'utf8')) as { stations: Record<string, { keep?: Keep; fixed?: string[] }> }; for (const s of Object.values(file.stations)) { delete s.keep; delete s.fixed; }
  for (const { slug, keep, fixed } of all) Object.assign(file.stations[slug]!, keep && { keep }, fixed && { fixed });
  writeFileSync(FILE, JSON.stringify(file)); const say = (f: (q: Found) => string | undefined) => all.flatMap((q) => { const v = f(q); return v ? [`${q.slug} ${v}`] : []; }).join(', ') || 'none';
  console.log(`other heights: ${say((q) => q.keep)}\nways in left where they were: ${say((q) => q.fixed?.join('+'))}\nstill cut off: ${say((q) => q.miss.join('+'))}`);
} else {
  const { kit, net, facts, rail, ground } = await load(), data = rail(), out: Found[] = [];
  for (const slug of Object.keys(net.stations).filter((_, i) => i % JOBS === part)) {
    const s = net.stations[slug]!, walk = (keep?: Keep, fixed?: string[]) => {
      s.keep = keep; s.fixed = fixed; const { net: fit, plan } = lay(kit, net, facts, slug, data.routes, ground), k = new kit.Kit({ text: new kit.Text() }); kit.draw(k, plan, { network: fit, facts });
      return { slug, keep, fixed, miss: unreached(new Rooms(plan, k, (x, y) => ground(x, y), ground), ground), moved: plan.note.flatMap((q) => /^exit (\S+): moved/.exec(q)?.[1] ?? []) };
    };
    let best = walk(); const { moved } = best, tries: [Keep | undefined, string[] | undefined][] = [...moved.map((q): [undefined, string[]] => [undefined, [q]]), ...moved.flatMap((q, i) => moved.slice(i + 1).map((r): [undefined, string[]] => [undefined, [q, r]])), ['middle', undefined], ['exits', undefined], ['all', undefined]];
    for (const [keep, fixed] of tries) { if (!best.miss.length) break; const q = walk(keep, fixed); if (q.miss.length < best.miss.length) best = q; }
    out.push({ slug, keep: best.keep, fixed: best.fixed, miss: best.miss });
  }
  console.log(JSON.stringify(out));
}
