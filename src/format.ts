/**
 * Tile file (gzip): 8 u32 header, then sections packed by `pack()` in pipeline/bake.py.
 *   building 4 u32  wall rgb | kind<<24 | hasColour<<30,  roof rgb | source<<24 | hasColour<<30,
 *                   height dm | levels<<16,  year | (base elevation dm + 600)<<16
 *   wall     4 u32  x0|y0<<16, x1|y1<<16, z0|z1<<16, building
 *   tri      6 u32  xy, xy, xy, z0|z1<<16, z2|material<<16, building
 *   tree     2 u32  x|y<<16, z|radius*16<<16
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

export interface TileInfo { id: string; n: [number, number, number, number, number, number]; sg: boolean; top: number; bytes: number }
export interface Manifest {
  tile: number; x0: number; y0: number; cell: number; gw: number; gh: number;
  tiles: TileInfo[]; totals: number[]; heightSources: number[]; sources: [string, string][];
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

/** Fetch and gunzip, tolerating servers that already applied Content-Encoding. */
export async function fetchGz(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf[0] !== 0x1f || buf[1] !== 0x8b) return buf;
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export const fetchGzJson = async <T>(url: string): Promise<T> => JSON.parse(new TextDecoder().decode(await fetchGz(url))) as T;
