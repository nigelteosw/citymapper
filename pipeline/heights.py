"""Choose each building's height from the best available source; write data/work/buildings.parquet."""
import json
import re
import geopandas as gpd
import numpy as np
import shapely
from sklearn.isotonic import IsotonicRegression
import sites
from common import *

SRC = ['tagged', 'hdb', 'levels', 'measured', 'estimated']
B = gpd.read_parquet(f'{WORK}/footprints.parquet')
T = [json.loads(s) for s in B.t]

def num(v):
    m = re.match(r'\s*(-?\d+(\.\d+)?)\s*(m|ft|\')?\s*$', str(v or ''))
    if not m: return np.nan
    return float(m[1]) * (.3048 if m[3] in ('ft', "'") else 1)

KIND = ['residential', 'hdb', 'landed', 'commercial', 'industrial', 'civic', 'religious', 'transport', 'carpark', 'roof', 'tank', 'construction', 'other', 'infra']
K = {k: i for i, k in enumerate(KIND)}
MAP = {'residential': 'residential', 'apartments': 'residential', 'dormitory': 'residential', 'condominium': 'residential',
       'house': 'landed', 'detached': 'landed', 'semidetached_house': 'landed', 'terrace': 'landed', 'bungalow': 'landed', 'semi': 'landed',
       'commercial': 'commercial', 'office': 'commercial', 'retail': 'commercial', 'hotel': 'commercial', 'supermarket': 'commercial', 'shophouse': 'commercial', 'mall': 'commercial',
       'industrial': 'industrial', 'warehouse': 'industrial', 'factory': 'industrial', 'hangar': 'industrial', 'manufacture': 'industrial',
       'school': 'civic', 'university': 'civic', 'college': 'civic', 'hospital': 'civic', 'public': 'civic', 'civic': 'civic', 'government': 'civic', 'kindergarten': 'civic', 'stadium': 'civic', 'sports_hall': 'civic',
       'church': 'religious', 'mosque': 'religious', 'temple': 'religious', 'chapel': 'religious', 'religious': 'religious', 'cathedral': 'religious', 'synagogue': 'religious',
       'train_station': 'transport', 'transportation': 'transport', 'bus_station': 'transport', 'station': 'transport',
       'parking': 'carpark', 'garage': 'carpark', 'garages': 'carpark', 'roof': 'roof', 'canopy': 'roof', 'carport': 'roof',
       'storage_tank': 'tank', 'silo': 'tank', 'digester': 'tank', 'construction': 'construction'}
FLOOR = dict(residential=3.1, landed=3.3, commercial=3.9, industrial=5.0, civic=3.8, religious=4.5, transport=4.5, carpark=3.0, other=3.4, hdb=2.8)
DEFAULT = dict(residential=30, landed=8.5, commercial=13, industrial=12, civic=13, religious=11, transport=8, carpark=9, roof=4, tank=12, construction=15, other=6, hdb=36, infra=6)

def kind(t, r):
    if r.src == 'hdbuc': return 'construction'
    if r.src == 'hdb': return 'carpark' if r.carpark else 'hdb' if r.resi or np.isnan(r.levels) else 'commercial'
    if t.get('man_made') in ('storage_tank', 'gasometer', 'silo'): return 'tank'
    if t.get('man_made') and 'building' not in t: return 'other'
    v = t.get('building:part') if r.src == 'part' and t.get('building:part') not in ('yes', None) else t.get('building', '')
    if v in MAP: return MAP[v]
    if t.get('amenity') in ('parking',): return 'carpark'
    if t.get('amenity') in ('school', 'university', 'college', 'hospital', 'community_centre', 'library', 'police', 'fire_station'): return 'civic'
    if t.get('amenity') == 'place_of_worship': return 'religious'
    if t.get('shop') or t.get('office') or t.get('tourism') == 'hotel': return 'commercial'
    return 'other'
B['kind'] = [kind(t, r) for t, r in zip(T, B.itertuples())]

tag = np.array([num(t.get('height') or t.get('building:height')) for t in T])
lev = np.array([num(t.get('building:levels')) for t in T])
rlev = np.nan_to_num([num(t.get('roof:levels')) for t in T])
minh = np.array([num(t.get('min_height')) for t in T]); minl = np.array([num(t.get('building:min_level')) for t in T])
tag[(tag <= 0) | (tag > 320)] = np.nan
lev[(lev <= 0) | (lev > 80)] = np.nan
hl = B.levels.values.astype(float)
fl = np.array([FLOOR.get(k, 3.4) for k in B.kind])
# roof plant / parapet allowance grows with size
from_lev = lambda n, f, k: n * f + np.where(n > 4, 3.0, np.where(k == 'landed', 1.5, .8))
kv = B.kind.values
h_lev = from_lev(lev + rlev * .5, fl, kv)
hdb_extra = np.where(hl > 4, .8, 0)                       # taller void deck
h_hdb = np.where(B.carpark, hl * 2.9 + 1.2, from_lev(hl, 2.8, kv) + hdb_extra)

