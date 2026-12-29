import assert from 'node:assert/strict';
import test from 'node:test';
import { Pace } from '../../src/engine/pace.ts';

/** Move for some frames: refreshes this far apart (ms), of which every nth brings a new picture that took the GPU so long. */
const move = (p: Pace, frames: number, refresh: number, took: number, every = 1) => { p.begin(); for (let i = 0; i < frames; i++) { for (let k = 0; k < every; k++) p.tick(refresh); p.frame(refresh * every, took); } };

test('a screen that only shows 30 pictures a second is not taken for a slow GPU', () => {
  const p = new Pace(true); move(p, 600, 1000 / 30, 6); assert.equal(p.scale, 1); assert.equal(p.sharp, true);
});
test('frames held up by something other than the GPU leave the picture alone', () => {
  const p = new Pace(true); move(p, 60, 1000 / 60, 5); for (let i = 0; i < 40; i++) p.frame(50, 5); assert.equal(p.scale, 1); assert.equal(p.sharp, true);
});
test('a GPU that falls behind loses smooth edges first, then resolution', () => {
  const p = new Pace(true), seen: string[] = []; p.begin(); for (let i = 0; i < 400; i++) { p.tick(1000 / 60); p.tick(1000 / 60); p.frame(1000 / 30, 40); const s = `${p.sharp} ${p.scale}`; if (seen.at(-1) !== s) seen.push(s); }
  assert.equal(seen[0], 'true 1'); assert.equal(seen[1], 'false 1'); assert.ok(p.scale < .7);
});
test('on a fast screen smooth edges go when they cost refreshes, but resolution stays', () => {
  const p = new Pace(true); move(p, 300, 1000 / 120, 15, 2); assert.equal(p.sharp, false); assert.equal(p.scale, 1);
});
test('smooth edges come back only between movements, and less and less often if that keeps failing', () => {
  const p = new Pace(false); move(p, 200, 1000 / 60, 5); assert.equal(p.sharp, false); p.begin(); assert.equal(p.sharp, true);
  move(p, 5, 1000 / 60, 40, 2); assert.equal(p.sharp, false); move(p, 100, 1000 / 60, 5); p.begin(); assert.equal(p.sharp, false); move(p, 200, 1000 / 60, 5); p.begin(); assert.equal(p.sharp, true);
});
test('a GPU that is always behind is not taken for a slow screen', () => {
  const p = new Pace(true); move(p, 400, 1000 / 30, 30); assert.equal(p.sharp, false); assert.ok(p.scale < .8);
});
