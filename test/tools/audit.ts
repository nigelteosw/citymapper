/** Holds every station as it is planned here against what is known of the real one, and writes docs/stations.md. Usage: node test/tools/audit.ts [--i/n > part.json] | --write part.json ... */
import { readFileSync, writeFileSync } from 'node:fs';
import { plain, plan as lay } from '../../src/rail/station/refit.ts';
import type { StationPlan } from '../../vendor/sg-mrt/index.js';
import { load } from './stationdata.ts';

interface Row { name: string; lines: string; want: string; have: string; same: boolean; missing: string[]; extra: string[]; depth: string; moved: [string, number][]; sources: string[] }
interface Fact { platform?: { layout?: string; depth?: number; note?: string }; levels?: { id: string }[]; exits?: { code: string }[]; evidence?: Record<string, string>; sources?: string[] }
/** Ways in that the directories list and that are shut in reality: for works, or for good. */
const SHUT: Record<string, string> = { 'choa-chu-kang D': 'closed since April 2022 for the Jurong Region Line', 'ang-mo-kio D': 'closed from May 2024 to June 2028 for the Cross Island Line', 'changi-airport T2': 'drawn as A', 'changi-airport T3': 'drawn as B' };
/** The platforms a layout stands for: how many, and of which kind. */
const FITS: Record<string, (p: string[]) => boolean> = { island: (p) => p.every((q) => q === 'island'), side: (p) => p.length === 2 && p.every((q) => q === 'side'), stacked: (p) => p.length === 2, 'split-island': (p) => p.length > 1, 'cross-platform': (p) => p.length > 1 };
const args = process.argv.slice(2);
if (args[0] !== '--write') {
  const { kit, net, facts, rail, ground } = await load(), data = rail(), [i, n] = args[0]?.slice(2).split('/').map(Number) ?? [0, 1], rows: Row[] = [];
  for (const slug of Object.keys(net.stations).filter((_, k) => k % n! === i)) {
    const { plan } = lay(kit, net, facts, slug, data.routes, ground), shared = plan as StationPlan & { guess: string[] }, recs = Object.entries(facts).flatMap(([l, f]) => (f as unknown as Record<string, Fact>)[slug] ? [[l, (f as unknown as Record<string, Fact>)[slug]!] as const] : []);
    const lines = plan.platforms.map((p) => p.line), of = (l: string) => { const own = plan.platforms.filter((p) => l === 'LRT' ? ['BP', 'SK', 'PG'].includes(p.line) : p.line === l), all = own.length ? own : plan.platforms; return all.map((p) => (p as unknown as { layout: string }).layout); }, codes = (l: string[]) => [...new Set(l.map((c) => String(c).toUpperCase()))];
    const want = codes(recs.flatMap(([, r]) => (r.exits ?? []).map((e) => e.code))), have = codes(plan.exits.filter((e) => !e.lost).map((e) => e.code)), deep = recs.filter(([, r]) => (r.platform?.depth ?? 0) < 0);
    rows.push({ name: data.stations.find((s) => plain(s.name) === plain(slug))?.name ?? slug, lines: [...new Set(lines)].join(', '), want: recs.map(([l, r]) => `${l} ${r.platform?.layout}`).join(', '), have: plan.platforms.map((p) => (p as unknown as { layout: string }).layout).join(', '), same: recs.every(([l, r]) => FITS[r.platform?.layout ?? '']?.(of(l)) ?? false), missing: want.filter((c) => !have.includes(c)).map((c) => SHUT[`${slug} ${c}`] ? `${c}: ${SHUT[`${slug} ${c}`]}` : c), extra: have.filter((c) => !want.includes(c) && !SHUT[`${slug} ${c}`]),
      depth: !deep.length ? '' : deep.every(([, r]) => r.evidence?.depth === 'found' || !r.evidence?.depth && !/estimat|guess|not published|assum/i.test(r.platform?.note ?? '')) ? 'published' : 'estimated', moved: shared.guess.flatMap((g) => { const m = /exit (\S+) stands ([\d.]+) m/.exec(g); return m && +m[2]! > 10 ? [[m[1]!, Math.round(+m[2]!)] as [string, number]] : []; }), sources: [...new Set(recs.flatMap(([, r]) => r.sources ?? []))] });
  }
  console.log(JSON.stringify(rows));
} else {
  const rows = args.slice(1).flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Row[]).sort((a, b) => a.name.localeCompare(b.name)), site = (r: Row) => r.sources.filter((u) => /landtransportguru|lta\.gov\.sg|wikipedia/.test(u)).map((u) => `[${new URL(u).host.replace(/^www\./, '')}](${u})`).join(' '), off = rows.filter((r) => !r.same), miss = rows.filter((r) => r.missing.some((m) => !m.includes(':'))), deep = rows.filter((r) => r.depth);
  writeFileSync('docs/stations.md', `# Stations against the real ones

Written by \`node test/tools/audit.ts\`: how each station is planned here, held against the floor directory and pages it was researched from
(\`public/sg-mrt/data/facts\`). The plans, halls and signs are drawn by sg-mrt's code from those facts and from OpenStreetMap; no operator's drawing is copied.

- **Platforms** (island, side, stacked, cross-platform): ${rows.length - off.length} of ${rows.length} stations as the source has them${off.length ? `; not ${off.map((r) => r.name).join(', ')}` : ''}.
- **Ways in**: ${rows.length - miss.length} of ${rows.length} have every one the source lists that is open${miss.length ? `; without a drawn way in: ${miss.map((r) => `${r.name} ${r.missing.filter((m) => !m.includes(':')).join(', ')}`).join('; ')}` : ''}.
- **Depth**: of ${deep.length} stations underground, ${deep.filter((r) => r.depth === 'published').length} have a published depth. For the other ${deep.length - deep.filter((r) => r.depth === 'published').length} it is estimated from their number of floors.
- **Places of the ways in**: ${rows.reduce((s, r) => s + r.moved.length, 0)} stand more than 10 m from where the map has them, at ${rows.filter((r) => r.moved.length).length} stations, mostly because in reality they open inside a building, which cannot be entered here.
- **Judged everywhere**: the sizes of halls where OpenStreetMap has no outline, the places of gates, machines and shops, and all furniture.

Every way in leads on foot to every platform it should (\`pipeline/waysin.ts\`).

| Station | Lines | Platforms, source | Platforms, here | Depth | Ways in not drawn | Ways in more than 10 m off | Sources |
|---|---|---|---|---|---|---|---|
${rows.map((r) => `| ${r.name} | ${r.lines} | ${r.want} | ${r.have}${r.same ? '' : ' (differs)'} | ${r.depth} | ${r.missing.join('; ')} | ${r.moved.map(([c, d]) => `${c} (${d} m)`).join(', ')} | ${site(r)} |`).join('\n')}
`); console.log(rows.length, 'stations;', off.length, 'platforms differ;', miss.map((r) => `${r.name} ${r.missing}`).join('; '));
}