# calibrate the raster on non-HDB buildings with known heights, 5-fold held out
mh, big = B.mh.values, B.area.values > 60
known = np.where(np.isnan(tag), h_lev, tag)
fit = (B.src == 'osm').values & ~B.doubt.values.astype(bool) & big & (B.mp.values > .3) & ~np.isnan(mh) & ~np.isnan(known) & (mh < 85) & ~np.isin(kv, ['roof', 'construction', 'tank'])
x, y = mh[fit], known[fit]
fold = np.random.default_rng(1).integers(0, 5, len(x)); pred = np.zeros(len(x))
iso = lambda: IsotonicRegression(out_of_bounds='clip')
for f in range(5): pred[fold == f] = iso().fit(x[fold != f], y[fold != f]).predict(x[fold == f])
e = np.abs(pred - y)
print(f'raster calibration n={len(x)}: held-out median error {np.median(e):.1f} m, mean {e.mean():.1f} m (raw {np.median(abs(x-y)):.1f}/{abs(x-y).mean():.1f})')
cal = iso().fit(x, y)
print('curve', {int(v): round(float(cal.predict([v])[0]), 1) for v in (3, 6, 10, 15, 20, 30, 40, 60, 80, 95)})
ok = ~np.isnan(mh) & (B.mp.values > .25) & (mh > 1.5)
h_m = np.where(ok, np.maximum(cal.predict(np.nan_to_num(mh)), 2.5), np.nan)
h_m[np.isin(kv, ['roof', 'construction'])] = np.nan        # canopies: raster sees neighbours

d_ = np.array([DEFAULT[k] for k in kv], float)
hdbish = (B.src == 'hdb').values
h = np.select([~np.isnan(tag) & ~hdbish, hdbish & ~np.isnan(h_hdb), ~np.isnan(tag), ~np.isnan(h_lev), ~np.isnan(h_m)], [tag, h_hdb, tag, h_lev, h_m], d_)
s = np.select([~np.isnan(tag) & ~hdbish, hdbish & ~np.isnan(h_hdb), ~np.isnan(tag), ~np.isnan(h_lev), ~np.isnan(h_m)], [0, 1, 0, 2, 3], 4)
small = (s == 4) & (B.area.values < 40) & (kv == 'other'); h[small] = 3.2

# parts: attach to a parent, inherit its height, and decide which outlines the parts replace
main = np.nonzero((B.src != 'part').values)[0]; part = np.nonzero((B.src == 'part').values)[0]
G = B.geometry.values
tr = shapely.STRtree(G[main]); pi, mi = tr.query(G[part], predicate='intersects')
ia = shapely.area(shapely.intersection(G[part[pi]], G[main[mi]]))
parent = np.full(len(B), -1); best = np.zeros(len(B))
for p, m, a in zip(part[pi], main[mi], ia):
    if a > best[p]: best[p], parent[p] = a, m
parent[best < .3 * B.area.values] = -1
for o, whole in sites.WITHIN.items(): parent[B.osm.values == o] = np.nonzero(B.osm.values == whole)[0][0]
inherit = (kv == 'other') & (parent >= 0); kv = kv.copy(); kv[inherit] = kv[parent[inherit]]
kv[(parent >= 0) & (kv[parent] == 'construction')] = 'construction'; B['kind'] = kv
base = np.where(~np.isnan(minh), minh, np.where(~np.isnan(minl), minl * fl, 0.))
inh = (B.src == 'part').values & (s >= 3) & (parent >= 0)
h[inh] = h[parent[inh]]; s[inh] = s[parent[inh]]
keep = np.ones(len(B), bool)
onhdb = (parent >= 0) & hdbish[parent] & (base < 3); keep[onhdb] = False   # official outline wins
base[~(base < h)] = 0
# a part with no height of its own must not bury neighbours that have one
known_part = ~np.isnan(tag) | ~np.isnan(lev)
tagd, bare = part[known_part[part]], part[~known_part[part]]
bi, tj = shapely.STRtree(G[tagd]).query(G[bare], predicate='intersects')
bury = np.bincount(bi, shapely.area(shapely.intersection(G[bare[bi]], G[tagd[tj]])), len(bare)) / np.maximum(B.area.values[bare], 1)
keep[bare[bury > .3]] = False
print('untagged parts dropped', (bury > .3).sum())
import collections
groups = collections.defaultdict(list)
for i in part[keep[part] & (parent[part] >= 0)]: groups[parent[i]].append(i)
for m, ps in groups.items():
    if hdbish[m]: continue
    low = [i for i in ps if base[i] < 4]
    if not low: continue
    # parts at any level replace the outline (a control tower's cab covers it, its shaft does not)
    c = shapely.area(shapely.intersection(shapely.union_all(G[ps]), G[m])) / max(G[m].area, 1)
    if c > .6: keep[m] = False
    elif np.isnan(tag[m]) and np.isnan(lev[m]): h[m] = min(h[m], h[low].min())
sites.claim(B, T, parent, keep, base, h, s)
B['h'], B['s'], B['base'], B['parent'], B['keep'] = h, s, base, parent, keep
nl = np.where(hdbish & ~np.isnan(hl), hl, lev); est = np.maximum(1, np.round((h - 1) / fl))
B['nlev'] = np.where(np.isnan(nl), est, nl).clip(1, 90).astype(int)
yr = [re.match(r'\d{4}', str(t.get('start_date', ''))) for t in T]
B['year'] = np.where(B.year > 0, B.year, [int(m[0]) if m else 0 for m in yr])
print('outlines replaced by parts', (~keep[main]).sum(), 'parts kept', keep[part].sum())
for i, n in enumerate(SRC): m = keep & (s == i); print(f'{n:10s} {m.sum():7d} {m.sum()/keep.sum():.1%}   by floor area {(B.area*B.h)[m].sum()/(B.area*B.h)[keep].sum():.1%}')
top = B[keep].sort_values('h', ascending=False).head(14)
print([(json.loads(t).get('name', o), round(z), SRC[q]) for t, z, q, o in zip(top.t, top.h, top.s, top.osm)])
print(B[keep].kind.value_counts().to_dict())
B.to_parquet(f'{WORK}/buildings.parquet')
