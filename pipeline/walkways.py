"""Pedestrian structures: footbridges with stairs, covered walkways, bus stops. Writes data/work/street.pkl.

Positions come from LTA (bus stops) and OSM (bridges, stairs, walkways). Dimensions of the structures are standard sizes, not surveyed."""
import heapq
import json
import pickle
from collections import defaultdict
import geopandas as gpd
import numpy as np
import shapely
import sites
from buildings.kit.bridge import runs
from roads import passages
from common import *
from decor import CITY as DECOR

T = Terrain()
CANOPY, STEEL, PANEL, ADVERT, RAIL, TREAD, SIGN, DECK, SIDE = 38, 39, 40, 41, 42, 43, 44, 35, 37
CLEAR = 5.7                 # deck height over a road
tris, tm, posts = [], [], []   # triangles, their material, and (x, y, half, z0, z1)


def quad(mat, a, b, c, d): tris.extend(((a, b, c), (a, c, d))); tm.extend((mat, mat))


def box(mat, c, t, hl, hw, z0, z1):
    """Box centred on c, hl along unit vector t and hw across it."""
    c, t = np.asarray(c), np.asarray(t); n = np.array([-t[1], t[0]])
    p = [c - t * hl - n * hw, c + t * hl - n * hw, c + t * hl + n * hw, c - t * hl + n * hw]
    lo, hi = [(*q, z0) for q in p], [(*q, z1) for q in p]
    quad(mat, *hi)
    for i in range(4): j = (i + 1) % 4; quad(mat, lo[i], lo[j], hi[j], hi[i])
    quad(mat, *lo[::-1])


def sides(q, w):
    d = np.gradient(q, axis=0) if len(q) > 1 else np.array([[1., 0]]); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]
    n = np.c_[-d[:, 1], d[:, 0]] * w
    return q + n, q - n, d


def strip(mat, a, za, b, zb):
    for i in range(len(a) - 1): quad(mat, (*a[i], za[i]), (*a[i + 1], za[i + 1]), (*b[i + 1], zb[i + 1]), (*b[i], zb[i]))


def slab(mat, q, z, half, th, side=None):
    l, r, _ = sides(q, half); strip(mat, r, z, l, z); side = side or mat
    strip(side, l, z, l, z - th); strip(side, r, z - th, r, z); strip(side, l, z - th, r, z - th)


def railing(q, z, half):
    for e in sides(q, half)[:2]:
        for lo, hi in ((1.0, 1.1), (.66, .71), (.3, .35)): strip(RAIL, e, z + lo, e, z + hi)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    for e in sides(q, half)[:2]:
        for u in np.arange(0, s[-1] + .01, 3.): zz = np.interp(u, s, z); posts.append((np.interp(u, s, e[:, 0]), np.interp(u, s, e[:, 1]), .035, zz, zz + 1.1))


def cover(q, z, half, step=4.5, foot=None):
    """A roof 2.7 m above z on pairs of slim posts."""
    slab(CANOPY, q, z + 2.75, half + .25, .14)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; l, r, _ = sides(q, half)
    for u in np.linspace(.3, max(s[-1] - .3, .3), max(2, int(s[-1] / step) + 1)):
        for e in (l, r): x, y, zz = [np.interp(u, s, v) for v in (e[:, 0], e[:, 1], z)]; posts.append((x, y, .06, zz - .2 if foot is None else zz, zz + 2.65))


def resample(p, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    s = np.unique(np.r_[d, np.arange(0, d[-1], step)]); s = s[np.r_[True, np.diff(s) > .15]]
    return np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])], s, d


L = gpd.read_parquet(f'{WORK}/lines.parquet'); lt = [json.loads(s) for s in L.tags]; nl = [json.loads(s) for s in L.nodes]
geo = L.geometry.values; pts = [shapely.get_coordinates(g) for g in geo]
FOOT = ('footway', 'path', 'cycleway', 'steps', 'pedestrian')
yes = lambda t, k: t.get(k, 'no') != 'no'
def num(t, k, d):
    try: return float(t.get(k, d))
    except ValueError: return d
