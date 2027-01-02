import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), python = `${root}.venv/bin/python`;
const script = `
import sys, json
sys.path.insert(0, sys.argv[1] + '/pipeline')
import numpy as np
from roads.check import check

def way(**kw):
    w = dict(d=[0., 10.], xy=[[0., 0.], [10., 0.]], z=[0., 0.], points=[0., 10.], nodes=[1, 2], half=3., cls='minor', lane=None)
    w.update(kw)
    return w

def faults(w, **more):
    d = {1: w, **{k: way(nodes=[3 + k, 4 + k], xy=[[20. + 10 * k, 0.], [30. + 10 * k, 0.]], points=[0., 10.], d=[0., 10.], z=[0., 0.]) for k in more}}
    return check(d)['faults']

out = {}
good = way()
out['good'] = check({1: good})
out['good_join'] = check({1: way(nodes=[1, 2]), 2: way(nodes=[2, 3])})
out['bad_start'] = faults(way(d=[1., 11.]))
out['bad_order'] = faults(way(d=[0., 0.]))
out['bad_nan'] = faults(way(z=[0., float('nan')]))
out['bad_len'] = faults(way(xy=[[0., 0.], [9., 0.]]))
out['bad_endpoint'] = faults(way(points=[0., 8.]))
out['bad_nodes'] = faults(way(nodes=[1]))
out['bad_half'] = faults(way(half=0.))
out['bad_z'] = faults(way(z=[0., 300.]))
out['bad_lane'] = faults(way(lane=([0., 5.], [3., 0.], [3., 3.])))
out['bad_join'] = check({1: way(nodes=[1, 2]), 2: way(nodes=[2, 3], points=[0., 10.], xy=[[10., 1.], [20., 1.]], z=[2., 2.], lane=None)})['faults']
print(json.dumps(out))
`;

test('the road-network check passes a sound network and catches each kind of fault', { skip: !fs.existsSync(python) && 'no .venv' }, () => {
  const r = JSON.parse(execFileSync(python, ['-I', '-B', '-W', 'ignore', '-c', script, root], { encoding: 'utf8' }));
  assert.equal(r.good.faults, 0, JSON.stringify(r.good.details));
  assert.equal(r.good.ways, 1);
  assert.equal(r.good.km, 0.01);
  assert.equal(r.good_join.faults, 0, JSON.stringify(r.good_join.details));
  assert.ok(r.good_join.worst < 1e-6);
  for (const k of ['bad_start', 'bad_order', 'bad_nan', 'bad_len', 'bad_endpoint', 'bad_nodes', 'bad_half', 'bad_z', 'bad_lane', 'bad_join']) assert.ok(r[k] > 0, `${k} was not caught`);
});
