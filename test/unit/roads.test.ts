import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { decodeTile, type Manifest } from '../../src/engine/format.ts';
import { decode, TICK, Traffic } from '../../src/street/traffic.ts';

const dir = new URL('../../public/city/', import.meta.url), get = (f: string) => { const b = fs.readFileSync(new URL(f, dir)); return new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b); };
/** Stations, link bridges and checkpoints still drawn down to the ground across the road they pass over. Take a place out once it is put right. */
const KNOWN: [number, number][] = JSON.parse(fs.readFileSync(new URL('./roads.json', import.meta.url), 'utf8'));

test('no building stands across a main road', () => {
  const m = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')) as Manifest, net = decode(get('traffic.bin')), bad = new Map<string, number>(), CELL = 32;
  const roads = new Map<string, number[][]>();   // short pieces of the middle of each road, by place
  for (let e = 0; e < net.roads; e++) if (net.cls[e]! > 0) for (let k = net.first[e]!; k < net.first[e + 1]! - 1; k++) {
    const a = [net.px[k]!, net.py[k]!, net.pz[k]!], b = [net.px[k + 1]!, net.py[k + 1]!, net.pz[k + 1]!], n = Math.max(1, Math.ceil(Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) / 16)), at = (t: number) => a.map((v, i) => v + (b[i]! - v) * t);
    for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), key = `${Math.floor((p[0]! + q[0]!) / 2 / CELL)},${Math.floor((p[1]! + q[1]!) / 2 / CELL)}`; (roads.get(key) ?? roads.set(key, []).get(key)!).push([...p, ...q]); }
  }
  const turn = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  let walls = 0;
  for (const t of m.tiles) {
    const [i, j] = t.id.split('_').map(Number) as [number, number], x = m.x0 + i * m.tile, y = m.y0 + j * m.tile;
    t.gz.forEach((g, l) => {
      if (!g) return; const w = decodeTile(get(`${t.id}.${l}.bin`)).prims[0];
      for (let k = 0; k < w.length; k += 4) {
        const ax = x + (w[k]! & 0xffff) / 32 - 512, ay = y + (w[k]! >>> 16) / 32 - 512, bx = x + (w[k + 1]! & 0xffff) / 32 - 512, by = y + (w[k + 1]! >>> 16) / 32 - 512, z = w[k + 2]!, z0 = (z & 0xffff) / 100 - 60, z1 = (z >>> 16) / 100 - 60; walls++;
        for (let u = Math.floor((Math.min(ax, bx) - 9) / CELL); u <= Math.floor((Math.max(ax, bx) + 9) / CELL); u++) for (let v = Math.floor((Math.min(ay, by) - 9) / CELL); v <= Math.floor((Math.max(ay, by) + 9) / CELL); v++) for (const r of roads.get(`${u},${v}`) ?? []) {
          const h = (r[2]! + r[5]!) / 2; if (z0 > h + 3.5 || z1 < h + .8) continue;
          if (turn(ax, ay, bx, by, r[0]!, r[1]!) * turn(ax, ay, bx, by, r[3]!, r[4]!) < 0 && turn(r[0]!, r[1]!, r[3]!, r[4]!, ax, ay) * turn(r[0]!, r[1]!, r[3]!, r[4]!, bx, by) < 0) { const at = `${Math.round((r[0]! + r[3]!) / 2)},${Math.round((r[1]! + r[4]!) / 2)}`; bad.set(at, (bad.get(at) ?? 0) + 1); }
        }
      }
    });
  }
  assert.ok(walls > 1e5, `only ${walls} walls read`); assert.deepEqual([...bad.keys()].filter((at) => { const [x, y] = at.split(',').map(Number) as [number, number]; return !KNOWN.some(([u, v]) => Math.hypot(u - x, v - y) < 61); }), []);
});

test('traffic does not swerve: it goes through joins and junctions in smooth curves', () => {      // before each junction was made one node, 80% did
  const said = execFileSync('node', [fileURLToPath(new URL('../tools/swerve.ts', import.meta.url)), '3'], { encoding: 'utf8' }), part = Number(/vehicles that swerved in 45 s: ([\d.]+)%/.exec(said)?.[1]);
  assert.ok(part < 9, said);
});

test('vehicles go the way the arrows in their lane point', () => {
  const net = decode(get('traffic.bin')); let marked = 0; for (const a of net.arrow) if (a) marked++; assert.ok(marked > 1e4, `only ${marked} roads end in marked lanes`);
  const way = (d: number, end: boolean) => { const e = d >> 1, a = net.first[e]!, b = net.first[e + 1]! - 1, back = d & 1, k = end !== !!back ? b : a, s = back ? -1 : 1; return Math.atan2(net.ty[k]! * s, net.tx[k]! * s); };
  let went = 0, wrong = 0; const places = [...net.arrow.keys()].filter((d) => net.arrow[d] && net.cls[d >> 1] === 1);
  for (let n = 0; n < 12; n++) {
    const e = places[Math.floor((n + .5) * places.length / 12)]! >> 1, k = net.first[e]!, t = new Traffic(net, 1500, n + 1), eye = { x: net.px[k]!, y: net.py[k]!, z: 400, dx: 0, dy: 1, wide: 3.2, px: 900 }, h = t as unknown as { link: Int32Array; lane: Uint8Array; next: Int32Array; state: Uint8Array }, was = new Map<number, [number, number, number]>();
    for (let s = 0; s < 40 / TICK; s++) {
      t.step(eye); for (let i = 0; i < 1500; i++) {
        if (h.state[i] !== 1) { was.delete(i); continue; } const o = was.get(i), d = h.link[i]!;
        if (o && o[0] !== d && o[2] === d) {
          const say = net.cls[o[0] >> 1] === 2 ? 0 : net.arrow[o[0]]! >> 3 * o[1] & 7, a = way(d, false) - way(o[0], true), g = Math.atan2(Math.sin(a), Math.cos(a));
          if (say) { went++; if (!(say & (Math.abs(g) < .7 ? 7 : g > 0 ? 1 : 4)) || say === 1 && g < -.5 || say === 4 && g > .5) wrong++; }
        }
        was.set(i, [d, h.lane[i]!, h.next[i]!]);
      }
    }
  }
  assert.ok(went > 300, `only ${went} vehicles seen at marked lanes`); assert.ok(wrong < went * .06, `${wrong} of ${went} went another way`); console.log(`${wrong} of ${went} vehicles went another way than the arrows in their lane`);
});
