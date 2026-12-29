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
BUDGET = {'tower': 6000, 'worship': 10000, 'landmark': 18000, 'mall': 18000, 'bridge': 20000, 'supertree': 2500}
cat = {}
for kind, d in [('landmark', buildings.catalogue.LANDMARKS), ('worship', buildings.catalogue.WORSHIP), ('mall', buildings.catalogue.MALLS), ('tower', buildings.catalogue.TOWERS), ('bridge', buildings.catalogue.BRIDGES)]:
    for id in d: cat[id] = kind
over, unknown, tris = {}, [], 0
for id in outlines:
    try:
        parts = buildings.build(id)
        assert parts, 'no parts'
        for p in parts:
            if not all(np.isfinite(np.asarray(a, float)).all() for a in ((p.seg, p.z0, p.z1) if isinstance(p, Walls) else p[1:])): infinite.append(id); break
        n = sum(2 * len(p.seg) if isinstance(p, Walls) else len(p[1]) for p in parts)
        tris += n
        kind = cat.get(id, 'supertree' if 'canopy' in outlines[id] else 'other')
        if kind == 'other': unknown.append(id)
        elif n > BUDGET[kind]: over[id] = [kind, n, BUDGET[kind]]
    except Exception:
        failed[id] = traceback.format_exc(limit=-3)
foreign = [m for m in ('common', 'sites', 'geopandas', 'rasterio') if m in sys.modules]
ALLOWED = {'solid', 'judged', 'pieces', 'whole', 'mapped', 'base', 'sloping'}
facts_bad = []
for kind, d in [('landmark', buildings.catalogue.LANDMARKS), ('worship', buildings.catalogue.WORSHIP), ('mall', buildings.catalogue.MALLS), ('tower', buildings.catalogue.TOWERS)]:
    for id, m in d.items():
        extra = sorted(set(m.facts) - ALLOWED)
        if extra: facts_bad.append(f'{id}: unknown fact key(s) {extra}')
        if 'judged' in m.facts and (not isinstance(m.facts['judged'], bool) or (m.facts['judged'] and not m.high)): facts_bad.append(f'{id}: judged must be a bool and needs a height')
        if m.high is not None and not (0 < m.high < 500): facts_bad.append(f'{id}: height {m.high} out of range')
modelled = (set(buildings.MODELS) | set(buildings.catalogue.BRIDGES))
missing = sorted(modelled - set(outlines))
print(json.dumps(dict(count=len(outlines), tris=tris, failed=failed, infinite=infinite, over=over, unknown=unknown, facts_bad=facts_bad, missing=missing, foreign=foreign)))
`;

test('every building can be built without the map, within budget and with known facts', { skip: !fs.existsSync(python) && 'no .venv' }, () => {
  const r = JSON.parse(execFileSync(python, ['-I', '-B', '-W', 'ignore', '-c', script, root], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  assert.ok(r.count > 200, `only ${r.count} outlines`);
  assert.deepEqual(r.failed, {});
  assert.deepEqual(r.infinite, []);
  assert.deepEqual(r.over, {}, `over triangle budget: ${JSON.stringify(r.over)}`);
  assert.deepEqual(r.unknown, []);
  assert.deepEqual(r.facts_bad, []);
  // auto:temenggong is the one known model with no outline yet (buildings/README.md)
  assert.deepEqual(r.missing, ['auto:temenggong']);
  assert.deepEqual(r.foreign, []);
});
