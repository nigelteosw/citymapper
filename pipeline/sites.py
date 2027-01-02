"""Puts the hand-made models of ../buildings on the map: decides which mapped building each one replaces, and hands them out while baking.
Places of worship without a model of their own get the usual features of their religion on their mapped outline, and keep their own height."""
import json
import math
import os
import re
import sys
import numpy as np
import shapely
from common import WORK

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from buildings import BRIDGES, LANDMARKS, MALLS, TOWERS, WORSHIP      # noqa: E402
from buildings.catalogue import _solid, typical      # noqa: E402
from buildings.kit.religions import KINDS      # noqa: E402
from buildings.kit.shapes import Walls      # noqa: E402
from buildings.landmarks.supertrees import supertree      # noqa: E402

FLYER, ARTSCI = 'w230082125', 'w261191086'
BUILT = {**MALLS, **TOWERS}                              # drawn on the mapped pieces
OWNED = {*LANDMARKS, *BUILT}                             # and, after load(), the places of worship and Supertrees
TREES = {}                                               # Supertree -> x, y, canopy radius, height
WORSHIPPED = {}                                          # place of worship -> [model, bearing its front faces, height, name]: 'photo' or a key of KINDS
WITHIN = {'w427133463': 'w172364977', 'w1078526001': 'w427064883', 'w1078526002': 'w380512075'}      # parts that lie whole in two outlines, and which one they belong to: by area alone the last digit decides
PIECES = {}                                              # mall or tower -> outlines of its mapped pieces
#: storeys and year opened, for the card. Structures without floors carry none.
FACTS = {k: (m.floors, m.year) for k, m in (*LANDMARKS.items(), *BUILT.items())}

# --- how the map differs from what the models need
EXTRA = {'w694006765', 'w1085584272', 'w594800323', 'w594800322', 'w703371057', 'w703371058', 'w703371059', 'w703371060', 'auto:Google Open Buildings@29082,36380', 'w117041970', 'w592074807', 'auto:Google Open Buildings@17781,35731', 'auto:Esri Community Maps@39324,32120'}      # mapped pieces that belong to a modelled building beside or under them, or are its open courtyard
NOT_BUILT = {'w351305504', 'w1066693831'}                                # already drawn from parts
UNNAMED = {'w454182411': 'Sakya Muni Buddha Gaya Temple', 'w453720587': 'Peck San Temple', 'w453720594': 'Fu De Ci', 'w504335075': 'Kwong Wai Siew Peck San Theng Heritage Gallery', 'w504335076': 'Kwong Wai Siew Peck San Theng', 'w547094074': 'Hai Inn Temple', 'w547094072': 'Hai Inn Temple', 'w172748981': 'The Singapore Buddhist Lodge', 'w543576765': 'Pagoda of 10,000 Buddhas', 'w117041964': 'Hall of Precepts'}               # not named on the map
#: malls: pieces that stay as they are mapped
LEAVE = {'w231917896', *(f'w{463191756 + i}' for i in range(12))}
LIFT = {'w393090492': 4.1}                                                                # the deck between Marina Square and Millenia Walk, mapped from the low ground: up to the level of the bridge, clear of Raffles Boulevard
DROP = {'w361112097', 'w393090491', 'w823789587', 'w254815861', 'w172368145', 'w699163978', 'w699163979'}                                                       # mapped a second time inside City Square Mall; the plain block that stood for Marina Square's bridge; HarbourFront station, which is underground; Bugis Junction Tower, drawn from the mall's own tower pieces; the Supreme Court disc, drawn with the court; State Courts twin towers, drawn with w699163980
RELIGION = dict(christian='church', taoist='chinese', chinese_folk='chinese', confucian='chinese', buddhist='buddhist', hindu='hindu', muslim='muslim', sikh='sikh')
NAMES = (('muslim', r'\b(masjid|mosque|surau)\b'), ('hindu', r'\b(sri|kovil|amman|murugan|sivan)\b'), ('sikh', r'\b(gurdwara|sikh)\b'), ('church', r'\b(church|chapel|cathedral|gospel|assembly of god|methodist|presbyterian|baptist)\b'), ('buddhist', r'\b(buddhist|vihara|monastery)\b'), ('chinese', r'\b(kong|keng|miao|tong|tang|beo|kiong|temple|kuan|tan|tien|bio)\b'))


