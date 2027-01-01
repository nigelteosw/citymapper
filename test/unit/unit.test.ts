import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { decodeTile, type Manifest } from '../../src/engine/format.ts';
import { Camera, FOV } from '../../src/view/camera.ts';
import { type Want, wants } from '../../src/engine/stream.ts';
import { mul, ortho, perspective, planes, sunDirection } from '../../src/engine/math.ts';
import { fold, search } from '../../src/ui/search.ts';
import { COARSE, HALVES, type PlanInfo } from '../../src/land/masterplan.ts';
import type { Entry } from '../../src/ui/labels.ts';
import { decode, KINDS, Traffic } from '../../src/street/traffic.ts';

const dir = new URL('../../public/city/', import.meta.url), m = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')) as Manifest;

test('every level of every tile decodes, and together they match the manifest and have valid references', () => {
  const total = [0, 0, 0, 0, 0, 0];
  for (const t of m.tiles) {
    const sum = [0, 0, 0, 0, 0, 0], nb = t.n[0]; assert.equal(t.gz.length, m.cuts.length + 1);
    t.gz.forEach((gz, level) => {
      if (!gz) return;
      const raw = new Uint8Array(gunzipSync(fs.readFileSync(new URL(`${t.id}.${level}.bin`, dir)))), d = decodeTile(raw), f = new Float32Array(d.clusters.buffer);
      assert.equal(new Uint32Array(raw.slice(28, 32).buffer)[0], parseInt(t.v[level]!, 16), 'checksum');
      [d.buildings.length / 4, ...d.prims.map((p, k) => p.length / [4, 6, 6, 2][k]!), d.clusters.length / 12].forEach((n, i) => { sum[i]! += n; });
      for (let i = 3; i < d.prims[0].length; i += 4) if (d.prims[0][i]! >= nb) assert.fail(`${t.id}: wall refers to missing building`);
      for (let i = 5; i < d.prims[1].length; i += 6) if (d.prims[1][i - 1]! >>> 16 === 0 && d.prims[1][i]! >= nb) assert.fail(`${t.id}: roof refers to missing building`);
      for (let i = 0; i < d.clusters.length; i += 12) {
        const count = d.clusters[i + 1]! & 0xffff, kind = d.clusters[i + 1]! >>> 16, w = [4, 6, 6, 2][kind]!, size = f[i + 2]! * [1, 1, 2.5, .5][kind]!;
        if (!(count > 0 && count <= 64 && (d.clusters[i]! + count) * w <= d.prims[kind as 0]!.length)) assert.fail(`${t.id}.${level}: cluster out of range`);
        if (!(f[i + 4]! <= f[i + 8]! && f[i + 5]! <= f[i + 9]! && f[i + 6]! <= f[i + 10]!)) assert.fail('bounds are ordered');
        if (level && size >= m.cuts[level - 1]! || level < m.cuts.length && size < m.cuts[level]!) assert.fail(`${t.id}.${level}: holds something of size ${size}`);
      }
    });
    assert.deepEqual(sum, t.n); sum.forEach((n, i) => { total[i]! += n; });
  }
  assert.deepEqual(total, m.totals);
});
const looking = (x: number, y: number, dist: number, yaw = 0, pitch = .5, walk = false) => {
  const c = new Camera({ x, y, dist, yaw, pitch }, () => 10); c.walk = walk; c.w = 390; c.h = 844; c.update(0);
  return wants(m, { eye: c.eye, planes: c.planes, x, y, dist, px: 1688 / (2 * Math.tan(FOV / 2)) });
};
test('a view downloads a fraction of the city, starting with the place looked at', () => {
  const mb = (q: Want[]) => q.reduce((a, w) => a + w.tile.gz[w.level]! / 1e6, 0), whole = m.tiles.reduce((a, t) => a + t.gz.reduce((b, g) => b + g), 0) / 1e6;
  const home = looking(30150, 29550, 2700, -.75), here = home.findIndex((w) => w.tile.id === '30_15' && w.level === 0);
  assert.ok(mb(home.filter((w) => w.seen)) < whole / 5, `${mb(home)} of ${whole} MB`); assert.ok(here >= 0 && here < 20, `the tile looked at comes ${here}th`);
  assert.ok(home.every((w, i) => !i || home[i - 1]!.rank >= w.rank)); assert.equal(new Set(home.map((w) => w.tile.id + w.level)).size, home.length);
});
test('the wide view has land everywhere it looks, and no small detail far away', () => {
  const wide = looking(28500, 35500, 47000, 0, 1.05), land = new Set(wide.filter((w) => w.level === 0 && w.seen).map((w) => w.tile.id));
  for (const id of ['28_21', '30_15', '21_23', '36_29']) assert.ok(land.has(id), id);
  assert.ok(wide.filter((w) => w.level > 2).length < 12);
});
test('a walker gets every wall nearby, also behind', () => {
  const at = looking(30030, 29500, 120, 0, .02, true), have = new Set(at.map((w) => `${w.tile.id}.${w.level}`));   // 30 m from a tile's edge
  for (const id of ['30_15', '29_15']) { const t = m.tiles.find((t) => t.id === id)!; t.gz.forEach((g, k) => assert.ok(!g || have.has(`${id}.${k}`), `${id}.${k}`)); }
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
  const { toSvy21 } = await import('../../src/land/svy21.ts');
  for (const [lon, lat, x, y] of [[103.8607, 1.2834, 31047.3264, 29537.3875], [103.63, 1.3, 5372.4181, 31373.8245], [104.03, 1.45, 49887.555, 47960.1014]] as const) {
    const p = toSvy21(lat, lon); assert.ok(Math.hypot(p[0] - x, p[1] - y) < .05, `${p}`);
  }
});
test('flights start and end exactly, and rise on long trips', async () => {
  const { flight } = await import('../../src/view/flight.ts');
  const a = { x: 0, y: 0, dist: 500, yaw: 0, pitch: .5 }, b = { x: 20000, y: 5000, dist: 800, yaw: 6, pitch: .3 }, f = flight(a, b);
  assert.ok(Math.abs(f.at(0).dist - 500) < 1e-6 && Math.abs(f.at(0).x) < 1e-6); assert.deepEqual(f.at(1), b);
  assert.ok(Math.abs(f.at(.99999).x - 20000) < 1 && Math.abs(f.at(.99999).dist - 800) < 1); assert.ok(f.at(.5).dist > 5000);
});
test('walkers cannot pass through walls', async () => {
  const { Walker } = await import('../../src/view/walk.ts');
  const q = (x: number, y: number) => (x + 512) * 32 | ((y + 512) * 32) << 16, z = 6000 | 9000 << 16, c = [[10, 10], [30, 10], [30, 30], [10, 30]] as const;
  const walls = new Uint32Array(c.flatMap(([x, y], i) => { const n = c[(i + 1) % 4]!; return [q(x, y), q(n[0], n[1]), z, 1]; }));
  const cam = { goal: { x: 0, y: 20 } }, w = new Walker(cam as never, () => [{ x: 0, y: 0, key: 0, walls }], () => 0);
  w.move(200, 0); assert.ok(cam.goal.x < 10, `stopped at ${cam.goal.x}`);
  const [x, y] = w.open(20, 20); assert.ok(x < 10 || x > 30 || y < 10 || y > 30, 'placed outside the building');
  Object.assign(cam.goal, { x: 20, y: 20 }); w.settle(); assert.ok(cam.goal.x < 10 || cam.goal.x > 30 || cam.goal.y < 10 || cam.goal.y > 30, 'steps out of a building that arrives late');
});

