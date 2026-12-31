import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Car, type World } from '../../src/drive/car.ts';

describe('suspension and kerb feedback', () => {
  it('detects a sharp kerb step on one wheel and kicks heave and roll', () => {
    const car = new Car(0);
    // Flat road for x < 0, raised 13 cm kerb for x >= 0
    const world: World = {
      floor: (x) => ({ z: x >= 0 ? 0.13 : 0, deck: false }),
      sides: [],
      others: [],
    };
    car.place(-2, 0, 0, Math.PI / 2, world); // facing east (+x)
    let sawKerb = 0, maxHeave = 0;
    for (let i = 0; i < 180; i++) {
      car.step({ go: 1, steer: 0, hand: false }, world);
      sawKerb = Math.max(sawKerb, car.kerb);
      maxHeave = Math.max(maxHeave, Math.abs(car.heave));
    }
    assert.ok(sawKerb > 0.3, `expected kerb impulse > 0.3, got ${sawKerb}`);
    assert.ok(maxHeave > 0.005, `expected suspension heave > 0.005, got ${maxHeave}`);
  });

  it('does not trigger kerb impulse on a smooth 6% ramp', () => {
    const car = new Car(0);
    const world: World = {
      floor: (_x, y) => ({ z: Math.max(0, y * 0.06), deck: false }),
      sides: [],
      others: [],
    };
    car.place(0, 0, 0, 0, world); // facing north (+y)
    let sawKerb = 0;
    for (let i = 0; i < 180; i++) {
      car.step({ go: 1, steer: 0, hand: false }, world);
      sawKerb = Math.max(sawKerb, car.kerb);
    }
    assert.equal(sawKerb, 0);
  });
});