def key(osm, geom, blk=None, postal=None):
    """A name for one building. Machine-detected outlines share an id, so their position is added; official HDB blocks without an OSM id go by block and postal code."""
    if not osm and blk and postal: return f'hdb:{blk}/{postal}'
    c = geom.centroid; return f'{osm}@{c.x:.0f},{c.y:.0f}' if osm.startswith('auto:') else osm


def kind(t):
    k = RELIGION.get(t.get('religion'), '') or dict(church='church', chapel='church', cathedral='church', mosque='muslim').get(t.get('building'), '')
    n = f"{t.get('name:en', '')} {t.get('name', '')}".lower()
    return k or ('' if t.get('religion') else next((k for k, r in NAMES if n.strip() and re.search(r, n)), ''))


def find_worship(B, T, keep, base, h, src):
    import pandas as pd
    import pyarrow.compute as pc
    import pyarrow.parquet as pq
    G = B.geometry.values; ids = np.array([key(o, g, b, p) for o, g, b, p in zip(B.osm, B.geometry, B.blk, B.postal)], object); at = {o: i for i, o in enumerate(ids) if o}; area = shapely.area(G); mid = shapely.centroid(G); part = (B.src == 'part').values; out = {}; taken = np.zeros(len(B), bool)
    j = np.nonzero(shapely.dwithin(mid, shapely.Point(27005, 27667), 15) & (area > 500) & ~part)[0]; photo = {o: at[o] for o in WORSHIP if o in at} | ({ids[j[0]]: j[0]} if len(j) else {}); tree = shapely.STRtree(mid)
    for o, i in photo.items():
        m = worship(o); mine = m.high or round(m.peak(G[i]), 1)
        if src[i] != 0 or abs(h[i] / mine - 1) > .15: h[i] = mine; src[i] = 4         # a mapped height is kept when the photos agree with it
        keep[i] = True; base[i] = 0; out[o] = ['photo', m.front, float(h[i]), '']
        for k in tree.query(G[i], predicate='contains'):
            if k != i: keep[k] &= not part[k]; taken[k] = True
        taken[i] = True
    for o in EXTRA:
        if o in at: keep[at[o]] = False
    for o in NOT_BUILT:
        if o in at: taken[tree.query(G[at[o]], predicate='contains')] = True
    P = [(t, g, True) for t, g in zip(T, G) if t.get('amenity') == 'place_of_worship' or t.get('building') in ('church', 'mosque', 'temple', 'chapel', 'cathedral', 'shrine')]
    for b in pq.ParquetFile(f'{WORK}/areas.parquet').iter_batches(20000, columns=['tags', 'geometry']):
        b = b.filter(pc.match_substring(b.column('tags'), 'place_of_worship')); P += [(json.loads(t), g, True) for t, g in zip(b.column('tags').to_pylist(), shapely.from_wkb(b.column('geometry').to_pylist()))]
    N = pd.read_parquet(f'{WORK}/nodes.parquet'); N = N[N.tags.str.contains('place_of_worship')]; P += [(json.loads(t), shapely.Point(x, y), False) for t, x, y in zip(N.tags, N.x, N.y)]
    L = pq.read_table(f'{WORK}/lines.parquet').to_pandas(); L = L[L.tags.str.contains(r'"highway": ?"(?:primary|secondary|tertiary|residential|unclassified|trunk|pedestrian|living_street|service)"')]; road = shapely.from_wkb(L.geometry.values); roads = shapely.STRtree(road)
    whole = shapely.STRtree(G); fine = keep & ~part & (ids != '') & (area > 45) & (area < 3000) & (h < 26) & np.isin(B.kind.values, ['religious', 'other', 'civic', 'landed'])
    alone = lambda i: not any(k != i and keep[k] and not part[k] and shapely.length(shapely.intersection(shapely.boundary(G[i]), shapely.buffer(G[k], .3))) > .3 * math.sqrt(area[i]) for k in whole.query(G[i], predicate='intersects'))
    done = {}; P.sort(key=lambda p: -p[1].area); called = [(t.get('name:en') or t.get('name'), g) for t, g, _ in P if t.get('name')]; spots = shapely.STRtree([g for _, g in called])
    for o, i in photo.items():                                                         # the name is often on the grounds or a point, not on the building
        near = spots.query(G[i], predicate='intersects'); out[o][3] = called[max(near, key=lambda n: (shapely.area(shapely.intersection(called[n][1], G[i])), -called[n][1].area))][0] if len(near) else UNNAMED.get(o, '')
    for t, g, ground in P:
        k = kind(t); n = (t.get('name:en') or t.get('name') or '').lower(); c = shapely.centroid(g)
        if not k or n and any(shapely.distance(c, o) < 150 for o in done.get(n, ())): continue      # several buildings mapped under one name
        done.setdefault(n, []).append(c)
        q = tree.query(shapely.buffer(g, .5), predicate='contains') if ground else whole.query(g, predicate='intersects')
        if taken[q].any() and ground: continue                                       # one of its buildings is modelled already
        q = [i for i in q if fine[i] and not taken[i] and (ground or B.kind.values[i] == 'religious' or area[i] > 90)]; q.sort(key=lambda i: -area[i])
        for i in q[:3 if k in ('chinese', 'buddhist') else 1]:
            if area[i] < .3 * area[q[0]] or not alone(i): continue
            m = shapely.get_coordinates(shapely.minimum_rotated_rectangle(G[i]))[:4]; c = m.mean(0); best = (1e9, 0)
            for a, b in zip(m, np.roll(m, -1, 0)): e = shapely.Point((a + b) / 2); d = (a + b) / 2 - c; best = min(best, (float(shapely.distance(e, road[roads.nearest(e)])), round(math.degrees(math.atan2(d[0], d[1])) % 360, 1)))
            out[ids[i]] = [k, best[1] if best[0] < 60 else 180, float(h[i]), t.get('name:en') or t.get('name') or '']; taken[i] = True; base[i] = 0
    json.dump(out, open(f'{WORK}/worship.json', 'w')); c = [v[0] for v in out.values()]; print('places of worship:', {k: c.count(k) for k in ('photo', *KINDS)}, 'not found:', [o for o in WORSHIP if o not in at and o != 'auto:temenggong'])


