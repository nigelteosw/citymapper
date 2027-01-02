import assert from 'node:assert/strict'; import fs from 'node:fs'; import test from 'node:test'; import { gunzipSync } from 'node:zlib';
import { COLOURS, KINDS, THINGS, VARIED, packed } from '../../src/decor/shapes.ts'; import { columns } from '../../src/engine/columns.ts'; import type { Manifest } from '../../src/engine/format.ts'; import { decodeLife } from '../../src/street/life.ts'; import { Terrain } from '../../src/land/terrain.ts'; import type { Sign } from '../../src/street/signs.ts'; import { decode } from '../../src/street/traffic.ts';

const dir = new URL('../../public/city/', import.meta.url), gz = (f: string) => new Uint8Array(gunzipSync(fs.readFileSync(new URL(f, dir)))), m = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')) as Manifest;
const net = decode(gz('traffic.bin')), land = new Terrain(m, gz('terrain.bin')), cells = new Map<number, number[]>(), key = (x: number, y: number) => Math.floor(x / 50) * 4096 + Math.floor(y / 50);
for (let e = 0; e < net.roads; e++) for (let i = net.first[e]!; i + 1 < net.first[e + 1]!; i++) { const n = Math.ceil(Math.hypot(net.px[i + 1]! - net.px[i]!, net.py[i + 1]! - net.py[i]!) / 25) || 1; for (let q = 0; q <= n; q++) { const k = key(net.px[i]! + (net.px[i + 1]! - net.px[i]!) * q / n, net.py[i]! + (net.py[i + 1]! - net.py[i]!) * q / n), l = cells.get(k); if (!l) cells.set(k, [e, i]); else if (l.at(-1) !== i) l.push(e, i); } }
/** How far inside the nearest road on the ground a point lies (m); negative outside. */
function into(x: number, y: number, z: number) {
  let most = -99; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cells.get(key(x + a * 50, y + b * 50)); if (!l) continue; for (let q = 0; q < l.length; q += 2) {
    const e = l[q]!, i = l[q + 1]!, x0 = net.px[i]!, y0 = net.py[i]!, dx = net.px[i + 1]! - x0, dy = net.py[i + 1]! - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1))); if (Math.abs(net.pz[i]! + (net.pz[i + 1]! - net.pz[i]!) * t - z) < 1.5) most = Math.max(most, net.half[e]! - Math.hypot(x0 + dx * t - x, y0 + dy * t - y)); } }
  return most;
}

test('every piece of furniture has a near shape and a plainer far one, of sane size', () => {
  assert.deepEqual([...KINDS].sort(), Object.keys(THINGS).sort()); assert.ok(COLOURS.length <= 64 && KINDS.length <= 64);
  for (const k of KINDS) {
    const t = THINGS[k], near = t.near(), far = t.far(); assert.ok(far.tag.length * 1.7 < near.tag.length, `${k}: far ${far.tag.length / 3}, near ${near.tag.length / 3}`); assert.ok(near.tag.length / 3 <= 600, k);
    for (const s of [near, far]) { assert.ok(s.at.every(Number.isFinite), k); assert.equal(packed(s).length, s.tag.length * 4); assert.ok(s.tag.every((v) => { const c = v >>> 24 & 127; return c < COLOURS.length || c >= 64 && c < 64 + Object.keys(VARIED).length; }), k); for (let i = 0; i < s.at.length; i += 3) { assert.ok(s.at[i + 2]! > -.03 && s.at[i + 2]! < t.tall + 1.3, `${k} at ${s.at[i + 2]}`); assert.ok(Math.hypot(s.at[i]!, s.at[i + 1]!) < 6, k); } }
  }
});

