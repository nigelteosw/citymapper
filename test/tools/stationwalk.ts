// Which stations cannot be walked whole from the street, worked out by several processes at once. node test/tools/stationwalk.ts [--jobs=6] [--keep=level|middle|exits|all] [slug ...]
import { spawn } from 'node:child_process'; import { load } from './stationdata.ts'; import { unreached } from './flood.ts'; import { plan as lay, type Keep } from '../../src/rail/station/refit.ts'; import { Rooms } from '../../src/rail/station/space.ts';
const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')), arg = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1], [part, of] = (arg('part') ?? '0/1').split('/').map(Number) as [number, number], keep = arg('keep') as Keep | undefined, jobs = +(arg('jobs') ?? 6);
if (!part && only.length !== 1) {
  const all = await Promise.all(Array.from({ length: jobs }, (_, i) => new Promise<string>((done) => { let s = ''; const p = spawn(process.execPath, [import.meta.filename, `--part=${i + 1}/${jobs}`, ...args], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', (d) => { s += d; }); p.on('close', () => done(s)); })));
  const rows = all.flatMap((s) => s.trim().split('\n')).filter((s) => s.includes(' | ')), n = all.reduce((a, s) => a + +(/(\d+) walked/.exec(s)?.[1] ?? 0), 0); console.log([...rows.sort(), `${n} stations, ${rows.length} with a way in that does not reach every platform`].join('\n'));
} else {
  const { kit, net, facts, rail, ground } = await load(), data = rail(); let n = 0;
  for (const slug of (only.length ? only : Object.keys(net.stations)).filter((_, i) => !part || i % of === part - 1)) {
    n++; const { net: fit, plan } = lay(kit, net, facts, slug, data.routes, ground, ...(keep ? [keep] : [])), k = new kit.Kit({ text: new kit.Text() }); kit.draw(k, plan, { network: fit, facts });
    const miss = unreached(new Rooms(plan, k, (x, y) => ground(x, y), ground), ground); if (miss.length) console.log(slug, '|', miss.join(' | '));
  }
  console.log(n, 'walked');
}
