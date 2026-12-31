import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { stationShells } from '../../src/rail/stations.ts';
import type { RailData } from '../../src/rail/rail.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINE_STOCK, STOCK, doorCenters, section } from '../../src/rail/fleet.ts';
import { buildCar, buildShapes, carLayout, KINDS, pack, seatColours, TAG_DOOR_LB, TAG_DOOR_LF, TAG_DOOR_RB, TAG_DOOR_RF } from '../../src/rail/model.ts';
import { TrainSpace, carLocalToWorld, clampInsideCar, probeTrain, worldToCarLocal, type TrainView } from '../../src/rail/train-space.ts';
import { GAUGE_HALF, bogieHalf, buildTrackGeometry, sampleCarPose, sampleTrack, type CarTrackPose, type TrackSample } from '../../src/rail/track.ts';
import { buildPortals, buildTunnelWindow, stationHalfLength } from '../../src/rail/tunnels.ts';
import type { Route } from '../../src/rail/rail.ts';
import type { Space } from '../../src/view/walk.ts';

/** Published figures, as cited in docs/trains.md: car without cab, car with cab, width, height, doors a side, cars. */
const PUBLISHED: Record<string, [number, number, number, number, number, number]> = {
  C151A: [22.8, 23.83, 3.2, 3.7, 4, 6], C151B: [22.8, 23.83, 3.2, 3.7, 4, 6], C151C: [22.8, 23.83, 3.2, 3.7, 4, 6], R151: [22.8, 23.83, 3.2, 3.7, 4, 6],
  C751A: [22.8, 23.65, 3.2, 3.7, 4, 6], C751C: [22.8, 23.65, 3.2, 3.7, 4, 6], C851E: [22.8, 23.65, 3.2, 3.7, 4, 6],
  C830: [22.8, 23.65, 3.21, 3.68, 4, 3], C830C: [22.8, 23.65, 3.2, 3.7, 4, 3], C851EC: [22.8, 23.65, 3.2, 3.7, 4, 3],
  C951: [22.8, 23.65, 3.2, 3.68, 4, 3], T251: [22.8, 23.65, 3.2, 3.7, 5, 4],
  C801A: [12.8, 12.8, 2.8, 3.4, 2, 2], C801B: [12.8, 12.8, 2.8, 3.4, 2, 2],
  C810: [11.84, 11.84, 2.69, 3.615, 2, 1], C810A: [11.84, 11.84, 2.69, 3.615, 2, 2], C810D: [11.75, 11.75, 2.69, 3.615, 2, 2],
};

const extent = (mesh: Float32Array, axis: number) => {
  let lo = Infinity, hi = -Infinity;
  for (let i = axis; i < mesh.length; i += 12) { lo = Math.min(lo, mesh[i]!); hi = Math.max(hi, mesh[i]!); }
  return [lo, hi] as const;
};
const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < .005, `${what}: ${a} is not ${b}`);

test('train figures and mesh sizes match the published ones', () => {
  for (const [id, [mid, end, width, height, doors, cars]] of Object.entries(PUBLISHED)) {
    const s = STOCK[id]!;
    assert.deepEqual([s.length, s.endLength, s.width, s.height, s.doors, s.cars], [mid, end, width, height, doors, cars], id);
    for (const kind of KINDS) {
      const mesh = buildCar(s, kind), len = kind === 'mid' ? mid : end, [x0, x1] = extent(mesh, 0), [y0, y1] = extent(mesh, 1), [z0, z1] = extent(mesh, 2);
      near(x0, -len / 2, `${id} ${kind} tail`); near(x1, len / 2, `${id} ${kind} head`);
      near(y0, -width / 2, `${id} ${kind} right`); near(y1, width / 2, `${id} ${kind} left`);
      near(z1, height, `${id} ${kind} roof`); assert.ok(z0 >= 0, `${id} ${kind} dips below the rail`);
    }
  }
});

