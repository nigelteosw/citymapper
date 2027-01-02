import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { toSvy21 } from '../../src/land/svy21.ts';
import { OVERVIEW } from '../../src/ui/minimap.ts';

// WGS84 longitude, latitude and the matching EPSG:3414 easting/northing from pyproj, metres.
const POINTS = [
  [103.8607, 1.2834, 31047.3264, 29537.3875],   // Marina Bay Sands
  [103.63, 1.32, 5372.5976, 33585.3356],        // Tuas
  [104.02, 1.36, 48775.5028, 38008.2091],       // Changi
  [103.905, 1.405, 35977.1585, 42983.3998],     // Punggol
  [103.7, 1.26, 13162.5946, 26950.3000],        // Jurong Island
  [103.852, 1.2931, 30079.0802, 30609.9547],    // City Hall
  [103.8159, 1.3138, 26061.4789, 32898.8533],   // Botanic Gardens
  [103.683, 1.348, 11271.1930, 36681.0236],     // NTU
  [104.07, 1.41, 54339.4063, 43537.4907],       // Pulau Tekong
] as const;

test('GPS positions land on the survey grid across the island', () => {
  for (const [lon, lat, x, y] of POINTS) {
    const p = toSvy21(lat, lon);
    assert.ok(Math.hypot(p[0] - x, p[1] - y) < .05, `${lon},${lat}: got ${p}, expected ${x},${y}`);
  }
});

test('the overview map extent is the same in the page and the baked image', () => {
  const src = fs.readFileSync(new URL('../../pipeline/index.py', import.meta.url), 'utf8');
  const m = /^OX, OY, OW, OH, PX = (\d+), (\d+), (\d+), (\d+), (\d+)$/m.exec(src);
  assert.ok(m, 'could not find OX, OY, OW, OH, PX in pipeline/index.py');
  const [ox, oy, ow, oh, px] = m.slice(1).map(Number) as [number, number, number, number, number];
  assert.deepEqual(OVERVIEW, { x: ox, y: oy, w: ow, h: oh });
  assert.ok(ow % px === 0 && oh % px === 0, 'overview.png must be a whole number of pixels');
});
