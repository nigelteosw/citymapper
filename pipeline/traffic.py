"""Lanes for moving traffic, and street lamps. Writes traffic.bin and lamps.bin, and their checksums into the manifest. Runs last.

Roads come from ground.py's solved network, so vehicles and lamps sit on the same surface as is drawn. Speed limits, lanes, one-way streets and
traffic lights are OpenStreetMap's; lamp positions are LTA's. Which way a lamp's arm points and how tall it is follow from the nearest road."""
import gzip
import json
import math
import pickle
import zlib
from collections import defaultdict
import geopandas as gpd
import numpy as np
import osmium
import pandas as pd
import shapely
from roads import signs
from roads.posts import Roadside
from common import *

LIMIT = dict(motorway=90, trunk=70, motorway_link=50, trunk_link=50, primary=60, secondary=60)      # km/h where OSM has none; 50 elsewhere, the general limit
CLS = dict(minor=0, major=1, express=2)
T = Terrain()


def tagint(t, k):
    try: return int(float(t[k]))
    except (KeyError, ValueError): return 0


LONGEST = 250.


def simplify(p, tol=.2):
    """Douglas-Peucker in three dimensions: height counts double, so that ramps keep their shape."""
    q = p * [1, 1, 2]; keep = np.zeros(len(p), bool); keep[[0, -1]] = True; todo = [(0, len(p) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2: continue
        d = q[b] - q[a]; v = q[a + 1:b] - q[a]; u = np.clip(v @ d / max(d @ d, 1e-9), 0, 1); e = np.linalg.norm(v - u[:, None] * d, axis=1); k = int(e.argmax())
        if e[k] > tol: k += a + 1; keep[k] = True; todo += [(a, k), (k, b)]
    return p[keep]


def build():
    """Pieces of road between junctions: end nodes, points, and (class, limit, lanes, one-way, half width in 1/8 m)."""
    N = pickle.load(open(f'{WORK}/network.pkl', 'rb')); ways = []
    # the middle of the road as measured lies beside the mapped line. Roads that meet agree on how far beside: the widest class there decides
    shift, tips = {}, defaultdict(list); laid = {n for w in N.values() if w['planned'] and not w['slip'] for n in (w['nodes'][0], w['nodes'][-1])}      # tunnels are laid out to meet exactly, so the others come to them
    for i, w in N.items():
        if w['cls'] not in CLS or w['lane'] is None or len(w['xy']) < 2: continue
        u, l, r = w['lane']; v = np.gradient(w['xy'], axis=0); v /= np.maximum(np.hypot(*v.T), 1e-6)[:, None]; shift[i] = np.c_[-v[:, 1], v[:, 0]] * np.interp(w['d'], u, (l - r) / 2)[:, None]
        for e in (0, -1):
            if w['nodes'][e] not in laid or w['planned'] and not w['slip']: tips[w['nodes'][e]].append((CLS[w['cls']], shift[i][e]))
    tips = {n: np.mean([s for c, s in v if c == max(c for c, _ in v)], 0) for n, v in tips.items()}
    for i, w in N.items():
        t = w['tags']; h = t.get('highway')
        if w['cls'] not in CLS or h in ('raceway', 'track') or t.get('access') in ('no', 'private') or t.get('motor_vehicle') in ('no', 'private'): continue
        one = t.get('oneway') in ('yes', '-1', 'true') or h == 'motorway' or t.get('junction') in ('roundabout', 'circular') or h.endswith('_link') and t.get('oneway') != 'no'
        n = tagint(t, 'lanes') or (max(1, round(w['half'] / 1.75)) if w['cls'] in ('express', 'major') else 1 if one else 2)
        kmh = min(max(tagint(t, 'maxspeed') or LIMIT.get(h, 50), 10), 110)
        k = np.abs(w['d'][:, None] - w['points'][None]).argmin(0);        # mapped points; samples were added between them
        p = np.c_[w['xy'], w['z']]; half = w['half']; nd = list(w['nodes'])
        if i in shift:
            half = float(np.median(w['lane'][1] + w['lane'][2])) / 2; o = shift[i].copy(); d = w['d']
            for e, near in () if w['planned'] else ((0, d - d[0]), (-1, d[-1] - d)): o += np.clip(1 - near / min(25., max(d[-1] / 2, .1)), 0, 1)[:, None] * (tips[nd[e]] - shift[i][e])
            p[:, :2] += o
        else:
            for e in (0, -1): p[e, :2] += tips.get(nd[e], 0)
        if t.get('oneway') == '-1': p, nd, k = p[::-1], nd[::-1], len(p) - 1 - k[::-1]
        ways.append((nd, k, p, (CLS[w['cls']], kmh, min(n if one else max(2, n), 8), int(one), min(round(half * 8), 255))))
    use = defaultdict(int)
    for nd, *_ in ways:
        for j, n in enumerate(nd): use[n] += 1 if j in (0, len(nd) - 1) else 2
    pieces = []
    for nd, k, p, a in ways:
        cut = [j for j, n in enumerate(nd) if j in (0, len(nd) - 1) or use[n] > 2]
        for u, v in zip(cut[:-1], cut[1:]): pieces.append([nd[u], nd[v], p[k[u]:k[v] + 1], a])
    # join pieces that merely continue one another
    ends = defaultdict(list)
    for j, (a, b, _, _) in enumerate(pieces): ends[a].append(j); ends[b].append(j)
    for n in list(ends):
        js = ends[n]
        if len(js) != 2 or js[0] == js[1]: continue
        i, j = js; A, B = pieces[i], pieces[j]
        if A[3] != B[3]: continue
        if A[1] != n and B[1] == n: A, B, i, j = B, A, j, i
        if A[1] != n: A = [A[1], A[0], A[2][::-1], A[3]] if not A[3][3] else None
        if A and B[0] != n: B = [B[1], B[0], B[2][::-1], B[3]] if not B[3][3] else None
        if not A or not B or A[0] == B[1]: continue
        pieces[i] = [A[0], B[1], np.r_[A[2], B[2][1:]], A[3]]; pieces[j] = None
        ends[B[1]] = [i if q == j else q for q in ends[B[1]]]
    # traffic comes and goes a road at a time, by where the road is: a tunnel of 4 km in one piece would empty all at once
    out = []
    for q in pieces:
        if not q or (ln := np.hypot(*np.diff(q[2][:, :2], axis=0).T).sum()) <= .5: continue
        m = max(1, math.ceil(ln / LONGEST)); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[2][:, :2], axis=0).T))]; at = lambda u: np.array([np.interp(u, s, q[2][:, c]) for c in range(3)]); ids = [q[0], *(('cut', len(out), j) for j in range(1, m)), q[1]]
        for j in range(m): a, b = ln * j / m, ln * (j + 1) / m; out.append([ids[j], ids[j + 1], np.r_[[at(a)], q[2][(s > a + .5) & (s < b - .5)], [at(b)]], q[3]])
    return out


