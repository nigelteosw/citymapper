"""Lights after dark where LTA records no lamps: Sentosa, the ports, Jurong Island, the airfields, camps, campuses and private estates, whose roads LTA does not run.
Writes nightlights.bin, laid out like lamps.bin, and its checksum into the manifest. Runs after traffic.py, in half a minute, and leaves LTA's own lamps alone.

Roads are OpenStreetMap's and the lights along them are guessed: one about every 35 m, on the nearest spot beside the road that is drawn. Open yards and aprons
get masts on a grid. Woods, reserves, reservoirs and tracks stay dark, as do roads mapped as unlit."""
import gzip
import json
import math
import os
import pickle
import zlib
import geopandas as gpd
import numpy as np
import shapely
from common import *

STEP, YARD, LIT = 35., 95., 42.          # metres between lights along a road, between masts in a yard, and within which a lamp counts as lighting a spot
SIZE = {'service': 0, 'pedestrian': 0, 'residential': 1, 'unclassified': 1, 'living_street': 1, 'tertiary': 2, 'secondary': 2, 'primary': 2, 'trunk': 3, 'motorway': 3}


def surveyed():
    """Where lamps.bin has lamps: undoes `cols` in traffic.py."""
    raw = gzip.open(f'{OUT}/lamps.bin').read(); n = int(np.frombuffer(raw, '<u4', 2)[1]); b = np.frombuffer(raw, 'u1', offset=8).reshape(3, -1).astype('u4'); z = b[0] | b[1] << 8 | b[2] << 16
    v = (z >> 1).astype('i8') ^ -(z & 1).astype('i8'); return np.c_[v[:n].cumsum(), v[n:2 * n].cumsum()] / 8


def thin(p, d):
    """Keep points no nearer than d to one kept before."""
    keep = np.ones(len(p), bool); a, b = shapely.STRtree(shapely.points(p)).query(shapely.points(p), predicate='dwithin', distance=d); m = b > a; a, b = a[m], b[m]; o = np.lexsort((b, a))
    for i, j in zip(a[o], b[o]):
        if keep[i]: keep[j] = False
    return keep


def near(tree, p, d): out = np.zeros(len(p), bool); out[tree.query(shapely.points(p), predicate='dwithin', distance=d)[0]] = True; return out


L = gpd.read_parquet(f'{WORK}/lines.parquet'); A = gpd.read_parquet(f'{WORK}/areas.parquet'); G = pickle.load(open(f'{WORK}/ground.pkl', 'rb')); P = G['polys']; T = Terrain(); lta = shapely.STRtree(shapely.points(surveyed()))
tags = [json.loads(t) for t in L.tags]; kind = [SIZE.get(str(t.get('highway')).removesuffix('_link'), -1) if t.get('service') != 'parking_aisle' and t.get('lit') != 'no' and not any(t.get(k, 'no') != 'no' for k in ('tunnel', 'bridge', 'covered', 'indoor')) else -1 for t in tags]
kind = np.array(kind); lines = shapely.force_2d(L.geometry.values[kind >= 0]); kind = kind[kind >= 0]; area = [json.loads(t) for t in A.tags]
pick = lambda f: A.geometry.values[[bool(f(t)) for t in area]]
road = shapely.STRtree(shapely.make_valid(np.concatenate([P[k] for k in ('service', 'minor', 'major', 'express')]))); house = shapely.STRtree(gpd.read_parquet(f'{WORK}/footprints.parquet').geometry.values)
dark = shapely.STRtree(np.concatenate([P[k] for k in ('forest', 'water', 'tidal', 'wetland', 'abroad')] + [pick(lambda t: t.get('leisure') == 'nature_reserve' or t.get('landuse') == 'cemetery')])); land = shapely.STRtree(np.array(P['land']))

