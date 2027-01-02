import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { bustle, Crowd, PERSON, REACH, SIT, STATES } from '../../src/street/crowd.ts';
import { decodeLife } from '../../src/street/life.ts';
import { BUS, decode, DECKER, Traffic } from '../../src/street/traffic.ts';
import { footing, ROAD } from '../../pipeline/footing.ts';
import { Terrain } from '../../src/land/terrain.ts';

const file = (f: string) => new URL(`../../public/city/${f}`, import.meta.url), read = (f: string) => { const raw = fs.readFileSync(file(f)); return new Uint8Array(raw[0] === 0x1f ? gunzipSync(raw) : raw); };
const skip = !fs.existsSync(file('life.bin')) && 'no life.bin: make it with node pipeline/streetlife.ts';
const life = skip ? undefined! : decodeLife(read('life.bin')), net = skip ? undefined! : decode(read('traffic.bin'));
/** A busy stretch of Serangoon Road, and what looks at it from 60 m up. */
const SPOT = { x: 31671, y: 33811 }, eye = { ...SPOT, y: SPOT.y - 60, z: 60, dx: 0, dy: 1, wide: .8, px: 1500 };

test('every way on from a pavement leads to an end of another, close by', { skip }, () => {
  const w = life.walks; let far = 0;
  for (let r = 0; r < w.runs; r++) for (const end of [0, 1]) { const k = end ? w.first[r + 1]! - 1 : w.first[r]!; for (let l = w.linkAt[2 * r + end]!; l < w.linkAt[2 * r + end + 1]!; l++) { const q = w.to[l]!, a = w.end[l] ? w.first[q + 1]! - 1 : w.first[q]!; assert.ok(q < w.runs); if (Math.hypot(w.x[k]! - w.x[a]!, w.y[k]! - w.y[a]!) > 60) far++; } }
  assert.equal(far, 0); assert.ok(life.stops.length > 4000);
});

test('buses call at stops with their doors by the pavement, then go on', { skip }, () => {
  const t = new Traffic(net, 3000, 1, life.stops), stood = new Map<number, number>(), over: number[] = []; let right = 0;
  for (let k = 0; k < 1500; k++) {
    t.step(eye); const calls = t.calls();
    for (const c of calls) { if (!stood.has(c.id)) { const s = life.stops[c.stop]!, along = (c.inX - s.x) * s.dx + (c.inY - s.y) * s.dy, left = (c.inY - s.y) * s.dx - (c.inX - s.x) * s.dy; if (Math.abs(along) > 8) over.push(along); if (left > 1.5) right++; } stood.set(c.id, (stood.get(c.id) ?? 0) + 1); }
    const at = new Set(t.list().filter((v) => v.dwell > 0).map((v) => v.id)); for (const v of t.list()) if (at.has(v.id)) assert.ok((v.kind === BUS || v.kind === DECKER) && v.kmh < 3 && v.lane === 0);
  }
  assert.ok(stood.size > 40, `${stood.size} calls`); assert.ok([...stood.values()].every((n) => n <= 82), 'none stands longer than 16 s');
  assert.ok(over.length < stood.size * .15, `${over.length} of ${stood.size} doors far along from their stop`); assert.ok(right < stood.size * .05, `${right} stops on the wrong side of the bus`);
});

test('people wait, get on and get off, and nobody is lost', { skip }, () => {
  const t = new Traffic(net, 3000, 1, life.stops), c = new Crowd(life, () => 5, 900, 3); c.hour = 18; let on = 0, off = 0, sat = 0; const was = new Map<number, number>(), at = new Map<number, { x: number; y: number }>();
  for (let k = 0; k < 1500; k++) {
    t.step(eye); c.step(eye, t.calls(), t.time); const all = c.list(); assert.ok(all.length <= 900 && all.length === c.count);
    for (const p of all) {
      assert.ok(Number.isFinite(p.x + p.y + p.z)); const before = was.get(p.id), q = at.get(p.id); if (p.state === STATES.BOARDING && before !== p.state) on++; if (p.state === STATES.ALIGHTED && before !== p.state) off++; if (p.pose === SIT) sat++;
      if (q && before === p.state && (p.state === STATES.WALKING || p.state === STATES.BOARDING)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 3 || Math.hypot(p.x - q.x, p.y - q.y) > 15, 'nobody leaps');
    }
    was.clear(); at.clear(); for (const p of all) { was.set(p.id, p.state); at.set(p.id, p); }
  }
  assert.ok(on > 5 && off > 5 && sat > 100, `${on} on, ${off} off, ${sat} sitting`);
});