def junctions(E):
    """For each end of each road: how far short of the junction traffic stops, and its turn at the traffic lights there."""
    ends = defaultdict(list)                                    # node -> (road, which end, direction leaving the node)
    for j, (a, b, p, _) in enumerate(E):
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; at = lambda u: np.array([np.interp(u, s, p[:, c]) for c in (0, 1)])
        ln = s[-1]; f = min(12, ln)
        ends[a].append((j, 0, at(f) - p[0, :2], ln)); ends[b].append((j, 1, at(ln - f) - p[-1, :2], ln))
    unit = lambda v: v / max(np.hypot(*v), 1e-6)
    trim = np.zeros((len(E), 2)); xy = {}
    for n, es in ends.items():
        for j, e, d, ln in es:
            xy[n] = E[j][2][-1 if e else 0]; d = unit(d); need = .6
            for i, f, c, _ in es:
                if (i, f) == (j, e) or len(es) < 3: continue
                c = unit(c); sin = abs(d[0] * c[1] - d[1] * c[0]); cos = d @ c
                if sin > .35: need = max(need, E[i][3][4] / 8 / max(sin, .5) + 2.2)
                elif cos > 0: need = max(need, 8.)              # two roads parting at a narrow angle
            trim[j, e] = min(need, ln * .42, 60)
    sig = []
    for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE).with_filter(osmium.filter.KeyFilter('highway')):
        if o.tags['highway'] == 'traffic_signals' or o.tags.get('crossing') == 'traffic_signals': sig.append(to_svy.transform(o.lon, o.lat))
    tree = shapely.STRtree(shapely.points(np.array(sig))); real = [n for n, es in ends.items() if len(es) > 2 and max(E[j][3][0] for j, *_ in es) < 2 or len(es) > 2 and any(E[j][3][0] < 2 for j, *_ in es)]
    near = tree.query(shapely.points(np.array([xy[n][:2] for n in real])), predicate='dwithin', distance=28)[0]; lit = {real[k] for k in near}
    # one junction of dual carriageways is several nodes joined by short stubs
    up = {n: n for n in lit}
    def root(n):
        while up[n] != n: up[n] = up[up[n]]; n = up[n]
        return n
    inner = set()
    for j, (a, b, p, _) in enumerate(E):
        if a in lit and b in lit and np.hypot(*np.diff(p[:, :2], axis=0).T).sum() < 48: up[root(a)] = root(b); inner.add(j)
    group = defaultdict(list)
    for n in lit: group[root(n)].append(n)
    phase = np.zeros((len(E), 2), int); light = {}
    for g, (r, ns) in enumerate(sorted(group.items(), key=lambda q: str(q[0]))):
        app = [(j, e, d) for n in ns for j, e, d, _ in ends[n] if j not in inner and (e == 1 or not E[j][3][3])]
        if len(app) < 2: continue
        best = max(app, key=lambda q: (E[q[0]][3][0], E[q[0]][3][4])); axis = math.atan2(best[2][1], best[2][0])
        side = [round((math.atan2(d[1], d[0]) - axis) / (math.pi / 2)) % 4 for _, _, d in app]; order = {s: k for k, s in enumerate(sorted(set(side)))}
        if len(order) < 2: continue
        for n in ns: light[n] = g + 1
        for (j, e, _), s in zip(app, side): phase[j, e] = 1 + order[s] | len(order) << 3
    for j in inner: trim[j] = np.minimum(trim[j], .3 * np.hypot(*np.diff(E[j][2][:, :2], axis=0).T).sum())
    return trim, phase, light, inner