test('Master Plan grid is complete and puts known places in the right zone', () => {
  const p = JSON.parse(fs.readFileSync(new URL('masterplan.json', dir), 'utf8')) as PlanInfo;
  const [z, q] = ['masterplan', 'masterplan-ratio'].map((f) => gunzipSync(fs.readFileSync(new URL(f + '.bin', dir)))) as [Buffer, Buffer];
  assert.equal(z.length, p.w * p.h); assert.equal(q.length, z.length); assert.equal(p.w % (HALVES * COARSE), 0); assert.equal(p.h % COARSE, 0);
  assert.ok(z.every((v) => v <= p.zones.length) && q.every((v) => v < p.ratios.length) && p.zones.every(([, c]) => /^#[0-9a-f]{6}$/.test(c)));
  const at = (x: number, y: number) => p.zones[z[Math.floor((p.y - y) / p.cell) * p.w + Math.floor((x - p.x) / p.cell)]! - 1]?.[0];
  assert.equal(at(45700, 36500), 'Port / airport'); assert.equal(at(1.4e4, 33000), 'Business 2'); assert.equal(at(28300, 51000 - 600), undefined);
});

test('traffic keeps left, keeps to speed limits, and is fastest on expressways', () => {      // one that has just turned into a slower road may still be braking
  const net = decode(new Uint8Array(gunzipSync(fs.readFileSync(new URL('traffic.bin', dir))))), t = new Traffic(net, 5000), eye = { x: 38000, y: 37000, z: 600, dx: 0, dy: 1, wide: .6, px: 2345 };
  for (let k = 0; k < 300; k++) t.step(eye);
  const all = t.list(), mean = (c: number) => { const v = all.filter((q) => net.cls[q.road] === c); return v.reduce((a, q) => a + q.kmh, 0) / v.length; }; assert.ok(all.length > 1500 && all.length <= 5000, String(all.length));
  assert.ok(mean(2) > mean(1) + 10 && mean(2) > mean(0) + 10, `${mean(0)} ${mean(1)} ${mean(2)}`);
  for (const v of all) if (v.s > 30) assert.ok(v.kmh <= Math.min(net.kmh[v.road]! * 1.03, KINDS[v.kind]!.top) + 15, `${v.kmh} on a ${net.kmh[v.road]} road`);
  let left = 0, right = 0;
  for (const v of all) {
    const e = v.road, sign = v.dir ? -1 : 1; if (net.oneway[e] || v.s < 15 || v.s > net.length[e]! - net.stop[2 * e + v.dir]!) continue; let best = Infinity, side = 0;
    for (let k = net.first[e]!; k < net.first[e + 1]! - 1; k++) {      // beside the nearest stretch of the road's middle line
      const dx = net.px[k + 1]! - net.px[k]!, dy = net.py[k + 1]! - net.py[k]!, x = v.x - net.px[k]!, y = v.y - net.py[k]!, u = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy))), d = Math.hypot(x - dx * u, y - dy * u); if (d < best) { best = d; side = (dx * y - dy * x) * sign; }
    }
    side > 0 ? left++ : right++;
  }
  assert.ok(left > 40 && right === 0, `${left} left, ${right} right`);
});
test('traffic starts afresh after an empty view instead of running backwards', async () => {
  const { nextAt } = await import('../../src/street/vehicles.ts');
  assert.equal(nextAt(-10.5, false), 0); assert.equal(nextAt(1.25, true), .25); assert.equal(nextAt(2.4, true), 0);
});
test('a full car park keeps its bodies to the nearest few, and an empty road lets them reach out', async () => {
  const { stretch } = await import('../../src/street/near.ts'), far = Array.from({ length: 200 }, (_, i) => 200 - i);
  assert.equal(stretch([10, 149, 160], 150, 1, 90), 1); assert.equal(stretch([], 150, 1.3, 90), 1.3);
  const by = stretch(far, 150, 1, 90); assert.ok(far.filter((d) => d < 150 * by).length <= 90); assert.ok(by > .5 && by < 1);
});
test('vehicles keep their outline from one look to the next', async () => {
  const { model, CORNER } = await import('../../src/street/bodywork.ts'), { vehicleTable } = await import('../../src/street/vehicles.ts'), { KINDS } = await import('../../src/street/vehicle-spec.ts'), [near, n] = vehicleTable(true);
  const role = (v: number) => new Uint32Array(Float32Array.of(v).buffer)[0]! >>> 24;
  const box = (v: ArrayLike<number>, step: number, from: number, to: number, skip: (r: number) => boolean) => { const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3]; for (let i = from; i < to; i++) if (!skip(role(v[i * step + 3]!))) for (let k = 0; k < 3; k++) { const q = v[i * step + k]!; lo[k] = Math.min(lo[k]!, q); hi[k] = Math.max(hi[k]!, q); } return [...lo, ...hi]; };
  KINDS.forEach((spec, k) => {
    const fine = model(k), plain = model(k, false), a = box(fine.v, CORNER, 0, fine.shut, () => false), b = box(plain.v, CORNER, 0, plain.shut, () => false), c = box(near, 4, k * n, (k + 1) * n, (r) => (r & 15) >= 8 && (r & 15) < 13);
    for (let i = 0; i < 6; i++) assert.ok(Math.abs(a[i]! - b[i]!) < .06, `${spec.name}: plain and fine differ by ${(a[i]! - b[i]!).toFixed(3)} on side ${i}`);
    for (const i of [0, 2, 3, 5]) assert.ok(Math.abs(b[i]! - c[i]!) < .2, `${spec.name}: simple and plain differ by ${(b[i]! - c[i]!).toFixed(3)} on side ${i}`);   // not across: only the bodies have mirrors
    assert.ok(a[3]! - a[0]! > spec.long - .1 && a[3]! - a[0]! < spec.long + (spec.large ? .32 : .05), `${spec.name} is as long as it says`); assert.ok(plain.shut / 3 < 750 && fine.shut / 3 < 3600, `${spec.name}: ${plain.shut / 3} and ${fine.shut / 3} triangles`);
  });
});

