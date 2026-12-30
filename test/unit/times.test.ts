import assert from 'node:assert/strict';
import test from 'node:test';
import { CLEAR, CROSS, held, MAN, MAN_END, RED, STAGGER, TURN, WALK } from '../../src/street/times.ts';

test('cars are held at a junction except during their own turn', () => {
  for (let turns = 2; turns <= 4; turns++) for (let mine = 0; mine < turns; mine++) for (const lamp of [0, 1, 7, 1825]) for (let t = 0; t < 400; t += .13) {
    const into = (t + lamp * STAGGER) % (turns * TURN) - mine * TURN; assert.equal(held(1 + mine | turns << 3, lamp, t), into < 0 || into >= TURN - CLEAR, `turn ${mine} of ${turns}, lights ${lamp}, at ${t}`);
  }
});

test('a crossing holds cars for 14 s of every 56, and its green man shows only while they are held', () => {
  let stopped = 0, n = 0;
  for (let k = 0; k < CROSS * 10; k++) for (const lamp of [0, 5, 2000]) {
    const t = k / 10 + .05, at = (t + lamp * STAGGER) % CROSS, red = held(WALK, lamp, t), man = at >= MAN && at < MAN_END; n++; if (red) stopped++; assert.ok(!man || red && at >= RED, `green man with cars let go at ${at}`);
  }
  assert.ok(Math.abs(stopped / n - 14 / 56) < .002, `${stopped} of ${n}`);
});