buried = lambda t: yes(t, 'tunnel') or num(t, 'layer', 0) < 0 or t.get('location') == 'underground'
HALF = dict(motorway=7, trunk=5.5, primary=5.3, secondary=4.5, tertiary=4, residential=3.3, unclassified=3.3, service=2.2, motorway_link=3.5, trunk_link=3.5, primary_link=3.3, secondary_link=3, tertiary_link=3, busway=3.5)
road = [i for i, t in enumerate(lt) if t.get('highway') in HALF and not buried(t)]
flat = [i for i in road if not yes(lt[i], 'bridge')]
crossed = [geo[i] for i in flat if lt[i]['highway'] != 'service'] + [g for g, t in zip(geo, lt) if t.get('railway') in ('rail', 'light_rail', 'subway') and not buried(t) and not yes(t, 'bridge')]
XT = shapely.STRtree(crossed); XR = shapely.STRtree([g if t.get('railway') in ('rail', 'light_rail', 'subway') and not buried(t) else shapely.LineString() for g, t in zip(geo, lt)])
KERB = pickle.load(open(f'{WORK}/ground.pkl', 'rb'))['polys']; KERB = shapely.STRtree(np.concatenate([KERB[k] for k in ('express', 'major', 'minor')]))      # carriageways as far as their real kerbs
RAISED = [v for v in pickle.load(open(f'{WORK}/raised.pkl', 'rb')) if v[2] != 'rail']; RAT = shapely.STRtree([v[0] for v in RAISED])
def road_top(p, reach):
    """Height of the nearest raised road within `reach` of its edge, for each point, or nan."""
    out = np.full(len(p), np.nan); g = shapely.points(p); a, b = RAT.query(g, predicate='dwithin', distance=30.)
    if not len(a): return out
    d = shapely.distance(g[a], RAT.geometries[b]) - np.array([RAISED[k][1] for k in b])
    for k in np.argsort(-d):
        if d[k] < reach: v = RAT.geometries[b[k]]; out[a[k]] = shapely.get_coordinates(shapely.line_interpolate_point(v, shapely.line_locate_point(v, g[a[k]])), include_z=True)[0, 2]
    return out
NET = [w for w in pickle.load(open(f'{WORK}/network.pkl', 'rb')).values() if len(w['xy']) > 1 and w['cls'] in ('express', 'major', 'minor')]; NT = shapely.STRtree([shapely.LineString(w['xy']) for w in NET])
def passed(g):
    """(distance along g, height of the road) for every road that g passes over."""
    out = []
    for b in NT.query(g, predicate='crosses'):
        for x in shapely.points(shapely.get_coordinates(shapely.intersection(g, NT.geometries[b]))):
            h = float(np.interp(shapely.line_locate_point(NT.geometries[b], x), NET[b]['d'], NET[b]['z']))
            if not NET[b]['roof'] or 0 < float(T(x.x, x.y)) - h < 5.: out.append((shapely.line_locate_point(g, x), h))      # over a tunnel only at its mouth, where there is no room for a roof yet
    return out
on_road = lambda x, y: len(KERB.query(shapely.Point(x, y), predicate='intersects')) > 0

# --- footbridges. Height is shared out by distance: decks stay level and the stairs do the climbing.
decks = defaultdict(list)
deck = [i for i, t in enumerate(lt) if t.get('highway') in FOOT and yes(t, 'bridge') and not buried(t) and len(pts[i]) == len(nl[i]) and geo[i].length > 1]
at = defaultdict(list)
for i, t in enumerate(lt):
    if 'highway' in t and not buried(t) and len(pts[i]) == len(nl[i]):
        for n in set(nl[i]): at[n].append(i)
