"""Lanes for moving traffic, and street lamps. Writes traffic.bin and lamps.bin, and their checksums into the manifest. Runs last.

Roads come from ground.py's solved network, so vehicles and lamps sit on the same surface as is drawn. Speed limits, lanes, one-way streets and
traffic lights are OpenStreetMap's; lamp positions are LTA's. Which way a lamp's arm points and how tall it is follow from the nearest road."""
import gzip
import heapq
import json
import math
import pickle
import zlib
from collections import Counter, defaultdict
import numpy as np
import osmium
import pandas as pd
import shapely
from scipy import sparse
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import splu
from roads import bores, signs
from roads.posts import Roadside
from common import *
from decor import CITY as DECOR

LIMIT = dict(motorway=90, trunk=70, motorway_link=50, trunk_link=50, primary=60, secondary=60)      # km/h where OSM has none; 50 elsewhere, the general limit
CLS = dict(minor=0, major=1, express=2)
T = Terrain()


def tagint(t, k):
    try: return int(float(t[k]))
    except (KeyError, ValueError): return 0


LONGEST = 250.
SHORT, SWAY = 30., .7            # a piece of road shorter than this takes on the lanes of its neighbour; and how far (m) smoothing may move a road
NEAR, TIGHT = 30., 14.           # roads this short between two junctions lie inside one: where a dual carriageway is crossed, and elsewhere


def calm(p, step=2., most=SWAY):
    """A road's middle without the corners of its mapping: the smoothest line that keeps within `most` metres of it, with both ends in place."""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; n = max(int(math.ceil(s[-1] / step)), 1) + 1
    if n < 6 or len(p) < 3: return p
    u = np.linspace(0, s[-1], n); q = np.stack([np.interp(u, s, p[:, c]) for c in range(3)], 1); w = np.ones(n); w[[0, -1]] = 1e5; D = sparse.diags([-1., 3., -3., 1.], [0, 1, 2, 3], shape=(n - 3, n)); K = 1500. * (D.T @ D)
    for _ in range(12):
        x = np.stack([splu((K + sparse.diags(w)).tocsc()).solve(w * q[:, c]) for c in (0, 1)], 1); off = np.hypot(*(x - q[:, :2]).T); bad = off > most
        if not bad.any(): break
        w = np.where(np.convolve(bad, np.ones(5), 'same') > 0, np.minimum(w * 3, 1e5), w)
    return np.c_[x, q[:, 2]]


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
    # a few metres with a lane more or less, at the end of a turning lane or where the mapping changes, would throw vehicles from side to side
    size = lambda q: np.hypot(*np.diff(q[2][:, :2], axis=0).T).sum(); ends = defaultdict(list); took = 0
    for j, q in enumerate(pieces):
        if q: ends[q[0]].append(j); ends[q[1]].append(j)
    for i in sorted((j for j, q in enumerate(pieces) if q and size(q) < SHORT), key=lambda j: size(pieces[j])):
        A = pieces[i]
        for n in (A[0], A[1]) if A else ():
            js = [j for j in ends[n] if j != i]
            if len(ends[n]) != 2 or len(js) != 1: continue
            j = js[0]; B = pieces[j]
            if A[3][3] != B[3][3] or abs(A[3][0] - B[3][0]) > 1 or size(B) < size(A): continue
            a, b = A, B
            if (a[1] == n) == (b[1] == n):
                if a[3][3]: continue
                a = [a[1], a[0], a[2][::-1], a[3]]
            f, g = (a, b) if a[1] == n else (b, a)
            if f[1] != n or g[0] != n or f[0] == g[1]: continue
            m = [f[0], g[1], np.r_[f[2], g[2][1:]], B[3]]; far = A[0] if A[1] == n else A[1]; pieces[j] = m; pieces[i] = None; ends[far] = [j if q == i else q for q in ends[far]]; took += 1; break
    print('short pieces taken in', took)
    for q in pieces:
        if q: q[2] = calm(q[2])
    # traffic comes and goes a road at a time, by where the road is: a tunnel of 4 km in one piece would empty all at once
    out = []
    for q in pieces:
        if not q or (ln := np.hypot(*np.diff(q[2][:, :2], axis=0).T).sum()) <= .5: continue
        m = max(1, math.ceil(ln / LONGEST)); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[2][:, :2], axis=0).T))]; at = lambda u: np.array([np.interp(u, s, q[2][:, c]) for c in range(3)]); ids = [q[0], *(('cut', len(out), j) for j in range(1, m)), q[1]]
        for j in range(m): a, b = ln * j / m, ln * (j + 1) / m; out.append([ids[j], ids[j + 1], np.r_[[at(a)], q[2][(s > a + .5) & (s < b - .5)], [at(b)]], q[3]])
    return out


WALK = 7 << 3 | 1           # the turn of a pedestrian crossing away from any junction, as in src/street/times.ts: no junction has 7 turns


def walked(n):
    """Whether a node is one that crossings() made."""
    return isinstance(n, tuple) and n[0] == 'walk'


