// Cracks between neighbouring tiles: places where the ground on the two sides of a tile's edge lies at different heights, so that the sea shows through.
// node test/tools/seams.ts [folder with the map data]
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeTile, type Manifest } from '../../src/engine/format.ts';

const dir = process.argv[2] ?? new URL('../../public/city', import.meta.url).pathname, get = (f: string) => { const b = fs.readFileSync(`${dir}/${f}`); return new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b); };
const m = JSON.parse(fs.readFileSync(`${dir}/manifest.json`, 'utf8')) as Manifest, STEP = 4;
/** Height of the ground along each edge of each tile, every STEP metres: "x,y" to the heights seen from either side. */
const sides = new Map<string, [number[], number[]]>();
for (const t of m.tiles) {
  const [i, j] = t.id.split('_').map(Number) as [number, number], x0 = m.x0 + i * m.tile, y0 = m.y0 + j * m.tile;
  t.gz.forEach((g, l) => {
    if (!g) return; const w = decodeTile(get(`${t.id}.${l}.bin`)).prims[2];
    for (let k = 0; k < w.length; k += 6) {
      if ((w[k + 4]! >>> 16) > 24) continue;                    // not the ground
      const p = [0, 1, 2].map((c) => [(w[k + c]! & 0xffff) / 32 - 512, (w[k + c]! >>> 16) / 32 - 512, (c < 2 ? (w[k + 3]! >>> (16 * c)) & 0xffff : w[k + 4]! & 0xffff) / 100 - 60]);
      for (const [axis, at, side] of [[0, 0, 1], [0, m.tile, 0], [1, 0, 1], [1, m.tile, 0]] as const) for (let c = 0; c < 3; c++) {
        const a = p[c]!, b = p[(c + 1) % 3]!; if (Math.abs(a[axis]! - at) > .05 || Math.abs(b[axis]! - at) > .05) continue;
        const o = 1 - axis, lo = Math.min(a[o]!, b[o]!), hi = Math.max(a[o]!, b[o]!); if (hi - lo < .05) continue;
        for (let u = Math.ceil(lo / STEP) * STEP; u <= hi; u += STEP) {
          const z = a[2]! + (b[2]! - a[2]!) * (u - a[o]!) / (b[o]! - a[o]!), key = axis ? `h${x0 + u},${y0 + at}` : `v${x0 + at},${y0 + u}`; (sides.get(key) ?? sides.set(key, [[], []]).get(key)!)[side].push(z);
        }
      }
    }
  });
}
const cracks = new Map<string, number>(); let both = 0, open = 0;
for (const [key, [a, b]] of sides) { if (!a.length || !b.length) continue; both++; const d = Math.abs(Math.max(...a) - Math.max(...b)); if (d > .15) { open++; const [x, y] = key.slice(1).split(',').map(Number) as [number, number], at = key[0] + (key[0] === 'h' ? `${Math.floor(x / 1000)} ${y}` : `${x} ${Math.floor(y / 1000)}`); cracks.set(at, Math.max(cracks.get(at) ?? 0, d)); } }
console.log(`places compared ${both}, where the two sides differ by more than 15 cm ${open}, on ${cracks.size} tile edges`); console.log([...cracks].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, d]) => `${k}: ${d.toFixed(1)} m`).join('; '));
