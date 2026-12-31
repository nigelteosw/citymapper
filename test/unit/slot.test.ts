import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { allowedSlots, availableRamGb } from '../tools/slot.ts';

describe('browser concurrency & RAM gate', () => {
  it('scales allowed browser slots based on available RAM', () => {
    assert.equal(allowedSlots(2.0, 2), 0);
    assert.equal(allowedSlots(5.0, 2), 1);
    assert.equal(allowedSlots(12.0, 2), 2);
    assert.equal(allowedSlots(12.0, 3), 3);
  });

  it('reports a finite positive available RAM figure', () => {
    const gb = availableRamGb();
    assert.ok(Number.isFinite(gb) && gb > 0, `expected positive RAM GB, got ${gb}`);
  });
});
