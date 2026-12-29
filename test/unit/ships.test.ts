import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { decode, KINDS, LOOP, PASS, place, type Place, SHUTTLE } from '../../src/sea/ships.ts';

const f = decode(new Uint8Array(gunzipSync(fs.readFileSync(new URL('../../public/city/ships.bin', import.meta.url))))), now = 1.8e9, spot = (): Place => ({ x: 0, y: 0, z: 0, cos: 1, sin: 0, way: 0, size: 1 });
const turned = (a: Place, b: Place) => Math.abs(Math.atan2(a.cos * b.sin - a.sin * b.cos, a.cos * b.cos + a.sin * b.sin));

test('the pipeline and the app agree on every kind of ship and its size', () => {
  assert.deepEqual(f.kinds, KINDS.map(([, l, b]) => [l, b]));
  for (const s of [...f.still, ...f.movers]) assert.ok(s.kind < KINDS.length && s.size > .3 && s.size < 1.6);
});
test('there is something of every sort that was asked for', () => {
  const still = new Set(f.still.map((s) => KINDS[s.kind]![0])), sailing = new Set(f.movers.map((m) => KINDS[m.kind]![0]));
  for (const k of ['ultra', 'feeder', 'bulker', 'crude', 'product', 'moss', 'membrane', 'lpg', 'cars', 'cruise', 'frigate', 'landing', 'patrol'] as const) assert.ok(still.has(k), k);
  for (const k of ['dinghy', 'yacht', 'bumboat', 'patrol', 'ferry', 'tug'] as const) assert.ok(sailing.has(k), k);
  assert.ok(f.farms.length > 50);
});
test('nothing jumps, speeds or spins on the spot', () => {
  const a = spot(), b = spot();
  for (const m of f.movers) for (let i = 0; i < 1200; i++) {
    const t = now + i * 7.3, name = `${KINDS[m.kind]![0]} at ${i}`; place(m, t, a); place(m, t + .5, b);
    assert.ok([a.x, a.y, a.cos, a.sin, a.way, a.size].every(Number.isFinite), name); assert.ok(Math.abs(Math.hypot(a.cos, a.sin) - 1) < 1e-6, name); assert.ok(a.way >= 0 && a.way <= 1, name);
    if (m.course.how === PASS && (a.size < .02 || b.size < .02)) continue;                    // out of sight, on its way back to the start
    const d = Math.hypot(b.x - a.x, b.y - a.y); if (d > m.speed * .5 * 1.6 + .4) assert.fail(`${name}: ${d.toFixed(1)} m in half a second at ${m.speed} m/s, course ${m.course.how}`);
    /* only a dinghy (kind 20) can turn sharply */ if (turned(a, b) > (m.course.how === LOOP && m.kind === 20 ? .4 : .25)) assert.fail(`${name}: turns ${turned(a, b).toFixed(2)} in half a second`);
  }
});
test('a vessel keeps to its course, and one that goes to and fro reaches both ends', () => {
  const a = spot();
  for (const m of f.movers) {
    const c = m.course, ends = [Infinity, Infinity], half = KINDS[m.kind]![1] * m.size / 2; if (c.how === LOOP) assert.ok(Math.hypot(c.x[0]! - c.x.at(-1)!, c.y[0]! - c.y.at(-1)!) < 1, 'a loop closes');
    if (c.how !== SHUTTLE) continue; const round = 2 * (c.length / m.speed + 22 + m.wait);
    for (let t = 0; t < round; t += 5) { place(m, now + t, a); [0, c.x.length - 1].forEach((j, k) => { ends[k] = Math.min(ends[k]!, Math.hypot(a.x - c.x[j]!, a.y - c.y[j]!)); }); }
    for (const e of ends) assert.ok(e < half + 2, `${KINDS[m.kind]![0]} stops ${e.toFixed(0)} m short`);
  }
});
