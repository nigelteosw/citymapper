import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { decodeTile, type Manifest } from '../../src/engine/format.ts';
import { raised, Surfaces } from '../../src/land/surfaces.ts';
import { Terrain } from '../../src/land/terrain.ts';
import { Walker } from '../../src/view/walk.ts';

// The bridges and raised walks of the Southern Ridges, walked from end to end on the real map, both ways.
const dir = new URL('../../public/city/', import.meta.url), get = (f: string) => { const b = fs.readFileSync(new URL(f, dir)); return new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b); };
const lines = JSON.parse(fs.readFileSync(new URL('../../buildings/outlines.json', import.meta.url), 'utf8')) as Record<string, { line: number[][] | number[][][] }>;
/** Name, and how high its highest point is over the land: as published, or for Alexandra Arch as judged from photos. */
const WALKS: [string, number, number][] = [['Henderson Waves Bridge', 35, 38], ['Alexandra Arch', 8, 12], ['Forest Walk', 12, 18.5], ['Canopy Walk', 14, 17]];

const m = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')) as Manifest, land = new Terrain(m, get('terrain.bin'));
const ground = (x: number, y: number) => land.at(x, y), floor = new Surfaces(ground);
for (const t of m.tiles) {
  const [i, j] = t.id.split('_').map(Number) as [number, number]; if (i < 22 || i > 27 || j < 13 || j > 16) continue;
  t.gz.forEach((g, l) => { if (!g) return; const r = raised(decodeTile(get(`${t.id}.${l}.bin`)).prims[1]); if (r) floor.add(m.x0 + i * m.tile, m.y0 + j * m.tile, r); });
}

for (const [name, low, high] of WALKS) test(`${name} can be walked from end to end`, () => {
  const all = (typeof lines[name]!.line[0]![0] === 'number' ? [lines[name]!.line] : lines[name]!.line) as number[][][]; let most = 0;
  for (const way of all) for (const p of [way, [...way].reverse()]) {
    const cam = { goal: { x: p[0]![0]!, y: p[0]![1]! } }, w = new Walker(cam as never, () => [], ground, floor); w.land(p[0]![0]!, p[0]![1]!, p[0]![2]!);
    for (const [x, y, z] of p.slice(1) as [number, number, number][]) {
      for (let k = 0; k < 60 && Math.hypot(x - cam.goal.x, y - cam.goal.y) > .3; k++) { const d = Math.hypot(x - cam.goal.x, y - cam.goal.y), s = Math.min(.4, d) / d; w.move((x - cam.goal.x) * s, (y - cam.goal.y) * s); }
      const off = Math.hypot(x - cam.goal.x, y - cam.goal.y); assert.ok(off < .5, `stopped ${off.toFixed(1)} m short of ${x},${y}, ${w.feet.toFixed(1)} m high`);
      assert.ok(Math.abs(w.feet - z) < .35, `at ${x},${y} the feet are at ${w.feet.toFixed(2)} m and the bridge at ${z}`); most = Math.max(most, z - ground(x, y));
    }
  }
  assert.ok(most > low && most < high, `${most.toFixed(1)} m over the land at most`);
});