OWN = {w: n for n, b in sites.BRIDGES.items() for c in b.ways for w in c}; osm = L.osm.values
def title(i): return OWN.get(osm[i]) or next((n for n in (lt[i].get('name'), lt[i].get('bridge:name')) if n in sites.BRIDGES and not sites.BRIDGES[n].ways), '')
# Bridges in buildings/ that know the shape of their own deck. Whatever joins them, even half way along, meets them at that height.
own, held = {}, {}                                                  # way: bridge, and node: height of the deck there
for name, b in sites.BRIDGES.items():
    if not b.profile: continue
    own.update({i: name for i in deck if title(i) == name}); byid = {osm[i]: i for i in own}
    for c in b.ways or [[osm[i]] for i in own if own[i] == name]:
        c = [byid[w] for w in c if w in byid]
        if not c: continue
        back = [len(c) > 1 and nl[c[0]][0] in (nl[c[1]][0], nl[c[1]][-1])]
        for i, j in zip(c[:-1], c[1:]): back.append(nl[j][-1] == nl[i][0 if back[-1] else -1])
        p = [pts[i][::-1] if r else pts[i] for i, r in zip(c, back)]; ids = [nl[i][::-1] if r else nl[i] for i, r in zip(c, back)]
        p = np.concatenate([p[0]] + [v[1:] for v in p[1:]]); ids = sum([v[1:] for v in ids[1:]], list(ids[0]))
        cut = [0, *(k for k in range(1, len(ids) - 1) if ids[k] in held), len(ids) - 1]                     # it may cross a deck laid before it
        for v, w in zip(cut[:-1], cut[1:]):
            r, e, d = resample(p[v:w + 1], 3.); r[-1], e[-1] = p[w], d[-1]; over = passed(shapely.LineString(p[v:w + 1]))
            z = b.profile(r, T(r[:, 0], r[:, 1]), over, held.get(ids[v]), held.get(ids[w])); decks[name].append(np.c_[r, z])
            for n, h in zip(ids[v:w + 1], np.interp(d, e, z)): held.setdefault(n, float(h))
# A path mapped beside a road bridge is its pavement: it takes the road's height, and the paths and stairs joined to it run down from there.
fixed, climb, joined = {}, dict(held), set()
for i in deck:
    q, u, _ = resample(pts[i], 6.); z = road_top(q, 4.)
    if title(i) or np.isfinite(z).mean() < .6: continue
    k = np.isfinite(z); z = np.interp(u, u[k], z[k]) + .12
    if any(.6 < np.interp(v, u, z) - h < 4.3 for v, h in passed(geo[i])): continue      # it crosses a road down there: a footbridge of its own, close to the other
    fixed[i] = (q, u, z)
for i, (q, u, z) in fixed.items():
    for n, h in ((nl[i][0], z[0]), (nl[i][-1], z[-1])): climb[n] = max(climb.get(n, -99), h)
todo = [(-h, str(n), n) for n, h in climb.items()]; heapq.heapify(todo)
while todo:
    h, _, n = heapq.heappop(todo); h = -h
    if h < climb[n]: continue
    for i in at[n]:
        t = lt[i]
        if i in own or i in fixed and i not in joined or t['highway'] not in FOOT or yes(t, 'bridge') or t.get('footway') == 'crossing' or t.get('indoor') == 'yes': continue
        q, u, d = resample(pts[i], 6.); g = T(q[:, 0], q[:, 1]) + .22; s = np.abs(u - d[nl[i].index(n)])
        z = np.maximum(h - s * (.6 if t['highway'] == 'steps' or 'step_count' in t else .11), g)
        if nl[i][0] in held and nl[i][-1] in held: z = np.maximum(np.interp(u, [0, d[-1]], [held[nl[i][0]], held[nl[i][-1]]]), g)      # a short cut between two decks
        if (z - g).max() < .4: continue                               # as good as level: the path on the ground will do
        if i in joined: z = np.maximum(z, fixed[i][2])
        fixed[i] = (q, u, z); joined.add(i)
        for m, v in zip(nl[i], np.interp(d, u, z)):
            if v > climb.get(m, float(T(*pts[i][nl[i].index(m)])) + .4): climb[m] = float(v); heapq.heappush(todo, (-float(v), str(m), m))
