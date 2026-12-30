"""Puts right the ground under the Southern Ridges' bridges. Run after level.py; it always starts from what level.py made, so it can be run again.

The satellite blurs a deep cutting between two narrow ridges into a gentle dip: Henderson Road came out 8 m too high and the hilltops either side 10 m too low.
The heights below are read from SLA's contours, the satellite where nothing hides the ground, and the published heights of the bridges. The ground between them bends as little as it can."""
import json
import os
import shutil
import sys
import geopandas as gpd
import numpy as np
import shapely
from scipy.sparse import coo_matrix, vstack
from scipy.sparse.linalg import lsqr
from common import *

#: x, y, height
POINTS = [
    (25915, 28803, 69.), (25925, 28812, 69.), (25872, 28840, 70.), (25810, 28900, 67.),      # Telok Blangah Hill: the west end of Henderson Waves and the car park above it, inside the 60 m contour
    (26110, 28690, 67.5), (26122, 28672, 68.),                                               # Mount Faber: its east end, level with the other to the eye
    (23503, 29328, 49.), (23587, 29245, 32.), (23603, 29228, 32.), (23636, 29155, 44.5),     # Kent Ridge: both ends of the canopy walk, and the hillside it crosses 16 m up
]
#: Henderson Road climbs over the saddle without reaching the 40 m contour on either side: northing, height
ROAD, PROFILE = 'Henderson Road', [(28433, 22.8), (28505, 27.), (28556, 30.5), (28618, 32.5), (28684, 35.), (28717, 36.), (28783, 37.5), (28850, 38.5), (28922, 38.5), (28994, 38.)]
REACH = 260.                                          # nothing changes further from these than this

if not os.path.exists(f'{WORK}/terrain_level.npy'): shutil.copy(f'{WORK}/terrain.npy', f'{WORK}/terrain_level.npy')
h = np.load(f'{WORK}/terrain_level.npy').astype('f8')
L = gpd.read_parquet(f'{WORK}/lines.parquet'); y = np.array(PROFILE)[:, 0]
road = [g for g, t in zip(L.geometry.values, L.tags) if f'"name": "{ROAD}"' in t and '"highway"' in t and g.intersects(shapely.box(25600, y[0], 26250, y[-1]))]
q = np.concatenate([shapely.get_coordinates(shapely.segmentize(g, 15)) for g in road]); q = q[(q[:, 1] > y[0]) & (q[:, 1] < y[-1]) & (q[:, 0] < 26250)]
p = np.r_[np.array(POINTS), np.c_[q, np.interp(q[:, 1], *np.array(PROFILE).T)]]; w = np.r_[np.full(len(POINTS), 3.), np.full(len(q), 1.)]


def weights(x, y):
    """The three corners that make up the ground at a point, and how much of each; see Terrain."""
    u, v = (x - X0) / CELL, (y - Y0) / CELL; i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; e = a >= b
    return np.stack([j, np.where(e, j, j + 1), j + 1], 1) * GW + np.stack([i, np.where(e, i + 1, i), i + 1], 1), np.stack([1 - np.maximum(a, b), np.abs(a - b), np.minimum(a, b)], 1)


gx, gy = np.meshgrid(X0 + np.arange(GW) * CELL, Y0 + np.arange(GH) * CELL); d = shapely.distance(shapely.MultiPoint(p[:, :2]), shapely.points(gx, gy)); free = np.flatnonzero(d.ravel() < REACH)
at = np.full(h.size, -1); at[free] = np.arange(len(free)); n = len(free)
k, c = weights(p[:, 0], p[:, 1]); miss = p[:, 2] - (h.ravel()[k] * c).sum(1); r = np.repeat(np.arange(len(p)), 3)
A = [coo_matrix(((c * w[:, None]).ravel(), (r, at[k].ravel())), (len(p), n))]; b = [miss * w]
for o in ((0, 1), (1, 0)):                            # the change bends little, and dies away towards the edge
    j, i = np.divmod(free, GW); m = np.stack([(j + s * o[0]) * GW + i + s * o[1] for s in (-1, 0, 1)], 1); v = np.tile([1., -2., 1.], (n, 1)); ok = at[m] >= 0; r = np.repeat(np.arange(n), 3).reshape(n, 3)
    A.append(coo_matrix((v[ok] * .16, (r[ok], at[m][ok])), (n, n))); b.append(np.zeros(n))
A.append(coo_matrix((.05 + .5 * np.clip(d.ravel()[free] / REACH, 0, 1) ** 2, (np.arange(n), np.arange(n))), (n, n))); b.append(np.zeros(n))
out = h.ravel().copy(); out[free] += lsqr(vstack(A).tocsr(), np.concatenate(b), atol=1e-10, btol=1e-10)[0]; out = np.maximum(out, np.minimum(h.ravel(), 1.5)).reshape(h.shape)
got = (out.ravel()[k] * c).sum(1)
print(f'ridges: {len(p)} known heights, off by {np.abs(miss).mean():.1f} m before and {np.abs(got - p[:, 2]).mean():.1f} m now; ground moved by {(out - h).min():.0f} to {(out - h).max():.0f} m over {(np.abs(out - h) > .5).sum()} cells')
if '-v' in sys.argv:
    for a, g, m in zip(p[:len(POINTS)], got, miss): print(a, round(a[2] - m, 1), '->', round(g, 1))
    for y0 in range(28440, 29000, 40): m = np.abs(p[len(POINTS):, 1] - y0) < 20; print(y0, 'want', p[len(POINTS):][m, 2].mean().round(1), 'was', (p[len(POINTS):][m, 2] - miss[len(POINTS):][m]).mean().round(1), 'now', got[len(POINTS):][m].mean().round(1))
np.save(f'{WORK}/terrain.npy', out.astype('f4'))
