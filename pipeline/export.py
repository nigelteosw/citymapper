"""Writes the map's data as ordinary files for other projects, in data/release. Runs after the rest of the pipeline.

Each file keeps to one family of licences. HDB blocks and MOE's school list (Singapore Open Data Licence) are never merged with
OpenStreetMap's buildings and school grounds (ODbL, share-alike); postal codes let a user join them. sources.json lists every original source.
Positions are WGS84 longitude and latitude, except terrain.tif, which is SVY21 (EPSG:3414).
"""
import gzip
import hashlib
import json
import re
import shutil
import sys
from collections import defaultdict
import geopandas as gpd
import numpy as np
import pandas as pd
import pyarrow.compute as pc
import pyarrow.parquet as pq
import shapely
from common import *

VERSION = sys.argv[1] if len(sys.argv) > 1 else 'dev'
DIR = f'{ROOT}/data/release'
shutil.rmtree(DIR, ignore_errors=True); os.makedirs(DIR)
src = json.load(open(f'{RAW}/manifest.json'))
day = lambda s: pd.to_datetime(s).strftime('%-d %B %Y')
clean = lambda s: s.where(s.notna() & ~s.astype(str).isin(['', 'nan', 'None']), None)
files = {}

def save(name, g, licence, sources, about, columns):
    assert set(columns) == set(g.columns) - {'geometry'}, set(columns) ^ (set(g.columns) - {'geometry'})
    g = g.reset_index(drop=True)
    if 'geometry' in g:
        g['geometry'] = shapely.make_valid(shapely.force_2d(g.geometry.values)); g = g.to_crs(4326)
        g.to_parquet(f'{DIR}/{name}.parquet', compression='zstd'); g.to_file(f'{DIR}/{name}.gpkg', layer=name)
        out = [f'{name}.parquet', f'{name}.gpkg']
    else: g.to_csv(f'{DIR}/{name}.csv', index=False); out = [f'{name}.csv']
    files[name] = dict(files=out, rows=len(g), licence=licence, sources=sources, about=about, columns=columns)
    print(name, len(g))

# --- government data only
H = gpd.read_file(f'{RAW}/hdb_buildings.geojson'); P = pd.read_csv(f'{RAW}/hdb_property.csv')
P['blk'] = P.blk_no.astype(str).str.upper(); H['blk'] = H.BLK_NO.astype(str).str.upper()
on = defaultdict(set)
for s, b in zip(P.street, P.blk): on[s].add(b)
# HDB's outlines carry a street code and its property list a street name: match them by the block numbers they share, and leave the unclear ones blank
street = {}
for code, g in H.groupby('ST_COD'):
    have = set(g.blk); score = sorted(((len(have & b) / len(have | b), s) for s, b in on.items() if have & b), reverse=True) + [(0, '')] * 2
    if score[0][0] > .3 and score[0][0] - score[1][0] > .1: street[code] = score[0][1]
rec = {(b, s): r for b, s, r in zip(P.blk, P.street, P.to_dict('records'))}
R = [rec.get((b, street.get(c))) for b, c in zip(H.blk, H.ST_COD)]
n = np.array([r['max_floor_lvl'] if r else np.nan for r in R], float); deck = np.array([bool(r) and r['multistorey_carpark'] == 'Y' and r['residential'] == 'N' for r in R])
hdb = gpd.GeoDataFrame(dict(
    block=H.BLK_NO.astype(str), street=[r['street'].title() if r else None for r in R], postal_code=clean(H.POSTAL_COD.astype(str)), status='existing',
    use=[None if not r else 'car park' if d else 'residential' if r['residential'] == 'Y' else 'other' for r, d in zip(R, deck)],
    storeys=pd.array(n, dtype='Int64'), year_completed=pd.array([r['year_completed'] if r else None for r in R], dtype='Int64'),
    height_m=np.round(np.where(deck, n * 2.9 + 1.2, n * 2.8 + np.where(n > 4, 3.8, .8)), 1)), geometry=H.geometry, crs=4326)   # as in heights.py
