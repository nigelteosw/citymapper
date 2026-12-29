import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import { columns } from '../../src/engine/columns.ts';
import { decode } from '../../src/street/traffic.ts';

const dir = new URL('../../public/city/', import.meta.url), get = (f: string) => { const b = fs.readFileSync(new URL(f, dir)); return new Uint8Array(b[0] === 0x1f ? gunzipSync(b) : b); };

const net = decode(get('traffic.bin'));
for (const [what, file, size] of [['street lamp', 'lamps.bin', 5], ['traffic light', 'signals.bin', 8]] as const) test(`no ${what} stands where traffic drives`, () => {
  const raw = get(file), n = new Uint32Array(raw.slice(0, 8).buffer)[1]!, [x, y, z] = columns(raw, 8, Array<number>(size).fill(n)) as [Int32Array, Int32Array, Int32Array];
  const CELL = 32, at = new Map<number, number[]>(), key = (a: number, b: number) => Math.floor(a / CELL) * 4096 + Math.floor(b / CELL);
  for (let i = 0; i < n; i++) { const k = key(x[i]! / 8, y[i]! / 8); (at.get(k) ?? at.set(k, []).get(k)!).push(i); }
  const bad = new Set<number>();
  for (let e = 0; e < net.roads; e++) for (let k = net.first[e]!; k < net.first[e + 1]! - 1; k++) {
    // well inside the outer lanes; the widths in this file are only the middle value for a whole road
    const ax = net.px[k]!, ay = net.py[k]!, bx = net.px[k + 1]! - ax, by = net.py[k + 1]! - ay, l = bx * bx + by * by || 1, near = net.half[e]! * .5;
    for (let u = Math.floor((Math.min(ax, ax + bx) - near) / CELL); u <= (Math.max(ax, ax + bx) + near) / CELL; u++) for (let v = Math.floor((Math.min(ay, ay + by) - near) / CELL); v <= (Math.max(ay, ay + by) + near) / CELL; v++) for (const i of at.get(u * 4096 + v) ?? []) {
      const px = x[i]! / 8 - ax, py = y[i]! / 8 - ay, t = (px * bx + py * by) / l; if (t < 0 || t > 1 || Math.hypot(px - bx * t, py - by * t) > near) continue;
      if (Math.abs(z[i]! / 20 - 60 - net.pz[k]! - (net.pz[k + 1]! - net.pz[k]!) * t) < 1.5) bad.add(i);
    }
  }
  const list = [...bad].map((i) => `${Math.round(x[i]! / 8)},${Math.round(y[i]! / 8)}`); console.log(what, n, 'in a lane', bad.size, list.slice(0, 12).join(' '));
  assert.ok(bad.size < 40, `${bad.size} stand in a lane, such as ${list.slice(0, 5).join(' ')}`);
});

test('traffic lights show each road the turn that its traffic takes', () => {
  const raw = get('signals.bin'), n = new Uint32Array(raw.slice(0, 8).buffer)[1]!, [x, y, , way, kind, , lamp, code] = columns(raw, 8, Array<number>(8).fill(n)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array];
  const at = new Map<number, number[]>(); for (let i = 0; i < n; i++) if (code[i] && kind[i]! < 2) (at.get(lamp[i]!) ?? at.set(lamp[i]!, []).get(lamp[i]!)!).push(i);
  let stops = 0, seen = 0, right = 0;
  for (let d = 0; d < 2 * net.roads; d++) {
    const e = d >> 1, ph = net.phase[d]!; if (!ph || net.still[e] || d & 1 && net.oneway[e]) continue; const list = at.get(net.light[net.to[d]!]!); if (!list) continue; stops++;
    const back = d & 1, k = back ? net.first[e]! : net.first[e + 1]! - 1, g = back ? -1 : 1, dx = net.tx[k]! * g, dy = net.ty[k]! * g;
    const mine = list.filter((i) => { const a = way[i]! / 128 * Math.PI, on = (x[i]! / 8 - net.px[k]!) * dx + (y[i]! / 8 - net.py[k]!) * dy; return Math.cos(a) * dx + Math.sin(a) * dy > .9 && on > -30 && on < 60; });
    if (mine.length) { seen++; if (mine.some((i) => code[i] === ph)) right++; }
  }
  console.log('roads that stop at lights LTA has', stops, 'with a light facing them', seen, 'showing their own turn', right);
  assert.ok(seen > stops * .75, `${seen} of ${stops} roads have a light`); assert.ok(right > seen * .95, `${right} of ${seen} lights show the right turn`);
});