def lit_nodes(E):
    """The nodes where OpenStreetMap or LTA has traffic lights at a junction, and how many junctions only LTA knows of."""
    ends = defaultdict(list); xy = {}
    for j, (a, b, p, _) in enumerate(E):
        ends[a].append(j); ends[b].append(j); xy[a] = p[0]; xy[b] = p[-1]
    sig = []
    for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE).with_filter(osmium.filter.KeyFilter('highway')):
        if o.tags['highway'] == 'traffic_signals' or o.tags.get('crossing') == 'traffic_signals': sig.append(to_svy.transform(o.lon, o.lat))
    tree = shapely.STRtree(shapely.points(np.array(sig))); real = [n for n, js in ends.items() if len(js) > 2 and any(E[j][3][0] < 2 for j in js)]
    near = tree.query(shapely.points(np.array([xy[n][:2] for n in real])), predicate='dwithin', distance=28)[0]; lit = {real[k] for k in near}
    was = shapely.STRtree(shapely.points(np.array([xy[n][:2] for n in lit]))); more = lit_too(); more = more[np.setdiff1d(np.arange(len(more)), was.query(shapely.points(more), predicate='dwithin', distance=60)[0])]
    lit |= {real[k] for k in shapely.STRtree(shapely.points(more)).query(shapely.points(np.array([xy[n][:2] for n in real])), predicate='dwithin', distance=28)[0]}
    return lit, len(more)


def crossings(E):
    """Cuts the roads where LTA has lights for a pedestrian crossing away from any junction, so that traffic has somewhere to stop. The new nodes are ('walk', which lights, m)."""
    p, k, m, one, axis = clusters(); mid = np.c_[np.bincount(k, p[:, 0]), np.bincount(k, p[:, 1])] / m[:, None]; C = np.nonzero((one >= .7) & (m >= 2))[0]; found = len(C)
    lit = lit_nodes(E)[0]; at = {}; degree = Counter()
    for a, b, q, _ in E: at[a] = q[0, :2]; at[b] = q[-1, :2]; degree[a] += 1; degree[b] += 1
    C = C[np.setdiff1d(np.arange(len(C)), shapely.STRtree(shapely.points(np.array([at[n] for n in lit]))).query(shapely.points(mid[C]), predicate='dwithin', distance=45)[0])]
    # two halves of a staggered crossing, or two crossings close together, change as one, or traffic let through the first would meet the second at red
    i, o = shapely.STRtree(shapely.points(mid[C])).query(shapely.points(mid[C]), predicate='dwithin', distance=70); one = dict(zip(C, connected_components(sparse.coo_matrix((np.ones(len(i)), (i, o)), (len(C),) * 2), False)[1].tolist()))
    run = [np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))] for _, _, q, _ in E]; lines = np.array([shapely.linestrings(q[:, :2]) for _, _, q, _ in E]); tree = shapely.STRtree(lines)
    cuts = defaultdict(list); nodes = {}; made = 0; skipped = Counter(junction=found - len(C))
    for c in C:
        here = shapely.points(mid[c]); mine = set(); had = made; way = np.array([math.cos(axis[c]), math.sin(axis[c])])
        for j in sorted(tree.query(here, predicate='dwithin', distance=40), key=lambda j: shapely.distance(here, lines[j])):
            a, b, q, w = E[j]; s = run[j]
            if w[0] > 1 or shapely.distance(here, lines[j]) > w[4] / 8 + 8: continue
            u = float(shapely.line_locate_point(lines[j], here)); xy = lambda v: np.array([np.interp(v, s, q[:, i]) for i in (0, 1)]); t = xy(min(u + 4, s[-1])) - xy(max(u - 4, 0)); t /= max(np.hypot(*t), 1e-6)
            if abs(t @ way) < math.cos(math.radians(35)) or abs((mid[c] - xy(u)) @ t) > 6: continue          # across the walkers' way, or it ends short of the crossing
            if 8 <= u <= s[-1] - 8:
                if any(abs(v - u) < 8 for v, _ in cuts[j]): skipped['beside another'] += 1; continue
                n = ('walk', one[c], made); cuts[j].append((u, n)); made += 1
            else:
                n = a if u < s[-1] / 2 else b
                if n in mine: continue
                if degree[n] != 2 or n in nodes or a == b: skipped['at an end'] += 1; continue
                nodes[n] = ('walk', one[c], made); mine.add(n); made += 1
        if made == had: skipped['no road'] += 1
    out = []
    for j, (a, b, q, w) in enumerate(E):
        s = run[j]; last = nodes.get(a, a); u0 = 0.; at_ = lambda u: np.array([np.interp(u, s, q[:, i]) for i in range(3)])
        for u, n in sorted(cuts.get(j, [])) + [(s[-1], nodes.get(b, b))]:
            out.append([last, n, q if not cuts.get(j) else np.r_[[at_(u0)], q[(s > u0 + .5) & (s < u - .5)], [at_(u)]], w]); last, u0 = n, u
    got = {n[1] for e in out for n in e[:2] if walked(n)}
    print('crossings away from junctions: clusters', found, 'sets of lights', len(got), 'places roads stop', made, 'roads cut', sum(map(len, cuts.values())), 'skipped', dict(skipped)); return out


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
    lit, more = lit_nodes(E); print('junctions lit from LTA alone', more)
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
    # crossings away from junctions have their lights after the junctions', one set to a crossing however many roads it spans
    assert (phase >> 3).max() < 7
    own = {c: len(group) + 1 + g for g, c in enumerate(sorted({n[1] for n in ends if walked(n)}))}
    for n, es in ends.items():
        if not walked(n): continue
        light[n] = own[n[1]]
        for j, e, _, ln in es:
            trim[j, e] = min(3, ln * .42)
            if e or not E[j][3][3]: phase[j, e] = WALK
    return trim, phase, light, inner


