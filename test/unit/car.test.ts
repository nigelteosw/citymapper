import assert from 'node:assert/strict';
import test from 'node:test';
import { Car, HANDLING, type Input, Obstacles, type Other, type Side, STEP, type World } from '../../src/drive/car.ts';

const flat = (sides: Side[] = [], others: Other[] = [], z = (_x: number, _y: number) => 0): World => ({ floor: (x, y) => ({ z: z(x, y), deck: false }), sides, others });
const drive = (c: Car, w: World, i: Partial<Input>, seconds: number, each?: () => void) => { for (let t = 0; t < seconds; t += STEP) { c.step({ go: 0, steer: 0, hand: false, ...i }, w); each?.(); } };
const start = (w: World, kind = 0, x = 0, y = 0, yaw = 0) => { const c = new Car(kind); c.place(x, y, w.floor(x, y, 0).z, yaw, w); return c; };

test('every vehicle pulls away, holds a line, stops and reverses', () => {
  HANDLING.forEach((H, kind) => {
    const w = flat(), c = start(w, kind); drive(c, w, { go: 1 }, 10); assert.ok(c.speed > 12 && c.speed <= H.top, `${kind} reaches ${c.speed}`); assert.ok(Math.abs(c.x) < .01);
    const y = c.y, far = c.speed ** 2 / H.brake / 2; drive(c, w, { go: -1 }, c.speed / H.brake); assert.ok(c.speed < 1, `${kind} stops`); assert.ok(c.y - y < far * 1.1); drive(c, w, { go: -1 }, 3); assert.ok(c.speed < -1.5 && c.speed > -8, `${kind} reverses at ${c.speed}`);
  });
});
test('steering right turns clockwise, tightly when slow and gently when fast', () => {
  const w = flat(), slow = start(w); drive(slow, w, { go: .25, steer: 1 }, 2); assert.ok(slow.yaw > .4 && slow.x > 0, `${slow.yaw}`);
  const fast = start(w); fast.vy = 40; let side = 0; drive(fast, w, { go: .5, steer: 1 }, 3, () => { side = Math.max(side, Math.abs(fast.vx * Math.cos(fast.yaw) - fast.vy * Math.sin(fast.yaw))); });
  assert.ok(fast.yaw > .3 && fast.yaw < 1.2, `${fast.yaw}`); assert.ok(side < 1, `slides at ${side}`);
});
test('the handbrake makes it slide', () => { const w = flat(), c = start(w); c.vy = 22; let side = 0; drive(c, w, { steer: 1, hand: true }, 1, () => { side = Math.max(side, Math.abs(c.vx * Math.cos(c.yaw) - c.vy * Math.sin(c.yaw))); }); assert.ok(side > 3, `${side}`); });
test('no vehicle gets through a wall at any speed or angle', () => {
  const w = flat([[-500, 30, 500, 30]]);
  HANDLING.forEach((H, kind) => { for (const yaw of [0, .4, 1, 1.4]) { const c = start(w, kind, 0, 0, yaw); c.vx = Math.sin(yaw) * H.top; c.vy = Math.cos(yaw) * H.top; drive(c, w, { go: 1 }, 4, () => assert.ok(c.y < 30, `${kind} at ${yaw}`)); } });
});
test('scraping a wall turns it along the wall and lets it go on', () => { const w = flat([[3, -10, 3, 900]]), c = start(w, 0, 0, 0, .15); drive(c, w, { go: 1 }, 8); assert.ok(c.y > 65, `${c.y}`); assert.ok(Math.abs(c.yaw) < .1, `${c.yaw}`); });
test('it does not run through other vehicles', () => { const w = flat([], [{ x: 0, y: 40, z: 0, dx: 0, dy: 1, long: 2.3, wide: .9, v: 0 }]), c = start(w); c.vy = 30; drive(c, w, { go: 1 }, 3, () => assert.ok(Math.abs(c.x) > 1.5 || c.y < 38, `${c.x}, ${c.y}`)); });
test('it climbs a ramp, stays on it, and falls off an edge', () => {
  const ramp = flat([], [], (_x, y) => y < 20 ? 0 : y < 120 ? (y - 20) * .06 : y < 200 ? 6 : 0), c = start(ramp); let gap = 0;
  drive(c, ramp, { go: .5 }, 40, () => { if (c.y < 195) gap = Math.max(gap, Math.abs(c.front - ramp.floor(c.x, c.y + c.base / 2, 0).z)); }); assert.ok(c.y > 210, `${c.y}`); assert.ok(gap < .2, `${gap}`); assert.equal(c.z, 0);
});
test('it will not drive into the sea', () => { const w: World = { floor: (_x, y) => ({ z: 0, deck: false, wet: y > 50 }), sides: [], others: [] }, c = start(w); drive(c, w, { go: 1 }, 10, () => assert.ok(c.y < 50)); });
test('walls are found by height and place', () => {
  const at = (v: number) => Math.round((v + 512) * 32), h = (v: number) => Math.round((v + 60) * 100), walls = Uint32Array.of(at(100) | at(100) << 16, at(140) | at(100) << 16, h(0) | h(20) << 16, 1, at(100) | at(110) << 16, at(140) | at(110) << 16, h(6) | h(20) << 16, 1);
  const o = new Obstacles(() => [{ x: 1000, y: 2000, walls }]); assert.equal(o.ready(1100, 2100), true);
  assert.deepEqual(o.near(1120, 2095, 8, .4, 1.5), [[1100, 2100, 1140, 2100]]); assert.equal(o.near(1120, 2105, 8, .4, 8).length, 2); assert.equal(o.near(1200, 2100, 8, .4, 8).length, 0);
});

