import { columns } from '../engine/columns.ts';

/** First word of life.bin, which pipeline/streetlife.ts writes: pavements, how they join, and bus stops. */
export const LIFE_MAGIC = 0x324c5453;

/** A bus stop: the middle of where people wait, the way traffic beside it runs, and the directed road and place along it (m) that a bus stops at. */
export interface Stop { x: number; y: number; z: number; dx: number; dy: number; road: number; s: number; roof: boolean; /** How far back from the middle of the stop (m) people stand, to be off the road. */ back: number }
/** Pavements are runs of points. Run r has points first[r] to first[r + 1]; `busy` (0 to 255) says how many people it draws. */
export interface Walks {
  runs: number; first: Int32Array; x: Float32Array; y: Float32Array; /** Distance from the start of its run. */ s: Float32Array; long: Float32Array; busy: Uint8Array; /** Whether the run is a path in a park. */ park: Uint8Array;
  /** Ways on from an end of a run: links linkAt[2r + end] to linkAt[2r + end + 1]. `kind`: 0 no road between, 1 a small one, more: over a road at its lights, whose turn is kind - 2 and number `lamp`. */
  linkAt: Int32Array; to: Int32Array; end: Uint8Array; kind: Uint8Array; lamp: Int32Array;
}
export interface Life { walks: Walks; stops: Stop[] }

export function decodeLife(raw: Uint8Array): Life {
  const h = new Uint32Array(raw.slice(0, 20).buffer); if (h[0] !== LIFE_MAGIC) throw new Error('not street life'); const [, R, P, L, S] = h as unknown as [number, number, number, number, number];
  const [n, busy, ways, px, py, to, end, kind, lamp, road, s, x, y, z, turn, roof, back] = columns(raw, 20, [R, R, R, P, P, L, L, L, L, S, S, S, S, S, S, S, S]) as Int32Array[] & { length: 17 };
  const first = new Int32Array(R + 1), linkAt = new Int32Array(2 * R + 1), along = new Float32Array(P), long = new Float32Array(R), fx = Float32Array.from(px!, (v) => v / 4), fy = Float32Array.from(py!, (v) => v / 4);
  for (let r = 0, l = 0; r < R; r++) {
    const a = first[r]!, b = first[r + 1] = a + n![r]!; for (let k = a + 1; k < b; k++) along[k] = along[k - 1]! + Math.hypot(fx[k]! - fx[k - 1]!, fy[k]! - fy[k - 1]!); long[r] = along[b - 1]!;
    linkAt[2 * r] = l; l += ways![r]! & 7; linkAt[2 * r + 1] = l; l += ways![r]! >> 3 & 7; linkAt[2 * r + 2] = l;
  }
  return { walks: { runs: R, first, x: fx, y: fy, s: along, long, busy: Uint8Array.from(busy!), park: Uint8Array.from(ways!, (v) => v >> 6), linkAt, to: to!, end: Uint8Array.from(end!), kind: Uint8Array.from(kind!), lamp: lamp! },
    stops: Array.from({ length: S }, (_, i) => ({ x: x![i]! / 8, y: y![i]! / 8, z: z![i]! / 20 - 60, dx: Math.cos(turn![i]! / 1000), dy: Math.sin(turn![i]! / 1000), road: road![i]!, s: s![i]! / 8, roof: !!roof![i], back: back![i]! / 8 })) };
}
