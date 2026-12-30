// Plans and builds every station at the map's own heights and walks it. node test/tools/stationcheck.ts [--part=1/4] [--theirs] [--keep=exits|all] [slug ...]; --theirs keeps sg-mrt's heights
import { load } from './stationdata.ts'; import { plain, plan as lay } from '../../src/rail/station/refit.ts';
const { kit, net, facts, rail, ground } = await load(), data = rail(), args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), keep = args.find((a) => a.startsWith('--keep='))?.slice(7) as 'exits' | undefined, theirs = args.includes('--theirs'), [part, of] = (args.find((a) => a.startsWith('--part='))?.slice(7) ?? '1/1').split('/').map(Number) as [number, number], ours = new Map(data.stations.map((s) => [plain(s.name), s.name])); let bad = 0, n = 0; const styles: Record<string, number> = {}, shut: string[] = [];
for (const slug of (only.length ? only : Object.keys(net.stations)).filter((_, i) => i % of === part - 1)) {
  if (!ours.has(plain(slug))) console.log(slug, 'NOT ON OUR MAP'); n++;
  try { const { net: fit, plan } = theirs ? { net, plan: kit.planStation(slug, net, facts) } : lay(kit, net, facts, slug, data.routes, ground, ...(keep ? [keep] : [])), k = new kit.Kit({ text: new kit.Text() }); kit.draw(k, plan, { network: fit, facts });
    for (const e of plan.exits) styles[e.style] = (styles[e.style] ?? 0) + 1; if (!plan.exits.some((e) => !e.lost && e.style !== 'door')) shut.push(slug);
    const c = kit.check(plan, k), r = kit.reach(plan, k), all = [...c.bad, ...r.bad, ...plan.exits.filter((e) => e.lost).map((e) => 'lost exit ' + e.id)]; if (all.length) { bad++; console.log(slug, all.length, all.slice(0, 4).join(' | ')); }
  } catch (e) { bad++; console.log(slug, 'CRASH', (e as Error).stack?.split('\n').slice(0, 2).join(' ')); }
}
console.log(`${n} stations, ${bad} with faults`, styles, 'only doors:', shut.join(' '));
