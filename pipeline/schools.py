"""Schools, colleges and universities with their full names and grounds. Runs after osm_extract and masterplan; index.py and bake.py read it.

OpenStreetMap puts a school's name on its grounds and seldom on its buildings. This step pairs those grounds with MOE's list
of primary, secondary and pre-university schools, which gives the official name and level, and writes, also for use outside
this app, data/work/schools.gpkg: one row per site in SVY21 with name, level, address, postal code, status and source.

status: 'moe' is on MOE's current list; 'other' is not an MOE mainstream school (international, special education, madrasah,
tertiary); 'former' is grounds of a mainstream school that MOE no longer lists there, so it has merged, moved or closed.
"""
import json
import re
import geopandas as gpd
import pandas as pd
import shapely
from common import *

LEVEL = {'PRIMARY': 'Primary school', 'SECONDARY (S1-S5)': 'Secondary school', 'SECONDARY (S1-S4)': 'Secondary school', 'JUNIOR COLLEGE': 'Junior college', 'CENTRALISED INSTITUTE': 'Centralised institute',
         'MIXED LEVEL (P1-S4)': 'Primary and secondary school', 'MIXED LEVEL (S1-JC2)': 'Secondary school and junior college', 'MIXED LEVEL (S1-S5, JC1-JC2)': 'Secondary school and junior college'}
# Grounds OSM tags as a school that are not one, or are only a part of one
NOT = re.compile(r'class room|badminton|driving|cluster centre|examinations|hokkien huay kuan|engineers|language centre|tutors|global art|montessori|kindergarten|pre-?school|childcare|skool|sparkletots|maple bear|schoolhouse|employment development|leadership institute|academy of singapore teachers|mathematical sciences|brenner centre|policy studies|prinsep street|business school|management university campus|dimensions$|amar kids|village', re.I)
# Short forms on OSM, spelt out
FULL = {'AWWA Sch': 'AWWA School', 'MDIS': 'Management Development Institute of Singapore', 'NAFA Campus 1': 'Nanyang Academy of Fine Arts Campus 1', 'NAFA Campus 3': 'Nanyang Academy of Fine Arts Campus 3',
        'NYGH Boarding School': "Nanyang Girls' High School Boarding School", 'Blue House International school': 'Blue House International School', 'Lasalle College of the Arts (McNally Campus)': 'LASALLE College of the Arts (McNally Campus)',
        'MINDS Woodlands Garden': 'MINDS Woodlands Gardens School', 'Minds - Towner Gardens School': 'MINDS Towner Gardens School', 'NTU@one-north': 'Nanyang Technological University (one-north)', 'SUTD Parcel D': 'Singapore University of Technology and Design (Parcel D)',
        'Singapore Institute of Technology @ RP (SIT@RP)': 'Singapore Institute of Technology (Republic Polytechnic)', 'University Town': 'National University of Singapore, University Town', 'NUS College': 'National University of Singapore College'}
ROAD = {'Ave': 'Avenue', 'St': 'Street', 'Rd': 'Road', 'Dr': 'Drive', 'Cres': 'Crescent', 'Lor': 'Lorong', 'Jln': 'Jalan', 'Bt': 'Bukit', 'Upp': 'Upper', 'Nth': 'North', 'Ctrl': 'Central'}
ROADS = re.compile(r'\b(' + '|'.join(ROAD) + r')\b(?! (?:Wilfred|George|Patrick|Michael))')
MAIN = re.compile(r'\b(primary|secondary) school|junior college$', re.I)

def key(s):
    """Spelling-insensitive form: word order, punctuation, 'Saint' and the word 'school' do not matter."""
    s = re.sub(r"['’.]", '', s.lower()).replace('govt', 'government'); s = re.sub(r'\bsaint\b', 'st', re.sub(r'[^a-z0-9]+', ' ', s))
    return ' '.join(sorted(w for w in s.split() if w not in ('school', 'the', 'singapore', 'of')))
def title(s):
    s = re.sub(r"[A-Za-z]+(?:['’][A-Za-z]+)?", lambda m: m[0].capitalize(), s.strip()).replace(' Of ', ' of ').replace(' The ', ' the ').replace(' And ', ' and ')
    return re.sub(r'\bChij\b', 'CHIJ', s).replace('Govt.', 'Government')

A = gpd.read_parquet(f'{WORK}/areas.parquet'); A['t'] = [json.loads(t) for t in A.tags]
sg = shapely.union_all(shapely.make_valid(gpd.read_file(f'{RAW}/subzones.geojson').to_crs(CRS).geometry.values)); shapely.prepare(sg)
A = A[shapely.intersects(sg, shapely.centroid(A.geometry.values))]
A['pc'] = [t.get('addr:postcode', '') for t in A.t]; A['n'] = [t.get('name:en') or t.get('name') or '' for t in A.t]
E = A[[t.get('amenity') in ('school', 'college', 'university') for t in A.t]]
E = E[[not NOT.search(n) for n in E.n]]
MOE = pd.read_csv(f'{RAW}/schools.csv', dtype=str)
MOE['pc'] = MOE.postal_code.str.zfill(6)
Z = gpd.read_file(f'{WORK}/masterplan.gpkg'); Z = Z[Z.zone.isin(['Educational institution', 'Civic & community institution', 'Reserve site', 'Residential / institution'])]
rows, used = [], set()
byname = {}
for r in E.itertuples():
    if r.n: byname.setdefault(key(r.n), []).append(r)
