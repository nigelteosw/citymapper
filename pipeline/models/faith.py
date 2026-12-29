"""Shapes for places of worship. The ones in places.py are modelled from photos; the rest get the usual features of their religion on their mapped outline, and keep their own height.

find() decides which building gets which, and writes data/work/worship.json: {building: [model, bearing its front faces, height, name]}, where model is 'photo' or a key of KINDS."""
import json
import math
import re
import zlib
import numpy as np
import shapely
import shapely.ops
from common import WORK
from models.places import PHOTO
from models import temples        # adds the large complexes to PHOTO
from models.worship import *

EXTRA = {'w694006765', 'w1085584272', 'w594800323', 'w594800322', 'w703371057', 'w703371058', 'w703371059', 'w703371060', 'auto:Google Open Buildings@29082,36380', 'w117041970', 'w592074807', 'auto:Google Open Buildings@17781,35731'}      # mapped pieces that belong to a modelled building beside or under them, or are its open courtyard
NOT_BUILT = {'w351305504', 'w1066693831'}                                # already drawn from parts
UNNAMED = {'w454182411': 'Sakya Muni Buddha Gaya Temple', 'w453720587': 'Peck San Temple', 'w453720594': 'Fu De Ci', 'w504335075': 'Kwong Wai Siew Peck San Theng Heritage Gallery', 'w504335076': 'Kwong Wai Siew Peck San Theng', 'w547094074': 'Hai Inn Temple', 'w547094072': 'Hai Inn Temple', 'w172748981': 'The Singapore Buddhist Lodge', 'w543576765': 'Pagoda of 10,000 Buddhas', 'w117041964': 'Hall of Precepts'}               # not named on the map
SITES = {}


def pick(s, *of): return of[int(s.rng.integers(len(of)))]


def church(s, h):
    w, d = 2 * s.A, 2 * s.D; roof = pick(s, 0xa5553f, 0x8c959c, 0x7d5a4c, 0x6d747c); wall = pick(s, WHITE, CREAM, 0xe6dfd2); g = s.fit(.2); n = max(1, round(h / 4.2)); hall = s.geom.area > .8 * w * d and w < 24 and h < 13
    if hall:
        s.lit(g, -1, h * .72, wall, max(1, round(h * .72 / 4.2))); s.gable(0, 0, w - .4, d - .4, h * .72, h * .28 + min(w * .12, 2), roof, wall, over=.5); s.cross(0, 1, h * .72 + min(w * .12, 2) + h * .28, 2.2, dy=-.4); return
    s.lit(g, -1, h, wall, n); s.box(s.square(-.5, .82, min(5, w * .3), min(5, d * .3)), -1, h + 3.5, wall); s.cross(-.5, .82, h + 3.4, 3.)


def chinese(s, h):
    tile = pick(s, 0xb0603f, 0xc27a45, 0x4f7d62, 0xa9563f); ridge = pick(s, 0xd9a860, 0x7fae96, 0xd8d2c0); wall = pick(s, 0xb9503f, 0xd9c8a4, 0xc4584a, CREAM); w, d = 2 * s.A, 2 * s.D
    if h > 9 or s.geom.area < .6 * w * d:                                          # a modern block with a temple roof on top
        wall = pick(s, CREAM, 0xeae5da, 0xe2cfae, 0xd9b9a0); s.lit(s.fit(.2), -1, h, wall, max(1, round(h / 4))); c = shapely.get_coordinates(shapely.point_on_surface(s.geom))[0]; q = max(4., 2 * shapely.distance(shapely.Point(c), s.geom.exterior) - 1); x, y = (c - s.c) @ s.r / s.A, (c - s.c) @ s.f / s.D; s.swallow(x, y, min(q * 1.2, w * .8), q * .9, h + .1, 1.8, tile, ridge, wall, 1.1, w > 14); return
    n = max(1, min(3, round(d / 14))); e = max(2.8, h * .62)
    if w * d < 60: s.box(s.fit(.2), -1, e, wall); s.swallow(0, 0, w * .96, d * .96, e, h - e, tile, ridge, wall, .7, False); return
    if n > 1: s.box(s.fit(.4), -1, e * .8, wall)
    for k in range(n): s.hall(0, 1 - (2 * k + 1) / n, w * .92, d / n * (.66 if n > 1 else .84), e, tile, ridge, wall, tip=1.2)