test('the monorail matches its published width and train length', () => {
  for (const id of LINE_STOCK.SE!) assert.deepEqual([STOCK[id]!.width, STOCK[id]!.endLength * STOCK[id]!.cars], [2.7, 25], id);
});

test('every corner is finite, survives packing, and each car is within budget', () => {
  const table = buildShapes(), plain = buildShapes(true); assert.equal(table.shapes.length, table.totalVerts * 4);
  assert.ok(plain.shapes.byteLength < 1e6, `the look from a distance takes ${plain.shapes.byteLength} bytes`); assert.deepEqual([...plain.offsets.keys()], [...table.offsets.keys()]);
  for (const [key, shape] of table.offsets) { assert.ok(shape.count % 3 === 0 && shape.count / 3 <= 16000, `${key} has ${shape.count / 3} triangles`); assert.ok(shape.far!.count / 3 <= 1200, `${key} has ${shape.far!.count / 3} from a distance`); }
  for (const id of ['R151', 'T251', 'C801A']) {
    const mesh = buildCar(STOCK[id]!, 'front'), out = new Uint32Array(mesh.length / 3); pack(mesh, out, 0);
    for (let i = 0, k = 0; i < mesh.length; i += 12, k += 4) {
      for (let j = i; j < i + 12; j++) assert.ok(Number.isFinite(mesh[j]!)); const s16 = (v: number) => v << 16 >> 16;
      near(s16(out[k]!) / 1000, mesh[i]!, 'x'); near(s16(out[k]! >>> 16) / 1000, mesh[i + 1]!, 'y'); near(s16(out[k + 1]!) / 1000, mesh[i + 2]!, 'z'); assert.equal(out[k + 1]! >>> 16 & 7, mesh[i + 3]);
      // the normal as the shader unfolds it
      let x = s16(out[k + 2]!) / 32767, y = s16(out[k + 2]! >>> 16) / 32767; const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = Math.hypot(x, y, z);
      assert.ok((x * mesh[i + 4]! + y * mesh[i + 5]! + z * mesh[i + 6]!) / l > .9999, `${id} normal`);
    }
  }
});

test('every line has a train and every train a shape for each of its cars', () => {
  const table = buildShapes(true);
  for (const line of ['NS', 'EW', 'NE', 'CC', 'DT', 'TE', 'BP', 'SK', 'PG', 'SE']) {
    assert.ok(LINE_STOCK[line]?.length, line);
    for (const id of LINE_STOCK[line]!) {
      const s = STOCK[id]!, cars = carLayout(s); for (const c of cars) assert.ok(table.offsets.get(`${id}:${c.kind}`), `${id}:${c.kind}`); if (s.look.wire) assert.ok(table.offsets.get(`${id}:wire`));
      const seats = seatColours(s); assert.equal(seats.length, cars.length); for (const v of seats.flat()) assert.ok(Number.isInteger(v) && v > 0 && v <= 0xffffff, `${id} seat ${v}`);
    }
  }
});

