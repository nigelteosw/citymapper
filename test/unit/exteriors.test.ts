import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Facts } from '../../vendor/sg-mrt/index.js';
import { fakePage } from '../tools/bench-canvas.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const python = fs.existsSync(`${root}.venv/bin/python`) ? `${root}.venv/bin/python` : 'python3';

test('sg-mrt buildShell builds far exteriors for both above-ground and underground stations within away limits', async () => {
  fakePage();
  const kit = await import('../../vendor/sg-mrt/index.js');
  const net = JSON.parse(fs.readFileSync(`${root}public/sg-mrt/data/network.json`, 'utf8'));
  const facts: Facts = {};
  for (const l of ['NS', 'EW', 'NE', 'CC', 'DT', 'TE', 'LRT']) {
    facts[l] = JSON.parse(fs.readFileSync(`${root}public/sg-mrt/data/facts/${l}.json`, 'utf8'));
  }
  kit.useLines(kit.LINES);
  kit.useData(net, facts);

  const sample = [
    // above-ground
    'eunos', 'tampines', 'jurong-east', 'expo', 'canberra', 'bukit-panjang',
    // underground (pavilions, street halls, lift houses, iconic entrances)
    'raffles-place', 'marina-bay', 'dhoby-ghaut', 'orchard', 'bayfront', 'stadium', 'bishan', 'bayshore', 'potong-pasir', 'chinatown',
  ];

  for (const slug of sample) {
    const plan = kit.planStation(slug, net, facts);
    const { root: meshRoot, dispose } = kit.buildShell(plan, 'far');
    meshRoot.updateMatrixWorld(true);
    let keptTris = 0;
    const parts = new Set<string>();
    meshRoot.traverse((o: any) => {
      if (!o.isMesh || !o.geometry?.index?.count || o.material?.uniforms?.uTex?.value) return;
      const g = o.geometry, W = o.matrixWorld.elements, P = g.attributes.position.array, C = g.attributes.aCol.array, I = g.index.array;
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        const M = o.isInstancedMesh ? o.instanceMatrix.array.subarray(i * 16, i * 16 + 16) : null;
        const pt = (idx: number) => {
          let x = P[idx * 3]!, y = P[idx * 3 + 1]!, z = P[idx * 3 + 2]!;
          for (const E of M ? [M, W] : [W]) {
            const nx = E[0]! * x + E[4]! * y + E[8]! * z + E[12]!;
            const ny = E[1]! * x + E[5]! * y + E[9]! * z + E[13]!;
            const nz = E[2]! * x + E[6]! * y + E[10]! * z + E[14]!;
            x = nx; y = ny; z = nz;
          }
          assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${slug}: non-finite vertex`);
          return [x, y, z] as const;
        };
        for (let j = 0; j < I.length; j += 3) {
          const a = pt(I[j]!), b = pt(I[j + 1]!), c = pt(I[j + 2]!);
          const L = Math.max(
            Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
            Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]),
            Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]),
          );
          if (L < 0.25) continue;
          keptTris++;
          const lod = L > 25 ? 40 : L > 8 ? 12 : L > 2.5 ? 4 : 1.5;
          const v = I[j]! * 4;
          const rgb = ((C[v]! & 0xf8) << 16) | ((C[v + 1]! & 0xf8) << 8) | (C[v + 2]! & 0xf8);
          parts.add(`${rgb}:${lod}`);
        }
      }
    });
    dispose();
    assert.ok(keptTris > 0, `${slug}: expected exterior shell triangles`);
    assert.ok(parts.size < 255, `${slug}: parts (${parts.size}) must fit in Renderer.away 8-bit count`);
  }
});

const pyCheck = `
import json, sys, types
sys.path.insert(0, sys.argv[1])
import numpy as np, pandas as pd, shapely
# stub common to avoid rasterio dependency in isolated unit test
common = types.ModuleType('common')
common.NX, common.NY, common.TILE, common.WORK, common.X0, common.Y0 = 60, 42, 1000, '/nonexistent', 0, 14000
common.to_wgs = types.SimpleNamespace(transform=lambda x, y: (103.85, 1.30))
sys.modules['common'] = common
import stations

# Synthetic buildings around a station at (30000, 30000):
# 0: station footprint (transport)
# 1: elevated upper roof building:part of station (base=8, parent=0)
# 2: small underground entrance pavilion building (other, lod 1.5 shell over it)
# 3: lift house building at lift exit (other)
# 4: adjacent commercial mall (must NOT be removed)
# 5: roof part belonging to commercial mall (parent=4, must NOT be removed)
# 6: nearby bus interchange (transport, amenity=bus_station, must NOT be removed)
# 7: protected landmark (other, osm=w999, must NOT be removed)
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

# Shell triangles relative to station origin (30000, 30000):
# Main station roof + small entrance pavilion (edge 2m -> lod 1.5)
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
    out = execFileSync(python, ['-c', pyCheck, `${root}pipeline`], { encoding: 'utf8' });
  } catch (e: any) {
    if (/ModuleNotFoundError/.test(String(e.stderr))) { t.skip('python geo deps not installed in this environment'); return; }
    throw e;
  }
  const r = JSON.parse(out) as { gone: number[]; of: Record<string, number> };
  assert.deepEqual(r.gone, [0, 1, 2, 3]);
  assert.deepEqual(r.of, {});
});