def find_pieces(B, parent, keep, base, h, s):
    """Take over the mapped pieces, and write down their outlines for the baking step."""
    ids = B.osm.values; out = {}
    for osm, m in BUILT.items():
        for i in np.nonzero(ids == osm)[0]:
            kids = [k for k in np.nonzero(parent == i)[0] if ids[k] not in LEAVE and not m.facts.get('whole')]; out[osm] = {ids[k]: shapely.to_wkt(B.geometry.values[k], rounding_precision=2) for k in kids}
            keep[kids] = False; keep[i] = True
            if not m.facts.get('mapped'): base[i] = 0; h[i] = m.high; s[i] = 4
    for osm, up in LIFT.items(): base[ids == osm] += up; h[ids == osm] += up
    keep[np.isin(ids, list(DROP))] = False; json.dump(out, open(f'{WORK}/malls.json', 'w')); print('malls and towers', len(out), 'not found:', [o for o in BUILT if o not in out])


def claim(B, T, parent, keep, base, h, s):
    """Take over the pieces OSM uses to approximate these, and remember where they stand."""
    G = B.geometry.values; ids = np.array([key(o, g, b, p) for o, g, b, p in zip(B.osm, B.geometry, B.blk, B.postal)], object)
    f = np.nonzero(ids == FLYER)[0]
    if len(f):
        f = f[0]; h[f] = 165; keep[f] = True; base[f] = 0
        for i in np.nonzero((B.src == 'part').values & shapely.intersects(shapely.buffer(G[f], 2), shapely.centroid(G)))[0]: keep[i] = False
    f = np.nonzero(ids == ARTSCI)[0]
    if len(f):
        f = f[0]; h[f] = 60; keep[f] = True; base[f] = 0
        near = (B.src == 'part').values & (shapely.distance(shapely.centroid(G), shapely.centroid(G[f])) < 46)
        for i in np.nonzero(near)[0]:
            if i != f and h[i] > 6.5: keep[i] = False     # keep the glass entrance canopy
    for osm, m in LANDMARKS.items():
        if osm in (FLYER, ARTSCI): continue
        for f in np.nonzero(ids == osm)[0]:
            h[f] = m.high; keep[f] = True; base[f] = m.facts.get('base', 0)
            if 'pieces' in m.facts:                       # pieces OSM stacks up to suggest the same shape
                for i in np.nonzero((B.src == 'part').values & (base >= m.facts['pieces']) & shapely.contains(G[f], shapely.centroid(G)))[0]: keep[i] = False
    find_worship(B, T, keep, base, h, s); find_pieces(B, parent, keep, base, h, s)
    # grove pieces: tagged with grass walls; group concentric rings
    g = [i for i, t in enumerate(T) if t.get('building:material') == 'grass' and t.get('building:colour') == '#76c82e']
    c = shapely.get_coordinates(shapely.centroid(G[g])); left = set(range(len(g))); trees = {}
    while left:
        k = left.pop(); m = [k] + [q for q in left if np.hypot(*(c[q] - c[k])) < 2.5]; left -= set(m)
        idx = [g[q] for q in m]; H = max(h[i] for i in idx)
        for i in idx: keep[i] = False
        if H < 12: continue
        R = math.sqrt(max(G[i].area for i in idx) / math.pi); lead = idx[0]
        keep[lead] = True; h[lead] = H; base[lead] = 0; trees[ids[lead]] = [float(c[k][0]), float(c[k][1]), max(R * 1.25, H * .31), float(H)]
    json.dump(trees, open(f'{WORK}/supertrees.json', 'w'))
    print('supertrees', len(trees), [round(t[3]) for t in trees.values()])


