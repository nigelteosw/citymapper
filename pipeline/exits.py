"""Where each station entrance is drawn. LTA gives a point for every exit; where a shelter or stairwell there would stand in the lanes of a
road as the map draws it, it is moved to the nearest clear ground. Run by itself, lists any entrance in the built map that is still on a road."""
import glob
import json
import math
import os
import struct
import sys
import gzip

import geopandas as gpd
import numpy as np
import osmium
import pyproj
import shapely
from common import CRS, OUT, RAW, WORK, Terrain
from roads import passages

RADIUS, REACH = 3.9, 80.                 # what a shelter and its post cover about their point, and how far one may be moved
# Where a station's stairs can be walked, the whole stairwell must be clear: read from the station facts, the platforms' bearing and which way
# each exit's stairs go up along it.
STAIRS = {(f'{name.upper()} MRT STATION', c): (math.radians(f['frame']['bearing']), e['climb'])
          for path in glob.glob(os.path.join(os.path.dirname(__file__), '..', 'src', 'rail', 'station', 'facts', '*.json'))
          for name, f in json.load(open(path))['stations'].items() if f.get('ready') and 'frame' in f for c, e in f.get('exits', {}).items() if e.get('climb')}


def footprint(x, y, g, stairs=None, spare=0.):
    """The ground an entrance takes up, with room to spare."""
    if not stairs: return shapely.Point(x, y).buffer(RADIUS + spare, quad_segs=4)
    a, out = stairs; u = np.array([math.cos(a), math.sin(a)]) * out; v = np.array([-u[1], u[0]]) * (2.4 + spare)
    head, foot = np.array([x, y]) + u * 7., np.array([x, y]) - u * (g + 2.5) * 1.75
    return shapely.Polygon([head - v, head + v, foot + v, foot - v])


def mapped():
    """Entrances as OpenStreetMap has them: (x, y, ref). They are traced from imagery and on the whole lie closer to the real doorways than
    LTA's points, which are commonly 10 to 20 m out."""
    to = pyproj.Transformer.from_crs('EPSG:4326', CRS, always_xy=True)
    return [(*to.transform(o.location.lon, o.location.lat), o.tags.get('ref', '').strip().upper()) for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE)
            if o.tags.get('railway') in ('subway_entrance', 'train_station_entrance')]


class Ground:
    def __init__(self):
        self.T = Terrain(); R = passages.roads(minor=True); self.R = [r for r in R if not r[3]]
        self.lanes = shapely.buffer([r[0] for r in self.R], [r[1] for r in self.R], cap_style='flat'); self.z = np.array([float(np.median(r[2][:, 2])) for r in self.R]); self.tree = shapely.STRtree(self.lanes)
        B = gpd.read_parquet(f'{WORK}/buildings.parquet', columns=['geometry', 'base', 'kind', 'keep']); self.B = B[B.keep & (B.base <= 0) & (B.kind != 'roof')].geometry.values; self.walls = shapely.STRtree(self.B)

    def built(self, shape):
        """Whether any building stands in a shape."""
        return len(self.walls.query(shape, predicate='intersects')) > 0

    def roads(self, shape, g):
        """The lanes at street level that a shape on ground of height g lies in."""
        return [k for k in self.tree.query(shape, predicate='intersects') if abs(self.z[k] - g) < 3 and shapely.intersection(self.lanes[k], shape).area > .3]


def placed():
    """The LTA exits as a table (which exits there are, and their letters), each where OpenStreetMap maps it if it does, and clear of the roads."""
    ex = gpd.read_file(f'{RAW}/mrt_exits.geojson').to_crs(CRS); G = Ground(); E = mapped(); at = shapely.STRtree([shapely.Point(e[0], e[1]) for e in E]); used = set(); best = []
    for code, point in zip(ex.EXIT_CODE, ex.geometry.values):                      # the nearest mapped entrance with the same letter
        code = str(code).replace('Exit ', '').strip().upper(); near = sorted((point.distance(at.geometries[k]), int(k)) for k in at.query(point, predicate='dwithin', distance=60) if E[k][2] == code and int(k) not in used)
        if near: used.add(near[0][1])
        best.append(at.geometries[near[0][1]] if near else point)
    surveyed = ex.geometry.values.copy(); ex['geometry'] = best
    step = np.arange(-REACH, REACH + 1, 1.); off = np.stack(np.meshgrid(step, step), -1).reshape(-1, 2); off = off[np.argsort(np.hypot(*off.T))]; off = off[np.hypot(*off.T) <= REACH]
    out, stuck = [], []
    for name, code, point in zip(ex.STATION_NA, ex.EXIT_CODE, ex.geometry.values):
        x, y = point.x, point.y; g = float(G.T(x, y)); stairs = STAIRS.get((name.upper(), str(code).replace('Exit ', '').strip()))
        within = len(G.walls.query(point, predicate='within')) > 0                              # an exit inside a building is not drawn outside it
        if within and not stairs or not G.roads(footprint(x, y, g, stairs), g) and not (stairs and G.built(footprint(x, y, g, stairs))): out.append(point); continue
        for dx, dy in off:
            p = (x + dx, y + dy); h = float(G.T(*p))
            if len(G.walls.query(shapely.Point(p).buffer(1.5), predicate='intersects')): continue
            if stairs and G.built(footprint(*p, h, stairs, .5)): continue
            if not G.roads(footprint(*p, h, stairs, .5), h): out.append(shapely.Point(p)); break
        else: out.append(point); stuck.append((name, code))
    for s in stuck: print('no clear ground near', *s)
    ex['moved'] = [a.distance(b) for a, b in zip(surveyed, out)]; ex['geometry'] = out
    return ex


def check():
    """Entrances of the built map that stand in a road."""
    raw = open(f'{OUT}/rail.bin', 'rb').read(); raw = gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
    d = json.JSONDecoder().raw_decode(raw[raw.index(b'{'):].decode('utf8', 'ignore'))[0]; G = Ground(); bad = []; n = 0
    for s in d['stations']:
        for code, x, y, z, *indoors in s['exits']:
            stairs = STAIRS.get((f"{s['name']} MRT STATION".upper(), code))
            if indoors and not stairs: continue
            n += 1
            if G.roads(footprint(x, y, float(G.T(x, y)), stairs), float(G.T(x, y))): bad.append((s['name'], code, x, y))
    for b in bad: print('on a road:', *b)
    print(n, 'entrances checked,', len(bad), 'on a road')
    return bad


if __name__ == '__main__':
    sys.exit(1 if check() else 0)