for i in joined:                                                    # keep only the part that is off the ground
    q, u, z = fixed[i]; k = np.nonzero(z - T(q[:, 0], q[:, 1]) > .25)[0]; k = slice(max(k[0] - 1, 0), k[-1] + 2); fixed[i] = (q[k], u[k], z[k])
deck = [i for i in deck if i not in fixed and i not in own]
ds, stairs, todo = set(deck), set(), [n for i in deck for n in nl[i]]
seen = set(todo)
while todo:
    n = todo.pop()
    for i in at[n]:
        if i in ds or i in stairs or i in fixed or yes(lt[i], 'bridge'): continue
        ends = [m for m in (nl[i][0], nl[i][-1]) if m != n]
        landing = lt[i]['highway'] in FOOT and geo[i].length < 9 and any(lt[j]['highway'] == 'steps' and j != i and j not in stairs for m in ends for j in at[m]) and any(j in stairs for j in at[n])
        if lt[i]['highway'] == 'steps' and n in (nl[i][0], nl[i][-1]) or landing:
            stairs.add(i)
            for m in nl[i]:
                if m not in seen: seen.add(m); todo.append(m)
use = ds | stairs; steps = lambda i: lt[i]['highway'] == 'steps'
raised = lambda t: t.get('indoor') == 'yes' or t.get('highway') == 'corridor' or str(t.get('level', '0')).split(';')[0] not in ('0', '')
adj, ground, high, pos = defaultdict(list), set(), {}, {}
for i in use:
    p, H = pts[i], CLEAR * max(num(lt[i], 'layer', 1), 1)
    # crossing points become extra nodes so that the deck is level over the carriageway
    n = list(nl[i]); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; extra = []
    if i in ds:
        for k in XT.query(geo[i], predicate='intersects'):
            for x in shapely.get_coordinates(shapely.intersection(geo[i], crossed[k])):
                u = shapely.line_locate_point(geo[i], shapely.Point(x)); extra += [max(u - 6, 0), min(u + 6, d[-1])]
    over = np.array([[np.interp(u, d, p[:, k]) for k in (0, 1)] for u in extra]).reshape(-1, 2); top_ = np.nan_to_num(road_top(over, .5) - T(over[:, 0], over[:, 1])) if len(over) else np.zeros(0); H += max(top_.max(initial=0), 0)      # the road below may itself be on a ramp
    if i in ds and (below := passed(geo[i])):                       # better still, the heights of the very roads it passes over
        e = T(p[[0, -1], 0], p[[0, -1], 1]); need = max(h + 5.5 - np.interp(v, [0, d[-1]], e) for v, h in below); train = any(yes(lt[j], 'railway') for j in XR.query(geo[i], predicate='crosses'))
        H = max(need, H if train else 4.5); extra += [w for v, _ in below for w in (max(v - 6, 0), min(v + 6, d[-1]))]
    s = np.r_[d, extra]; ids = n + [(i, k) for k in range(len(extra))]; o = np.argsort(s, kind='stable'); s = s[o]; ids = [ids[k] for k in o]
    for k in ids:
        if isinstance(k, tuple): high[k] = H
    for m, u in zip(n, d):
        if any(abs(u - e) < .5 for e in extra): high[m] = H
    w = 1. if steps(i) else .04
    for a, b, l in zip(ids[:-1], ids[1:], np.diff(s)): adj[a].append((b, l * w + 1e-4)); adj[b].append((a, l * w + 1e-4))
    pos[i] = (ids, s)
