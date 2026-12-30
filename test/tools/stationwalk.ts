// Which stations cannot be walked whole from the street. node test/tools/stationwalk.ts [--part=1/8] [--keep=level|middle|exits|all] [slug ...]
import { load } from './stationdata.ts'; import { unreached } from './flood.ts'; import { plan as lay, type Keep } from '../../src/rail/station/refit.ts'; import { Rooms } from '../../src/rail/station/space.ts';
const { kit, net, facts, rail, ground } = await load(), data = rail(), args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), arg = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1], [part, of] = (arg('part') ?? '1/1').split('/').map(Number) as [number, number], keep = arg('keep') as Keep | undefined; let bad = 0, n = 0;
for (const slug of (only.length ? only : Object.keys(net.stations)).filter((_, i) => i % of === part - 1)) {
  n++; const { net: fit, plan } = lay(kit, net, facts, slug, data.routes, ground, ...(keep ? [keep] : [])), k = new kit.Kit({ text: new kit.Text() }); kit.draw(k, plan, { network: fit, facts });
  const miss = unreached(new Rooms(plan, k, (x, y) => ground(x, y), ground), ground); if (miss.length) { bad++; console.log(slug, '|', miss.join(' | ')); }
}
console.log(`${n} stations, ${bad} with a way in that does not reach every platform`);
