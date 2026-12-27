"""Pull the layers we need out of the OSM extract into GeoPackages (EPSG:3414)."""
import json
import geopandas as gpd
import osmium
import osmium.filter as F
import pandas as pd
import shapely
from common import *

wkb = osmium.geom.WKBFactory()
KEYS_A = ('building', 'building:part', 'natural', 'landuse', 'leisure', 'aeroway', 'man_made', 'water', 'waterway', 'place', 'amenity', 'highway', 'tourism', 'railway')
KEYS_L = ('highway', 'railway', 'natural', 'waterway', 'aeroway')
areas, lines, nodes = [], [], []
for o in osmium.FileProcessor(f'{RAW}/osm.pbf').with_areas().with_filter(F.KeyFilter(*KEYS_A)):
    t = dict(o.tags)
    try:
        if o.is_area():
            if o.from_way() or t.get('type') in ('multipolygon', 'building', None):
                areas.append((('w' if o.from_way() else 'r') + str(o.orig_id()), json.dumps(t), wkb.create_multipolygon(o)))
        elif o.is_way():
            if any(k in t for k in KEYS_L) and not (o.is_closed() and t.get('area') == 'yes'):
                n = [x.ref for x in o.nodes]
                lines.append((o.id, json.dumps(t), n[0], n[-1], json.dumps(n), wkb.create_linestring(o)))
        elif o.is_node() and (t.get('natural') == 'tree' or 'name' in t):
            nodes.append((o.id, json.dumps(t), o.lon, o.lat))
    except (RuntimeError, osmium.InvalidLocationError):
        pass

def frame(rows, cols):
    d = pd.DataFrame(rows, columns=cols + ['wkb'])
    g = gpd.GeoDataFrame(d.drop(columns='wkb'), geometry=shapely.from_wkb([bytes.fromhex(w) for w in d.wkb]), crs=4326).to_crs(CRS)
    return g
a = frame(areas, ['osm', 'tags']); a['geometry'] = shapely.make_valid(a.geometry.values)
a.to_parquet(f'{WORK}/areas.parquet')
frame(lines, ['osm', 'tags', 'a', 'b', 'nodes']).to_parquet(f'{WORK}/lines.parquet')
n = pd.DataFrame(nodes, columns=['osm', 'tags', 'lon', 'lat'])
n['x'], n['y'] = to_svy.transform(n.lon, n.lat)
n.to_parquet(f'{WORK}/nodes.parquet')
print(len(areas), 'areas', len(lines), 'lines', len(nodes), 'nodes')
