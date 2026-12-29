"""Makes the ground near roads as level as roads are built.

The satellite sees tree tops and roofs, not the ground. Where it reads higher than SLA's contours allow, that is what it saw. Near such places, and near a road, the
ground may climb only gently from the ground around it. Real hills stay: anywhere near a mapped contour of 20 m or a summit is left alone.
Then the bumps the satellite leaves everywhere are eased along every road on the ground, so that none is steeper than its kind is built, and junctions are nearly flat.
Run after terrain.py and osm_extract.py. It always starts from what terrain.py made, so it can be run again."""
import re
from collections import defaultdict

import geopandas as gpd
import numpy as np
import osmium
import rasterio
import shapely
from rasterio.features import rasterize
from scipy import ndimage as nd
from common import *

REACH, NEAR, HILL, SLOPE = 300., 150., 200., .01      # metres from a false reading, from a road and from real high ground, and the steepest climb

KIND = {'motorway': 3, 'trunk': 3, 'primary': 2, 'secondary': 2, 'tertiary': 2, 'unclassified': 1, 'residential': 1, 'living_street': 1}
MOST, MEET, WIDE, ROUND = {1: .10, 2: .05, 3: .04}, {1: .05, 2: .02}, 45., 60.      # steepest road of each kind and steepest junction of small and of larger roads, and how far either side that holds

p = np.load(f'{WORK}/terrain_parts.npz'); dsm, tin, land, g = p['dsm'], p['tin'], p['land'], p['g'].astype('f8'); res = CELL / 4; H, W = g.shape
far = lambda m: nd.distance_transform_edt(~m) * res
A = gpd.read_parquet(f'{WORK}/lines.parquet'); kind = A.tags.str.extract('"highway": "([a-z_]+?)(?:_link)?"')[0].map(KIND); A = A[kind.notna()]; kind = kind.dropna().values.astype(int)
flat = ~A.tags.str.contains('"(?:bridge|tunnel)": "(?!no)').values; tree = lambda g: far(rasterize(g, (H, W), transform=rasterio.Affine(res, 0, X0 - res / 2, 0, res, Y0 - res / 2), all_touched=True) > 0)
low = np.abs(tin - np.round(tin / 20) * 20) >= 1e-3
seen = nd.binary_opening((nd.median_filter(dsm, 3) > np.floor(tin / 20 + 1e-3) * 20 + 21) & (tin < 17) & low & land)
tops = np.zeros((H, W), bool)                         # hills that people have named are real, however low
for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE).with_filter(osmium.filter.TagFilter(('natural', 'peak'), ('natural', 'hill'))):
    x, y = to_svy.transform(o.lon, o.lat); j, i = int((y - Y0) / res), int((x - X0) / res)
    if 0 <= j < H and 0 <= i < W: tops[j, i] = True
named = np.clip((450 - far(tops)) / 200, 0, 1)
false = (far(seen) < REACH) & (tree(A.geometry.values) < NEAR) & land & (far((tin >= 20 - 1e-3) | (g > 21)) > HILL) & (named <= 0)
step, n = np.where(false, SLOPE, .5) * res, g.copy()
for _ in range(80):                                   # from every cell outwards, no higher than its neighbour and the climb between them
    m = n.copy()
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        for s in (1, -1): m = np.minimum(m, np.roll(n, (dy * s, dx * s), (0, 1)) + step * np.hypot(dx, dy))
    if np.abs(m - n).max() < .01: break
    n = m
cut = nd.gaussian_filter(np.where(false, np.maximum(g - np.maximum(n, 1.5), 0), 0), 2); cut[~land] = 0
print(f'false hills: ground lowered by more than 2 m on {100 * (cut > 2)[land].mean():.1f}% of the land, by {cut.max():.0f} m at most')

arms = defaultdict(list)
for q, k, nodes in zip(A.geometry.values[flat], kind[flat], A.nodes.values[flat]):
    at = re.findall(r'\d+', nodes); c = shapely.get_coordinates(q)
    if len(at) == len(c):
        for m, n in enumerate(at): arms[n] += [(k, *c[m])] * (1 if m in (0, len(at) - 1) else 2)
meet = {1: [], 2: []}
for v in arms.values():
    if len(v) > 2: meet[min(max(a[0] for a in v), 2)].append(shapely.Point(v[0][1:]))
most = np.full((H, W), 3.)
seen = np.load(f'{WORK}/terrain_seen.npy') - cut[::4, ::4]; j, i = np.mgrid[0:H, 0:W] / 4; f = nd.map_coordinates(seen.astype('f8'), [j, i], order=1)
hill = np.clip((nd.zoom(nd.maximum_filter(f[::4, ::4], 11) - nd.minimum_filter(f[::4, ::4], 11), 4, order=1, grid_mode=True, mode='nearest')[:H, :W] - 25) / 25, 0, 1); hill = np.maximum(hill, named)      # roads up a real hill are steep, and their junctions may lean a little
for near, v, wide, up in [(A.geometry.values[flat & (kind == k)], v, WIDE, 3.) for k, v in MOST.items()] + [(meet[k], v, ROUND, .08) for k, v in MEET.items()]:
    m = tree(near) < wide; most[m] = np.minimum(most[m], (v + (up - v) * hill)[m])
under, over = f.copy(), f.copy()                      # the highest ground below it, and the lowest above it, that are nowhere too steep: midway between them is not either
for _ in range(200):
    a, b = under.copy(), over.copy()
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
        c = most * res * np.hypot(dx, dy)
        for s in (1, -1): a = np.minimum(a, np.roll(under, (dy * s, dx * s), (0, 1)) + c); b = np.maximum(b, np.roll(over, (dy * s, dx * s), (0, 1)) - c)
    e = max(np.abs(a - under).max(), np.abs(b - over).max()); under, over = a, b
    if e < .02: break
out = np.where(land, np.maximum((under + over) / 2, np.minimum(f, 1.5)), f)
for k, length, wide in ((2, 45., 30.), (3, 90., 60.)):     # and the bumps the grid leaves: each point of a large road takes the mean height along the road about it
    on = rasterize(A.geometry.values[flat & (kind == k)], (H, W), transform=rasterio.Affine(res, 0, X0 - res / 2, 0, res, Y0 - res / 2)).astype('f8'); blur = lambda v: nd.gaussian_filter(v, length / res, truncate=3)
    d = far(on > 0); w = np.clip((wide + 70 - d) / 70, 0, 1); w = w * w * (3 - 2 * w) * land * (1 if k == 3 else 1 - hill); n = blur(on); out += w * np.where(n > 1e-6, blur(on * out) / np.maximum(n, 1e-6) - out, 0)
np.save(f'{WORK}/terrain.npy', out[::4, ::4].astype('f4'))
np.save(f'{WORK}/terrain_level.npy', out[::4, ::4].astype('f4'))      # ridges.py starts from this one
print(f'slopes along roads: ground moved by more than 1 m on {100 * (np.abs(out - f) > 1)[land].mean():.1f}% of the land, by {(out - f).min():.0f} to {(out - f).max():.0f} m, {sum(map(len, meet.values()))} junctions')
