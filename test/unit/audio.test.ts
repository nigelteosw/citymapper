import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { engineAudioMix, thunderDelay, trainAudioMix } from '../../src/audio/dsp.ts';

describe('procedural audio DSP math', () => {
  it('attenuates distant trains and silences trains beyond range', () => {
    const near = trainAudioMix({ dist: 15, pan: 0.2, speed: 16, doors: 0, riding: false, under: false, lrt: false });
    const mid = trainAudioMix({ dist: 80, pan: 0.2, speed: 16, doors: 0, riding: false, under: false, lrt: false });
    const far = trainAudioMix({ dist: 200, pan: 0, speed: 16, doors: 0, riding: false, under: false, lrt: false });
    assert.ok(near.gain > mid.gain && mid.gain > 0);
    assert.equal(far.gain, 0);
  });

  it('scales MRT traction motor pitch and rail clacks with speed, and omits clacks on rubber-tyred LRT', () => {
    const slow = trainAudioMix({ dist: 10, pan: 0, speed: 5, doors: 0, riding: false, under: false, lrt: false });
    const fast = trainAudioMix({ dist: 10, pan: 0, speed: 20, doors: 0, riding: false, under: false, lrt: false });
    const lrt = trainAudioMix({ dist: 10, pan: 0, speed: 12, doors: 0, riding: false, under: false, lrt: true });
    assert.ok(fast.motorFreq > slow.motorFreq);
    assert.ok(fast.clackPeriod > 0 && fast.clackPeriod < slow.clackPeriod);
    assert.equal(lrt.clackPeriod, 0);
    assert.ok(lrt.rumbleGain < fast.rumbleGain);
  });

  it('keeps riding train audio strong and gives deeper tunnel resonance underground', () => {
    const above = trainAudioMix({ dist: 0, pan: 0, speed: 15, doors: 0, riding: true, under: false, lrt: false });
    const under = trainAudioMix({ dist: 0, pan: 0, speed: 15, doors: 0, riding: true, under: true, lrt: false });
    assert.equal(above.gain, 0.85);
    assert.ok(under.rumbleGain > above.rumbleGain);
    assert.ok(under.rumbleFreq < above.rumbleFreq);
  });

  it('computes vehicle engine pitch, cockpit muffling, and wet-road spray', () => {
    const car = engineAudioMix({ speed: 15, load: 0.7, braking: false, hit: 0, kind: 0, inside: false }, 0);
    const cab = engineAudioMix({ speed: 15, load: 0.7, braking: false, hit: 0, kind: 0, inside: true }, 0.8);
    const bus = engineAudioMix({ speed: 15, load: 0.7, braking: false, hit: 0, kind: 7, inside: false }, 0);
    assert.ok(car.freq > bus.freq);
    assert.ok(cab.cutoff < car.cutoff);
    assert.equal(car.wetGain, 0);
    assert.ok(cab.wetGain > 0);
  });

  it('computes speed-of-sound thunder delay (dist / 340)', () => {
    assert.equal(thunderDelay(340), 1);
    assert.equal(thunderDelay(680), 2);
    assert.equal(thunderDelay(0), 0);
  });
});
