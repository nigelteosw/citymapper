import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), python = `${root}.venv/bin/python`;
// -I leaves the current folder and PYTHONPATH off the path, so the repo root is the only thing added
const script = `
import json, sys, traceback
sys.path.insert(0, sys.argv[1])
import numpy as np
import buildings
from buildings.kit.shapes import Walls
outlines, failed, infinite = buildings.catalogue.outlines(), {}, []
for id in outlines:
    try:
        parts = buildings.build(id)
        assert parts, 'no parts'
        for p in parts:
            if not all(np.isfinite(np.asarray(a, float)).all() for a in ((p.seg, p.z0, p.z1) if isinstance(p, Walls) else p[1:])): infinite.append(id); break
    except Exception:
        failed[id] = traceback.format_exc(limit=-3)
foreign = [m for m in ('common', 'sites', 'geopandas', 'rasterio') if m in sys.modules]
print(json.dumps(dict(count=len(outlines), failed=failed, infinite=infinite, foreign=foreign)))
`;

test('every building can be built without the map', { skip: !fs.existsSync(python) && 'no .venv' }, () => {
  const r = JSON.parse(execFileSync(python, ['-I', '-B', '-W', 'ignore', '-c', script, root], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  assert.ok(r.count > 200, `only ${r.count} outlines`);
  assert.deepEqual(r.failed, {});
  assert.deepEqual(r.infinite, []);
  assert.deepEqual(r.foreign, []);
});
