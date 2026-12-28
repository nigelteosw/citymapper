import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { decodeTile, type Manifest } from '../src/format.ts';
import { mul, ortho, perspective, planes, sunDirection } from '../src/math.ts';
import { fold, search } from '../src/search.ts';
import { COARSE, HALVES, type PlanInfo } from '../src/masterplan.ts';
import type { Entry } from '../src/labels.ts';

const dir = new URL('../public/city/', import.meta.url), m = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')) as Manifest;

test('every tile decodes, matches the manifest, and has valid references', () => {
  const total = [0, 0, 0, 0, 0, 0];
  for (const t of m.tiles) {
    const d = decodeTile(new Uint8Array(gunzipSync(fs.readFileSync(new URL(t.id + '.bin', dir))))), nb = d.buildings.length / 4, f = new Float32Array(d.clusters.buffer);
    [nb, ...d.prims.map((p, k) => p.length / [4, 6, 6, 2][k]!), d.clusters.length / 12].forEach((n, i) => { assert.equal(n, t.n[i]); total[i]! += n; });
    for (let i = 3; i < d.prims[0].length; i += 4) if (d.prims[0][i]! >= nb) assert.fail(`${t.id}: wall refers to missing building`);
    for (let i = 5; i < d.prims[1].length; i += 6) if (d.prims[1][i - 1]! >>> 16 === 0 && d.prims[1][i]! >= nb) assert.fail(`${t.id}: roof refers to missing building`);
    for (let i = 0; i < d.clusters.length; i += 12) {
      const count = d.clusters[i + 1]! & 0xffff, kind = d.clusters[i + 1]! >>> 16, w = [4, 6, 6, 2][kind]!;
      assert.ok(count > 0 && count <= 64 && (d.clusters[i]! + count) * w <= d.prims[kind as 0]!.length);
      assert.ok(f[i + 4]! <= f[i + 8]! && f[i + 5]! <= f[i + 9]! && f[i + 6]! <= f[i + 10]!, 'bounds are ordered');
    }
  }
  assert.deepEqual(total, m.totals);
});
test('reversed-Z: near is 1, far tends to 0, frustum planes agree', () => {
  const p = perspective(1, 1.5, 2), depth = (z: number) => (p[10]! * z + p[14]!) / (p[11]! * z);
  assert.equal(depth(-2), 1); assert.ok(depth(-1e6) < 1e-5);
  const inside = (x: number, y: number, z: number) => planes(p).every((q) => q[0]! * x + q[1]! * y + q[2]! * z + q[3]! >= -1e-9);
  assert.ok(inside(0, 0, -10)); assert.ok(!inside(0, 0, 10)); assert.ok(!inside(100, 0, -10)); assert.ok(!inside(0, 0, -1));
  assert.deepEqual([...mul(ortho(2, 3), Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1))], [...ortho(2, 3)]);
});
test('sun: overhead near 13:05 at the equinox, rises in the east, down at midnight', () => {
  assert.ok(sunDirection(80, 13.2)[2] > .995); assert.ok(sunDirection(80, 9)[0] > .5); assert.ok(sunDirection(80, 17)[0] < -.5); assert.ok(sunDirection(80, 1)[2] < -.9);
  assert.ok(sunDirection(172, 13.1)[1] > .3, 'June sun is to the north'); assert.ok(sunDirection(355, 13)[1] < -.3, 'December sun is to the south');
});
test('search finds blocks, postal codes and landmarks', async () => {
  const e = JSON.parse(gunzipSync(fs.readFileSync(new URL('search.bin', dir))).toString()) as Entry[];
  const run = async (q: string) => { return search(e, e.map((x) => ` ${fold(x[0] + ' ' + x[1])} `), q); };
  await Promise.all([
    run('338B Anchorvale').then((r) => assert.match(r[0]![0], /338B/i)), run('530532').then((r) => assert.match(r[0]![1], /530532/)),
    run('ang mo kio avenue 3').then((r) => assert.ok(r.length > 3)), run('singapore flyer').then((r) => assert.match(r[0]![0], /Flyer/)), run('zzzz').then((r) => assert.equal(r.length, 0)),
  ]);
});
test('schools carry their full names, in search and on their buildings', () => {
  const e = JSON.parse(gunzipSync(fs.readFileSync(new URL('search.bin', dir))).toString()) as Entry[], keys = e.map((x) => ` ${fold(x[0] + ' ' + x[1])} `);
  for (const [name, level] of [['Victoria Junior College', 'Junior college'], ['Temasek Junior College', 'Secondary school and junior college'], ['Ngee Ann Secondary School', 'Secondary school'], ['Xinmin Primary School', 'Primary school']] as const) {
    const r = search(e, keys, name)[0]!; assert.equal(r[0], name); assert.equal(r[4], 'school'); assert.ok(r[1].startsWith(level + ', '), r[1]);
    const id = `${Math.floor((r[2] - m.x0) / m.tile)}_${Math.floor((r[3] - m.y0) / m.tile)}`;
    const meta = JSON.parse(gunzipSync(fs.readFileSync(new URL(id + '.meta', dir))).toString()) as string[][];
    assert.ok(meta.some((b) => b[0] === name), `${name} is on a building in ${id}`);
  }
  assert.ok(e.filter((x) => x[4] === 'school').length > 440);
});
test('GPS positions land on the survey grid', async () => {
  const { toSvy21 } = await import('../src/svy21.ts');
  for (const [lon, lat, x, y] of [[103.8607, 1.2834, 31047.3264, 29537.3875], [103.63, 1.3, 5372.4181, 31373.8245], [104.03, 1.45, 49887.555, 47960.1014]] as const) {
    const p = toSvy21(lat, lon); assert.ok(Math.hypot(p[0] - x, p[1] - y) < .05, `${p}`);
  }
});
test('flights start and end exactly, and rise on long trips', async () => {
  const { flight } = await import('../src/flight.ts');
  const a = { x: 0, y: 0, dist: 500, yaw: 0, pitch: .5 }, b = { x: 20000, y: 5000, dist: 800, yaw: 6, pitch: .3 }, f = flight(a, b);
  assert.ok(Math.abs(f.at(0).dist - 500) < 1e-6 && Math.abs(f.at(0).x) < 1e-6); assert.deepEqual(f.at(1), b);
  assert.ok(Math.abs(f.at(.99999).x - 20000) < 1 && Math.abs(f.at(.99999).dist - 800) < 1); assert.ok(f.at(.5).dist > 5000);
});
test('walkers cannot pass through walls', async () => {
  const { Walker } = await import('../src/walk.ts');
  const q = (x: number, y: number) => (x + 512) * 32 | ((y + 512) * 32) << 16, z = 6000 | 9000 << 16, c = [[10, 10], [30, 10], [30, 30], [10, 30]] as const;
  const walls = new Uint32Array(c.flatMap(([x, y], i) => { const n = c[(i + 1) % 4]!; return [q(x, y), q(n[0], n[1]), z, 1]; }));
  const cam = { goal: { x: 0, y: 20 } }, w = new Walker(cam as never, () => [{ x: 0, y: 0, walls }], () => 0);
  w.move(200, 0); assert.ok(cam.goal.x < 10, `stopped at ${cam.goal.x}`);
  const [x, y] = w.open(20, 20); assert.ok(x < 10 || x > 30 || y < 10 || y > 30, 'placed outside the building');
});

test('Master Plan grid is complete and puts known places in the right zone', () => {
  const p = JSON.parse(fs.readFileSync(new URL('masterplan.json', dir), 'utf8')) as PlanInfo;
  const [z, q] = ['masterplan', 'masterplan-ratio'].map((f) => gunzipSync(fs.readFileSync(new URL(f + '.bin', dir)))) as [Buffer, Buffer];
  assert.equal(z.length, p.w * p.h); assert.equal(q.length, z.length); assert.equal(p.w % (HALVES * COARSE), 0); assert.equal(p.h % COARSE, 0);
  assert.ok(z.every((v) => v <= p.zones.length) && q.every((v) => v < p.ratios.length) && p.zones.every(([, c]) => /^#[0-9a-f]{6}$/.test(c)));
  const at = (x: number, y: number) => p.zones[z[Math.floor((p.y - y) / p.cell) * p.w + Math.floor((x - p.x) / p.cell)]! - 1]?.[0];
  assert.equal(at(45700, 36500), 'Port / airport'); assert.equal(at(1.4e4, 33000), 'Business 2'); assert.equal(at(28300, 51000 - 600), undefined);
});
