// Downloads every raw input into data/raw. Run: node pipeline/download.ts [--force]
import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

const RAW = new URL('../data/raw/', import.meta.url).pathname;
const force = process.argv.includes('--force');
fs.mkdirSync(RAW + 'heights', { recursive: true });

/** data.gov.sg dataset ids (Singapore Open Data Licence). */
const GOV: Record<string, string> = {
  'hdb_buildings.geojson': 'd_16b157c52ed637edd6ba1232e026258d',
  'hdb_construction.geojson': 'd_e4aaf26891bfe398666f7a96fe81a972',
  'hdb_property.csv': 'd_17f5382f26140b1fdae0ba2ef6239d2f',
  'ura_buildings_amended.geojson': 'd_15dd877587e74558f4ca31e7b3fdcc09',
  'sla_lines.geojson': 'd_10480c0b59e65663dfae1028ff4aa8bb',
  'sla_polygons.geojson': 'd_29f066d67df3eae91df8a42f443863c8',
  'lta_lamppost.geojson': 'd_ca109de3e83efdd9a10bc5f3dda70a98',
  'lta_signal.geojson': 'd_44cc2bba6131f9057fb92f367eba69ed',
  'lta_kerb.geojson': 'd_45d62178079823aea49a2a7d3d7803c7',
  'lta_marking.geojson': 'd_fa71cc0c433275f4d2b0133358cc4fbf',
  'lta_flyover.geojson': 'd_97268dd70d5634bbed12c7845852ec4b',
  'lta_busstop.geojson': 'd_3f172c6feb3f4f92a2f47d93eed2908a',
  'mrt_exits.geojson': 'd_b39d3a0871985372d7e1637193335da5',
  'masterplan.geojson': 'd_7a03324bed531cdff76a16239b0e84e1',
  'subzones.geojson': 'd_704b5fbe9ee060fee8c73287ea023668',
  'schools.csv': 'd_688b934f82c1059ed0a6993d2a829089',
};
const DEM = (lon: string) => `https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N01_00_E${lon}_00_DEM/Copernicus_DSM_COG_10_N01_00_E${lon}_00_DEM.tif`;
const URLS: Record<string, string> = {
  'osm.pbf': 'https://download.openstreetmap.fr/extracts/asia/singapore-latest.osm.pbf',
  'dem.tif': DEM('103'),
  'dem104.tif': DEM('104'),
};
/** Google Open Buildings 2.5D Temporal (CC BY 4.0), newest epoch, UTM 48N. */
const OB = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/';
const OB_MANIFEST = OB + 'manifests/31_EPSG_32648_2023_06_30.json';
/** Singapore in EPSG:32648 metres: west, south, east, north. */
const BBOX = [343000, 127500, 402000, 164500] as const;

interface Entry { url: string; title?: string; updated?: string; fetched: string }
const manifestPath = RAW + 'manifest.json';
const manifest: Record<string, Entry> = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
const want = (n: string) => force || !fs.existsSync(RAW + n);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function save(url: string, name: string): Promise<string | undefined> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${name}: HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body as never), fs.createWriteStream(RAW + name + '.part'));
  fs.renameSync(RAW + name + '.part', RAW + name);
  console.log(name, (fs.statSync(RAW + name).size / 1e6).toFixed(1) + ' MB');
  return res.headers.get('last-modified') ?? undefined;
}

async function govUrl(id: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const r = await fetch(`https://api-open.data.gov.sg/v1/public/api/datasets/${id}/poll-download`);
    const j = r.ok ? await r.json() as { data?: { url?: string } } : null;
    if (j?.data?.url) return j.data.url;
    await sleep(r.status === 429 ? 10000 : 3000);
  }
  throw new Error('timed out waiting for ' + id);
}

for (const [name, url] of Object.entries(URLS)) {
  if (!want(name)) continue;
  manifest[name] = { url, updated: await save(url, name), fetched: new Date().toISOString() };
}
for (const [name, id] of Object.entries(GOV)) {
  if (!want(name)) continue;
  await save(await govUrl(id), name);
  const meta = await (await fetch(`https://api-production.data.gov.sg/v2/public/api/datasets/${id}/metadata`)).json() as { data?: { name?: string; lastUpdatedAt?: string } };
  manifest[name] = { url: `https://data.gov.sg/datasets/${id}/view`, title: meta.data?.name, updated: meta.data?.lastUpdatedAt, fetched: new Date().toISOString() };
}

interface Source { uris: string[]; affineTransform: { scaleX: number; scaleY: number; translateX: number; translateY: number }; dimensions: { width: number; height: number } }
const ob = await (await fetch(OB_MANIFEST)).json() as { uriPrefix: string; tilesets: { sources: Source[] }[] };
const tiles = ob.tilesets.flatMap((t) => t.sources).filter(({ affineTransform: a, dimensions: d }) => {
  const x0 = a.translateX, y1 = a.translateY;
  return x0 < BBOX[2] && x0 + a.scaleX * d.width > BBOX[0] && y1 + a.scaleY * d.height < BBOX[3] && y1 > BBOX[1];
}).map((s) => ob.uriPrefix.replace('gs://', 'https://storage.googleapis.com/') + s.uris[0]);
const queue = tiles.filter((u) => want('heights/' + u.split('/').pop()));
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let u = queue.pop(); u; u = queue.pop()) await save(u, 'heights/' + u.split('/').pop());
}));
manifest['heights'] = { url: OB_MANIFEST, updated: '2023-06-30', fetched: new Date().toISOString() };
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