test('it takes a junction with the key held down, and does not gain speed by turning', () => {
  const flat: World = { floor: () => ({ z: 0, deck: false }), sides: [], others: [] };
  const corner = (kmh: number, go: number) => { const c = new Car(0); c.place(0, 0, 0, 0, flat); c.vy = kmh / 3.6; let t = 0; for (; c.yaw < Math.PI / 2 && t < 9; t += STEP) c.step({ go, steer: 1, hand: false }, flat); return { t, ahead: c.y, kmh: c.speed * 3.6 }; };
  const a = corner(50, 1); assert.ok(a.t < 2.2 && a.ahead < 19 && a.kmh < 55, JSON.stringify(a)); assert.ok(corner(20, 0).kmh < 20); assert.ok(corner(90, 0).kmh < 60);
});

test('the camera never turns faster than the vehicle or swings past it, and calms quick steering', async () => {
  const { Follower } = await import('../../src/engine/math.ts'), flat: World = { floor: () => ({ z: 0, deck: false }), sides: [], others: [] };
  const run = (steer: (t: number, c: Car) => number, time: number, most: number) => { const c = new Car(0), f = new Follower(); c.place(0, 0, 0, 0, flat); c.vy = 11; let car = 0, cam = 0, past = 0, far = 0; for (let t = 0; t < 3; t += 1 / 60) { const y = c.yaw, a = f.at; for (let k = 0; k < 2; k++) c.step({ go: .3, steer: steer(t, c), hand: false }, flat); f.to(c.yaw, 1 / 60, time, most); car = Math.max(car, Math.abs(c.yaw - y)); cam = Math.max(cam, Math.abs(f.at - a)); past = Math.max(past, f.at); far = Math.max(far, c.yaw); } return { car, cam, past, far, end: Math.abs(f.at - c.yaw) }; };
  for (const [time, most] of [[.38, .7], [.12, .2]] as const) { let done = false; const j = run((_, c) => (done ||= c.yaw > 1.5) ? 0 : 1, time, most); assert.ok(j.cam <= j.car * 1.02 && j.past <= j.far + .01 && j.end < .05, JSON.stringify(j)); }
  const q = run((t) => Math.floor(t / .35) % 2 ? 1 : -1, .38, .7); assert.ok(q.cam < q.car * .6, JSON.stringify(q));
});
