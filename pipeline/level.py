"""Takes the false hills out of the ground near roads.

The satellite sees tree tops and roofs, not the ground. Where it reads higher than SLA's contours allow, that is what it saw. Near such places, and near a road, the
ground may climb only gently from the ground around it. Real hills stay: anywhere near a mapped contour of 20 m or a summit is left alone.
Run after terrain.py and osm_extract.py. It always starts from what terrain.py made, so it can be run again."""
import geopandas as gpd
import numpy as np
import rasterio
from rasterio.features import rasterize
from scipy import ndimage as nd
from common import *

REACH, NEAR, HILL, SLOPE = 300., 150., 200., .01      # metres from a false reading, from a road and from real high ground, and the steepest climb

p = np.load(f'{WORK}/terrain_parts.npz'); dsm, tin, land, g = p['dsm'], p['tin'], p['land'], p['g'].astype('f8'); res = CELL / 4; H, W = g.shape
far = lambda m: nd.distance_transform_edt(~m) * res
A = gpd.read_parquet(f'{WORK}/lines.parquet'); A = A[A.tags.str.contains('"highway": "(?:motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street)')]
road = rasterize(A.geometry.values, (H, W), transform=rasterio.Affine(res, 0, X0 - res / 2, 0, res, Y0 - res / 2), all_touched=True) > 0
low = np.abs(tin - np.round(tin / 20) * 20) >= 1e-3
seen = nd.binary_opening((nd.median_filter(dsm, 3) > np.floor(tin / 20 + 1e-3) * 20 + 21) & (tin < 17) & low & land)
false = (far(seen) < REACH) & (far(road) < NEAR) & land & (far((tin >= 20 - 1e-3) | (g > 21)) > HILL)
step, n = np.where(false, SLOPE, .5) * res, g.copy()
for _ in range(80):                                   # from every cell outwards, no higher than its neighbour and the climb between them
    m = n.copy()
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        for s in (1, -1): m = np.minimum(m, np.roll(n, (dy * s, dx * s), (0, 1)) + step * np.hypot(dx, dy))
    if np.abs(m - n).max() < .01: break
    n = m
cut = nd.gaussian_filter(np.where(false, np.maximum(g - np.maximum(n, 1.5), 0), 0), 2); cut[~land] = 0
np.save(f'{WORK}/terrain.npy', (np.load(f'{WORK}/terrain_seen.npy') - cut[::4, ::4]).astype('f4'))
print(f'false hills: ground lowered by more than 2 m on {100 * (cut > 2)[land].mean():.1f}% of the land, by {cut.max():.0f} m at most')
