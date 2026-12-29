"""Merge HDB survey footprints with OSM, join official storey counts, sample measured heights."""
import glob
import json
import re
from collections import Counter, defaultdict
import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
import shapely
from rasterio.enums import Resampling
from rasterio.features import rasterize
from common import *
from below import buried, doubtful, stands

AB = {'AVENUE': 'AVE', 'STREET': 'ST', 'ROAD': 'RD', 'DRIVE': 'DR', 'CRESCENT': 'CRES', 'CLOSE': 'CL', 'PLACE': 'PL', 'TERRACE': 'TER', 'LANE': 'LANE',
      'NORTH': 'NTH', 'SOUTH': 'STH', 'CENTRAL': 'CTRL', 'BUKIT': 'BT', 'JALAN': 'JLN', 'LORONG': 'LOR', 'UPPER': 'UPP', 'GARDENS': 'GDNS', 'PARK': 'PK',
      'HEIGHTS': 'HTS', 'KAMPONG': 'KG', 'TANJONG': 'TG', 'COMMONWEALTH': "C'WEALTH", 'SAINT': 'ST.', 'CENTRE': 'CTR', 'MARKET': 'MKT'}
norm = lambda s: ' '.join(AB.get(w, w) for w in re.sub(r'[’]', "'", s.upper()).replace('.', '').split()).replace("'", '')

sub = gpd.read_file(f'{RAW}/subzones.geojson').to_crs(CRS)
mask = shapely.buffer(shapely.union_all(shapely.make_valid(sub.geometry.values)), 60); shapely.prepare(mask)
A = gpd.read_parquet(f'{WORK}/areas.parquet')
A['t'] = [json.loads(s) for s in A.tags]
isb = np.array([t.get('building', 'no') not in ('no', 'demolished', 'razed') for t in A.t])
isp = np.array([t.get('building:part', 'no') != 'no' for t in A.t])
under = np.array([buried(t) for t in A.t]); doubt = np.array([doubtful(t) for t in A.t])      # doubtful ones are settled at the end, by what the height raster sees
tank = np.array([t.get('man_made') in ('storage_tank', 'gasometer', 'silo', 'chimney', 'water_tower', 'tower', 'lighthouse') for t in A.t])
insg = shapely.intersects(mask, shapely.centroid(A.geometry.values))
B = A[(isb | tank) & ~isp & (~under | doubt) & insg].copy(); B['doubt'] = doubt[B.index]
P = A[isp & ~under & insg].copy()
print('OSM buildings', len(B), 'parts', len(P))

hdb = gpd.read_file(f'{RAW}/hdb_buildings.geojson').to_crs(CRS)
hdb['geometry'] = shapely.make_valid(shapely.force_2d(hdb.geometry.values))
prop = pd.read_csv(f'{RAW}/hdb_property.csv')
prop['s'] = prop.street.map(norm); prop['blk'] = prop.blk_no.astype(str).str.upper()
P_ = {(b, s): r for b, s, r in zip(prop.blk, prop.s, prop.to_dict('records'))}
blks = defaultdict(set)
for b, s in P_: blks[s].add(b)

# street code -> street name: majority vote of OSM addresses lying on the same blocks
tree = shapely.STRtree(B.geometry.values)
hi, bi = tree.query(shapely.point_on_surface(hdb.geometry.values), predicate='within')
votes = defaultdict(Counter)
for h, b in zip(hi, bi):
    s = B.t.iloc[b].get('addr:street')
    if s: votes[hdb.ST_COD.iloc[h]][norm(s)] += 1
name = {}
for code, g in hdb.groupby('ST_COD'):
    have = set(g.BLK_NO.astype(str).str.upper())
    c = {s: 1.0 * n / sum(votes[code].values()) for s, n in votes[code].items() if s in blks}
    score = lambda s: len(have & blks[s]) / len(have) + 2 * c.get(s, 0)
    cand = list(c) or [s for s in blks if len(have & blks[s]) >= max(3, .8 * len(have))]
    if cand: name[code] = max(cand, key=score)