for n in list(adj):
    if not isinstance(n, tuple) and any(j not in use and not yes(lt[j], 'bridge') and not raised(lt[j]) and lt[j]['highway'] not in ('elevator', 'construction', 'proposed') for j in at[n]): ground.add(n)
comp = {}
for n in adj:
    if n in comp: continue
    comp[n] = n; q = [n]
    while q:
        for m, _ in adj[q.pop()]:
            if m not in comp: comp[m] = n; q.append(m)
tall = {comp[n] for n in high}
for i in stairs:                       # stairs up to a deck that crosses no road, e.g. between buildings
    if steps(i) and comp[nl[i][0]] not in tall:
        for n in (nl[i][0], nl[i][-1]):
            if any(j in ds for j in at[n]): high[n] = CLEAR
tall = {comp[n] for n in high}
def spread(src):
    out, pq = {}, [(0., k, n) for k, n in enumerate(src)]; c = len(pq); heapq.heapify(pq)
    while pq:
        d, _, n = heapq.heappop(pq)
        if n in out: continue
        out[n] = d
        for m, w in adj[n]:
            if m not in out: c += 1; heapq.heappush(pq, (d + w, c, m))
    return out
ground -= set(high); dg, dh = spread([n for n in ground]), spread(list(high))
top = {}
for n in high: top[comp[n]] = max(top.get(comp[n], 0), high[n])
def lift(n):
    if comp[n] not in tall: return .25 if n in dg else CLEAR
    if n in high: return high[n]
    return top[comp[n]] * (dg[n] / (dg[n] + dh[n]) if n in dg else 1)
spans = []          # footbridge decks as centre lines, heights and half widths, for the stations they reach
nd = nb = astray = 0; named, tips = defaultdict(list), defaultdict(list)          # centre lines of the bridges modelled in buildings/bridges, and where each lands
for i in ds:
    if title(i): tips[title(i)] += [pts[i][0], pts[i][-1]]