test('the paint of a nose is made of convex pieces, each counter-clockwise', () => {
  for (const s of Object.values(STOCK)) for (const p of s.look.face.paint) for (let i = 0; i < p.at.length; i++) {
    const [a, b, c] = [p.at[i]!, p.at[(i + 1) % p.at.length]!, p.at[(i + 2) % p.at.length]!]; assert.ok((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > -1e-9, `${s.id} ${p.hex} at ${b}`);
  }
});

test('cars are laid out back to front, touching and centred', () => {
  for (const s of Object.values(STOCK)) {
    const cars = carLayout(s), len = (i: number) => (cars[i]!.kind === 'mid' ? s.length : s.endLength);
    assert.equal(cars.length, s.cars);
    near(cars[0]!.offset - len(0) / 2, -(cars.at(-1)!.offset + len(cars.length - 1) / 2), `${s.id} centre`);
    for (let i = 1; i < cars.length; i++) near(cars[i]!.offset - len(i) / 2, cars[i - 1]!.offset + len(i - 1) / 2, `${s.id} coupling`);
    assert.deepEqual([cars[0]!.kind, cars.at(-1)!.kind], s.cars === 1 ? ['both', 'both'] : ['back', 'front']);
  }
});

test('no gap between body and nose', () => {
  for (const s of Object.values(STOCK)) {
    const mesh = buildCar(s, 'front'), t = section(s), base = s.endLength / 2 - s.look.face.length;
    // Every corner of the body's cross-section where the nose begins is met by triangles from both sides of it.
    for (const [y, z] of [[t.half, t.bottom], [t.half, t.shoulder], [0, t.roof]]) for (const k of [-1, 1]) {
      let body = false, nose = false;
      for (let i = 0; i < mesh.length; i += 36) {
        const corners = [0, 12, 24].map((o) => [mesh[i + o]!, mesh[i + o + 1]!, mesh[i + o + 2]!] as const);
        if (!corners.some((c) => Math.abs(c[0] - base) < 1e-4 && Math.abs(c[1] - k * y!) < 1e-4 && Math.abs(c[2] - z!) < 1e-4)) continue;
        if (corners.some((c) => c[0] < base - .05)) body = true;
        if (corners.some((c) => c[0] > base + .05)) nose = true;
      }
      assert.ok(body && nose, `${s.id} is open at y=${k * y!} z=${z}`);
    }
  }
});

test('every car has tagged sliding door leaves on both sides and doors align to even module rhythm', () => {
  for (const s of Object.values(STOCK)) {
    for (const kind of KINDS) {
      const mesh = buildCar(s, kind);
      const tags = new Set<number>();
      for (let i = 0; i < mesh.length; i += 12) tags.add(Math.round(mesh[i + 3]!));
      for (const t of [TAG_DOOR_LF, TAG_DOOR_LB, TAG_DOOR_RF, TAG_DOOR_RB]) assert.ok(tags.has(t), `${s.id}:${kind} missing door tag ${t}`);
    }
    if (s.family === 'metro') {
      const allDoors = carLayout(s).flatMap((c) => doorCenters(s, c.kind).map((d) => c.offset + d)).sort((a, b) => a - b);
      const pitch = s.length / s.doors;
      for (let i = 1; i < allDoors.length; i++) near(allDoors[i]! - allDoors[i - 1]!, pitch, `${s.id} door pitch ${i}`);
    }
  }
});

test('walking into a train requires open doors, allows walking between metro cars, and blocks closed exits', () => {
  const s = STOCK.R151!, t = section(s), layout = carLayout(s);
  const makeTrain = (doorLeft: number, doorRight = 0): TrainView => ({
    stock: s, doorLeft, doorRight,
    cars: layout.map((c) => ({ x: c.offset, y: 0, z: 0, yaw: 0, kind: c.kind, offset: c.offset })),
  });
  // A platform on the left (+y) side from y = 1.65 to y = 8 at z = t.floor
  const plat: Space = {
    floor: (_x, y, z) => (y >= 1.65 && y <= 8 && Math.abs(z - t.floor) < 1 ? t.floor : NaN),
    tread: (_ax, _ay, bx, by, z) => (by >= 1.65 && by <= 8 && Math.abs(z - t.floor) < 1 ? t.floor : NaN),
    under: () => false, owns: (_x, y) => y >= 1.65 && y <= 8, walls: () => [], carry: () => null, along: () => null,
  };
  const midCar = layout[2]!, doorX = midCar.offset + doorCenters(s, midCar.kind)[1]!;

  // Doors closed: cannot step from platform (y = 2.0) into train (y = 0)
  const closed = new TrainSpace(plat, () => [makeTrain(0)]);
  assert.ok(Number.isNaN(closed.tread(doorX, 2.0, doorX, 0, t.floor)), 'should not enter through closed doors');

  // Doors open on left: can step straight from platform into train through open doorway
  const open = new TrainSpace(plat, () => [makeTrain(1)]);
  near(open.tread(doorX, 2.0, doorX, 0, t.floor)!, t.floor, 'step into train through open door');

  // Even with doors open, cannot step through solid wall between doors
  const wallX = doorX + 2.85;
  assert.ok(Number.isNaN(open.tread(wallX, 2.0, wallX, 0, t.floor)), 'should not walk through solid wall');

  // Inside train: can walk across gangway from car 2 into car 3 along centre aisle
  const nextCar = layout[3]!;
  near(open.tread(midCar.offset, 0, nextCar.offset, 0, t.floor)!, t.floor, 'walk between cars through gangway');
  assert.ok(probeTrain(makeTrain(0), nextCar.offset, 0, t.floor, false)?.inside, 'inside next car');

  // Once doors close, cannot walk out of the train onto the platform
  assert.ok(Number.isNaN(closed.tread(doorX, 0, doorX, 2.0, t.floor)), 'should not exit through closed doors');

  // When doors reopen, can walk back out onto the platform
  near(open.tread(doorX, 0, doorX, 2.0, t.floor)!, t.floor, 'exit train through open door');

  // While train is moving (locked), cannot clip out through walls, ends, or even an open doorway
  const movingTrain = makeTrain(1);
  movingTrain.moving = true;
  const locked = new TrainSpace(plat, () => [movingTrain], () => movingTrain);
  assert.ok(Number.isNaN(locked.tread(doorX, 0, doorX, 2.0, t.floor)), 'cannot exit a moving train');
  assert.ok(Number.isNaN(locked.tread(midCar.offset, 0, midCar.offset, 3.0, t.floor)), 'cannot clip through side wall');
  assert.ok(locked.owns(midCar.offset, 5.0, t.floor), 'locked train owns walker so street settle cannot eject them');
  near(locked.floor(midCar.offset, 5.0, t.floor), t.floor, 'locked train keeps train floor even for trailing eye');
});

test('two-bogie car pose rides directly on the smoothed rail spline with pitch and continuous yaw', () => {
  // Curved climbing track (quarter circle radius 100 m rising 4 m)
  const R = 100, pts: [number, number, number, number][] = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * (Math.PI / 2);
    pts.push([R * Math.sin(a), R * (1 - Math.cos(a)), 10 + (i / N) * 4, 1]);
  }
  const route: Route = { id: 'test', line: 'EW', name: 'Test', from_: 'A', to: 'B', loop: false, len: R * Math.PI / 2, pts, stops: [] };
  const s = STOCK.R151!, b = bogieHalf(s);
  const pose: CarTrackPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true, fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0 };
  const bogieF: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };
  const bogieR: TrackSample = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, above: true };

  let prevYaw = NaN;
  for (let d = 20; d <= 120; d += 2) {
    sampleCarPose(route, d, b, pose);
    sampleTrack(route, d + b, bogieF);
    sampleTrack(route, d - b, bogieR);
    // Front and rear bogies lie exactly on the rail spline
    near(pose.fx, bogieF.x, 'front bogie x'); near(pose.fy, bogieF.y, 'front bogie y'); near(pose.fz, bogieF.z, 'front bogie z');
    near(pose.rx, bogieR.x, 'rear bogie x'); near(pose.ry, bogieR.y, 'rear bogie y'); near(pose.rz, bogieR.z, 'rear bogie z');
    // Positive climb pitch
    assert.ok(pose.pitch > .015 && pose.pitch < .04, `unexpected pitch ${pose.pitch}`);
    // Smooth continuous yaw (no 12m kinks)
    if (!Number.isNaN(prevYaw)) assert.ok(Math.abs(pose.yaw - prevYaw) < .04, `yaw jumped from ${prevYaw} to ${pose.yaw}`);
    prevYaw = pose.yaw;
  }

  // Roundtrip rigid local <-> world transform with yaw and pitch
  const carPose = { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, pitch: pose.pitch, kind: 'mid' as const, offset: 0 };
  const fl = section(s).floor;
  const [wx, wy] = carLocalToWorld(carPose, 3.2, -0.5, fl);
  const [lx, ly] = worldToCarLocal(carPose, wx, wy, fl);
  near(lx, 3.2, 'roundtrip lx'); near(ly, -0.5, 'roundtrip ly');
  const [clx, cly] = clampInsideCar(s, 'mid', 0, 5.0);
  assert.ok(Math.abs(cly) < section(s).half - section(s).wall, `clamped ly ${cly} stays inside car`);
  near(clx, 0, 'clamped lx');
});