rec = [P_.get((str(b).upper(), name.get(c))) for b, c in zip(hdb.BLK_NO, hdb.ST_COD)]
hdb['levels'] = [r['max_floor_lvl'] if r else np.nan for r in rec]
hdb['year'] = [r['year_completed'] if r else 0 for r in rec]
hdb['carpark'] = [bool(r) and r['multistorey_carpark'] == 'Y' and r['residential'] == 'N' for r in rec]
hdb['resi'] = [bool(r) and r['residential'] == 'Y' for r in rec]
hdb['street'] = [r['street'].title() if r else '' for r in rec]
print(f'HDB {len(hdb)} footprints, storeys joined {hdb.levels.notna().mean():.1%}; property rows used {len(set((str(b).upper(), name.get(c)) for b, c in zip(hdb.BLK_NO, hdb.ST_COD)) & set(P_)) / len(P_):.1%}')

# HDB survey outline replaces the OSM one, unless OSM models the building in parts
hg = hdb.geometry.values
ht = shapely.STRtree(hg)
oi, hj = ht.query(B.geometry.values, predicate='intersects')
ia = shapely.area(shapely.intersection(B.geometry.values[oi], hg[hj]))
cover = np.bincount(oi, ia, len(B)) / np.maximum(B.area.values, 1)
hc = np.bincount(hj, ia, len(hdb)) / np.maximum(hdb.area.values, 1)
drop = cover > .5
# keep names and colours from the OSM twin
twin = {}
for o, h, w in sorted(zip(oi, hj, ia), key=lambda r: r[2]):
    if not B.doubt.iloc[o]: twin[h] = B.t.iloc[o]
hdb['t'] = [twin.get(i, {}) for i in range(len(hdb))]
print('OSM outlines replaced by HDB survey', drop.sum(), '| HDB blocks absent from OSM', (hc < .3).sum())
con = gpd.read_file(f'{RAW}/hdb_construction.geojson').to_crs(CRS)
con['geometry'] = shapely.make_valid(shapely.force_2d(con.geometry.values))

cols = ['geometry', 'src', 't', 'levels', 'year', 'blk', 'street', 'postal', 'carpark', 'resi', 'osm', 'doubt']
hdb = hdb.assign(src='hdb', blk=hdb.BLK_NO.astype(str), postal=hdb.POSTAL_COD.astype(str), osm='', doubt=False)[cols]
osm = B[~drop].assign(src='osm', levels=np.nan, year=0, blk='', street='', postal='', carpark=False, resi=False)[cols]
known = shapely.STRtree(np.concatenate([hdb.geometry.values, osm.geometry.values[~osm.doubt.values]]))
c_i, _ = known.query(shapely.centroid(con.geometry.values), predicate='within')
con = con[~np.isin(np.arange(len(con)), c_i)]
con = con.assign(src='hdbuc', t=[{} for _ in range(len(con))], levels=np.nan, year=0, blk=con.BLK_NO.astype(str), street='', postal=con.POSTAL_COD.astype(str), carpark=False, resi=False, osm='', doubt=False)[cols]
P = P.assign(src='part', levels=np.nan, year=0, blk='', street='', postal='', carpark=False, resi=False, doubt=False)[cols]
# gap filling: machine-detected outlines that touch nothing we have, off roads and work sites
import duckdb
ov = duckdb.sql(f"select id, dataset, confidence, wkb from '{RAW}/overture.parquet' where dataset <> 'OpenStreetMap'").df()
ov = gpd.GeoDataFrame(ov, geometry=shapely.from_wkb([bytes(w) for w in ov.wkb]), crs=4326).to_crs(CRS)
ov['geometry'] = shapely.make_valid(ov.geometry.values)
site = np.array([t.get('landuse') in ('construction', 'brownfield') or t.get('natural') == 'water' for t in A.t])
road = gpd.read_parquet(f'{WORK}/lines.parquet'); rt = [json.loads(t) for t in road.tags]
road = road.geometry.values[[t.get('highway') in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'motorway_link', 'trunk_link') and t.get('tunnel') is None for t in rt]]
have = np.concatenate([hdb.geometry.values, osm.geometry.values[~osm.doubt.values], con.geometry.values, P.geometry.values, A.geometry.values[site], road])
ov = ov[shapely.intersects(mask, shapely.centroid(ov.geometry.values)) & (ov.area > 45) & ~(ov.confidence < .7)]
hit, _ = shapely.STRtree(have).query(ov.geometry.values, predicate='intersects')
ov = ov[~np.isin(np.arange(len(ov)), hit)]
ov = ov.assign(src='ml', t=[{} for _ in range(len(ov))], levels=np.nan, year=0, blk='', street='', postal='', carpark=False, resi=False, osm='auto:' + ov.dataset, doubt=False)[cols]
allb = gpd.GeoDataFrame(pd.concat([hdb, osm, con, P, ov], ignore_index=True), crs=CRS)

