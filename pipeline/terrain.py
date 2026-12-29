"""Ground elevation: satellite DEM, opened to remove roofs and canopy, held inside SLA's 20 m contour bands."""
import geopandas as gpd
import numpy as np
import osmium
import rasterio
import shapely
from rasterio.features import rasterize
from rasterio.merge import merge
from scipy import ndimage as nd
from scipy.interpolate import LinearNDInterpolator
from common import *

S = 4  # work at CELL / S
res = CELL / S
W, H = (GW - 1) * S + 1, (GH - 1) * S + 1
xs, ys = X0 + np.arange(W) * res, Y0 + np.arange(H) * res
XX, YY = np.meshgrid(xs, ys)

dem, tf = merge([f'{RAW}/dem.tif', f'{RAW}/dem104.tif'])
lon, lat = to_wgs.transform(XX, YY)
col, row = ~tf * (lon, lat)
dsm = nd.map_coordinates(dem[0], [row - .5, col - .5], order=1)

lines = gpd.read_file(f'{RAW}/sla_lines.geojson')
con = lines[lines.FOLDERPATH == 'Layers/Contour_250K'].drop_duplicates('geometry').to_crs(CRS)
con['z'] = con.NAME.astype(float)
poly = gpd.read_file(f'{RAW}/sla_polygons.geojson').to_crs(CRS)
coast = poly[(poly.FOLDERPATH == 'Layers/Coastal_Outlines')].copy()
coast['geometry'] = shapely.make_valid(shapely.force_2d(coast.geometry.values))
affine = rasterio.Affine(res, 0, X0 - res / 2, 0, res, Y0 - res / 2)
land = rasterize(coast.geometry, (H, W), transform=affine).astype(bool)

pts, zs = [], []
for g, z in zip(con.geometry, con.z):
    p = shapely.get_coordinates(shapely.segmentize(shapely.force_2d(g), 40))[::2]
    pts.append(p); zs.append(np.full(len(p), z))
sea = ~land
sy, sx = np.nonzero(sea[::16, ::16])
pts.append(np.c_[xs[sx * 16], ys[sy * 16]]); zs.append(np.zeros(len(sx)))
pts, idx = np.unique(np.round(np.concatenate(pts)), axis=0, return_index=True)
zs = np.concatenate(zs)[idx]
tin = LinearNDInterpolator(pts, zs)(XX, YY)
tin = np.nan_to_num(tin)

opened = nd.grey_opening(nd.median_filter(dsm, 3), size=(9, 9))
opened = nd.gaussian_filter(opened, 3)
eps = 1e-3
lo = np.floor(tin / 20 + eps) * 20
hi = lo + 20
# Between loops of one contour value c the TIN is flat at c. That is either a hilltop or a
# valley floor, so only [c - 20, c + 20] is known and the DEM decides which.
flat = np.abs(tin - np.round(tin / 20) * 20) < eps
lo = np.where(flat, np.maximum(lo - 20, 0), lo)
g = np.where(tin < 0, tin, np.clip(opened, lo, hi))
top = nd.gaussian_filter(dsm, 1.5) - 6
g = np.where(flat & (tin >= 20) & (opened > tin), np.clip(top, tin, hi), g)
g = nd.gaussian_filter(g, 2)
# spot heights
peaks = []
for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE).with_filter(osmium.filter.TagFilter(('natural', 'peak'))):
    try: peaks.append((*to_svy.transform(o.lon, o.lat), float(o.tags['ele']), o.tags.get('name', '')))
    except (KeyError, ValueError): pass
g = np.where(land, np.maximum(g, 1.5), 0)
# keep a shore cell from dipping under its own coastline
dist = nd.distance_transform_edt(~land)
g = np.where(~land & (dist < 2 * S), 1.5, g)

# Anchor summits to spot heights, only where the raw DEM corroborates the figure.
used = 0
for x, y, e, n in peaks:
    i, j = int((x - X0) / res), int((y - Y0) / res)
    if not (12 < i < W - 12 and 12 < j < H - 12): continue
    raw = dsm[j-6:j+7, i-6:i+7].max()
    short = e - g[j-4:j+5, i-4:i+5].max()
    if 0 < short < 40 and -6 < raw - e < 30:
        used += 1
        w = np.exp(-((XX[j-12:j+13, i-12:i+13] - x) ** 2 + (YY[j-12:j+13, i-12:i+13] - y) ** 2) / (2 * 70 ** 2))
        g[j-12:j+13, i-12:i+13] += short * w
print('anchored', used, 'summits')

# Puaka Hill carries no spot height in OSM, and the 30 m radar grid blurs its narrow crest away. Published height: 74 m.
KNOWN = {'Puaka Hill': 74.}
for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE).with_filter(osmium.filter.TagFilter(('natural', 'peak'))):
    e = KNOWN.get(o.tags.get('name', ''))
    if e is None: continue
    x, y = to_svy.transform(o.lon, o.lat); r2 = (XX - x) ** 2 + (YY - y) ** 2
    g += np.maximum(e - g[int((y - Y0) / res), int((x - X0) / res)], 0) * np.exp(-r2 / (2 * 85 ** 2))
    k = np.unravel_index(np.argmin(np.where((np.arange(H)[:, None] % S == 0) & (np.arange(W) % S == 0), r2, np.inf)), g.shape); g[k] = e   # the crest must survive resampling

# Lakes, quarries and ponds are level: hold each at the lowest ground on its shore.
lake = poly[(poly.FOLDERPATH == 'Layers/Hydrographic') & ~poly.NAME.fillna('').str.contains('SUNGEI|RIVER|CANAL|SEA')]
lake = lake[lake.area > 8000]; ids = rasterize(zip(shapely.force_2d(lake.geometry.values), range(1, len(lake) + 1)), (H, W), transform=affine, all_touched=True, dtype='int32')
for i in range(1, len(lake) + 1):
    m = ids == i
    if m.any(): g[m] = np.percentile(g[m], 10)
print('levelled', len(lake), 'lakes')
err = []
for x, y, e, n in peaks:
    i, j = int((x - X0) / res), int((y - Y0) / res)
    if 5 < i < W - 5 and 5 < j < H - 5:
        err.append((e - g[j-4:j+5, i-4:i+5].max(), e, n))
E_ = np.array([a[0] for a in err])
print('peaks', len(err), 'bias', E_.mean().round(1), 'median abs err', np.median(abs(E_)).round(1), 'm')
print(sorted(err, key=lambda a: -abs(a[0]))[:8])
print('land max', g[land].max(), 'median', np.median(g[land]))
np.save(f'{WORK}/terrain_seen.npy', g[::S, ::S].astype('f4'))      # level.py makes terrain.npy from this
np.savez(f'{WORK}/terrain_parts.npz', dsm=dsm.astype('f4'), tin=tin.astype('f4'), land=land, g=g.astype('f4'))
coast[['NAME', 'geometry']].to_file(f'{WORK}/coast.gpkg')