test('3D rail track geometry sits on the exact route spline at standard gauge', () => {
  const route: Route = {
    id: 'ew1', line: 'EW', name: 'EW', from_: 'A', to: 'B', loop: false, len: 60,
    pts: [[0, 0, 10, 1], [15, 0, 10, 1], [30, 0, 10, 1], [45, 0, 10, 1], [60, 0, 10, 1]], stops: [],
  };
  const data: RailData = { v: 'SGRL1', lines: { EW: { name: 'EW', colour: '#009645' } }, routes: [route], stations: [] };
  const verts = buildTrackGeometry(data);
  assert.ok(verts.length > 0 && verts.length % 30 === 0, 'valid triangle vertex stream');
  let sawLeftRail = false, sawRightRail = false;
  for (let i = 0; i < verts.length; i += 10) {
    const y = verts[i + 1]!, z = verts[i + 2]!, nx = verts[i + 3]!, ny = verts[i + 4]!, nz = verts[i + 5]!;
    assert.ok(Number.isFinite(y) && Number.isFinite(z));
    near(Math.hypot(nx, ny, nz), 1, 'track normal unit length');
    if (Math.abs(z - 10.15) < .005 && Math.abs(y - GAUGE_HALF) < .06) sawLeftRail = true;
    if (Math.abs(z - 10.15) < .005 && Math.abs(y + GAUGE_HALF) < .06) sawRightRail = true;
  }
  assert.ok(sawLeftRail && sawRightRail, 'both standard-gauge steel railheads present at z + 0.15');
});

