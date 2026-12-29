import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), python = `${root}.venv/bin/python`;
const ask = (cases: [Record<string, string>, number, number, number][]) => JSON.parse(execFileSync(python, ['-I', '-B', '-c',
  'import json, sys; sys.path.insert(0, sys.argv[1]); from below import buried, doubtful, stands; print(json.dumps([not buried(t) or doubtful(t) and stands(t, *r) for t, *r in json.loads(sys.argv[2])]))', `${root}pipeline`, JSON.stringify(cases)], { encoding: 'utf8' }));

test('a negative layer does not put a standing building underground', { skip: !fs.existsSync(python) && 'no .venv' }, () => {
  assert.deepEqual(ask([
    [{ building: 'university', 'building:levels': '4', layer: '-1', name: 'Stephen Riady Centre' }, 24.5, .44, .03],
    [{ building: 'retail', layer: '-1', location: 'surface', name: 'Hougang 1' }, 6.5, .18, .15],
    [{ building: 'yes' }, 0, 0, 0],
  ]), [true, true, true]);
});

test('basements and underground stations stay out', { skip: !fs.existsSync(python) && 'no .venv' }, () => {
  assert.deepEqual(ask([
    [{ building: 'transportation', layer: '-1', location: 'underground', name: 'Bencoolen' }, 30, .9, 0],
    [{ building: 'commercial', layer: '-1', 'building:levels': '0', 'building:levels:underground': '5' }, 30, .9, 0],
    [{ building: 'train_station', layer: '-1', 'building:levels:underground': '5' }, 30, .9, 0],
    [{ building: 'yes', layer: '-1', parking: 'underground' }, 30, .9, 0],
    [{ building: 'construction', layer: '-2' }, 10, .9, 0],
    [{ building: 'yes', layer: '-1' }, 30, .1, 0],         // nothing seen standing there
    [{ building: 'yes', layer: '-1' }, 30, .9, .97],       // under another mapped building
  ]), [false, false, false, false, false, false, false]);
});
