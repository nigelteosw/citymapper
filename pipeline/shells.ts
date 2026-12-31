// The outsides of all MRT and LRT stations (above-ground roofs/concourses and underground entrance pavilions/lift houses), and where every station's ways in
// are, for bake.py. The shapes are built by sg-mrt's kit (vendor/sg-mrt, MIT) at this map's heights. Needs public/city/{manifest.json,terrain.bin,rail.bin};
// writes data/work/shells.{json,bin}. node pipeline/shells.ts
import { existsSync, writeFileSync } from 'node:fs';
import { load } from '../test/tools/stationdata.ts';
import { mapOf, plan as lay } from '../src/rail/station/refit.ts';
import { mouth } from '../src/rail/station/mouth.ts';
import type { Geometry } from '../vendor/sg-mrt/index.js';

if (!existsSync('public/city/rail.bin')) { console.log('No rail.bin yet: stations keep their mapped outlines. Build the data once more to give them their shapes.'); process.exit(0); }
const { kit, net, facts, rail, ground } = await load(), data = rail(), out: unknown[] = [], tris: Float32Array[] = []; let at = 0;
for (const slug of Object.keys(net.stations)) {
  const { plan } = lay(kit, net, facts, slug, data.routes, ground), m = mapOf(plan), c = Math.cos(plan.frame.yaw), n = Math.sin(plan.frame.yaw), parts = new Map<string, { rgb: number; lod: number; t: number[] }>();
  const { root, dispose } = kit.buildShell(plan, 'far'); root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.index.count || o.material!.uniforms['uTex']?.value) return; const g = o.geometry as Geometry, W = o.matrixWorld.elements, P = g.attributes['position']!.array, C = g.attributes['aCol']!.array, I = g.index.array;
    for (let i = 0; i < (o.isInstancedMesh ? o.count! : 1); i++) {
      const M = o.isInstancedMesh ? o.instanceMatrix!.array.subarray(i * 16, i * 16 + 16) : null, p = (k: number) => {
        let [x, y, z] = [P[k * 3]!, P[k * 3 + 1]!, P[k * 3 + 2]!]; for (const E of M ? [M, W] : [W]) [x, y, z] = [0, 1, 2].map((r) => E[r]! * x + E[4 + r]! * y + E[8 + r]! * z + E[12 + r]!) as [number, number, number];
        return [m.origin[0] + c * x - n * z, m.origin[1] - n * x - c * z, y + m.ground];
      };
      for (let k = 0; k < I.length; k += 3) {
        const q = [p(I[k]!), p(I[k + 1]!), p(I[k + 2]!)] as number[][], d = (a: number, b: number) => Math.hypot(...q[a]!.map((v, j) => v - q[b]![j]!)), L = Math.max(d(0, 1), d(1, 2), d(2, 0));
        if (L < .25) continue;   // omit micro-details (formwork holes, ceiling dots, fasteners) from far tiles; the full station draws them up close
        // sorted by size, so that small parts are fetched and drawn only from near
        const lod = L > 25 ? 40 : L > 8 ? 12 : L > 2.5 ? 4 : 1.5, v = I[k]! * 4, rgb = (C[v]! & 0xf8) << 16 | (C[v + 1]! & 0xf8) << 8 | C[v + 2]! & 0xf8, key = `${rgb}`;
        let s = parts.get(key + ':' + lod); if (!s) parts.set(key + ':' + lod, s = { rgb, lod, t: [] }); s.t.push(...q[0]!, ...q[1]!, ...q[2]!);
      }
    }
  }); dispose();
  const list = [...parts.values()].sort((a, b) => a.rgb - b.rgb).map((s) => { const f = new Float32Array(s.t.map((v, j) => j % 3 === 2 ? v : v - m.origin[j % 3 as 0 | 1])); tris.push(f); const r = { rgb: s.rgb, lod: s.lod, first: at, count: f.length / 9 }; at += f.length / 9; return r; });
  out.push({ slug, name: plan.name, at: m.origin, ground: m.ground, parts: list, pads: plan.platforms.map((p) => [p.length, p.width, ...m.out(p.s, p.t), p.y + m.ground, p.up ? 1 : 0]),
    exits: plan.exits.filter((e) => !e.lost).map((e) => [e.id, e.style, ...m.out(e.top.s, e.top.t), e.top.y + m.ground, mouth(plan, e)?.map(([s, t]) => m.out(s, t).map((v) => +v.toFixed(2))) ?? null]) });
}
writeFileSync('data/work/shells.json', JSON.stringify(out)); writeFileSync('data/work/shells.bin', Buffer.concat(tris.map((f) => Buffer.from(f.buffer))));
const shelled = (out as { slug: string; parts: { count: number; lod: number }[] }[]).filter((s) => s.parts.length), sum = (l: number) => shelled.reduce((a, s) => a + s.parts.reduce((b, p) => b + (p.lod >= l ? p.count : 0), 0), 0);
console.log(`${out.length} stations, ${shelled.length} with exterior shells; triangles ${sum(0)}, of them over 2.5 m ${sum(4)}, 8 m ${sum(12)}, 25 m ${sum(40)}; most parts ${Math.max(...shelled.map((s) => s.parts.length))}`);
console.log(shelled.map((s) => [s.slug, s.parts.reduce((b, p) => b + p.count, 0)] as const).sort((a, b) => b[1] - a[1]).slice(0, 8).join(' | '));