def parcel(pc):
    """Grounds for a postal code that only buildings carry: the planning parcel under them, or their outlines if the parcel holds another school too."""
    b = A[A.pc == pc]
    if not len(b): return None
    at = E[E.contains(b.geometry.iloc[0].representative_point())]
    shared = lambda g: bool((set(A.pc[shapely.intersects(g, shapely.centroid(A.geometry.values))]) & set(MOE.pc)) - {pc})
    if len(at) and not shared(at.geometry.iloc[0]): return at.geometry.iloc[0]   # a school that moved into another's old grounds
    p = Z[Z.contains(b.geometry.iloc[0].representative_point())]; own = shapely.union_all(b.geometry.values)
    alone = len(p) and p.area.iloc[0] < 9e4 and not shared(p.geometry.iloc[0])
    return p.geometry.iloc[0].union(own) if alone else own
for m in MOE.itertuples():
    hit = byname.get(key(m.school_name), []); same = [r for r in hit if r.pc == m.pc]; hit = same or hit
    if not same and (g := parcel(m.pc)) is not None and (not hit or min(r.geometry.distance(g) for r in hit) > 400): hit = E[E.pc == m.pc].itertuples() if (E.pc == m.pc).any() else [g]
    hit = list(hit); G = [getattr(r, 'geometry', r) for r in hit]; hit = [r for r in hit if hasattr(r, 'osm')]
    assert G, f'{m.school_name}: no grounds or building with postal code {m.pc}'
    used |= {r.osm for r in hit}; t = hit[0].t if hit else {}
    letters = lambda s: re.sub(r'[^a-z]', '', s.lower())
    n = next((r.n for r in hit if letters(r.n) == letters(m.school_name)), None) or title(m.school_name)
    if hit and re.search('CHIJ', n) and not re.search('school', n, re.I) and re.search('school', hit[0].n, re.I): n = hit[0].n   # MOE writes 'CHIJ (Kellock)'
    a = re.sub(r'  .*| \d\d \d\d$', '', m.address.strip())        # some lines repeat the school's name or a unit number
    adr = ROADS.sub(lambda q: ROAD[q[0]], f"{t.get('addr:housenumber', '')} {t['addr:street']}".strip() if t.get('addr:street') and t.get('addr:postcode') == m.pc else title(a))
    rows.append((n, LEVEL[m.mainlevel_code], adr, m.pc, 'moe', 'MOE, OpenStreetMap', shapely.union_all(G)))
# a primary and a secondary school on the same grounds become one site under their common name
seen = {}
for r in rows: seen.setdefault(r[6].wkb, []).append(r)
rows = [g[0] if len(g) == 1 else (re.sub(r' \(\w+\)$', '', min((r[0] for r in g), key=lambda n: len(re.sub(r' \(\w+\)$', '', n)))), LEVEL['MIXED LEVEL (P1-S4)'], *g[0][2:]) for g in seen.values()]
listed = {key(r[0]) for r in rows}; taken = shapely.union_all([r[6] for r in rows]); shapely.prepare(taken)
for r in E[~E.osm.isin(used) & (E.n != '')].itertuples():
    t = r.t; n = re.sub(r'\s+', ' ', FULL.get(r.n, r.n)).replace('))', ')'); old = bool(MAIN.search(n)) and 'Japanese' not in n; k = key(n)
    if taken.intersection(r.geometry).area > r.geometry.area * .3 and (old or k in listed): continue      # another outline, or the old name, of a site already named
    if any(n == q[0] and r.geometry.distance(q[6]) < 300 for q in rows): continue
    gone = old or n.startswith('Former')
    if old and not n.startswith('Former'): n = f'{n} (previous site)' if k in listed else f'Former {n}'
    rows.append((n, 'Former school' if gone else {'school': 'School', 'college': 'College', 'university': 'University'}[t['amenity']], f"{t.get('addr:housenumber', '')} {t.get('addr:street', '')}".strip(), r.pc, 'former' if gone else 'other', 'OpenStreetMap', r.geometry))
S = gpd.GeoDataFrame(rows, columns=['name', 'level', 'address', 'postal', 'status', 'source', 'geometry'], geometry='geometry', crs=CRS)
S.to_file(f'{WORK}/schools.gpkg')
twice = S[(S.status == 'moe') & S.duplicated(['name', 'postal'], keep=False)]; assert not len(twice), f'listed twice: {twice}'
print(len(S), 'sites:', S.status.value_counts().to_dict())
print('; '.join(sorted(S.name[S.status == 'former'])))
