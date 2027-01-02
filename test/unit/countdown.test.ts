import assert from 'node:assert/strict'; import test from 'node:test';
import { CLEAR, CROSS, FLASH, MAN, MAN_END, STAGGER, TURN, WALK, countdown, held, manLeft } from '../../src/street/times.ts';

test('the countdown shows the time the green man has left', () => {
  for (const [code, round, end] of [[WALK, CROSS, MAN_END], [3 << 3 | 2, 3 * TURN, 2 * TURN - CLEAR], [2 << 3 | 1, 2 * TURN, TURN - CLEAR]] as const) for (const lamp of [0, 5, 311]) {
    let last = -1, shown = 0;
    for (let t = round * 60; t < round * 62; t += .1) {
      const left = manLeft(code, lamp, t), n = countdown(code, lamp, t), at = (t + lamp * STAGGER) % round;
      if (left) assert.ok(Math.abs((at + left) % round - end % round) < 1e-6, 'it runs out when the red man comes'); else assert.equal(n, 0);
      if (n) { assert.ok(n <= FLASH && n >= left && n - left < 1); if (last > 0) assert.ok(n === last || n === last - 1, 'it counts down one by one'); shown++; } else if (last > 0) assert.equal(last, 1, 'and ends on 1');
      last = n;
      // at a crossing of its own the cars are held all the while; at a junction walkers go with the traffic beside them
      if (left) assert.equal(held(code, lamp, t), code === WALK);
    }
    assert.ok(shown > 2 * FLASH * 9);
  }
  assert.ok(MAN < MAN_END - FLASH + 1);
});