for n, v in tips.items(): v = np.array(v); far = np.hypot(*(v[:, None] - v[None]).transpose(2, 0, 1)); tips[n] = v[list(np.unravel_index(far.argmax(), far.shape))]
beside = [shapely.LineString(pts[i]).buffer(18) for i in [*ds, *own] if title(i)]; shown = []             # the decks of those bridges, and the footways along them, are drawn from as far away as their steel
for i in [*use, *fixed]:
    p = pts[i]; t = lt[i]
    if i in fixed: q, u, zz = fixed[i]; z = np.zeros(2); ids, s = nl[i][:2], u[[0, -1]]
    else: ids, s = pos[i]; z = np.array([lift(n) for n in ids])
    if i not in fixed: q, u, _ = resample(p, 6.)
    e = T(p[[0, -1], 0], p[[0, -1], 1]); rise = np.interp(u, s, z)
    name = title(i) if i in ds else ''
    if name and sites.BRIDGES[name].straight: rise = rise * 0
    base = np.interp(u, [0, u[-1]], e) if rise.max() > 1 or i in ds else T(q[:, 0], q[:, 1])
    if i not in fixed: zz = base + rise + .1
    if i in ds and not name:                                        # clear of every road below, whatever joins it on the way
        for v, h in passed(geo[i]): zz = zz + np.maximum(h + 5.3 - np.maximum(np.abs(u - v) - 5, 0) * .35 - zz, 0) * np.clip(np.minimum(u, u[-1] - u) / 3, 0, 1)
    half = np.clip(num(t, 'width', 2.8 if i in ds else 2.2), 1.2, 8) / 2
    if name:
        b = sites.BRIDGES[name]; half, level = b.wide / 2, b.level
        if level: far = np.hypot(*(q[:, None] - tips[name][None]).transpose(2, 0, 1)); k = np.clip(far.min(1) / 50, 0, 1); k = k * k * (3 - 2 * k); zz = T(*tips[name][far.argmin(1)].T) * (1 - k) + level * k + .1
    if i in ds and not steps(i) and len(q) > 2:                      # the river is drawn on the ground, which climbs towards the banks: the deck stays above it, right across
        l, r, _ = sides(q, half); g = np.max([T(*e.T) for e in (q, l, r)], 0) + .45; g[[0, -1]] = zz[[0, -1]]; zz = np.maximum(zz, g)
    covered = t.get('covered') == 'yes'
    if steps(i) and zz.min() - T(*q[zz.argmin()]) < 1.5:                # some are mapped as far as the middle of the road: they end at its kerb
        g = shapely.LineString(q); r = shapely.union_all(KERB.geometries[KERB.query(g, predicate='intersects')]); foot = 0 if zz[0] < zz[-1] else -1
        if r.intersects(shapely.Point(q[foot])):
            left = max((p for p in shapely.get_parts(g.difference(r.buffer(.3))) if p.length > .5), key=lambda p: p.length, default=None); astray += 1
            if left is None or left.length < 2.5 or left.length < .35 * g.length: continue
            q = shapely.get_coordinates(left); zz = np.interp(np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))] / left.length, [0, 1], [zz[0], zz[-1]]); u = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; rise = zz - T(q[:, 0], q[:, 1]); base = T(q[:, 0], q[:, 1])
    near = np.zeros(len(q), bool)
    if steps(i) and abs(zz[-1] - zz[0]) > .4:
        k = max(2, int(abs(zz[-1] - zz[0]) / .2)); v = np.linspace(u[0], u[-1], k + 1); h = np.linspace(zz[0], zz[-1], k + 1)
        x = np.c_[np.interp(v, u, q[:, 0]), np.interp(v, u, q[:, 1])]; l, r, _ = sides(x, half)
        for a in range(k):
            hi = max(h[a], h[a + 1]); lo = min(h[a], h[a + 1]); e = a if h[a + 1] > h[a] else a + 1
            quad(TREAD, (*r[a], hi), (*r[a + 1], hi), (*l[a + 1], hi), (*l[a], hi)); quad(SIDE, (*r[e], lo), (*l[e], lo), (*l[e], hi), (*r[e], hi))
        for e in (l, r): strip(SIDE, e, h - .35, e, h + .12)
        strip(SIDE, l, h - .35, r, h - .35); nb += 1
    else:
        k = len(tris); nd += 1
        if i in ds: spans.append((q[:, :2].copy(), np.array(zz, float), float(half)))
        ends = [u[-1] * (w > 0) for w in (0, 1) if i in joined and nl[i][-w] in held]
        if ends:                                                    # it meets a raised walk: thin there, in short lengths, so that its own sides do not bar the way along that walk
            v = np.unique(np.r_[u, *[np.abs(e - np.arange(0, min(4.5, u[-1]), .75)) for e in ends]]); v = v[np.r_[True, np.diff(v) > .05]]
            q, zz, u = np.c_[np.interp(v, u, q[:, 0]), np.interp(v, u, q[:, 1])], np.interp(v, u, zz), v; near = np.min([np.abs(u - e) for e in ends], 0) < 3.8
        th = np.maximum(zz - T(q[:, 0], q[:, 1]) + .4, .3) if i in fixed and not yes(t, 'bridge') else np.full(len(q), .55 if rise.max() > 1 or i in fixed else .3)
        thin = near[1:] | near[:-1]
        for a in np.nonzero(thin)[0]: slab(DECK, q[a:a + 2], zz[a:a + 2], half, .25, SIDE)
        for g in np.split(np.arange(len(thin)), np.nonzero(np.diff(thin))[0] + 1):
            if len(g) and not thin[g[0]]: slab(DECK, q[g[0]:g[-1] + 2], zz[g[0]:g[-1] + 2], half, th[g[0]:g[-1] + 2], SIDE)
        if i in ds and any(shapely.LineString(q).within(z) for z in beside): shown += [k, len(tris)]
    if name: named[name].append(np.c_[q, zz]); continue
    if i in joined:
        k = np.nonzero((zz - T(q[:, 0], q[:, 1]) > .6) & ~near)[0]
        if len(k) and k[-1] > k[0]: railing(q[k[0]:k[-1] + 1], zz[k[0]:k[-1] + 1], half - .05)
        continue
    railing(q, zz, half - .05)
    if covered: cover(q, zz, half - .05, foot=0)
    if rise.max() > 2.5:
        for v in np.unique(np.r_[np.arange(1., u[-1], 14.), max(u[-1] - 1, 1)]):
            x, y, h, g = [np.interp(v, u, w) for w in (q[:, 0], q[:, 1], zz, base)]
            if h - g > 2.4 and not on_road(x, y): posts.append((x, y, .3, float(T(x, y)) - .5, h - .4))