test('bored tunnel interiors have precast rings, LED lights, and leave gaps at station platforms', () => {
  const pts: [number, number, number, number][] = [];
  for (let x = 0; x <= 300; x += 10) pts.push([x, 0, -14, 0]);
  const route: Route = { id: 'ew-ug', line: 'EW', name: 'EW', from_: 'A', to: 'B', loop: false, len: 300, pts, stops: [[150, 0, 'Lavender']] };
  const data: RailData = { v: 'SGRL1', lines: { EW: { name: 'EW', colour: '#009645' } }, routes: [route], stations: [] };
  const verts = buildTunnelWindow(data, 150, 0, 400);
  assert.ok(verts.length > 0 && verts.length % 30 === 0, 'valid tunnel triangle stream');
  let sawGlow = false, inStationGap = false;
  for (let i = 0; i < verts.length; i += 10) {
    const x = verts[i]!, nx = verts[i + 3]!, ny = verts[i + 4]!, nz = verts[i + 5]!, glow = verts[i + 9]!;
    assert.ok(Number.isFinite(x) && Number.isFinite(verts[i + 1]!) && Number.isFinite(verts[i + 2]!));
    near(Math.hypot(nx, ny, nz), 1, 'tunnel normal unit length');
    if (glow > .5) sawGlow = true;
    if (x > 100 && x < 200) inStationGap = true;
  }
  assert.ok(sawGlow, 'tunnel contains glowing LED luminaires');
  assert.ok(!inStationGap, 'tunnel leaves a clean gap across the station platform box');

  // Shorter-train underground lines (TE 4-car like Bayshore, CC/DT 3-car) match their platform lengths closely
  assert.equal(stationHalfLength('TE'), 47);
  assert.equal(stationHalfLength('CC'), 36);
  assert.equal(stationHalfLength('DT'), 36);
  const teRoute: Route = { id: 'te-ug', line: 'TE', name: 'TE', from_: 'Bayshore', to: 'Woodlands', loop: false, len: 300, pts, stops: [[150, 0, 'Bayshore']] };
  const teVerts = buildTunnelWindow({ v: 'SGRL1', lines: { TE: { name: 'TE', colour: '#9D5B25' } }, routes: [teRoute], stations: [] }, 150, 0, 400);
  let teNearPlatformEnd = false;
  for (let i = 0; i < teVerts.length; i += 10) {
    const x = teVerts[i]!;
    if (x > 200 && x < 215) teNearPlatformEnd = true;
  }
  assert.ok(teNearPlatformEnd, 'TE tunnel starts right past the 4-car platform end (no void gap at Bayshore)');
});

