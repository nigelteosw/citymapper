import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { CROSS, RED, STAGGER, WALK } from '../../src/street/times.ts';
import { decode, TICK, Traffic } from '../../src/street/traffic.ts';

const raw = fs.readFileSync(new URL('../../public/city/traffic.bin', import.meta.url)), net = decode(new Uint8Array(raw[0] === 0x1f ? gunzipSync(raw) : raw));
const at = [...net.phase.keys()].filter((d) => net.phase[d] === WALK), main = at.find((d) => net.cls[d >> 1] === 1);

test('cars stop at a crossing away from any junction, and go again', { skip: main === undefined && 'traffic.bin has no pedestrian crossings (no WALK turns): bake it again with pipeline/traffic.py' }, () => {
  const e = main! >> 1, k = main! & 1 ? net.first[e]! : net.first[e + 1]! - 1, t = new Traffic(net, 3000), eye = { x: net.px[k]!, y: net.py[k]! - 150, z: 120, dx: 0, dy: 1, wide: .6, px: 2345 };
  const was = new Map<number, { d: number; s: number }>(), waited = new Set<string>(); let passed = 0, went = 0; const late: string[] = [];
  for (let step = 0; step < 1500; step++) {
    t.step(eye);
    for (const v of t.list()) {
      const d = 2 * v.road + v.dir, q = was.get(v.id); was.set(v.id, { d, s: v.s });
      if (net.phase[d] === WALK && v.kmh < 1 && net.length[v.road]! - net.stop[d]! - v.s < 12) waited.add(`${v.id} ${d}`);
      if (!q || net.phase[q.d] !== WALK) continue;
      const line = net.length[q.d >> 1]! - net.stop[q.d]!, node = net.to[q.d]!, on = d !== q.d && net.outs.subarray(net.outAt[node]!, net.outAt[node + 1]!).includes(d);
      if (q.s > line || !(on || d === q.d && v.s > line)) continue; passed++; if (waited.delete(`${v.id} ${q.d}`)) went++;
      const now = (t.time + net.light[node]! * STAGGER) % CROSS; if (now > RED + 1.5 + TICK) late.push(`${Math.round(v.x)},${Math.round(v.y)} ${(now - RED).toFixed(1)} s into red`);
    }
  }
  console.log('crossings', new Set(at.map((d) => net.to[d])).size, 'stop lines passed', passed, 'after waiting', went, 'late', late.length);
  assert.ok(went > 10, `only ${went} of ${passed} waited and then went`); assert.ok(late.length <= passed * .005, `${late.length} of ${passed} ran the red, such as ${late.slice(0, 5).join('; ')}`);
});
