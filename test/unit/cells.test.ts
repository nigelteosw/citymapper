import assert from 'node:assert/strict';
import test from 'node:test';
import { Cells, Runs } from '../../src/engine/cells.ts';
import type { Camera } from '../../src/view/camera.ts';

/** A camera at a spot that sees only what lies east of it. */
const east = (x: number, y: number) => ({ eye: [x, y, 2], planes: [[1, 0, 0, 0]] }) as unknown as Camera;
const X = [100, 130, 900, 140, 2500, 910], Y = [100, 90, 100, 1200, 2500, 120], eighths = (v: number[]) => v.map((q) => q * 8);

test('everything is in one square, and each square holds a stretch of the order', () => {
  const c = new Cells(250, eighths(X), eighths(Y), () => 3); assert.deepEqual([...c.order].sort(), [0, 1, 2, 3, 4, 5]); let at = 0;
  for (const q of c.list) { assert.equal(q.a, at); at = q.b; for (const i of c.order.slice(q.a, q.b)) assert.ok(Math.abs(X[i]! - q.x) <= 125 && Math.abs(Y[i]! - q.y) <= 125); } assert.equal(at, 6);
});
test('no square with something near enough is passed over, and what lies behind is known to', () => {
  const c = new Cells(250, eighths(X), eighths(Y), () => 3), got = new Map<number, boolean>(); c.each(east(500, 100), 420, (q, near, seen) => { for (const i of c.order.slice(q.a, q.b)) { got.set(i, seen); assert.ok(near <= Math.hypot(X[i]! - 500, Y[i]! - 100) + 1e-6); } });
  for (const i of [0, 1, 2, 5]) assert.ok(got.has(i), `${i} is within reach`); assert.ok(!got.has(4)); assert.equal(got.get(2), true); assert.equal(got.get(0), false);
});
test('the tie decides the order within a square', () => { const c = new Cells(5000, eighths(X), eighths(Y), () => 0, (a, b) => b - a); assert.deepEqual(c.order, [5, 4, 3, 2, 1, 0]); });
test('neighbours drawn alike become one draw', () => {
  const r = new Runs<string>(); r.add(0, 4, 'near'); r.add(4, 9, 'near'); r.add(9, 12, 'far'); r.add(20, 21, 'far'); assert.deepEqual(r.list, [[0, 9, 'near'], [9, 12, 'far'], [20, 21, 'far']]); assert.equal(r.count, 13); r.clear(); assert.equal(r.count, 0);
});