def load():
    TREES.update(json.load(open(f'{WORK}/supertrees.json'))); WORSHIPPED.update(json.load(open(f'{WORK}/worship.json'))); OWNED.update(TREES, WORSHIPPED)
    PIECES.update({o: {k: shapely.from_wkt(w) for k, w in v.items()} for o, v in json.load(open(f'{WORK}/malls.json')).items()})


def worship(osm):
    """The model drawn for this very building. One stands on a machine-detected outline, known by where it is."""
    return WORSHIP.get(osm) or WORSHIP['auto:temenggong']


def by_eye(osm): return osm in BUILT or WORSHIPPED.get(osm, ' ')[0] == 'photo'
def sloping(osm): return osm in BUILT and bool(BUILT[osm].facts.get('sloping'))


def source(osm, s):
    """Where the card says the height comes from: 5 is judged from photos."""
    return 5 if osm in LANDMARKS and LANDMARKS[osm].facts.get('judged') or int(s) == 4 and by_eye(osm) else int(s)


def name(osm, t):
    return t.get('name:en') or t.get('name') or (BUILT[osm].name if osm in BUILT else '') or ('Supertree' if osm in TREES else WORSHIPPED[osm][3] if osm in WORSHIPPED else '')


def core(osm, geom):
    """The solid part of a landmark at street level, so that walkers go round it. None for open structures."""
    if osm in LANDMARKS: return LANDMARKS[osm].solid(geom)
    if osm in BUILT: return BUILT[osm].solid(geom, PIECES[osm])
    if osm in WORSHIPPED:
        k, front, high, _ = WORSHIPPED[osm]; return worship(osm).solid(geom, high=high) if k == 'photo' else _solid(typical(k, geom, 0., front, high, osm), .25)


def build(osm, geom, z):
    if osm in LANDMARKS: return LANDMARKS[osm].build(geom, z)
    if osm in BUILT: return BUILT[osm].build(geom, z, pieces=PIECES[osm])
    if osm in WORSHIPPED:
        k, front, high, _ = WORSHIPPED[osm]; return worship(osm).build(geom, z, high) if k == 'photo' else typical(k, geom, z, front, high, osm).out(Walls)
    return supertree(*TREES[osm], z)


def centre_lines(named):
    """Name and mapped centre line of each landmark bridge, as points x, y, deck height."""
    for n in sorted(BRIDGES, key=lambda n: BRIDGES[n].year):
        ways = [p for p in named.get(n, []) if len(p) > 1]
        if not ways: continue
        if BRIDGES[n].profile: yield n, ways if BRIDGES[n].ways else ways[0]; continue
        line = shapely.line_merge(shapely.MultiLineString(ways)); yield n, shapely.get_coordinates(max(shapely.get_parts(line), key=shapely.length), include_z=True)


def bridges(named, T):
    """(name, year, address, centre x, y, coloured parts) for each landmark bridge."""
    for n, p in centre_lines(named): b = BRIDGES[n]; m = p[0] if b.ways else p; m = m[len(m) // 2]; yield n, b.year, b.where, float(m[0]), float(m[1]), b.build(p, T)
