import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { MOODS, Weather } from '../../src/engine/weather.ts';

describe('weather state', () => {
  it('starts clear, dry, and idle', () => {
    const w = new Weather();
    assert.equal(w.kind, 'clear');
    assert.equal(w.wet, 0);
    assert.equal(w.active, false);
    assert.equal(w.mood.rain, 0);
  });

  it('transitions smoothly to storm, wets roads, and stays active while raining', () => {
    const w = new Weather();
    const v0 = w.cloudVersion;
    w.set('storm');
    assert.equal(w.active, true);
    assert.ok(w.cloudVersion > v0);

    for (let i = 0; i < 40; i++) w.tick(0.1);
    assert.equal(w.mood.rain, MOODS.storm.rain);
    assert.ok(w.wet > 0.85, `expected wet > 0.85, got ${w.wet}`);
    assert.equal(w.active, true);
    assert.ok(w.time > 0);
  });

  it('dries roads after clearing and returns to idle', () => {
    const w = new Weather();
    w.set('storm', true);
    assert.ok(w.wet > 0.9);
    w.set('clear');
    for (let i = 0; i < 200; i++) w.tick(0.1);
    assert.equal(w.mood.rain, 0);
    assert.equal(w.wet, 0);
    assert.equal(w.active, false);
  });
});