def buddhist(s, h):
    if s.geom.area < .6 * 4 * s.A * s.D or h > 14: return chinese(s, max(h, 9.1))
    tile = pick(s, 0xc27a45, 0x7f5140, 0x4c5157, 0xb98a45); wall = pick(s, 0xeae5da, 0xd9cdb8, CREAM); e = h * .72; s.lit(s.fit(.4), -1, e, wall, max(1, round(e / 4))); s.palace(0, 0, 2 * s.A * .84, 2 * s.D * .84, e + .1, tile, 0xd9c9a0, wall, 1, tip=.7, run=1.4)


def hindu(s, h):
    w = 2 * s.A; g = s.fit(.5); e = min(h, 6.); s.box(g, -1, e, 0xe6dccb, 0xc9c3b6); s.stripes(g, e - .6); s.figures(s.fit(.8), e); W = min(8., w * .55); s.gopuram(0, 1, W, W * .66, 4.6, max(h, e + 5.5), 4 if W > 6 else 3, 0x9aa3ad, FIGURES, dy=-W * .36); s.vimana(0, -.4, min(5., w * .3), e, e + 5., (0xe6dccb, 0xd8c08a))


def muslim(s, h):
    c = pick(s, WHITE, CREAM, 0xe6e2d6); d = pick(s, GOLD, 0x5f9f8c, 0x4f8f70, 0x6f9fb4); s.lit(s.fit(.2), -1, h, c, max(1, round(h / 4.4))); s.parapet(s.fit(.3), h, c, .7); q = shapely.point_on_surface(s.geom); x, y = (shapely.get_coordinates(q)[0] - s.c) @ s.r / s.A, (shapely.get_coordinates(q)[0] - s.c) @ s.f / s.D
    r = max(1.4, min(5., .55 * shapely.distance(q, s.geom.exterior))); s.dome(x, y, r, h, d, 'onion', r * .35, c)
    if s.geom.area > 260: k = s.at(-.8, .8); k = shapely.get_coordinates(shapely.ops.nearest_points(shapely.buffer(s.geom, -1.6), shapely.Point(k))[0])[0]; m = k - s.c; s.minaret(m @ s.r / s.A, m @ s.f / s.D, 2.6, h + 8, c, ('onion', 2.4, d), 8, c, .84)


def sikh(s, h):
    s.lit(s.fit(.2), -1, h, 0xf1efe8, max(1, round(h / 4))); s.dome(0, .4, min(3.4, s.A * .4), h, GOLD, 'onion', 1., 0xf1efe8, moon=False)
    for x in (-.75, .75): s.dome(x, .75, 1.1, h, GOLD, 'onion', .6, 0xf1efe8, moon=False)
    p = s.at(.9, 1, 0, 1.4); s.lathe(p, [(.16, -1), (.12, h + 6)], 0, 0xd9822f, 6)


KINDS = dict(church=church, chinese=chinese, buddhist=buddhist, hindu=hindu, muslim=muslim, sikh=sikh)
RELIGION = dict(christian='church', taoist='chinese', chinese_folk='chinese', confucian='chinese', buddhist='buddhist', hindu='hindu', muslim='muslim', sikh='sikh')
NAMES = (('muslim', r'\b(masjid|mosque|surau)\b'), ('hindu', r'\b(sri|kovil|amman|murugan|sivan)\b'), ('sikh', r'\b(gurdwara|sikh)\b'), ('church', r'\b(church|chapel|cathedral|gospel|assembly of god|methodist|presbyterian|baptist)\b'), ('buddhist', r'\b(buddhist|vihara|monastery)\b'), ('chinese', r'\b(kong|keng|miao|tong|tang|beo|kiong|temple|kuan|tan|tien|bio)\b'))