for name, v in decks.items():
    for p in v:
        k = len(tris)
        for q, w in runs(p, sites.BRIDGES[name].width(p) / 2): slab(DECK, q[:, :2], q[:, 2], w[:, None], .45, SIDE)      # thinner than what stops a walker, so that one run does not bar the way to the next
        shown += [k, len(tris)]; named[name].append(p)
print('pavements on road bridges', len(fixed)); print('stairs left out of the road', astray); print('footbridge decks', nd, 'stairs', nb, 'crossing something', len(tall))

# --- covered walkways, outside buildings only
B = gpd.read_parquet(f'{WORK}/buildings.parquet').reset_index(drop=True); solid = B.keep.values & ~(B.kind.values == 'roof') & (B.base.values <= 0)
BT = shapely.STRtree(B.geometry.values[solid]); roofs = shapely.STRtree(B.geometry.values[B.keep.values & (B.kind.values == 'roof')])
nw = 0; LANES = shapely.STRtree([shapely.buffer(r[0], r[1] + .5, cap_style='flat') for r in passages.roads() if not r[3] and r[2][:, 2].min() < T(*r[2][0, :2]) + 2.5])      # main roads on the ground: a roof this low ends at the kerb
for i, t in enumerate(lt):
    if i in use or t.get('covered') != 'yes' or t.get('highway') not in ('footway', 'path', 'pedestrian') or t.get('footway') == 'crossing' or buried(t) or yes(t, 'bridge') or raised(t): continue
    g = geo[i]; hit = np.r_[BT.geometries[BT.query(g, predicate='intersects')], roofs.geometries[roofs.query(g, predicate='intersects')]]
    lanes = np.r_[LANES.geometries[LANES.query(g, predicate='intersects')], KERB.geometries[KERB.query(g, predicate='intersects')]]
    if len(lanes): g = shapely.difference(g, shapely.union_all(lanes))
    if len(hit): g = shapely.difference(g, shapely.union_all(shapely.buffer(hit, .3)))
    for g in shapely.get_parts(g):
        if g.geom_type != 'LineString' or g.length < 3: continue
        q, u, _ = resample(shapely.get_coordinates(g), 12.); cover(q, T(q[:, 0], q[:, 1]) + .05, np.clip(num(t, 'width', 2.4), 1.5, 6) / 2, 5.); nw += 1
print('covered walkways', nw)