test('furniture stands on the ground, off the road, and all kinds are there', { skip: !m.furniture }, () => {
  const raw = gz('furniture.bin'), n = new Uint32Array(raw.slice(0, 8).buffer)[1]!, [x, y, z, , kind, , wide] = columns(raw, 8, Array<number>(7).fill(n)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array], many = new Map<string, number>(), on = new Map<string, number>(); let low = 0, road = 0, all = 0;
  for (let i = 0; i < n; i++) {
    const k = KINDS[kind[i]!]!; many.set(k, (many.get(k) ?? 0) + 1); const px = x[i]! / 8, py = y[i]! / 8, pz = z[i]! / 50 - 60; if (k === 'toll') { assert.ok(wide[i]! / 8 > 1.5 && wide[i]! / 8 < 16, `gantry ${wide[i]! / 8}`); continue; }
    if (Math.abs(land.at(px, py) - pz) > .35) low++; if (i % 5) continue; all++; if (into(px, py, pz) > .6) { road++; on.set(k, (on.get(k) ?? 0) + 1); }
  }
  for (const k of KINDS) assert.ok(many.get(k), `no ${k}`); assert.ok(low < n * .002, `${low} off the ground`); assert.ok(road < all * .01, `${road} of ${all} on a road: ${[...on]}`);
});

test('boards out of doors carry real names and stand clear of the lanes', { skip: !m.streets?.boards }, () => {
  const list = JSON.parse(new TextDecoder().decode(gz('boards.json'))) as Sign[]; assert.ok(list.filter((s) => s[9] >= 0).length > 300 && list.filter((s) => s[9] < 0).length > 1000); let bad = 0;
  for (const [x, y, z, , , left, , , lines, ahead] of list) { assert.ok(lines.length && lines.every((t) => t.length > 2)); if (ahead < 0) { assert.ok(lines.every((t) => '<^>'.includes(t[0]!) && t[1] === ' ')); assert.ok(Math.abs(land.at(x, y) + 2.3 - z) < .4); if (into(x, y, z - 2.3) > -.6) bad++; } else assert.ok(left > 0); }
  assert.ok(bad < list.length * .02, `${bad} in the road`);
});

test('hedges, rails and signs leave the lines that people walk along free', { skip: !m.furniture || !m.life }, () => {
  const w = decodeLife(gz('life.bin')).walks, near = new Map<number, number[]>(), at = (x: number, y: number) => Math.floor(x / 20) * 4096 + Math.floor(y / 20);
  for (let r = 0; r < w.runs; r++) for (let i = w.first[r]!; i + 1 < w.first[r + 1]!; i++) { const n = Math.ceil(Math.hypot(w.x[i + 1]! - w.x[i]!, w.y[i + 1]! - w.y[i]!) / 10) || 1; for (let q = 0; q <= n; q++) { const k = at(w.x[i]! + (w.x[i + 1]! - w.x[i]!) * q / n, w.y[i]! + (w.y[i + 1]! - w.y[i]!) * q / n); let l = near.get(k); if (!l) near.set(k, l = []); if (l.at(-1) !== i) l.push(i); } }
  const raw = gz('furniture.bin'), n = new Uint32Array(raw.slice(0, 8).buffer)[1]!, [x, y, , , kind] = columns(raw, 8, Array<number>(7).fill(n)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array], from = KINDS.indexOf('guard'); let bad = 0, all = 0;
  for (let i = 0; i < n; i += 3) {
    if (kind[i]! < from) continue; all++; const px = x[i]! / 8, py = y[i]! / 8; let least = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of near.get(at(px + a * 20, py + b * 20)) ?? []) { const dx = w.x[k + 1]! - w.x[k]!, dy = w.y[k + 1]! - w.y[k]!, t = Math.max(0, Math.min(1, ((px - w.x[k]!) * dx + (py - w.y[k]!) * dy) / (dx * dx + dy * dy || 1))); least = Math.min(least, Math.hypot(w.x[k]! + dx * t - px, w.y[k]! + dy * t - py)); }
    if (least < .45) bad++;
  }
  assert.ok(all > 50000 && bad < all * .003, `${bad} of ${all} in the way`);
});
