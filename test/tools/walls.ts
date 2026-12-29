// Writes every building wall of the built map as float32 (ax, ay, bottom, bx, by, top), for pipeline/roads/audit.py. node test/tools/walls.ts out.bin
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeTile, type Manifest } from '../../src/engine/format.ts';

const dir = new URL('../../public/city/', import.meta.url), get = (f: string) => { const b = fs.readFileSync(new URL(f, dir)); return new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b); };
const m = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')) as Manifest, out = fs.openSync(process.argv[2]!, 'w');
for (const t of m.tiles) {
  const [i, j] = t.id.split('_').map(Number) as [number, number], x = m.x0 + i * m.tile - 512, y = m.y0 + j * m.tile - 512;
  t.gz.forEach((g, l) => {
    if (!g) return; const w = decodeTile(get(`${t.id}.${l}.bin`)).prims[0], o = new Float32Array(w.length / 4 * 6);
    for (let k = 0, n = 0; k < w.length; k += 4) { const a = w[k]!, b = w[k + 1]!, z = w[k + 2]!; for (const v of [x + (a & 0xffff) / 32, y + (a >>> 16) / 32, (z & 0xffff) / 100 - 60, x + (b & 0xffff) / 32, y + (b >>> 16) / 32, (z >>> 16) / 100 - 60]) o[n++] = v; }
    fs.writeSync(out, new Uint8Array(o.buffer));
  });
}