C = gpd.read_file(f'{RAW}/hdb_construction.geojson')
con = gpd.GeoDataFrame(dict(block=C.BLK_NO.astype(str), postal_code=clean(C.POSTAL_COD.astype(str)), status='under construction'), geometry=C.geometry, crs=4326)
blocks = shapely.STRtree(shapely.make_valid(H.geometry.values)); built, _ = blocks.query(shapely.centroid(C.geometry.values), predicate='within')
con = con[~np.isin(np.arange(len(con)), built)]      # HDB's list keeps some sites whose blocks are already in its list of finished ones
hdb = pd.concat([hdb, con]); print(f'HDB: storeys known for {hdb.storeys.notna().sum()} of {len(H)}')
save('hdb-blocks', hdb, 'SODL-1.0', ['hdb_buildings.geojson', 'hdb_property.csv', 'hdb_construction.geojson'], 'HDB blocks from HDB\'s own survey outlines, with storeys and year from its property list.', dict(
    block='Block number', street='Street, as in HDB\'s property list. Blank where the match was unclear', postal_code='Postal code', status='existing, or under construction',
    use='residential, car park or other', storeys='Official highest storey', year_completed='Year completed', height_m='Estimated from the storeys, about 2.8 m each'))

M = gpd.read_file(f'{WORK}/masterplan.gpkg').rename(columns=dict(colour='color')); M['plot_ratio'] = clean(M.plot_ratio)
save('master-plan-land-use', M, 'SODL-1.0', ['masterplan.geojson'], 'URA Master Plan 2025 land use parcels with amendments. Indicative only: check URA\'s own map for decisions.', dict(
    zone='Land use', color='Colour in URA\'s legend', plot_ratio='Gross plot ratio, as URA writes it. Some are codes, such as SDP (subject to detailed planning)', area_m2='Area in square metres'))

save('coastline', gpd.read_file(f'{WORK}/coast.gpkg').rename(columns=dict(NAME='name')), 'SODL-1.0', ['sla_polygons.geojson'], 'Outlines of the main island and the smaller islands, with parts of Johor.', dict(name='Name as SLA writes it. Blank for unnamed pieces'))

E = pd.read_csv(f'{RAW}/schools.csv', dtype=str); E['postal_code'] = E.postal_code.str.zfill(6)
E = E.rename(columns=dict(school_name='name', mainlevel_code='level', type_code='type', dgp_code='area', url_address='website'))
E['address'] = E.address.str.replace(r'\s+', ' ', regex=True).str.strip()
save('moe-schools', E[['name', 'level', 'type', 'address', 'postal_code', 'area', 'website']], 'SODL-1.0', ['schools.csv'], 'Every primary, secondary and pre-university school on MOE\'s list. Staff names, phone numbers and emails are left out.', dict(
    name='Official name', level='MOE\'s level code', type='MOE\'s school type', address='Address', postal_code='Postal code: joins to moe_postal_code in school-grounds', area='Planning area', website='Website'))