# along the roads
n = np.maximum(np.round(shapely.length(lines) / STEP).astype(int), 0); short = (n == 0) & (shapely.length(lines) > 12); n[short] = 1; i = np.repeat(np.arange(len(lines)), n); k = np.arange(len(i)) - np.repeat(np.cumsum(n) - n, n)
s = (k + .5) / n[i]; c = shapely.get_coordinates(shapely.line_interpolate_point(lines[i], s, normalized=True)); e = shapely.get_coordinates(shapely.line_interpolate_point(lines[i], np.minimum(s + .02, 1), normalized=True)) - shapely.get_coordinates(shapely.line_interpolate_point(lines[i], np.maximum(s - .02, 0), normalized=True))
free = ~near(lta, c, LIT) & ~near(dark, c, 0) & near(land, c, 0); c, e, size = c[free], e[free], kind[i][free]; k = thin(c, STEP * .7); c, e, size = c[k], e[k], size[k]; e /= np.maximum(np.hypot(*e.T), 1e-6)[:, None]
at = np.full_like(c, np.nan); turn = np.zeros(len(c)); side = np.where(np.arange(len(c)) % 2, 1., -1.)
for off in (2.6, 3.6, 4.8, 6.2, 8., 10., 13.):
    for sg in (1, -1):
        m = np.nonzero(np.isnan(at[:, 0]))[0]; o = np.c_[-e[m, 1], e[m, 0]] * (side[m] * sg)[:, None]; q = c[m] + o * off; ok = ~near(road, q, .8) & ~near(house, q, .6); at[m[ok]] = q[ok]; turn[m[ok]] = np.arctan2(-o[ok, 1], -o[ok, 0])
ok = ~np.isnan(at[:, 0]); at, turn, size = at[ok], turn[ok], size[ok]; along = len(at)

# yards and aprons
yard = shapely.make_valid(np.concatenate([pick(lambda t: t.get('aeroway') == 'apron' or t.get('landuse') in ('port', 'harbour', 'industrial', 'depot', 'railway') or t.get('industrial') in ('port', 'container_terminal', 'shipyard'))])); yard = yard[shapely.area(yard) > 8000]
grid = []
for g in yard: x0, y0, x1, y1 = np.round(np.array(g.bounds) / YARD) * YARD; x, y = np.meshgrid(np.arange(x0, x1 + 1, YARD), np.arange(y0, y1 + 1, YARD)); q = np.c_[x.ravel(), y.ravel()]; grid.append(q[shapely.contains_xy(g, q[:, 0], q[:, 1])])
q = np.unique(np.concatenate(grid), axis=0); have = shapely.STRtree(shapely.points(at)); q = q[~near(lta, q, 60) & ~near(have, q, 45) & ~near(road, q, 1) & ~near(house, q, 1) & ~near(dark, q, 0) & near(land, q, 0)]
at = np.r_[at, q]; turn = np.r_[turn, np.arange(len(q)) * 2.4]; size = np.r_[size, np.full(len(q), 3)]

o = np.lexsort((at[:, 0] // 250, at[:, 1] // 250)); at, turn, size = at[o], turn[o], size[o]; r = lambda v: np.round(v).astype('i8')
v = np.concatenate([np.diff(p, prepend=0) for p in (r(at[:, 0] * 8), r(at[:, 1] * 8), r((T(at[:, 0], at[:, 1]) + 60) * 20), r(turn / math.pi * 128) & 255, size.astype('i8'))]).astype('<i4').view('<u4'); z = (v << np.uint32(1)) ^ np.where(v >> np.uint32(31), np.uint32(0xffffffff), np.uint32(0)); assert z.max() < 1 << 24
raw = np.array([0x31504d4c, len(at)], '<u4').tobytes() + b''.join(((z >> np.uint32(b)) & np.uint32(255)).astype('u1').tobytes() for b in (0, 8, 16)); data = gzip.compress(raw, 9, mtime=0)
for name, body in (('nightlights.bin', data), ('manifest.json', None)):
    if body is None: m = json.load(open(f'{OUT}/{name}')); m['nightlights'] = f'{zlib.crc32(raw):08x}'; body = json.dumps(m, separators=(',', ':')).encode()
    open(f'{OUT}/{name}.next', 'wb').write(body); os.replace(f'{OUT}/{name}.next', f'{OUT}/{name}')
box = {'Sentosa': (24500, 25000, 28500, 27200), 'Pasir Panjang and Keppel ports': (18000, 26500, 30000, 30500), 'Jurong Island': (8000, 24500, 17500, 31500), 'Changi Airport': (42500, 34500, 48500, 41500)}
print('lights along roads', along, 'in yards', len(at) - along, len(data) // 1000, 'kB', {k: int(((at > b[:2]) & (at < b[2:])).all(1).sum()) for k, b in box.items()})