def key(osm, geom):
    """A name for one building. Machine-detected outlines share an id, so their position is added."""
    c = geom.centroid; return f'{osm}@{c.x:.0f},{c.y:.0f}' if osm.startswith('auto:') else osm


def kind(t):
    k = RELIGION.get(t.get('religion'), '') or dict(church='church', chapel='church', cathedral='church', mosque='muslim').get(t.get('building'), '')
    n = f"{t.get('name:en', '')} {t.get('name', '')}".lower()
    return k or ('' if t.get('religion') else next((k for k, r in NAMES if n.strip() and re.search(r, n)), ''))


def muted(c):
    """The renderer's sun deepens strong colours, so they are toned down here."""
    v = [c >> 16, c >> 8 & 255, c & 255]; g = .3 * v[0] + .59 * v[1] + .11 * v[2]; k = .24 * (max(v) - min(v)) / 160; return sum(int(max(0, min(255, a + (g - a) * k + 6 * k))) << b for a, b in zip(v, (16, 8, 0)))


def tone(s):
    old, s.part = s.part, {}
    for (c, n), v in old.items(): s.add(muted(c), v, n)


def build(osm, geom, z):
    k, f, high, _ = SITES[osm]; geom = max(shapely.get_parts(geom), key=shapely.area)
    if k != 'photo': s = Site(geom, z, f, zlib.crc32(osm.encode())); KINDS[k](s, high); tone(s); return s
    f, _, fn = PHOTO[osm] if osm in PHOTO else PHOTO['auto:temenggong']; s = Site(geom, z, f, 1, isinstance(f, float)); fn(s); m = high / peak(s)      # drawn by eye, then brought to the height on the card
    tone(s); s.part = {c: [tuple((p[0], p[1], z + (p[2] - z) * m) for p in t) for t in v] for c, v in s.part.items()}
    s.walls = [(rgb, seg, z + (np.asarray(a) - z) * m, z + (np.asarray(b) - z) * m, n) for rgb, seg, a, b, n in s.walls]; return s


def core(osm, geom):
    """What stops a walker: the ground floor walls, just inside the ones that are drawn."""
    s = build(osm, geom, 0.); return shapely.buffer(shapely.union_all(s.solid), -.25, join_style='mitre') if s.solid else None


def peak(s): return max(p[2] for v in s.part.values() for t in v for p in t) - s.z


def load(): SITES.update(json.load(open(f'{WORK}/worship.json')))


def find(B, T, keep, base, h, src):
    import geopandas as gpd
    import pandas as pd
    import pyarrow.compute as pc
    import pyarrow.parquet as pq
    G = B.geometry.values; ids = np.array([key(o, g) for o, g in zip(B.osm, B.geometry)], object); at = {o: i for i, o in enumerate(ids) if o}; area = shapely.area(G); mid = shapely.centroid(G); part = (B.src == 'part').values; out = {}; taken = np.zeros(len(B), bool)
    j = np.nonzero(shapely.dwithin(mid, shapely.Point(27005, 27667), 15) & (area > 500) & ~part)[0]; photo = {o: at[o] for o in PHOTO if o in at} | ({ids[j[0]]: j[0]} if len(j) else {}); tree = shapely.STRtree(mid)
    for o, i in photo.items():
        f, high, fn = PHOTO.get(o) or PHOTO['auto:temenggong']; s = Site(max(shapely.get_parts(G[i]), key=shapely.area), 0., f, 1, isinstance(f, float)); fn(s); mine = high or round(peak(s), 1)
        if src[i] != 0 or abs(h[i] / mine - 1) > .15: h[i] = mine; src[i] = 4         # a mapped height is kept when the photos agree with it
        keep[i] = True; base[i] = 0; out[o] = ['photo', f, float(h[i]), '']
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
    json.dump(out, open(f'{WORK}/worship.json', 'w')); c = [v[0] for v in out.values()]; print('places of worship:', {k: c.count(k) for k in ('photo', *KINDS)}, 'not found:', [o for o in PHOTO if o not in at and o != 'auto:temenggong'])