# --- OpenStreetMap, Overture and Google heights: ODbL
B = gpd.read_parquet(f'{WORK}/buildings.parquet', columns=['geometry', 'src', 't', 'year', 'osm', 'kind', 'h', 's', 'base', 'parent', 'keep', 'nlev'])
ids, own = B.osm.values, B.src.isin(['osm', 'part', 'ml']).values
parent = np.where((B.parent.values >= 0) & own[B.parent.values], ids[B.parent.values], '')
O = B[own & (B.keep.values | (B.src == 'osm').values)].copy(); O['parent_osm_id'] = parent[O.index]
from models.landmarks import FLYER, ARTSCI, STADIUM, TAMPINES
from models import faith, icons, malls
T = [json.loads(t) for t in O.t]; auto = O.osm.str.startswith('auto:')
faith.load(); eye = np.array([faith.SITES.get(faith.key(o, g), ' ')[0] == 'photo' for o, g in zip(O.osm, O.geometry)]) & (O.s.values == 4) | O.osm.isin(malls.MODELS).values & (O.s.values == 4)
SOURCE = np.array(['tagged in OpenStreetMap', None, 'storeys in OpenStreetMap', 'measured by satellite, 2023', 'estimated from building type'], object)
assert not (O.s == 1).any(), 'official HDB heights must not enter the OpenStreetMap file'
pick = lambda *k: clean(pd.Series([next((t[q] for q in k if t.get(q)), None) for t in T], index=O.index, dtype=object))
kinds = dict(hdb='residential', landed='landed house', carpark='car park', roof='shelter', tank='storage tank', construction='under construction')
osm = gpd.GeoDataFrame(dict(
    osm_id=clean(O.osm.where(~auto, '')), name=pick('name:en', 'name'), kind=O.kind.replace(kinds),
    house_number=pick('addr:housenumber'), street=pick('addr:street'), postal_code=pick('addr:postcode'),
    height_m=O.h.round(1), height_source=np.select([O.osm.isin([FLYER, ARTSCI, STADIUM, TAMPINES, *icons.MODELS]), eye], ['set by hand from published figures', 'judged by eye from photos'], SOURCE[O.s.values]), base_m=O.base.round(1),
    storeys=O.nlev, storeys_source=['tagged' if re.fullmatch(r'\s*\d+(\.\d+)?\s*', t.get('building:levels', '')) else 'estimated' for t in T],
    year=pd.array(np.where(O.year > 0, O.year, np.nan), dtype='Int64'),
    shape=np.where(O.src == 'part', 'part', np.where(O.keep, 'outline', 'outline drawn as parts')), parent_osm_id=clean(O.parent_osm_id),
    outline_source=np.where(auto, O.osm.str[5:] + ', machine-detected, through Overture', 'OpenStreetMap')), geometry=O.geometry, crs=CRS)
save('other-buildings', osm, 'ODbL-1.0', ['osm.pbf', 'overture', 'heights'], 'Every building that is not an HDB block. For one shape per place, leave out rows whose shape is "outline drawn as parts".', dict(
    osm_id='OpenStreetMap id: w for a way, r for a relation. Blank for machine-detected outlines', name='Name', kind='Type of building', house_number='House number', street='Street', postal_code='Postal code',
    height_m='Height of the top above ground', height_source='Where the height comes from', base_m='Height of the underside above ground, for parts that start higher up',
    storeys='Storeys', storeys_source='tagged, or estimated from the height', year='Year built, where mapped', shape='outline, part, or outline drawn as parts', parent_osm_id='For a part, the building it belongs to', outline_source='Where the outline comes from'))

# School grounds: outlines, names and tags all from OpenStreetMap. MOE's list only decides which grounds get its postal code as a key.
S = gpd.read_file(f'{WORK}/schools.gpkg'); key = lambda g: shapely.to_wkb(shapely.normalize(g)); area = {}
for b in pq.ParquetFile(f'{WORK}/areas.parquet').iter_batches(20000, columns=['osm', 'tags', 'geometry']):
    b = b.filter(pc.match_substring_regex(b.column('tags'), '"amenity": ?"(school|college|university)"')); g = shapely.from_wkb(b.column('geometry').to_pylist())
    for k, o, t in zip(key(g), b.column('osm').to_pylist(), b.column('tags').to_pylist()): area[k] = o, json.loads(t)
S['k'] = key(S.geometry.values); print('no OpenStreetMap grounds, left out:', list(S.name[~S.k.isin(area)])); S = S[S.k.isin(area)]
S['tags'] = [area[k][1] for k in S.k]
grounds = gpd.GeoDataFrame(dict(osm_id=[area[k][0] for k in S.k], name=[t.get('name:en') or t.get('name') for t in S.tags], kind=[t['amenity'] for t in S.tags],
    postal_code=[t.get('addr:postcode') for t in S.tags], moe_postal_code=S.postal.where(S.status == 'moe', None)), geometry=S.geometry, crs=CRS)