test('twin-track tunnel portals keep both track clearance envelopes unobstructed', () => {
  const makeRoute = (id: string, y: number): Route => ({
    id, line: 'EW', name: id, from_: 'A', to: 'B', loop: false, len: 120,
    pts: Array.from({ length: 13 }, (_, i): [number, number, number, number] => [i * 10, y, 5 - i * .3, i < 6 ? 1 : 0]),
    stops: [],
  });
  // Twin parallel tracks 4.2 m apart (like Kallang-Lavender / Bedok-Kembangan / Expo-Changi Airport)
  const data: RailData = { v: 'SGRL1', lines: { EW: { name: 'EW', colour: '#009645' } }, routes: [makeRoute('eb', 0), makeRoute('wb', 4.2)], stations: [] };
  const verts = buildPortals(data);
  assert.ok(verts.length > 0 && verts.length % 30 === 0, 'valid portal triangle stream');
  for (let i = 0; i < verts.length; i += 10) {
    const x = verts[i]!, y = verts[i + 1]!, z = verts[i + 2]!, nx = verts[i + 3]!, ny = verts[i + 4]!, nz = verts[i + 5]!;
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
    near(Math.hypot(nx, ny, nz), 1, 'portal normal unit length');
    // At train body height (z between deck + 0.3 and deck + 4.1), no portal pier may enter either track's ±1.6 m gauge
    const deckZ = 5 - (x / 10) * .3;
    if (z > deckZ + .3 && z < deckZ + 4.1) {
      assert.ok(Math.abs(y - 0) > 1.62 && Math.abs(y - 4.2) > 1.62, `portal vertex at (${x.toFixed(1)}, ${y.toFixed(2)}, ${z.toFixed(2)}) intrudes into track gauge`);
    }
  }
});

test('no platform at any station comes into a train\'s way', (t) => {
  const file = new URL('../../public/city/rail.bin', import.meta.url);
  if (!existsSync(file)) return t.skip('no rail data built');
  const data = JSON.parse(gunzipSync(readFileSync(file)).toString()) as RailData;
  const shells = stationShells(data);
  assert.ok(shells.length > 60, `only ${shells.length} above-ground stations`);
  const bad: string[] = [];
  for (const sh of shells) for (const q of sh.platforms) for (const r of data.routes) for (let i = 0; i + 1 < r.pts.length; i++) {
    const a = r.pts[i]!, b = r.pts[i + 1]!;
    if ((a[3] !== 1 && b[3] !== 1) || Math.abs(a[0] - q.x) > 60 || Math.abs(a[1] - q.y) > 60 || Math.abs((a[2] + b[2]) / 2 - q.z) > 2) continue;
    for (let k = 0; k <= 6; k++) {   // points along the track, in the platform's own frame
      const x = a[0] + (b[0] - a[0]) * k / 6 - q.x, y = a[1] + (b[1] - a[1]) * k / 6 - q.y, u = x * Math.cos(q.yaw) + y * Math.sin(q.yaw), v = -x * Math.sin(q.yaw) + y * Math.cos(q.yaw);
      if (Math.abs(u) < q.len / 2 && Math.abs(v) < q.width / 2 + 1.45) bad.push(data.stations[sh.station]!.name);
    }
  }
  assert.deepEqual([...new Set(bad)], []);
});