def knit(E, trim, phase, light, inner):
    """Makes one node of every junction: traffic goes from where it stops to where it drives off in one curve, whatever short roads the map has in between.
    Returns the roads that lie inside, and the ways through a node that no road allows, as (road in, road out) with 2e as drawn and 2e + 1 against it."""
    size = np.array([np.hypot(*np.diff(e[2][:, :2], axis=0).T).sum() for e in E]); ends = defaultdict(list)
    for j, (a, b, *_) in enumerate(E): ends[a].append((j, 0)); ends[b].append((j, 1))
    real = {n for n, es in ends.items() if len(es) > 2}; split = {n for n in real if any(E[j][3][3] for j, _ in ends[n])}; up = {n: n for n in real}
    def root(n):
        while up[n] != n: up[n] = up[up[n]]; n = up[n]
        return n
    still = set(); spread = {n: [n] for n in real}; at = {n: E[es[0][0]][2][-1 if es[0][1] else 0] for n, es in ends.items()}
    for j in np.argsort(size):
        a, b = E[j][:2]
        if a not in real or b not in real or a == b or E[j][3][0] == 2: continue
        if size[j] >= (48 if j in inner else NEAR if a in split and b in split else TIGHT): continue
        x, y = root(a), root(b)
        if x == y: still.add(j); continue
        if max(np.hypot(*(at[p] - at[q])[:2]) for p in spread[x] for q in spread[y]) > 70: continue       # not a whole row of them
        up[x] = y; spread[y] += spread.pop(x); still.add(j)
    out = defaultdict(list)                                                # the short roads inside, by the point they leave: directed road, point it goes to, length
    for j in still:
        out[E[j][0]].append((2 * j, E[j][1], size[j]))
        if not E[j][3][3]: out[E[j][1]].append((2 * j + 1, E[j][0], size[j]))
    bad, across = barred(E, ends); routes = {}
    def ways(d, n):
        """What a vehicle coming in by d at point n reaches through the roads inside, obeying every ban on the way: {point: [(metres, roads taken)]}."""
        here = {n: [(0., ())]}; todo = [(0., d, n, ())]; seen = {d}
        while todo:
            l, w, x, by = heapq.heappop(todo)
            for q, y, m in out[x]:
                if q not in seen and q != w ^ 1 and (w, q) not in bad: seen.add(q); here.setdefault(y, []).append((l + m, by + (q,))); heapq.heappush(todo, (l + m, q, y, by + (q,)))
        return here
    bans = []; signed = 0
    for r, ns in spread.items():
        ins = [(2 * j + 1 - e, n) for n in ns for j, e in ends[n] if j not in still and (e or not E[j][3][3])]; outs = [(2 * j + e, n) for n in ns for j, e in ends[n] if j not in still and (not e or not E[j][3][3])]
        for d, n in ins:
            some = []; here = ways(d, n)
            for q, m in outs:
                if q == d ^ 1: continue
                far = 1.6 * np.hypot(*(at[n] - at[m])[:2]) + 12; go = next((by for l, by in sorted(here.get(m, []), key=lambda v: v[0]) if l < far and ((by[-1] if by else d), q) not in bad), None); ok = go is not None and (d, q) not in across; (some if ok else bans).append(q if ok else (d, q)); signed += (d, q) in across
                if go: routes[d, q] = list(go)
            if not some and outs: bans = [b for b in bans if b[0] != d]            # better a doubtful turn than none
    new = []
    for j, (a, b, p, w) in enumerate(E): new.append([('in', j, 0), ('in', j, 1), p, w] if j in still else [root(a) if a in up else a, root(b) if b in up else b, p, w])
    lit = {root(n) if n in up else n: g for n, g in light.items()}; print('junctions', len(spread), 'of', len(real), 'points; roads inside them', len(still), 'ways through ruled out', len(bans), 'of them by a sign at the far end of a road in between', signed); return new, lit, still, bans, routes


def barred(E, ends):
    """Turns that OSM forbids, as (directed road in, directed road out): at a point where both meet, and those through a road in between."""
    L, _, nodes, _ = bores.load(WORK); unit = lambda v: v / max(np.hypot(*v), 1e-6); row = {str(v).lstrip('w'): i for i, v in enumerate(L.osm if 'osm' in L else L.id)}; bad, across = set(), set()
    lead = {(j, e): unit((p[min(3, len(p) - 1)] - p[0] if not e else p[-min(4, len(p))] - p[-1])[:2]) for j, (_, _, p, _) in enumerate(E) for e in (0, 1)}
    def find(way, n):
        i = row.get(str(way))
        if i is None or n not in nodes[i]: return []
        p = shapely.get_coordinates(L.geometry.iloc[i]); k = nodes[i].index(n)
        return [q for q in ends[n] for v in (p[k + 1] - p[k] if k + 1 < len(p) else None, p[k - 1] - p[k] if k else None) if v is not None and lead[q] @ unit(v) > .9] if len(p) == len(nodes[i]) else []
    for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.RELATION).with_filter(osmium.filter.KeyFilter('restriction')):
        kind = o.tags['restriction']; m = defaultdict(list)
        for x in o.members: m[x.role, x.type].append(x.ref)
        via = m['via', 'n']; mid = m['via', 'w']
        if mid and kind.startswith('no'):                                   # through a road in between: only its first and last road count
            a, b = [{q for w in m[r, 'w'] for v in mid if str(v) in row for n in (nodes[row[str(v)]][0], nodes[row[str(v)]][-1]) if n in ends for q in find(w, n)} for r in ('from', 'to')]; across |= {(2 * j + 1 - e, 2 * i + f) for j, e in a for i, f in b if i != j}; continue
        if not via or via[0] not in ends: continue
        n = via[0]; a, b = [{q for w in m[r, 'w'] for q in find(w, n)} for r in ('from', 'to')]
        if a and b: bad |= {(2 * j + 1 - e, 2 * i + f) for j, e in a for i, f in ends[n] if ((i, f) in b) != kind.startswith('only') and (i, f) != (j, e)}
    return bad, across