test('fewer are about at night and in the rain, and none are kept out of sight', { skip }, () => {
  const n = (hour: number, rain = 0) => { const c = new Crowd(life, () => 5, 900, 3); c.hour = hour; c.rain = rain; for (let k = 0; k < 40; k++) c.step(eye); return c; };
  const day = n(18), night = n(2), wet = n(18, 1); assert.ok(bustle(18) > bustle(2)); assert.ok(night.count < day.count * .4, `${night.count} of ${day.count}`); assert.ok(wet.count < day.count * .85);
  for (const p of day.list()) assert.ok(Math.hypot(p.x - eye.x, p.y - eye.y) < REACH + 260);
  for (let k = 0; k < 10; k++) day.step({ ...eye, x: eye.x + 9000 }); assert.ok(day.list().every((p) => Math.hypot(p.x - eye.x, p.y - eye.y) > 5000));
});

test('those nearest are written last, for the finer figures', { skip }, () => {
  const c = new Crowd(life, () => 5, 900, 3); c.hour = 18; for (let k = 0; k < 40; k++) c.step(eye); const out = new Float32Array(900 * PERSON), [n, mid, near] = c.write(out, eye, 90, 160), d = (i: number) => Math.hypot(out[i * PERSON + 5]! - eye.x, out[i * PERSON + 6]! - eye.y, eye.z);
  assert.equal(n, c.count); assert.ok(n > mid && mid > near && near > 0); for (let i = 0; i < n; i++) assert.ok(i >= n - near ? d(i) < 90 : i >= n - mid ? d(i) >= 90 && d(i) < 160 : d(i) >= 160);
});

test('people keep off the road, but for the crossings and the mouths of side roads', { skip }, () => {
  const m = JSON.parse(fs.readFileSync(file('manifest.json'), 'utf8')), land = new Terrain(m, read('terrain.bin')), spots = [[30300, 31300], [28400, 31900], [40300, 37200]] as const;
  const near = new Set(spots.flatMap(([x, y]) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => `${Math.floor((x - m.x0) / m.tile) + i}_${Math.floor((y - m.y0) / m.tile) + j}`)))), foot = footing(file('').pathname, { ...m, tiles: m.tiles.filter((t: { id: string }) => near.has(t.id)) }, land);
  const seen = new Map<number, [number, number]>();      // what they are doing: how many were seen, and how many of them on a street
  for (const [x, y] of spots) { const c = new Crowd(life, () => 5, 900, 7); c.hour = 18; for (let k = 0; k < 500; k++) { c.step({ x, y, z: 60, dx: 0, dy: 1, wide: Math.PI }, [], k * .2); if (k % 10 === 0) for (const p of c.list()) { const n = seen.get(p.state) ?? [0, 0]; n[0]++; if (foot.cover(p.x, p.y) === ROAD) n[1]++; seen.set(p.state, n); } } }
  const share = (s: number) => { const [n, bad] = seen.get(s) ?? [0, 0]; return bad / Math.max(1, n); };
  assert.ok(seen.get(STATES.WALKING)![0] > 20000); assert.ok(share(STATES.WALKING) < .001, `${share(STATES.WALKING)} of those walking along`); assert.ok(share(STATES.HELD) < .01, 'those held at the lights stand at the kerb'); assert.ok(share(STATES.BETWEEN) < .12, `${share(STATES.BETWEEN)} of those going from one pavement to another`); assert.ok(share(STATES.WAITING) < .1, `${share(STATES.WAITING)} of those at stops`);
});

test('people walk and run on the paths of the parks, which join the pavements', { skip: skip || !life.walks.park.some(Boolean) }, () => {
  const w = life.walks; let km = 0, gates = 0; for (let r = 0; r < w.runs; r++) if (w.park[r]) { km += w.long[r]! / 1000; for (let l = w.linkAt[2 * r]!; l < w.linkAt[2 * r + 2]!; l++) if (!w.park[w.to[l]!]) { gates++; break; } }
  assert.ok(km > 300 && gates > 400, `${km.toFixed(0)} km, ${gates} gates`);
  const eye = { x: 29300, y: 38330, z: 60, dx: 0, dy: 1, wide: Math.PI }, c = new Crowd(life, () => 5, 900, 5); c.hour = 18; for (let k = 0; k < 60; k++) c.step(eye); const fast = c.list().length; assert.ok(fast > 60, `${fast} about in Bishan-Ang Mo Kio Park`);
});