save('school-grounds', grounds, 'ODbL-1.0', ['osm.pbf'], 'Grounds of schools, colleges and universities.', dict(
    osm_id='OpenStreetMap id', name='Name in OpenStreetMap, which may be out of date or blank', kind='school, college or university', postal_code='Postal code in OpenStreetMap',
    moe_postal_code='Key to moe-schools. Blank if the site is not on MOE\'s current list'))

# --- terrain: Copernicus, held inside SLA's contours
h = Terrain().h[::-1]
with rasterio.open(f'{DIR}/terrain.tif', 'w', driver='GTiff', width=GW, height=GH, count=1, dtype='float32', crs='EPSG:3414', compress='deflate', predictor=3, transform=rasterio.Affine(CELL, 0, X0 - CELL / 2, 0, -CELL, Y0 + (GH - .5) * CELL)) as f:
    f.write(h, 1); f.update_tags(1, UNITS='metres above sea level')
files['terrain'] = dict(files=['terrain.tif'], licence='Copernicus and SODL-1.0', sources=['dem.tif', 'dem104.tif', 'sla_lines.geojson', 'sla_polygons.geojson'], about='Ground height every 62.5 m, with roofs and tree cover removed as far as the data allows. The sea is 0. A few hilltops are set to heights published or mapped in OpenStreetMap.')

# --- where everything comes from
gov = lambda f, by: dict(publisher=by, name=src[f]['title'], page=src[f]['url'], download=f"https://api-open.data.gov.sg/v1/public/api/datasets/{src[f]['url'].split('/')[-2]}/poll-download", licence='SODL-1.0', updated=src[f]['updated'], accessed=src[f]['fetched'])
overture = open(f'{RAW}/overture.txt').read().strip()
sources = {
    **{f: gov(f, by) for f, by in [('hdb_buildings.geojson', 'HDB'), ('hdb_property.csv', 'HDB'), ('hdb_construction.geojson', 'HDB'), ('masterplan.geojson', 'URA'), ('subzones.geojson', 'URA'), ('sla_polygons.geojson', 'SLA'), ('sla_lines.geojson', 'SLA'), ('mrt_exits.geojson', 'LTA'), ('schools.csv', 'MOE')]},
    'lta_busstop.geojson': dict(publisher='LTA', name='LTA Bus Stop', page='https://data.gov.sg/datasets/d_3f172c6feb3f4f92a2f47d93eed2908a/view', download='https://api-open.data.gov.sg/v1/public/api/datasets/d_3f172c6feb3f4f92a2f47d93eed2908a/poll-download', licence='SODL-1.0'),
    'osm.pbf': dict(publisher='OpenStreetMap contributors', name='OpenStreetMap, Singapore extract', page='https://www.openstreetmap.org/copyright', download=src['osm.pbf']['url'], licence='ODbL-1.0', accessed=src['osm.pbf']['fetched']),
    'overture': dict(publisher='Overture Maps Foundation', name=f'Buildings, release {overture}', page='https://docs.overturemaps.org/guides/buildings', download=f's3://overturemaps-us-west-2/release/{overture}/theme=buildings/type=building/', licence='ODbL-1.0'),
    'heights': dict(publisher='Google Research', name='Open Buildings 2.5D Temporal, 30 June 2023', page='https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1', download=src['heights']['url'], licence='ODbL-1.0 (offered as CC-BY-4.0 or ODbL-1.0)', accessed=src['heights']['fetched']),
    **{f: dict(publisher='European Union, ESA, DLR and Airbus', name='Copernicus DEM GLO-30', page='https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM', download=src[f]['url'], licence='Copernicus DEM licence', accessed=src[f]['fetched']) for f in ('dem.tif', 'dem104.tif')},
}
for k, s in sources.items(): s['used_in'] = [n for n, f in files.items() if k in f['sources']]
LICENCES = {'SODL-1.0': 'https://data.gov.sg/open-data-licence', 'ODbL-1.0': 'https://opendatacommons.org/licenses/odbl/1-0/', 'Copernicus DEM licence': 'https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf'}
used = [s for s in sources.values() if s['used_in'] and s['licence'] == 'SODL-1.0']
credit = {
    'SODL-1.0': 'Contains information from ' + ', '.join(f"{s['name']} ({s['publisher']}) accessed on {day(s['accessed'])}" for s in used) + ' from data.gov.sg, which is made available under the terms of the Singapore Open Data Licence version 1.0: https://data.gov.sg/open-data-licence',
    'ODbL-1.0': '© OpenStreetMap contributors, Overture Maps Foundation. Includes building outlines from Microsoft, Google and Esri Community Maps contributors, and heights from Google Open Buildings 2.5D Temporal, which uses Copernicus Sentinel-2 data. Available under the Open Database License: https://opendatacommons.org/licenses/odbl/1-0/',
    'Copernicus DEM licence': 'Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.',
}
for f in files.values(): f['size_bytes'] = {n: os.path.getsize(f'{DIR}/{n}') for n in f['files']}; f['sha256'] = {n: hashlib.sha256(open(f'{DIR}/{n}', 'rb').read()).hexdigest() for n in f['files']}
json.dump(dict(version=VERSION, datasets=files, sources=sources, licences=LICENCES, credits=credit), open(f'{DIR}/sources.json', 'w'), indent=1, ensure_ascii=False)

