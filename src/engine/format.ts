/**
 * Tile file (gzip): 8 u32 header (magic, six counts, checksum), then sections packed by `pack()` in pipeline/split.py.
 * A tile comes as up to five such files, one for each level of detail. Level 0 holds all its building records; clusters and primitives are shared out.
 *   building 4 u32  wall rgb | kind<<24 | coolLights<<28 | hasColour<<30,  roof rgb | source<<24 | hasColour<<30,
 *                   height dm | levels<<16 | facade<<24 | glass tint<<28 (src/engine/facades.ts),  year | (base elevation dm + 600)<<16
 *   wall     4 u32  x0|y0<<16, x1|y1<<16, z0|z1<<16, building
 *   tri      6 u32  xy, xy, xy, z0|z1<<16, z2|material<<16, building
 *                   ground and deck triangles keep road paint in the last word instead of a building: see info() in pipeline/ground.py
 *   tree     2 u32  x|y<<16, z|radius*16<<16|species<<24|height variation<<27
 *   cluster 12 u32  first, count|kind<<16, lod size f32, building base, min.xyz, tile x, max.xyz, tile y
 * xy is 1/32 m from (tile corner - 512 m); z is cm above -60 m.
 */
export const MAGIC = 0x31474753;
export const BUILDING_WORDS = 4;
export const PRIM_WORDS = [4, 6, 6, 2] as const; // wall, roof/deck tri, ground tri, tree
export const CLUSTER_WORDS = 12;
export const CLUSTER_SIZE = 64;

export const KINDS = ['Residential', 'HDB block', 'Landed house', 'Commercial', 'Industrial', 'Civic', 'Religious', 'Transport', 'Car park', 'Shelter', 'Storage tank', 'Under construction', 'Building', 'Structure'] as const;
export const HEIGHT_SOURCES = ['Height tagged in OpenStreetMap', 'Official HDB storey count', 'Storey count in OpenStreetMap', 'Measured from satellite (2023)', 'Estimated from building type'] as const;

/** `n` counts buildings, walls, roofs, ground, trees and clusters over all levels. `gz` (bytes, 0 if there is no such file) and `v` (checksum) are per level; `meta` is the checksum of the building details. */
export interface TileInfo { id: string; n: [number, number, number, number, number, number]; sg: boolean; top: number; gz: number[]; v: string[]; meta: string }
export interface Manifest {
  tile: number; x0: number; y0: number; cell: number; gw: number; gh: number;
  /** Metres: level k holds things that show no more than a wall of size cuts[k - 1] does. */
  cuts: number[]; tiles: TileInfo[]; totals: number[]; heightSources: number[]; sources: [string, string][]; v: string;
  /** Checksums of traffic.bin and lamps.bin, if pipeline/traffic.py has run. */
  streets?: { traffic: string; lamps: string; signals?: string; signs?: import('../street/signs.ts').Sign[]; /** Checksum of boards.json: the signs out of doors. */ boards?: string };
  /** Checksum of nightlights.bin, if pipeline/nightlights.py has run: lamps guessed where LTA records none. */
  nightlights?: string;
  /** Checksum of ships.bin, if pipeline/ships.py has run. */
  ships?: string;
  /** Checksum of rail.bin, if pipeline/rail.py has run. */
  rail?: string;
  /** Checksum of parked.bin, if pipeline/parking.py has run. */
  parked?: string;
  /** Checksum of furniture.bin: railings, benches, playgrounds and the rest. */
  furniture?: string;
  /** Checksum of life.bin, if pipeline/streetlife.ts has run: pavements and bus stops. */
  life?: string;
  /** The lines people follow in the stations (pipeline/footways.ts), one file each, named in src/rail/station/book.ts; and what they were worked out from. */
  ways?: string; waysOf?: string;
  /** Left by pipeline/unclip.ts: a checksum of the tiles as it wrote them. */
  unclipped?: string;
}
export interface TileData { buildings: Uint32Array; prims: [Uint32Array, Uint32Array, Uint32Array, Uint32Array]; clusters: Uint32Array }

/** Inverse of pack(): byte-split, column-major, delta-coded u16 back to interleaved u32 records. */
function unpack(src: Uint8Array, offset: number, records: number, words: number): Uint32Array {
  const out = new Uint16Array(records * words * 2), cols = words * 2, n = records * cols;
  for (let c = 0, i = offset; c < cols; c++) {
    let v = 0;
    for (let r = 0, o = c; r < records; r++, i++, o += cols) {
      v = (v + (src[i]! | src[i + n]! << 8)) & 0xffff;
      out[o] = v;
    }
  }
  return new Uint32Array(out.buffer);
}

export function decodeTile(raw: Uint8Array): TileData {
  const h = new Uint32Array(raw.slice(0, 32).buffer);
  if (h[0] !== MAGIC) throw new Error('not a city tile');
  let at = 32;
  const next = (records: number, words: number): Uint32Array => {
    const a = unpack(raw, at, records, words);
    at += records * words * 4;
    return a;
  };
  const buildings = next(h[1]!, BUILDING_WORDS);
  const prims: TileData['prims'] = [next(h[2]!, 4), next(h[3]!, 6), next(h[4]!, 6), next(h[5]!, 2)];
  const clusters = next(h[6]!, CLUSTER_WORDS);
  if (at !== raw.length) throw new Error(`tile is ${raw.length} bytes, expected ${at}`);
  return { buildings, prims, clusters };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Try a few times, waiting longer each time. */
export async function retry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 1; ; i++) try { return await fn(); } catch (e) { if (i >= tries) throw e; await sleep(400 * 2 ** i); }
}
async function gunzip(buf: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  if (buf[0] !== 0x1f || buf[1] !== 0x8b) return buf;   // the server already applied Content-Encoding
  return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** City files are kept in the browser under their versioned URL, so only new or changed ones are downloaded. */
export const openStore = async (): Promise<Cache | null> => { try { return await caches.open('city'); } catch { return null; } };
export async function fetchGz<T>(url: string, parse: (raw: Uint8Array) => T): Promise<T> {
  const store = await openStore(), kept = await store?.match(url).catch(() => undefined);
  if (kept) try { return parse(await gunzip(new Uint8Array(await kept.arrayBuffer()))); } catch { await store!.delete(url); }
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer()), value = parse(await gunzip(buf));
  await store?.put(url, new Response(buf)).catch(() => {});   // full or blocked storage only costs a download next time
  return value;
}
export const fetchGzJson = <T>(url: string): Promise<T> => fetchGz(url, (raw) => JSON.parse(new TextDecoder().decode(raw)) as T);
