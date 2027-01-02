import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEAD, REACH, steerBy, Stick } from '../../src/view/stick.ts';
import { RUN, WALK, Walker } from '../../src/view/walk.ts';

test('the stick rests wherever the thumb lands, ignores a wobble, and grows from nothing', () => {
  const s = new Stick(); s.press(12, 700); assert.deepEqual([s.x, s.y], [0, 0]); s.slide(12 + DEAD - 1, 700); assert.deepEqual([s.x, s.y], [0, 0]);
  s.slide(12, 700 - DEAD - 2); assert.ok(s.y > 0 && s.y < .05, `${s.y}`); s.slide(12, 700 - REACH); assert.ok(Math.abs(s.y - 1) < 1e-9);
  let was = 0; for (let d = 0; d <= REACH; d++) { s.slide(12, 700 - d); assert.ok(s.y >= was && s.y - was < .06, 'no jumps'); was = s.y; }
});
test('the centre stays where the thumb landed, however far the thumb goes', () => {
  const s = new Stick(); s.press(100, 600); s.slide(100, 400); assert.deepEqual([s.y, s.ox, s.oy], [1, 100, 600]); assert.ok(Math.abs(Math.hypot(s.dx, s.dy) - REACH) < 1e-9, 'the nub stops at the ring');
  s.slide(340, 600); assert.ok(Math.abs(s.x - 1) < 1e-9 && Math.abs(s.y) < 1e-9 && s.ox === 100 && s.oy === 600, 'a far thumb still points from there'); s.slide(100, 600); assert.ok(!s.x && !s.y, 'back on the spot is a stop');
  s.slide(100, 600 + DEAD + 3); assert.ok(s.y < 0, `${s.y}`); s.release(); assert.deepEqual([s.x, s.y, s.held], [0, 0, false]);
});
test('nearly straight is straight, and the way round has no jumps', () => {
  const s = new Stick(), way = (deg: number) => { s.press(0, 0); s.slide(Math.sin(deg * Math.PI / 180) * REACH, -Math.cos(deg * Math.PI / 180) * REACH); return Math.atan2(s.x, s.y) * 180 / Math.PI; };
  assert.ok(Math.abs(way(8)) < 1e-6); assert.ok(Math.abs(way(-8)) < 1e-6); assert.ok(Math.abs(way(45) - 45) < 1e-6); assert.ok(Math.abs(way(98) - 90) < 1e-6);
  let was = way(-179); for (let a = -178; a <= 179; a++) { const n = way(a); assert.ok(n - was > -1e-6 && n - was < 2, `${a}: ${was} to ${n}`); was = n; }
});
test('the steering buttons ease in, stop short of full lock at speed, and come back to the middle', () => {
  const hold = (t: number, v: number, from = 0) => { let s = from; for (let i = 0; i < t * 60; i++) s = steerBy(s, false, true, v, 1 / 60); return s; };
  assert.ok(hold(.1, 10) < .2, `tap ${hold(.1, 10)}`); assert.ok(hold(.3, 10) < .7); assert.ok(hold(.8, 5) === 1); assert.ok(hold(2, 25) < .75, 'less at speed');
  let s = 1; for (let i = 0; i < 24; i++) s = steerBy(s, false, false, 10, 1 / 60); assert.ok(Math.abs(s) < .05, `let go ${s}`); assert.ok(hold(.25, 10, -1) > 0, 'changes sides quickly'); assert.ok(Math.abs(steerBy(.5, true, true, 10, 1 / 60)) < .5, 'both is neither');
});
test('walking and running reach their speeds gently, stop within a step, and run on the same clock whatever the frame rate', () => {
  for (const fps of [20, 60, 120]) {
    const cam = { goal: { x: 0, y: 0, yaw: 0, pitch: 0, dist: 1 }, walk: true, mount: null }, w = new Walker(cam as never, () => [], () => 0);
    const go = (t: number) => { const y = cam.goal.y; for (let i = 0; i < Math.round(t * fps); i++) w.tick(1 / fps); return (cam.goal.y - y) / t; };
    w.wish = [1, 0]; assert.ok(go(.1) < WALK * .6, 'eases in'); go(1); assert.ok(Math.abs(go(2) - WALK) < .05); w.run = true; go(1); assert.ok(Math.abs(go(2) - RUN) < .1);
    w.wish = [1, 1]; go(1); const x = cam.goal.x, y = cam.goal.y; go(1); assert.ok(Math.abs(Math.hypot(cam.goal.x - x, cam.goal.y - y) - RUN) < .1, 'no faster on the slant');
    w.wish = [0, 0]; const from = [cam.goal.x, cam.goal.y] as const; go(1); assert.ok(Math.hypot(cam.goal.x - from[0], cam.goal.y - from[1]) < .8); assert.equal(w.tick(1 / fps), false);
  }
});