TURNS = {'left': 1, 'slight_left': 1, 'sharp_left': 1, 'through': 2, 'none': 2, '': 2, 'right': 4, 'slight_right': 4, 'sharp_right': 4, 'reverse': 4}


def arrows(E):
    """Which ways each lane may go at the end of a road, from OSM's turn:lanes: {directed road: three bits a lane (left, on, right), the leftmost lane lowest}."""
    L, tags, nodes, _ = bores.load(WORK); unit = lambda v: v / max(np.hypot(*v), 1e-6); ends = defaultdict(list); out = {}
    for j, (a, b, p, w) in enumerate(E): ends[b].append((2 * j, unit((p[-1] - p[-min(4, len(p))])[:2]))); ends[a].append((2 * j + 1, unit((p[0] - p[min(3, len(p) - 1)])[:2]))) if not w[3] else None
    for i, t in enumerate(tags):
        if not any(k.startswith('turn:lanes') for k in t): continue
        p = shapely.get_coordinates(L.geometry.iloc[i]); one = t.get('oneway'); ways = []
        if t.get('turn:lanes') and one in ('yes', '-1', 'true'): ways.append((one != '-1', t['turn:lanes']))
        if t.get('turn:lanes:forward'): ways.append((True, t['turn:lanes:forward']))
        if t.get('turn:lanes:backward'): ways.append((False, t['turn:lanes:backward']))
        for on, said in ways:
            said = [sum({TURNS.get(q, 2) for q in lane.split(';')}) for lane in said.split('|')]; said = [min(q, 7) for q in said]
            if all(q == 2 for q in said): continue
            n, v = (nodes[i][-1], unit(p[-1] - p[-2])) if on else (nodes[i][0], unit(p[0] - p[1]))
            for d, h in ends.get(n, ()):
                if h @ v < .9: continue
                w = E[d >> 1][3]; have = w[2] if w[3] else max(1, w[2] // 2); lane = [0] * have
                for k, q in enumerate(said): lane[min(int((k + .5) * have / len(said)), have - 1)] |= q      # a turning lane of a few metres was taken into the lane beside it
                if len(said) < have: lane = [lane[k] or said[min(int((k + .5) * len(said) / have), len(said) - 1)] for k in range(have)]
                out[d] = sum(q << 3 * k for k, q in enumerate(lane))
    return out


def ease(E, trim, phase, still):
    """How far before and after a join lanes that do not line up are brought together: as far as a driver would take at that speed."""
    ends = defaultdict(list); most = 0
    for j, (a, b, *_) in enumerate(E):
        if j not in still: ends[a].append((j, 0)); ends[b].append((j, 1))
    ln = [np.hypot(*np.diff(e[2][:, :2], axis=0).T).sum() for e in E]
    def tip(j, e):
        p = E[j][2]; q = p if not e else p[::-1]; d = q[min(3, len(q) - 1), :2] - q[0, :2]; d = d / max(np.hypot(*d), 1e-6); c, _, n, one, h = E[j][3]; h = h / 8; w = h - (.9 if c == 2 and h > 4 else .35); return q[0, :2], d, [w - (k + .5) * 2 * w / n for k in range(n if one else max(1, n >> 1))]
    for n, es in ends.items():
        for j, e in es:
            if not e and E[j][3][3]: continue
            p, d, own = tip(j, e); d = -d; left = np.array([-d[1], d[0]])
            for i, f in es:
                if i == j or f and E[i][3][3]: continue
                q, c, to = tip(i, f); turn = abs(math.atan2(d[0] * c[1] - d[1] * c[0], d @ c)); gap = (q - p) @ d
                if turn > .45: continue
                shift = max(min(abs((q - p) @ left + y - x) for y in to) for x in own); v = min(E[j][3][1], E[i][3][1]) / 3.6; need = v * math.sqrt(3 * shift + 4 * turn * turn + .05) * .8 - gap
                for k, g in ((j, e), (i, f)):
                    if need / 2 > trim[k, g] and not phase[k, g]: trim[k, g] = min(need / 2, ln[k] * .45, 60); most += 1
    print('joins eased', most); return trim


def vias(E, trim, routes, still):
    """Points that the curve through a big junction must pass, where one sweep from road to road would leave the asphalt:
    (road in, road out, x, y, z, heading, how far right and left of there a lane may lie). Also the ways through that would double back or cross themselves, which nobody drives."""
    along = lambda d: E[d >> 1][2] if not d & 1 else E[d >> 1][2][::-1]; run = lambda p: np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; out = []; count = Counter(); loops = []; left = Counter(d for d, _ in routes); other = defaultdict(set)
    for j, (a, b, _, w) in enumerate(E):
        if j not in still: other[a].add(2 * j); other[b] |= set() if w[3] else {2 * j + 1}
    for d in list(left): n = E[d >> 1][1 - (d & 1)]; left[d] += sum((d, q) not in routes and q != d ^ 1 for q in other[n])
    def bez(k):                                                         # as `place` in traffic.ts
        c = []
        for (p, d), (q, e) in zip(k, k[1:]): g = np.hypot(*(q - p)); b = math.acos(np.clip(d @ e, -1, 1)); h = max(.3, g * (1 + b * b * .045)) * .36; t = np.linspace(0, 1, 13)[:, None]; u = 1 - t; c.append(u * u * (u + 3 * t) * p + 3 * u * u * t * h * d + t * t * (t + 3 * u) * q - 3 * u * t * t * h * e)
        return np.concatenate(c)
    for (d, q), go in routes.items():
        a, b = along(d), along(q); sa, sb = run(a), run(b); cut = max(sa[-1] - trim[d >> 1, 1 - (d & 1)], 0); on = trim[q >> 1, q & 1]; at = lambda p, s, v: np.array([np.interp(v, s, p[:, c]) for c in range(3)])
        parts = [(d, np.r_[at(a, sa, cut)[None], a[sa > cut + .1]])] + [(w, along(w)) for w in go] + [(q, np.r_[b[sb < on - .1], at(b, sb, on)[None]])]; line = np.concatenate([p for _, p in parts]); own = np.repeat([w for w, _ in parts], [len(p) for _, p in parts])
        keep = np.r_[True, np.hypot(*np.diff(line[:, :2], axis=0).T) > .05]; line, own = line[keep], own[keep]
        if len(line) < 3: continue
        s = run(line)
        if s[-1] < 12: continue
        u = np.linspace(0, s[-1], max(6, int(s[-1] / 2)) + 1); g = np.stack([np.interp(u, s, line[:, c]) for c in range(3)], 1); n = len(u); D = np.diff(np.eye(n), 3, axis=0); K = 400. * D.T @ D; w = np.ones(n); w[[0, -1]] = 1e5; way = lambda p, s, v: (lambda t: t / max(np.hypot(*t), 1e-6))((at(p, s, v + .8) - at(p, s, v - .8))[:2])
        t0, t1 = way(a, sa, cut), way(b, sb, on); w[[1, -2]] = 50; g[1, :2] = g[0, :2] + t0 * (u[1]); g[-2, :2] = g[-1, :2] - t1 * u[1]
        for _ in range(8):
            x = np.linalg.solve(K + np.diag(w), w[:, None] * g[:, :2]); off = np.hypot(*(x - g[:, :2]).T) > 3.
            if not off.any(): break
            w[off] *= 3
        r = run(x); T1 = lambda v: (lambda t: t / max(np.hypot(*t), 1e-6))(np.array([np.interp(v + 1, r, x[:, c]) - np.interp(v - 1, r, x[:, c]) for c in (0, 1)])); X = lambda v: np.array([np.interp(v, r, x[:, c]) for c in (0, 1)]); path = shapely.LineString(x)
        h = np.arctan2(*np.diff(x, axis=0).T[::-1]); h = np.abs((np.diff(h) + math.pi) % (2 * math.pi) - math.pi).sum(); net = abs(math.atan2(t0[0] * t1[1] - t0[1] * t1[0], t0 @ t1))
        for m in range(4):
            v = [r[-1] * k / (m + 1) for k in range(1, m + 1)]; k = [(X(0), t0), *[(X(c), T1(c)) for c in v], (X(r[-1]), t1)]
            miss = shapely.distance(shapely.points(bez(k)), path).max()
            if miss < .7: break
        if h > net + 1.5 and left[d] > 1 and (not path.is_simple or net > 2.4 or miss > 1.5): loops.append((d, q)); left[d] -= 1; continue      # winding through a small roundabout or a staggered crossroads is fine
        count[m] += 1
        for c, (p, t) in zip(v, k[1:-1]):
            f = c / r[-1]; e = E[int(own[min(np.searchsorted(s, f * s[-1]), len(own) - 1)]) >> 1][3]; h = e[4] / 8; lo, hi = (-(h - 1.3), h - 1.3) if e[3] else (min(1., h / 2), h - 1.3); mid = max(h / 2, 0) if not e[3] else 0
            out.append((d, q, *p, float(np.interp(f * u[-1], u, g[:, 2])), math.atan2(t[1], t[0]), lo if lo < hi else mid, hi if lo < hi else mid))
    print('ways through big junctions', len(routes), 'by points they must pass', dict(sorted(count.items())), 'loops ruled out', len(loops)); return out, loops


def approaches(E, trim, phase, light, still):
    """Where traffic stops for lights: x, y, z, which way it is heading, which junction's lights (0 to n), and its turn there, as in traffic.bin; then half the road's width."""
    out = []
    for j, (a, b, p, w) in enumerate(E):
        for e in (0, 1):
            if j in still or not phase[j, e] or not e and w[3]: continue
            q = p if e else p[::-1]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))]; at = lambda u: np.array([np.interp(u, s, q[:, c]) for c in range(3)]); c = max(s[-1] - trim[j, e], 0); d = at(c)[:2] - at(max(c - 8, 0))[:2] if c > 1 else q[-1, :2] - q[0, :2]
            out.append((*at(c), math.atan2(d[1], d[0]), light.get(b if e else a, 0), phase[j, e], w[4] / 8))
    return np.array(out)


