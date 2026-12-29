import assert from 'node:assert/strict';
import test from 'node:test';
import { buildShapes, carLayout } from '../../src/rail/model.ts';
import { buildPlan, type PlanStation } from '../../src/rail/plans.ts';
import { LINE_STOCK, STOCK } from '../../src/rail/stock.ts';

test('every stock has a usable model spec and every line has stock that runs on it', () => {
  const ids = Object.keys(STOCK);
  assert.ok(ids.length >= 16, `only ${ids.length} stocks`);
  for (const id of ids) {
    const s = STOCK[id]!;
    assert.ok(s.cars >= 1 && s.cars <= 6, `${id}: cars ${s.cars}`);
    assert.ok(s.width > 2 && s.width < 4 && s.height > 3 && s.height < 4.5, `${id}: size`);
    assert.ok(s.carLen > 8 && s.carLen < 26 && s.module >= s.carLen * .95, `${id}: length`);
    assert.ok(s.doorPitch.length === s.doors, `${id}: ${s.doorPitch.length} door positions for ${s.doors} doors`);
    assert.ok(s.bands.length > 0 && s.bands.every((b) => b[1] > b[0]), `${id}: bands`);
    assert.ok(s.profile.length >= 2 && s.profile[0]![1] < s.profile[s.profile.length - 1]![1], `${id}: profile`);
    assert.ok(s.nose > 0 && s.noseW > 0 && s.noseW <= 1 && s.noseH > 0 && s.noseH <= 1, `${id}: nose`);
    assert.ok(s.lines.length > 0);
  }
  for (const [line, list] of Object.entries(LINE_STOCK)) {
    assert.ok(list.length > 0, `${line}: no stock`);
    for (const id of list) { assert.ok(STOCK[id], `${line}: unknown stock ${id}`); assert.ok(STOCK[id]!.lines.includes(line), `${line}: ${id} does not run on it`); }
  }
  assert.ok(LINE_STOCK.NS!.includes('R151') && LINE_STOCK.DT!.includes('C951') && LINE_STOCK.TE!.includes('T251'), 'line stock missing');
});

test('every car layout is centred and fits its stock', () => {
  for (const id of Object.keys(STOCK)) {
    const s = STOCK[id]!, lay = carLayout(s);
    assert.equal(lay.length, s.cars, `${id}: layout length`);
    assert.ok(Math.abs(lay.reduce((a, c) => a + c.offset, 0)) < 1e-6, `${id}: not centred`);
    for (let i = 1; i < lay.length; i++) assert.ok(Math.abs(lay[i]!.offset - lay[i - 1]!.offset - s.module) < 1e-6, `${id}: spacing`);
    if (s.lrt) assert.ok(lay.every((c) => c.kind === 'both'));
    else if (lay.length > 1) { assert.equal(lay[0]!.kind, 'back'); assert.equal(lay[lay.length - 1]!.kind, 'front'); }
    else assert.equal(lay[0]!.kind, 'both');
  }
});

test('station plan geometry builds floors, gates, moves, columns and rooms, above and below ground', () => {
  const ring = [[-20, -10], [20, -10], [20, 10], [-20, 10]];
  const mk = (y: number): PlanStation => ({
    slug: 'test', name: 'Test', structure: 'underground', lines: ['EW'], world: [30000, 30000, 10, 1, 0, 0, 1],
    levels: [{ id: 'H', kind: 'concourse', y, h: 4, floors: [ring], pieces: [ring] }],
    moves: [
      { kind: 'stair', from: [10, y, 0], yaw: 0, rise: 5, run: 8, width: 2.2, lvl0: 'H', lvl1: 'P' },
      { kind: 'escalator', from: [10, y, 3], yaw: 0, rise: 5, run: 8, width: 1.7, lvl0: 'H', lvl1: 'P' },
      { kind: 'lift', from: [-10, Math.min(y, y + 5), 0], yaw: 0, rise: 5, run: 0, width: 2.3, lvl0: 'H', lvl1: 'P' },
    ],
    gates: [{ level: 'H', s: -8, t: 0, yaw: 0, count: 4 }],
    rooms: [{ level: 'H', s: -15, t: 6, yaw: 0, w: 3, d: 2 }],
    columns: [{ level: 'H', s: 8, t: 6, r: .3 }],
    platforms: [],
  });
  const up = buildPlan(mk(5)), down = buildPlan(mk(-6));
  for (const m of [up, down]) {
    assert.ok(m.normal.length + m.xray.length > 0, 'nothing built');
    assert.ok(m.normal.every(Number.isFinite) && m.xray.every(Number.isFinite), 'not finite');
    assert.equal(m.cx, 30000);
  }
  assert.ok(up.normal.length > 0 && up.xray.length === 0, 'above-ground hall should be normal geometry');
  assert.ok(down.xray.length > 0 && down.normal.length === 0, 'underground hall should be cutaway geometry');
});

test('all stock shapes build, are finite, and stay within a car triangle budget', () => {
  const table = buildShapes();
  assert.ok(table.totalVerts > 0 && table.maxVerts > 0);
  assert.ok(table.shapes.every(Number.isFinite), 'a vertex is not finite');
  for (const id of Object.keys(STOCK)) {
    for (const kind of ['mid', 'front', 'back', 'both'] as const) {
      const sh = table.offsets.get(id + ':' + kind);
      assert.ok(sh && sh.count > 0, `${id}:${kind} missing`);
      assert.ok(sh!.count / 6 <= 400, `${id}:${kind} is ${sh!.count / 6} triangles`);
      assert.ok(sh!.first >= 0 && sh!.first + sh!.count <= table.totalVerts);
    }
  }
});