mb = lambda f: ', '.join(f"`{n}` ({b / 1e6:.1f} MB)" for n, b in f['size_bytes'].items())
page = lambda s: f"| {s['publisher']} | [{s['name']}]({s['page']}) | {s['licence']} | {', '.join(s['used_in']) or 'the map only'} |"
md = [f'# Singapore map data, {VERSION}', 'Data behind the [Singapore 3D map](https://github.com/nigelteosw/citymapper), tidied for use in other projects. This is an independent project. No agency or organisation named here endorses it.',
      'Positions are WGS84 longitude and latitude, except `terrain.tif`, which is in SVY21 (EPSG:3414). `.gpkg` files open in QGIS; `.parquet` files (GeoParquet) suit Python and DuckDB. `sources.json` holds everything on this page in a form programs can read.', '## Datasets']
for name, f in files.items():
    md += [f'### {name}', f"{f['about']}", f"{f'{f['rows']:,} rows. ' if 'rows' in f else ''}{mb(f)}. Licence: {f['licence']}."]
    if 'columns' in f: md += ['| Column | Meaning |\n| --- | --- |\n' + '\n'.join(f'| `{k}` | {v} |' for k, v in f['columns'].items())]
md += ['## Original sources', 'For the newest or complete data, go to the source. `sources.json` has a direct download address for each.', '| Publisher | Dataset | Licence | Used in |\n| --- | --- | --- | --- |\n' + '\n'.join(dict.fromkeys(page(s) for s in sources.values())),
       '## Credits to show', 'Show the credit for each licence you use.', *(f'**{k}** ([terms]({LICENCES[k]}))\n\n> {v}' for k, v in credit.items()),
       '## Keeping the licences apart', 'The government files and the OpenStreetMap files are separate on purpose. The OpenStreetMap ones are share-alike: if you publish data built from them, it must stay under ODbL. If you merge the two kinds and publish the result, check that you can meet both licences.']
open(f'{DIR}/README.md', 'w').write('\n\n'.join(md) + '\n')
print({n: f'{b / 1e6:.1f} MB' for f in files.values() for n, b in f['size_bytes'].items()})