# measured heights: 2 m resample of the 2.5D raster, per-footprint percentiles
allb['mh'] = np.nan; allb['mp'] = 0.0
ug = allb.geometry.to_crs(32648).values
inner = shapely.buffer(ug, -1.5); inner = np.where(shapely.is_empty(inner), ug, inner)
ids, hs, ps = [], [], []
for f in sorted(glob.glob(f'{RAW}/heights/*.tif')):
    with rasterio.open(f) as r:
        q = np.nonzero(shapely.intersects(shapely.box(*r.bounds), inner))[0]
        q = q[np.argsort(np.where(allb.doubt.values[q], 1, np.where(allb.src.values[q] == 'ml', 0, 2)), kind='stable')]      # where outlines overlap, a doubtful one takes no pixels from the rest
        if not len(q): continue
        n = r.width // 4
        hb, pr = r.read([2, 3], out_shape=(2, n, n), resampling=Resampling.nearest)
        tf = r.transform * rasterio.Affine.scale(4)
        lab = rasterize(((inner[i], i + 1) for i in q), (n, n), transform=tf, dtype='int32')
    k = (lab > 0) & (hb >= 0)
    ids.append(lab[k] - 1); hs.append(hb[k]); ps.append(pr[k])
    print(f[-15:], len(q), flush=True)
d = pd.DataFrame({'i': np.concatenate(ids), 'h': np.concatenate(hs), 'p': np.concatenate(ps)})
q = d.groupby('i').agg(mh=('h', lambda v: np.percentile(v, 75)), mp=('p', 'median'))
allb.loc[q.index, 'mh'] = q.mh; allb.loc[q.index, 'mp'] = q.mp
ok = (allb.src != 'ml') | ((allb.mp > .6) & (allb.mh > 2.5))
print('machine-detected buildings added', ((allb.src == 'ml') & ok).sum(), 'of', (allb.src == 'ml').sum())
# mapped below street level: kept where a building is seen to stand there and no other is mapped on the spot
D = np.nonzero(allb.doubt.values)[0]; G = allb.geometry.values; up = np.nonzero(~allb.doubt.values & (allb.src != 'ml').values)[0]; tree = shapely.STRtree(G[up])
for i in D:
    over = shapely.union_all(G[up[tree.query(G[i], predicate='intersects')]])
    ok[i] = stands(allb.t[i], allb.mh[i], allb.mp[i], shapely.area(shapely.intersection(G[i], over)) / G[i].area)
kept = D[ok[D].values]; ml = np.nonzero((allb.src == 'ml').values)[0]
ok[ml[np.unique(shapely.STRtree(G[ml]).query(G[kept], predicate='intersects')[1])]] = False      # the machine's outline of the same building
print('mapped as below ground but standing', len(kept), 'of', len(D), sorted(filter(None, (allb.t[i].get('name') for i in kept))))
allb = allb[ok].reset_index(drop=True)
allb['t'] = [json.dumps(t) for t in allb.t]
allb.to_parquet(f'{WORK}/footprints.parquet')
H = allb[(allb.src == 'hdb') & allb.levels.notna() & (allb.year < 2022)]
print(H.assign(b=pd.cut(H.levels, [0, 4, 8, 12, 16, 20, 25, 30, 40, 60])).groupby('b', observed=True).agg(n=('mh', 'size'), lev=('levels', 'mean'), m=('mh', 'median'), sd=('mh', 'std'), p=('mp', 'median')))
O = allb[(allb.src == 'osm')].copy()
O['oh'] = pd.to_numeric(O.t.map(lambda s: json.loads(s).get('height', '').replace('m', '').strip()), errors='coerce')
O = O[O.oh.notna()]
print(O.assign(b=pd.cut(O.oh, [0, 5, 10, 20, 40, 80, 150, 400])).groupby('b', observed=True).agg(n=('mh', 'size'), oh=('oh', 'mean'), m=('mh', 'median'), sd=('mh', 'std')))