/** A flyover running east at height 8, 10 m wide with a parapet along its north side, ramped down to the ground at x = 100. */
const flyover = async () => {
  const { raised, Surfaces } = await import('../../src/land/surfaces.ts'), out: number[] = [];
  const v = (x: number, y: number) => ((x + 512) * 32 | ((y + 512) * 32) << 16) >>> 0, h = (z: number) => Math.round((z + 60) * 100);
  const quad = (m: number, ...p: [number, number, number][]) => { for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]] as const) out.push(v(p[a]![0], p[a]![1]), v(p[b]![0], p[b]![1]), v(p[c]![0], p[c]![1]), (h(p[a]![2]) | h(p[b]![2]) << 16) >>> 0, (h(p[c]![2]) | m << 16) >>> 0, 0); };
  quad(33, [200, 10, 8], [300, 10, 8], [300, 20, 8], [200, 20, 8]); quad(33, [100, 10, .3], [200, 10, 8], [200, 20, 8], [100, 20, .3]); quad(45, [200, 20, 8], [300, 20, 8], [300, 20, 9], [200, 20, 9]);
  const s = new Surfaces(() => 0); s.add(0, 0, raised(Uint32Array.from(out))!); return s;
};
test('a flyover holds what is on it and lets what is under it through', async () => {
  const { ROAD } = await import('../../src/land/surfaces.ts'), s = await flyover();
  assert.deepEqual(s.at(250, 15, 8.2), { z: 8, deck: true }); assert.deepEqual(s.at(250, 15, .3), { z: ROAD, deck: false }); assert.equal(s.over(250, 15, .3), 8); assert.equal(s.over(250, 40, .3), Infinity);
  assert.deepEqual(s.at(5e4, 5e4, 3), { z: ROAD, deck: false }, 'the ground where no tile has arrived');
  let z = ROAD; for (let x = 90; x < 299; x += .5) z = s.at(x, 15, z).z; assert.equal(z, 8, 'driven up the ramp');
  assert.equal(s.sides(250, 19.5, 8, 1).length, 2); assert.equal(s.sides(250, 19.5, 0, 1).length, 0, 'out of reach below');
  const p = s.hit([250, -85, 108], [0, Math.SQRT1_2, -Math.SQRT1_2])!; assert.ok(Math.abs(p[2] - 8) < 1e-3 && Math.abs(p[1] - 15) < 1e-3, `${p}`);
});
test('walkers go up a ramp, along the bridge, and stay on it at the edges', async () => {
  const { Walker } = await import('../../src/view/walk.ts'), s = await flyover(), cam = { goal: { x: 90, y: 15 } }, w = new Walker(cam as never, () => [], () => 0, s);
  w.land(90, 15); for (let i = 0; i < 160; i++) w.move(1, 0); assert.equal(w.feet, 8); assert.ok(cam.goal.x > 245);
  for (let i = 0; i < 20; i++) w.move(.3, -1); assert.equal(w.feet, 8, 'did not fall off the open side'); assert.ok(cam.goal.y >= 9.9, `${cam.goal.y}`); assert.ok(cam.goal.x > 251, 'slid along it');
  for (let i = 0; i < 20; i++) w.move(0, 1); assert.ok(cam.goal.y < 19.5, 'stopped by the parapet');
  Object.assign(cam.goal, { x: 250, y: 0 }); w.land(250, 0); for (let i = 0; i < 40; i++) w.move(0, 1); assert.ok(cam.goal.y > 35 && w.feet < 1, 'walked underneath');
});

test('no comment swallows the code after it', () => {
  const code = /;\s*(?:(?:const|let|if|for|return)\b|[\w.[\]!]+(?:\(| [-+*/]?= ))|\b(?:this|m|c|h|e)\.[\w.]+ [-+*/]?= /, tail = (line: string) => /(?:^|\s)\/\/ (.*)$/.exec(line)?.[1] ?? '';
  assert.ok(code.test(tail("  a.to(b);   // turns a moment later m.pitch = .02; m.roll = 0;")) && code.test(tail('  a.to(b);   // never past it this.pitch += x * 2;')) && !code.test(tail('  a.to(b);   // looks down over the roof instead')));
  for (const dir of ['src', 'test']) for (const f of fs.readdirSync(new URL(`../../${dir}/`, import.meta.url), { recursive: true }) as string[]) if (/\.(ts|js)$/.test(f)) fs.readFileSync(new URL(`../../${dir}/${f}`, import.meta.url), 'utf8').split('\n').forEach((line, i) => assert.ok(line.includes('code.test(tail(') || !code.test(tail(line)), `${dir}/${f}:${i + 1} ${tail(line).slice(0, 120)}`));
});
