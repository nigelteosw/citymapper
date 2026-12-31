import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCar, buildShapes, KINDS } from '../../src/rail/model.ts';
import { STOCK } from '../../src/rail/fleet.ts';
import { buildTrackGeometry, buildTrackRuns, RUN, TRACK_BARS } from '../../src/rail/track.ts';
import type { RailData, Route } from '../../src/rail/rail.ts';

const route = (line: string, pts: Route['pts'], len: number): Route => ({ id: line, line, name: line, from_: 'a', to: 'b', loop: false, len, pts, stops: [] });
const data: RailData = { v: 'SGRL1', lines: {}, stations: [], routes: [
  route('EW', Array.from({ length: 101 }, (_, i) => [i * 20, 0, 12, i < 70 ? 1 : 0] as [number, number, number, number]), 2000),
  route('PG', Array.from({ length: 51 }, (_, i) => [i * 20, 900 + Math.sin(i / 8) * 40, 9, 1] as [number, number, number, number]), 1010),
  route('SE', Array.from({ length: 31 }, (_, i) => [3000, i * 20, 9, 1] as [number, number, number, number]), 600)] };

test('the stretches hold the same track as the triangles do, each inside its cell', () => {
  const { runs, cells } = buildTrackRuns(data), all = buildTrackGeometry(data); let corners = 0, next = 0;
  for (const c of cells) {
    assert.equal(c.at, next); next += c.n; corners += c.n * TRACK_BARS[c.kind]!.length * 18;
    for (let i = c.at; i < c.at + c.n; i++) for (const o of [0, 4]) assert.ok(Math.hypot(runs[i * RUN + o]! - c.x, runs[i * RUN + o + 1]! - c.y, runs[i * RUN + o + 2]! - c.z) <= c.r);
  }
  assert.equal(corners, all.length / 10); assert.equal(next * RUN, runs.length); assert.ok(cells.length > 5); assert.ok(runs.byteLength < all.byteLength / 20);
  for (let i = 0; i < runs.length; i += RUN) assert.ok(runs[i + 1]! > 100 || runs[i]! < 1405 || runs[i]! > 2900, 'nothing is laid where the line runs underground');
});

test('from a distance every train keeps its size and shows no holes for windows, with a fraction of the corners', () => {
  const box = (m: Float32Array) => { const b = [9e9, -9e9, 9e9, -9e9, 9e9, -9e9]; for (let i = 0; i < m.length; i += 12) for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2]!, m[i + k]!); b[k * 2 + 1] = Math.max(b[k * 2 + 1]!, m[i + k]!); } return b; };
  for (const s of Object.values(STOCK)) for (const kind of KINDS) { const a = buildCar(s, kind), b = buildCar(s, kind, true), p = box(a), q = box(b); assert.ok(b.length < a.length / 4, `${s.id} ${kind}: ${b.length / 12} of ${a.length / 12}`); for (const k of [0, 1, 2, 3, 5]) assert.ok(Math.abs(p[k]! - q[k]!) < .15, `${s.id} ${kind} side ${k}: ${p[k]} and ${q[k]}`); }
  const t = buildShapes(); for (const s of t.offsets.values()) assert.ok(s.far && s.far.first + s.far.count <= t.totalVerts);
});