# --- bus stops: LTA position, turned to face the nearest road
S = gpd.read_file(f'{RAW}/lta_busstop.geojson').to_crs(CRS); big = [i for i in road if lt[i]['highway'] not in ('motorway', 'service', 'motorway_link')]
RT = shapely.STRtree(geo[big]); xy = shapely.get_coordinates(S.geometry.values); near = RT.nearest(S.geometry.values); ns = 0
for c, k, roof, taken in zip(xy, near, S.BUS_ROOF_NUM.astype(str), S.geometry.values):
    g = geo[big[k]]; t = lt[big[k]]; u = shapely.line_locate_point(g, shapely.Point(c)); a, b = [shapely.get_coordinates(shapely.line_interpolate_point(g, v))[0] for v in (max(u - 4, 0), min(u + 4, g.length))]
    o = shapely.get_coordinates(shapely.line_interpolate_point(g, u))[0]; d = (b - a) / max(np.hypot(*(b - a)), .01); n = np.array([-d[1], d[0]]); off = (c - o) @ n
    if abs(off) > 30 or np.hypot(*(b - a)) < .5: continue
    sg = 1 if off >= 0 else -1; n = n * sg                     # n points from the road to the stop
    edge = max(HALF[t['highway']], num(t, 'lanes', 0) * 1.7)
    c = c + n * max(edge + 1.9 - abs(off), 0); z = float(T(*c)) + .05; up = road_top(c[None], 3.)[0]
    if up > z + .5: continue                                    # the stop would hang beside a ramp
    kerb = c - n * 1.35; pole = kerb + d * 5.6
    posts.append((*pole, .05, z - .3, z + 3.)); box(SIGN, pole + d * .3, d, .3, .03, z + 2.3, z + 3.)
    if roof in ('0', 'NIL', 'None', 'nan', '') or len(roofs.query(shapely.Point(c).buffer(2), predicate='intersects')): continue
    SH, AD = DECOR['shelter'], DECOR['shelter']['advert']
    ns += 1; slab(PANEL, np.array([c - d * SH['length'] / 2, c + d * SH['length'] / 2]), np.array([z + .12] * 2), SH['halfWidth'], .3)
    slab(CANOPY, np.array([c - d * (SH['length'] / 2 + .2), c + d * (SH['length'] / 2 + .2)]), np.array([z + SH['roofHeight']] * 2), SH['canopyHalfWidth'], SH['roofThickness'], SIGN)
    for v in (-4.6, -1.5, 1.5, 4.6): posts.append((*(c + d * v + n * 1.1), SH['postRadius'], z, z + SH['postHeight']))
    for v in (-2.9, .1): box(STEEL, c + d * v + n * .65, d, 1.2, .2, z + .5, z + .58); [posts.append((*(c + d * (v + w) + n * .65), .05, z, z + .5)) for w in (-.9, .9)]
    box(ADVERT, c + d * AD['along'] + n * AD['across'], n, AD['halfLong'], AD['halfThick'], z + AD['bottom'], z + AD['top'])
    box(PANEL, c + d * -1.5 + n * 1.12, d, 3., .03, z + .9, z + 2.1)
print('bus stops', len(S), 'with shelter', ns)

# --- unlabelled small buildings on residential land are houses, which carry pitched roofs
A = gpd.read_parquet(f'{WORK}/areas.parquet'); R = A.geometry.values[[json.loads(s).get('landuse') == 'residential' for s in A.tags]]
ar = shapely.area(B.geometry.values); small = np.nonzero((B.kind.values == 'other') & (ar > 45) & (ar < 420) & (B.h.values < 13) & (B.h.values > 4))[0]
house = B.kind.values == 'landed'; house[small[np.unique(shapely.STRtree(R).query(shapely.centroid(B.geometry.values[small]), predicate='within')[0])]] = True
print('houses', int(house.sum()))
D = np.round(np.array(tris, 'f8'), 3); print('triangles', len(D), 'posts', len(posts))
posts = np.array(posts, 'f8'); stand = passages.clear(posts); print('posts taken out of the road', (~stand).sum(), 'of', len(stand)); posts = posts[stand]
mark = np.zeros(len(D), bool)
for a, b in zip(shown[::2], shown[1::2]): mark[a:b] = True
print('landmark bridge decks', len(shown) // 2, 'triangles', mark.sum())
pickle.dump(dict(spans=spans, tris=D, mat=np.array(tm), far=mark, posts=posts, house=house, named=dict(named)), open(f'{WORK}/street.pkl', 'wb'))