def cols(*parts):
    """Integer columns, delta coded, low bytes then high bytes of all of them. Undone by `columns` in src/street/traffic.ts."""
    v = np.concatenate([np.diff(np.asarray(p, 'i8'), prepend=0) for p in parts]).astype('<i4').view('<u4'); z = (v << np.uint32(1)) ^ np.where(v >> np.uint32(31), np.uint32(0xffffffff), np.uint32(0))
    assert z.max() < 1 << 24; return b''.join(((z >> np.uint32(k)) & np.uint32(255)).astype('u1').tobytes() for k in (0, 8, 16))


def write(name, head, body):
    raw = np.array(head, '<u4').tobytes() + body; data = gzip.compress(raw, 9, mtime=0); open(f'{OUT}/{name}.next', 'wb').write(data); os.replace(f'{OUT}/{name}.next', f'{OUT}/{name}')
    print(name, head, len(data) // 1000, 'kB'); return f'{zlib.crc32(raw):08x}'


def traffic(E):
    trim, phase, light, inner = junctions(E)
    key = lambda q: (int(q[2][0, 1] // 500), int(q[2][0, 0] // 500)); order = sorted(range(len(E)), key=lambda j: key(E[j])); E = [E[j] for j in order]; trim, phase = trim[order], phase[order]; inner = {k for k, j in enumerate(order) if j in inner}
    ids = {}; pts = []
    for a, b, p, _ in E:
        for n, q in ((a, p[0]), (b, p[-1])):
            if n not in ids: ids[n] = len(ids); pts.append(q)
    pts = np.array(pts); q4 = lambda v: np.round(np.asarray(v) * 8).astype(int); q10 = lambda v: np.round((np.asarray(v) + 60) * 20).astype(int)
    # roads that meet need not do so at one point: an exit starts from its own lane
    beside = [q4(np.array([e[2][-k, c] for e in E])) - q4(pts[[ids[e[k]] for e in E], c]) for k in (0, 1) for c in (0, 1)]; print('ends beside their junction', int((np.abs(beside).max(0) > 4).sum()))
    mid = [simplify(p)[1:-1] for _, _, p, _ in E]; m = np.concatenate(mid); A = np.array([a for *_, a in E])
    body = cols(q4(pts[:, 0]), q4(pts[:, 1]), q10(pts[:, 2]), [light.get(n, 0) for n in ids], [ids[e[0]] for e in E], [ids[e[1]] for e in E], [len(k) for k in mid],
                A[:, 0] | A[:, 3] << 2 | np.array([j in inner for j in range(len(E))]) << 3, A[:, 1], A[:, 2], A[:, 4], *np.round(trim.T * 4).astype(int), *phase.T, *beside, q4(m[:, 0]), q4(m[:, 1]), q10(m[:, 2]))
    km = np.array([np.hypot(*np.diff(p[:, :2], axis=0).T).sum() for _, _, p, _ in E]) / 1000
    print('roads', len(E), 'km', km.sum().round(), 'by class', [round(km[A[:, 0] == c].sum()) for c in range(3)], 'junctions with lights', len(set(light.values())))
    return write('traffic.bin', [0x32524654, len(pts), len(E), len(m)], body)


def feet(p, N, lines, tree):
    """For posts at p: height of the foot, which way the nearest road lies, its class (-1 with none near), and whether the post is on a bridge."""
    half = np.array([w['half'] if w['lane'] is None else float(np.median(np.maximum(w['lane'][1], w['lane'][2]))) for w in N]); rank = np.array([{'service': 0, 'minor': 1, 'major': 2, 'express': 3}[w['cls']] for w in N])
    pt = shapely.points(p); a, b = tree.query(pt, predicate='dwithin', distance=26); d = shapely.distance(pt[a], lines[b]); edge = d - half[b] + np.where(rank[b] == 0, 6, 0)
    o = np.lexsort((edge, a)); a, b = a[o], b[o]; first = np.r_[True, a[1:] != a[:-1]]; near = np.full(len(p), -1); near[a[first]] = b[first]
    z = T(p[:, 0], p[:, 1]) + .1; turn = np.zeros(len(p)); size = np.where(near < 0, -1, rank[near]); on = np.zeros(len(p), bool)
    for i in np.nonzero(near >= 0)[0]:
        w = N[near[i]]; l = lines[near[i]]; u = shapely.line_locate_point(l, pt[i]); q = shapely.get_coordinates(shapely.line_interpolate_point(l, u))[0]; v = q - p[i]; e = np.hypot(*v)
        if e < .3: v = np.array([1., 0]); e = .3
        turn[i] = math.atan2(v[1], v[0]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(w['xy'], axis=0).T))]; zr = float(np.interp(u, s, w['z']))
        if zr > z[i] + .8 and e < w['half'] + 1.2: z[i] = zr + (0. if e < w['half'] - .3 else PARAPET); on[i] = True                 # stands on the bridge, or on its parapet
    return z, turn, size, on


PARAPET, TALL = 1., [6., 8.5, 10.2, 12.]              # TALL: lamps by class of road, as in src/street/lamps.ts


def lamps(side):
    """Lamps stand where LTA says, unless the road drawn there is in the way: then at its nearest edge. Each leans over its nearest road, and takes that road's height if it is on a bridge."""
    g = json.load(open(f'{RAW}/lta_lamppost.geojson'))['features']; c = np.array([f['geometry']['coordinates'][:2] for f in g]); x, y = to_svy.transform(c[:, 0], c[:, 1]); p = np.unique(np.round(np.c_[x, y], 2), axis=0)
    N = [w for w in pickle.load(open(f'{WORK}/network.pkl', 'rb')).values() if w['cls'] != 'rail' and not w['roof']]; lines = np.array([shapely.linestrings(w['xy']) for w in N]); tree = shapely.STRtree(lines)
    z, turn, size, on = feet(p, N, lines, tree); q, far = side.place(p, z, np.where(on, .15, .4)); m = np.nonzero(far > 0)[0]; keep = ~np.isnan(far)
    z1, turn1, size1, on1 = feet(q[m], N, lines, tree); deck = on[m]; z[m] = np.where(deck, np.where(on1, np.maximum(z1, z[m]), z[m]), T(*q[m].T) + .1);      # one on the ground stays there, though a bridge may be near
    turn[m] = turn1; size[m] = np.where(size1 < 0, size[m], size1); p = q
    # a lamp that had to move is left out where another already lights the spot
    P = shapely.STRtree(shapely.points(p)); a, b = P.query(shapely.points(p[m]), predicate='dwithin', distance=9.); a = m[a]
    for i, j in sorted(zip(a, b), key=lambda v: (-far[v[0]], v[0])):
        if i != j and keep[i] and keep[j] and abs(z[i] - z[j]) < 3 and (far[j], j) < (far[i], i): keep[i] = False
    thin = int((~keep).sum() - np.isnan(far).sum())
    # under a bridge, only what fits
    size = np.maximum(size, 0); up = side.roof(p, z) - .6; low = np.nonzero(up < np.array(TALL)[size])[0]
    for i in low:
        fit = [k for k in range(size[i]) if TALL[k] <= up[i]]
        if fit: size[i] = fit[-1]
        else: keep[i] = False
    print('lamps', len(p), 'kept', int(keep.sum()), 'on bridges', int(on.sum()), 'moved off the road', len(m), 'no place near', int(np.isnan(far).sum()), 'beside another', thin, 'under a bridge', len(low), 'by road', np.bincount(size[keep]))
    p, z, turn, size = p[keep], z[keep], turn[keep], size[keep]; k = np.lexsort((p[:, 0] // 250, p[:, 1] // 250)); q = lambda v: np.round(v[k]).astype(int)
    return write('lamps.bin', [0x31504d4c, len(p)], cols(q(p[:, 0] * 8), q(p[:, 1] * 8), q((z + 60) * 20), q(turn / math.pi * 128) & 255, size[k]))


if __name__ == '__main__':
    side = Roadside(); v = dict(traffic=traffic(build()), lamps=lamps(side), signs=signs.build()); f = f'{OUT}/manifest.json'
    if os.path.exists(f):
        m = json.load(open(f)); m['streets'] = v; raw = json.load(open(f'{RAW}/manifest.json')).get('lta_lamppost.geojson', {}); date = pd.to_datetime(raw.get('updated') or raw.get('fetched') or os.path.getmtime(f'{RAW}/lta_lamppost.geojson') * 1e9).strftime('%-d %b %Y')
        m['sources'] = [s for s in m['sources'] if s[0] != 'LTA lamp posts']; m['sources'].insert(1, ['LTA lamp posts', date])
        json.dump(m, open(f + '.next', 'w'), separators=(',', ':')); os.replace(f + '.next', f)
