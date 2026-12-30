"""Write ../buildings/outlines.json: where each hand-made model stands and the mapped outline it is built on, so that the models can be used without the map.
Run it after walkways.py when a model is added, or when the map has changed under one."""
import json
import os
import pickle
import geopandas as gpd
import numpy as np
import shapely
import sites
from common import *

sites.load(); wkt = lambda g: shapely.to_wkt(g, rounding_precision=2)
B = gpd.read_parquet(f'{WORK}/buildings.parquet', columns=['geometry', 't', 'osm', 'h', 'base', 'keep', 'blk', 'postal']); out = {}
for b in B[B.keep.values].itertuples():
    k = sites.key(b.osm, b.geometry, b.blk, b.postal)
    if k in sites.TREES: out[k] = dict(name='Supertree', canopy=[round(v, 2) for v in sites.TREES[k]])
    elif k in sites.LANDMARKS or sites.by_eye(k):
        out[k if k in sites.LANDMARKS or k in sites.BUILT or k in sites.WORSHIP else 'auto:temenggong'] = dict(name=sites.name(k, json.loads(b.t)), height=round(float(b.h), 2), outline=wkt(b.geometry), **({'pieces': {i: wkt(g) for i, g in sites.PIECES[k].items()}} if sites.PIECES.get(k) else {}))
for n, p in sites.centre_lines(pickle.load(open(f'{WORK}/street.pkl', 'rb'))['named']): out[n] = dict(name=n, line=[np.round(v, 2).tolist() for v in p] if sites.BRIDGES[n].ways else np.round(p, 2).tolist())
P = f'{ROOT}/buildings/outlines.json'
with open(P, 'w') as f: f.write('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(out[k], ensure_ascii=False)}' for k in sorted(out)) + '\n}\n')
missing = [k for k in (*sites.LANDMARKS, *sites.BUILT, *sites.WORSHIP, *sites.BRIDGES) if k not in out]; print(len(out), 'outlines,', os.path.getsize(P) // 1000, 'kB; without one:', missing)
