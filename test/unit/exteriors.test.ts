import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const python = fs.existsSync(`${root}.venv/bin/python`) ? `${root}.venv/bin/python` : 'python3';

const pyCleanRoomCheck = `
import json, sys, types
sys.path.insert(0, sys.argv[1])
import numpy as np
common = types.ModuleType('common')
common.OUT, common.WORK = '/nonexistent', '/nonexistent'
common.Terrain = lambda: (lambda x, y: 5.0)
sys.modules['common'] = common
import station_exteriors as se

# Verify clean-room elevated & underground exterior generation without touching vendor/sg-mrt
assert 'vendor' not in sys.modules
T = lambda x, y: 5.0
results = {}
for slug in ('eunos', 'tampines', 'jurong-east', 'expo', 'canberra', 'chinese-garden', 'bukit-batok', 'gul-circle'):
    mb = se.MeshBuilder(30000.0, 30000.0)
    pts = [[29900.0 + i * 10.0, 30000.0, 14.0, 1] for i in range(21)]
    route = dict(line='EW', loop=False, len=200.0, pts=pts, stops=[[100.0, 0, slug]])
    g = dict(lrt=False, line='EW', x=30000.0, y=30000.0, z=14.0, yaw=0.0, stops=[(route, 100.0, 30000.0, 30000.0, 14.0, 0.0)])
    se.build_elevated_group(mb, g, se.ELEVATED_STYLES[slug], T)
    parts, arrays, _ = mb.export(0)
    assert parts, f'{slug}: no parts'
    assert len(parts) < 255, f'{slug}: too many parts for Renderer.away ({len(parts)})'
    for arr in arrays:
        assert np.isfinite(arr).all(), f'{slug}: non-finite vertices'
    results[slug] = sum(p['count'] for p in parts)

for slug in ('raffles-place', 'marina-bay', 'dhoby-ghaut', 'orchard', 'stadium', 'gardens-by-the-bay', 'bayshore', 'hougang', 'serangoon'):
    mb = se.MeshBuilder(30000.0, 30000.0)
    fam, pal = se.ENTRANCE_STYLE_BY_STATION[slug]
    mouth = se.build_entrance_pavilion(mb, 30025.0, 30005.0, 5.0, 0.4, fam, pal)
    parts, arrays, _ = mb.export(0)
    assert parts and len(mouth) == 4, f'{slug}: invalid entrance'
    assert len(parts) < 255, f'{slug}: too many parts ({len(parts)})'
    for arr in arrays:
        assert np.isfinite(arr).all(), f'{slug}: non-finite vertices'
    results[slug] = sum(p['count'] for p in parts)

print(json.dumps(results))
`;

test('clean-room station_exteriors.py builds finite elevated and underground exteriors within away limits', (t) => {
  let out: string;
  try {
    out = execFileSync(python, ['-c', pyCleanRoomCheck, `${root}pipeline`], { encoding: 'utf8' });
  } catch (e: any) {
    if (/ModuleNotFoundError/.test(String(e.stderr))) { t.skip('python deps not installed in this environment'); return; }
    throw e;
  }
  const r = JSON.parse(out) as Record<string, number>;
  assert.ok(Object.keys(r).length >= 17);
  for (const [slug, tris] of Object.entries(r)) {
    assert.ok(tris > 20, `${slug} should have exterior triangles, got ${tris}`);
  }
});

const pyStationsCheck = `
import json, sys, types
sys.path.insert(0, sys.argv[1])
import numpy as np, pandas as pd, shapely
common = types.ModuleType('common')
common.NX, common.NY, common.TILE, common.WORK, common.X0, common.Y0 = 60, 42, 1000, '/nonexistent', 0, 14000
common.to_wgs = types.SimpleNamespace(transform=lambda x, y: (103.85, 1.30))
sys.modules['common'] = common
import stations

B = pd.DataFrame([
    dict(geometry=shapely.box(29980, 29990, 30020, 30010), keep=True, base=0.0, h=14.0, kind='transport', parent=-1, osm='w1', t=json.dumps({'building': 'train_station'})),
    dict(geometry=shapely.box(29985, 29992, 30015, 30008), keep=True, base=8.0, h=16.0, kind='roof', parent=0, osm='w2', t=json.dumps({'building:part': 'roof'})),
    dict(geometry=shapely.box(30040, 29998, 30048, 30004), keep=True, base=0.0, h=4.5, kind='other', parent=-1, osm='w3', t=json.dumps({'name': 'Test MRT Exit A'})),
    dict(geometry=shapely.box(30060, 29998, 30064, 30002), keep=True, base=0.0, h=4.0, kind='other', parent=-1, osm='w4', t=json.dumps({})),
    dict(geometry=shapely.box(29980, 30012, 30030, 30050), keep=True, base=0.0, h=22.0, kind='commercial', parent=-1, osm='w5', t=json.dumps({'name': 'Test Mall'})),
    dict(geometry=shapely.box(29995, 30009, 30005, 30015), keep=True, base=6.0, h=12.0, kind='roof', parent=4, osm='w6', t=json.dumps({'building:part': 'roof'})),
    dict(geometry=shapely.box(30018, 29990, 30038, 30010), keep=True, base=0.0, h=9.0, kind='transport', parent=-1, osm='w7', t=json.dumps({'amenity': 'bus_station'})),
    dict(geometry=shapely.box(29982, 29992, 29990, 30000), keep=True, base=0.0, h=12.0, kind='other', parent=-1, osm='w999', t=json.dumps({'name': 'Landmark'})),
])

tris = np.array([
    [[-18, -8, 12], [18, -8, 12], [18, 8, 12]],
    [[-18, -8, 12], [18, 8, 12], [-18, 8, 12]],
    [[41, -1, 4], [43, -1, 4], [43, 1, 4]],
    [[41, -1, 4], [43, 1, 4], [41, 1, 4]],
], float)
shells = [dict(
    slug='test-station', name='Test', at=[30000.0, 30000.0], ground=5.0,
    parts=[dict(rgb=0xd0d0d0, lod=40, first=0, count=2), dict(rgb=0xa0a0a0, lod=1.5, first=2, count=2)],
    pads=[],
    exits=[
        ['A', 'underground', 30044.0, 30001.0, 5.0, [[30040, 29998], [30048, 29998], [30048, 30004], [30040, 30004]]],
        ['B', 'lift', 30062.0, 30000.0, 5.0, None],
        ['C', 'door', 30000.0, 30020.0, 5.0, None],
    ],
)]
S = stations.Stations(B, shells=shells, tris=tris, protected={'w999'})
print(json.dumps(dict(gone=sorted(S.gone), of=S.of)))
`;

test('pipeline/stations.py removes overlapping station buildings, elevated parts, and entrance/lift buildings without removing malls or landmarks', (t) => {
  let out: string;
  try {
    out = execFileSync(python, ['-c', pyStationsCheck, `${root}pipeline`], { encoding: 'utf8' });
  } catch (e: any) {
    if (/ModuleNotFoundError/.test(String(e.stderr))) { t.skip('python geo deps not installed in this environment'); return; }
    throw e;
  }
  const r = JSON.parse(out) as { gone: number[]; of: Record<string, number> };
  assert.deepEqual(r.gone, [0, 1, 2, 3]);
  assert.deepEqual(r.of, {});
});