def cols(*parts):
    """Integer columns, delta coded, low bytes then high bytes of all of them. Undone by `columns` in src/street/traffic.ts."""
    v = np.concatenate([np.diff(np.asarray(p, 'i8'), prepend=0) for p in parts]).astype('<i4').view('<u4'); z = (v << np.uint32(1)) ^ np.where(v >> np.uint32(31), np.uint32(0xffffffff), np.uint32(0))
    assert z.max() < 1 << 24; return b''.join(((z >> np.uint32(k)) & np.uint32(255)).astype('u1').tobytes() for k in (0, 8, 16))


def write(name, head, body):
    raw = np.array(head, '<u4').tobytes() + body; data = gzip.compress(raw, 9, mtime=0); open(f'{OUT}/{name}.next', 'wb').write(data); os.replace(f'{OUT}/{name}.next', f'{OUT}/{name}')
    print(name, head, len(data) // 1000, 'kB'); return f'{zlib.crc32(raw):08x}'


def traffic(E):
    """Writes the roads. Returns their checksum, and where traffic stops for lights."""
    said = arrows(E); trim, phase, light, inner = junctions(E); E, light, still, bans, routes = knit(E, trim, phase, light, inner); trim = ease(E, trim, phase, still); via, loops = vias(E, trim, routes, still); bans += loops
    stops = approaches(E, trim, phase, light, still); still_ = set(still)
    key = lambda q: (int(q[2][0, 1] // 500), int(q[2][0, 0] // 500)); order = sorted(range(len(E)), key=lambda j: key(E[j])); E = [E[j] for j in order]; trim, phase = trim[order], phase[order]; inner = {k for k, j in enumerate(order) if j in inner}; still = {k for k, j in enumerate(order) if j in still}
    ids = {}; pts = []
    for a, b, p, _ in E:
        for n, q in ((a, p[0]), (b, p[-1])):
            if n not in ids: ids[n] = len(ids); pts.append(q)
    turned = {j: k for k, j in enumerate(order)}; bans = np.array([(2 * turned[a >> 1] + (a & 1), 2 * turned[b >> 1] + (b & 1)) for a, b in bans]).reshape(-1, 2); bans = bans[np.lexsort((bans[:, 1], bans[:, 0]))]; swap = lambda d: 2 * turned[d >> 1] + (d & 1); via = sorted(((swap(d), swap(q), *v) for d, q, *v in via), key=lambda v: v[:2]); V = np.array(via)
    said = {swap(d): v for d, v in said.items() if d >> 1 not in still_}; arrow = np.array(sorted(said.items())); print('roads that end in lanes marked with arrows', len(arrow))
    pts = np.array(pts); q4 = lambda v: np.round(np.asarray(v) * 8).astype(int); q10 = lambda v: np.round((np.asarray(v) + 60) * 20).astype(int)
    # roads that meet need not do so at one point: an exit starts from its own lane
    beside = [q4(np.array([e[2][-k, c] for e in E])) - q4(pts[[ids[e[k]] for e in E], c]) for k in (0, 1) for c in (0, 1)]; tall = [q10(np.array([e[2][-k, 2] for e in E])) - q10(pts[[ids[e[k]] for e in E], 2]) for k in (0, 1)]; print('ends beside their junction', int((np.abs(beside).max(0) > 4).sum()))
    mid = [simplify(p)[1:-1] for _, _, p, _ in E]; m = np.concatenate(mid); A = np.array([a for *_, a in E])
    body = cols(q4(pts[:, 0]), q4(pts[:, 1]), q10(pts[:, 2]), [light.get(n, 0) for n in ids], [ids[e[0]] for e in E], [ids[e[1]] for e in E], [len(k) for k in mid],
                A[:, 0] | A[:, 3] << 2 | np.array([j in inner for j in range(len(E))]) << 3 | np.array([j in still for j in range(len(E))]) << 4, A[:, 1], A[:, 2], A[:, 4], *np.round(trim.T * 4).astype(int), *phase.T, *beside, *tall, q4(m[:, 0]), q4(m[:, 1]), q10(m[:, 2]), bans[:, 0], bans[:, 1],
                V[:, 0], V[:, 1], q4(V[:, 2]), q4(V[:, 3]), q10(V[:, 4]), np.round(V[:, 5] * 1000), q4(V[:, 6]), q4(V[:, 7]), arrow[:, 0], arrow[:, 1] & 4095, arrow[:, 1] >> 12)
    km = np.array([np.hypot(*np.diff(p[:, :2], axis=0).T).sum() for _, _, p, _ in E]) / 1000
    print('roads', len(E), 'km', km.sum().round(), 'by class', [round(km[A[:, 0] == c].sum()) for c in range(3)], 'junctions and crossings with lights', len(set(light.values())))
    return write('traffic.bin', [0x34524654, len(pts), len(E), len(m), len(bans), len(V), len(arrow)], body), stops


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


PARAPET, TALL = 1., list(DECOR['lamp']['heights'])      # TALL: lamps by class of road, from the shared street catalogue


def network():
    N = [w for w in pickle.load(open(f'{WORK}/network.pkl', 'rb')).values() if w['cls'] != 'rail' and not w['roof']]; lines = np.array([shapely.linestrings(w['xy']) for w in N]); return N, lines, shapely.STRtree(lines)


def lamps(side, NET):
    """Lamps stand where LTA says, unless the road drawn there is in the way: then at its nearest edge. Each leans over its nearest road, and takes that road's height if it is on a bridge."""
    g = json.load(open(f'{RAW}/lta_lamppost.geojson'))['features']; c = np.array([f['geometry']['coordinates'][:2] for f in g]); x, y = to_svy.transform(c[:, 0], c[:, 1]); p = np.unique(np.round(np.c_[x, y], 2), axis=0)
    z, turn, size, on = feet(p, *NET); q, far = side.place(p, z, np.where(on, .15, .4)); m = np.nonzero(far > 0)[0]; keep = ~np.isnan(far)
    z1, turn1, size1, on1 = feet(q[m], *NET); deck = on[m]; z[m] = np.where(deck, np.where(on1, np.maximum(z1, z[m]), z[m]), T(*q[m].T) + .1);      # one on the ground stays there, though a bridge may be near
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


HEADS = {'Ground Signal': (0, 180), 'Ground Signal (with Green Man +)': (0, 180), 'Miniature Ground Signal': (0, 180), 'Overhead Signal': (1, 90), 'Ovelhead Signal Centre Median': (1, -90), 'Pedestrian Signal': (2, 180), 'Pedestrian Signal with Intergrated Count Down Timer': (2, 180),
         'Bicycle Crossing Signal': (2, 180), 'RAG': (3, 0), 'Green Filter Arrow Signal': (4, 0)}
"""LTA's names, as spelt there -> which kind of head, and how far left of its bearing the people it is for are going. LTA does not say what a bearing means. Beside
the stop lines, those of posts and walkers' signals turn out to be the way they face, overhead ones the way their arm reaches, and arrows the way traffic goes."""


def serve(p, way, kind, A):
    """Which of the places where traffic stops (A, from approaches) each signal is for, or -1. `way` is where the people it is for are going: drivers see it
    at the line or across the junction, and walkers see it across the road, where it goes with the traffic alongside them."""
    out = np.full(len(p), -1); T_ = shapely.STRtree(shapely.points(A[:, :2])); i, j = T_.query(shapely.points(p), predicate='dwithin', distance=75); d = (way[i] - A[j, 3] + math.pi) % (2 * math.pi) - math.pi
    v = p[i] - A[j, :2]; c, s = np.cos(A[j, 3]), np.sin(A[j, 3]); on = v[:, 0] * c + v[:, 1] * s; off = np.abs(v[:, 1] * c - v[:, 0] * s)
    walk = kind[i] == 2; near = np.hypot(*v.T); ok = ~walk & (np.abs(d) < 1.) & (on > -8) & (off < A[j, 6] + 16); cost = np.abs(on) * .5 + np.maximum(off - A[j, 6], 0) + np.abs(d) * 25
    o = np.nonzero(ok)[0]; o = o[np.lexsort((cost[o], i[o]))]; k, first = np.unique(i[o], return_index=True); out[k] = j[o[first]]
    by = defaultdict(list)
    for a, b, r, q in zip(i[walk], j[walk], near[walk], d[walk]): by[a].append((r, b, q))
    for a, L in by.items():
        r, b, _ = min(L)
        if r > 45: continue
        if int(A[b, 5]) >> 3 == 7: out[a] = b; continue                  # at a crossing away from junctions there is only the one turn
        crossed = [(r, b, q) for r, b, q in L if abs(math.cos(q)) < .5 and r < 30]; no = A[min(crossed)[1], 5] if crossed else -1; L = [(-abs(math.cos(q)), r, b) for r, b, q in L if A[b, 4] == A[min(L)[1], 4] and A[b, 5] != no]
        if L: out[a] = min(L)[2]
    for a in np.nonzero((out < 0) & (kind != 2))[0]:                       # a head for a way in that the map lacks goes with whoever drives along the same line
        m = np.nonzero((i == a) & (near < 45))[0] if a in i else []
        if len(m): b = j[m]; g = A[b[near[m].argmin()], 4]; m = m[A[b, 4] == g]; w = np.abs(np.cos(d[m])); out[a] = j[m[w.argmax()]] if w.max() > .5 else -1
    return out


def clusters():
    """LTA's signals for drivers, gathered where they stand within a few steps of one another: where each is, which cluster it is in, and for each cluster how many there are,
    how nearly all of them serve one axis (1 = all) and which way that runs."""
    g = [f for f in json.load(open(f'{RAW}/lta_signal.geojson'))['features'] if f['geometry'] and HEADS.get(f['properties']['TYP_NAM'], (2,))[0] < 2]; c = np.array([f['geometry']['coordinates'][:2] for f in g]); p = np.c_[to_svy.transform(c[:, 0], c[:, 1])]
    h = 2 * (math.pi / 2 - np.radians([f['properties']['BEARG_NUM'] or 0 for f in g]) + np.radians([HEADS[f['properties']['TYP_NAM']][1] for f in g])); a, b = shapely.STRtree(shapely.points(p)).query(shapely.points(p), predicate='dwithin', distance=28); n, k = connected_components(sparse.coo_matrix((np.ones(len(a)), (a, b)), (len(p),) * 2), False)
    m = np.bincount(k); x, y = np.bincount(k, np.cos(h)), np.bincount(k, np.sin(h)); return p, k, m, np.hypot(x, y) / m, np.arctan2(y, x) / 2


def lit_too():
    """Junctions that LTA has traffic lights at and OpenStreetMap does not: the middle of each cluster of signals that face more than one road."""
    p, k, m, one, _ = clusters(); return np.c_[np.bincount(k, p[:, 0]), np.bincount(k, p[:, 1])][(one < .7) & (m > 2)] / m[(one < .7) & (m > 2)][:, None]


def signals(side, NET, A):
    """Traffic lights where LTA has them, each with its turn at the junction, so that what it shows is what the traffic does."""
    g = [f for f in json.load(open(f'{RAW}/lta_signal.geojson'))['features'] if f['geometry'] and f['properties']['TYP_NAM'] in HEADS]; c = np.array([f['geometry']['coordinates'][:2] for f in g]); x, y = to_svy.transform(c[:, 0], c[:, 1]); p = np.c_[x, y]
    kind, more = np.array([HEADS[f['properties']['TYP_NAM']] for f in g]).T; way = math.pi / 2 - np.radians([f['properties']['BEARG_NUM'] or 0 for f in g]) + np.radians(more); ap = serve(p, way, kind, A)
    # heads a step apart share a post, which stands where most of them are
    a, b = shapely.STRtree(shapely.points(p)).query(shapely.points(p), predicate='dwithin', distance=1.); n, post = connected_components(sparse.coo_matrix((np.ones(len(a)), (a, b)), (len(p),) * 2), False); at = np.array([np.bincount(post, p[:, c]) / np.bincount(post) for c in (0, 1)]).T
    z, turn, _, on = feet(at, *NET); q, far = side.place(at, z, np.where(on, .15, .5), (4., 8.)); z = np.where(on, z, side.T(*q.T) + .05); keep = ~np.isnan(far); up = side.roof(q, z)
    arm = np.zeros(len(p)); over = np.nonzero(kind == 1)[0]                 # how far an arm reaches over the road, to the left of the way traffic is going
    for i in over:
        v = q[post[i]]; arm[i] = 4. * np.sign(more[i]) * -1
        if ap[i] >= 0: c = A[ap[i]]; off = -math.sin(c[3]) * (c[0] - v[0]) + math.cos(c[3]) * (c[1] - v[1]); arm[i] *= min(max(abs(off), 2.5), 6.5) / 4
        if up[post[i]] < 7.2: kind[i] = 0; arm[i] = 0
    use = keep[post] & (up[post] > 4.2); set_ = ap >= 0; lamp = np.where(set_, A[ap, 4], 0).astype(int); go = np.where(set_, A[ap, 5], 0).astype(int)
    _, one = np.unique(np.c_[post, kind, np.round(way / .3)], axis=0, return_index=True); use &= np.isin(np.arange(len(p)), one)                      # twin heads side by side are drawn as one
    print('signals', len(p), 'on posts', n, 'moved off the road', int((far > 0).sum()), 'no place', int((~keep).sum()), 'drawn', int(use.sum()), 'by kind', np.bincount(kind[use]), 'with a turn', [round(float(set_[use & (kind == k)].mean()), 2) for k in range(5)])
    r = np.nonzero(use)[0]; r = r[np.lexsort((q[post[r], 0] // 250, q[post[r], 1] // 250))]; w = post[r]; v = lambda t: np.round(t).astype(int)
    return write('signals.bin', [0x31474953, len(r)], cols(v(q[w, 0] * 8), v(q[w, 1] * 8), v((z[w] + 60) * 20), v(way[r] / math.pi * 128) & 255, kind[r], v(arm[r] * 4), lamp[r], go[r]))


def boards():
    """The signs out of doors, in a file of their own since there are many."""
    raw = json.dumps(signs.boards(), separators=(',', ':'), ensure_ascii=False).encode(); data = gzip.compress(raw, 9, mtime=0); open(f'{OUT}/boards.json.next', 'wb').write(data); os.replace(f'{OUT}/boards.json.next', f'{OUT}/boards.json'); return f'{zlib.crc32(raw):08x}'


if __name__ == '__main__':
    side = Roadside(); E = crossings(build()); side.drive(E); NET = network(); roads, stops = traffic(E); v = dict(traffic=roads, lamps=lamps(side, NET), signals=signals(side, NET, stops), signs=signs.build(), boards=boards()); f = f'{OUT}/manifest.json'
    if os.path.exists(f):
        m = json.load(open(f)); m['streets'] = v; raw = json.load(open(f'{RAW}/manifest.json')).get('lta_lamppost.geojson', {}); date = pd.to_datetime(raw.get('updated') or raw.get('fetched') or os.path.getmtime(f'{RAW}/lta_lamppost.geojson') * 1e9).strftime('%-d %b %Y')
        m['sources'] = [s for s in m['sources'] if s[0] != 'LTA lamp posts']; m['sources'].insert(1, ['LTA lamp posts', date])
        m['sources'] = [s for s in m['sources'] if s[0] != 'LTA traffic signals']; m['sources'].insert(2, ['LTA traffic signals', pd.to_datetime(json.load(open(f'{RAW}/manifest.json'))['lta_signal.geojson']['updated']).strftime('%-d %b %Y')])
        json.dump(m, open(f + '.next', 'w'), separators=(',', ':')); os.replace(f + '.next', f)
