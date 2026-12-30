"""Holds the finished roads up to OpenStreetMap: where they lie, which passes over which, how many lanes they have, and what joins what.
Reads what vehicles drive on, not the steps before it.  node test/tools/netdump.ts data/work/osm, then from pipeline/: PYTHONPATH=. python compare_osm.py
Writes data/work/osm/faults.json, worst first: {kind, class, at, how bad, way, name}."""
import json, heapq
from collections import Counter, defaultdict
import geopandas as gpd, numpy as np, osmium, shapely
from common import *

D = f'{WORK}/osm'; load = lambda n, t: np.fromfile(f'{D}/{n}.bin', t); I = json.load(open(f'{D}/info.json')); E = I['roads']
first, X, Y, Z, length, cls, lanes, oneway, half, to, outAt, outs = [load(n, t) for n, t in (('first', 'i4'), ('px', 'f4'), ('py', 'f4'), ('pz', 'f4'), ('length', 'f4'), ('cls', 'u1'), ('lanes', 'u1'), ('oneway', 'u1'), ('half', 'f4'), ('to', 'i4'), ('outAt', 'i4'), ('outs', 'i4'))]
bans = set(load('bans', 'f8').astype('i8').tolist()); CLASS = {'motorway': 2, 'trunk': 2, 'motorway_link': 2, 'trunk_link': 2, 'primary': 1, 'secondary': 1, 'tertiary': 1, 'primary_link': 1, 'secondary_link': 1, 'tertiary_link': 1, 'unclassified': 0, 'residential': 0, 'living_street': 0}; NAME = ['minor', 'major', 'express']
# the finished roads, piece by piece
own = np.repeat(np.arange(E), np.diff(first)); a = np.nonzero(own[:-1] == own[1:])[0]; A, B = np.c_[X[a], Y[a]].astype('f8'), np.c_[X[a + 1], Y[a + 1]].astype('f8'); ok = np.hypot(*(B - A).T) > .02; a, A, B = a[ok], A[ok], B[ok]; own = own[a]; za, zb = Z[a], Z[a + 1]
long = np.hypot(*(B - A).T); U = (B - A) / long[:, None]; tree = shapely.STRtree(shapely.linestrings(np.stack([A, B], 1)))


def match(P, V, one, reach, turn=.87):
    """For points P heading V: [(point, piece, metres off, height)] for every finished road within reach that runs the same way."""
    i, k = tree.query(shapely.points(P), predicate='dwithin', distance=reach); c = (V[i] * U[k]).sum(1); fit = np.where(one[i] & (oneway[own[k]] > 0), c, np.abs(c)) > turn; i, k, c = i[fit], k[fit], c[fit]
    t = np.clip(((P[i] - A[k]) * U[k]).sum(1), 0, long[k]); off = np.hypot(*(A[k] + U[k] * t[:, None] - P[i]).T); return i, k, off, za[k] + (zb[k] - za[k]) * t / long[k], c > 0


L = gpd.read_parquet(f'{WORK}/lines.parquet'); T = [json.loads(t) for t in L.tags]; use = [i for i, t in enumerate(T) if t.get('highway') in CLASS and t.get('area') != 'yes' and t.get('access') not in ('no', 'private') and t.get('motor_vehicle') not in ('no', 'private')]
G = {i: shapely.get_coordinates(L.geometry.iloc[i]) for i in use}; one = lambda t: t.get('oneway') in ('yes', '-1', '1', 'true') or t.get('junction') == 'roundabout' or t.get('highway') == 'motorway'
faults = []; km = Counter(); said = lambda t: t.get('name') or t.get('ref') or t.get('destination') or ''
def fault(kind, i, at, bad, **more): faults.append({'kind': kind, 'class': NAME[CLASS[T[i]['highway']]], 'at': [round(float(v), 1) for v in at], 'bad': round(float(bad), 2), 'way': int(L.osm.iloc[i]), 'name': said(T[i]), 'highway': T[i]['highway'], **more})

# 1. where they lie, and 3. their lanes
P, V, W, S = [], [], [], []
for i in use:
    g = G[i] if T[i].get('oneway') != '-1' else G[i][::-1]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; n = max(int(d[-1] // 10), 1); s = (np.arange(n) + .5) * d[-1] / n; q = np.c_[np.interp(s, d, g[:, 0]), np.interp(s, d, g[:, 1])]
    e = np.c_[np.interp(s + .5, d, g[:, 0]) - np.interp(s - .5, d, g[:, 0]), np.interp(s + .5, d, g[:, 1]) - np.interp(s - .5, d, g[:, 1])]; P.append(q); V.append(e / np.maximum(np.hypot(*e.T), 1e-6)[:, None]); W.append(np.full(n, i)); S.append(np.full(n, d[-1] / n)); km[NAME[CLASS[T[i]['highway']]]] += d[-1] / 1000
P, V, W, S = map(np.concatenate, (P, V, W, S)); single = np.array([one(T[i]) for i in W]); i, k, off, z, _ = match(P, V, single, 15); best = np.full(len(P), 99.); order = np.argsort(-off); best[i[order]] = off[order]; piece = np.full(len(P), -1); piece[i[order]] = k[order]
for c in range(3):
    m = np.array([CLASS[T[w]['highway']] == c for w in W]); v = best[m]; print(f'{NAME[c]:8} {km[NAME[c]]:6.0f} km of OpenStreetMap | off by half {np.median(v):.2f} m, 90% {np.percentile(v, 90):.2f} | per cent of length: within 2 m {100 * np.average(v < 2, weights=S[m]):.1f}, over 4 m {100 * np.average((v > 4) & (v < 99), weights=S[m]):.2f}, none within 15 m {100 * np.average(v == 99, weights=S[m]):.2f}')
close = defaultdict(list)      # every finished road beside each point, since two may run together
for p, q, o in zip(i, k, off):
    if o < 5: close[p].append(q)
cut = np.r_[0, np.nonzero(np.diff(W))[0] + 1, len(W)]
for x, y in zip(cut[:-1], cut[1:]):
    w = W[x]; c = CLASS[T[w]['highway']]; v = best[x:y]
    for kind, bad in (('missing', v == 99), ('off', (v > 4.5) & (v < 99))):
        if S[x:y][bad].sum() >= 20: j = x + np.nonzero(bad)[0]; fault(kind, w, P[j[len(j) // 2]], S[j].sum() if kind == 'missing' else v[bad].max(), metres=round(float(S[j].sum())))
    try: want = int(float(T[w]['lanes']))
    except (KeyError, ValueError): continue
    seen = piece[x:y][(v < 5)]
    if len(seen) and S[x:y].sum() > 25:
        h = Counter(lanes[own[seen]].tolist()); have, n = h.most_common(1)[0]
        if have != want and np.mean([any(lanes[own[q]] == want for q in close[p]) for p in range(x, y)]) < .5: fault('lanes', w, P[(x + y) // 2], abs(have - want), want=want, have=int(have), metres=round(float(S[x:y].sum())))

# 2. which passes over which
def level(t):
    try: return int(float(t['layer']))
    except (KeyError, ValueError): return 1 if t.get('bridge', 'no') != 'no' else -1 if t.get('tunnel', 'no') not in ('no', 'building_passage') else 0
ids = np.array(use); lines = L.geometry.values[ids]; t2 = shapely.STRtree(lines); p, q = t2.query(lines, predicate='crosses'); up = np.array([level(T[i]) for i in ids]); keep = up[p] > up[q]; p, q = p[keep], q[keep]; Q, R, who = [], [], []
nodes = {i: set(json.loads(L.nodes.iloc[i])) for i in set(ids[p]) | set(ids[q])}
def heading(line, at): s = shapely.line_locate_point(line, at); g = shapely.get_coordinates(shapely.line_interpolate_point(line, [max(s - 2, 0), s + 2])); v = g[1] - g[0]; return v / max(np.hypot(*v), 1e-6)
for a_, b_ in zip(p, q):
    for at in shapely.get_parts(shapely.intersection(lines[a_], lines[b_])):
        if at.geom_type != 'Point': continue
        u, v = heading(lines[a_], at), heading(lines[b_], at)
        if abs(u @ v) < .9: Q.append((at.x, at.y)); R.append((u, v)); who.append((ids[a_], ids[b_]))
Q, R = np.array(Q), np.array(R); found = []
for s in (0, 1):
    i, k, off, z, _ = match(Q, R[:, s], np.array([one(T[w[s]]) for w in who]), 7, .9); near = defaultdict(list)
    for n, o, h in zip(i, off, z): near[n].append((o, h))
    found.append(near)
gap = []
for n, (hi, lo) in enumerate(who):
    if n not in found[0] or n not in found[1]: continue
    a_, b_ = [[h for o, h in f[n]] for f in found]; g = max(a_) - min(b_); gap.append(g)
    if g < 4.6: fault('order' if g < 1 else 'low', hi, Q[n], 4.6 - g, over=round(float(max(a_)), 1), under=round(float(min(b_)), 1), other=int(L.osm.iloc[lo]), other_name=said(T[lo]), other_highway=T[lo]['highway'])
gap = np.array(gap); print('crossings at two levels', len(who), 'compared', len(gap), '| under 1 m apart', int((gap < 1).sum()), '| 1 to 4.6 m', int(((gap >= 1) & (gap < 4.6)).sum()), '| median', round(float(np.median(gap)), 1))

# 4. what joins what
no, only, across = set(), defaultdict(set), set()      # across: bans that run through a road in between, kept by the first and last road only
for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.RELATION).with_filter(osmium.filter.KeyFilter('restriction')):
    m = defaultdict(list)
    for x in o.members: m[x.role].append((x.type, x.ref))
    v = [r for t, r in m['via'] if t == 'n']
    for _, f in m['from']:
        for _, g in m['to']:
            if not v: (o.tags['restriction'].startswith('no') and across.add((f, g))); continue
            (only[f, v[0]].add(g) if o.tags['restriction'].startswith('only') else no.add((f, v[0], g)))
inner = load('still', 'u1'); touch = Counter(n for i in use for n in set(json.loads(L.nodes.iloc[i]))); pieces, start, SA, SB, SO, SF = [], defaultdict(list), [], [], [], []
for i in use:      # OpenStreetMap cut at its junctions: (way, from, to, forwards, backwards, length)
    ns = json.loads(L.nodes.iloc[i]); g = G[i]; t = T[i]
    if len(ns) != len(g): continue
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; f, b = (False, True) if t.get('oneway') == '-1' else (True, not one(t)); ks = [k for k, n in enumerate(ns) if k in (0, len(ns) - 1) or touch[n] > 1]
    for k0, k1 in zip(ks[:-1], ks[1:]):
        m = len(pieces); pieces.append((int(L.osm.iloc[i]), ns[k0], ns[k1], d[k1] - d[k0], i)); SA.append(g[k0:k1]); SB.append(g[k0 + 1:k1 + 1]); SO.append(np.full(k1 - k0, m)); SF.append(d[k0:k1] - d[k0])
        if f: start[ns[k0]].append(2 * m)
        if b: start[ns[k1]].append(2 * m + 1)
SA, SB, SO, SF = map(np.concatenate, (SA, SB, SO, SF)); SL = np.maximum(np.hypot(*(SB - SA).T), 1e-6); SU = (SB - SA) / SL[:, None]; t3 = shapely.STRtree(shapely.linestrings(np.stack([SA, SB], 1))); there = {x for v in start.values() for x in v}
def tips(ds, end):
    """Where directed roads run a little before their end, or after their start, on OpenStreetMap: {road: [(directed piece, metres along it)]}."""
    P, V = [], []
    for d in ds:
        e = d >> 1; k = np.arange(first[e], first[e + 1]); k = k[::-1] if d & 1 else k; g = np.c_[X[k], Y[k]].astype('f8'); c = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; r = min(10, c[-1] / 2); s = c[-1] - r if end else r; f = lambda s: np.array([np.interp(s, c, g[:, 0]), np.interp(s, c, g[:, 1])]); P.append(f(s)); v = f(min(s + .7, c[-1])) - f(max(s - .7, 0)); V.append(v / max(np.hypot(*v), 1e-6))
    P, V = np.array(P), np.array(V); i, k = t3.query(shapely.points(P), predicate='dwithin', distance=8); c = (V[i] * SU[k]).sum(1); o = np.clip(((P[i] - SA[k]) * SU[k]).sum(1), 0, SL[k]); off = np.hypot(*(SA[k] + SU[k] * o[:, None] - P[i]).T); out = defaultdict(list)
    for n, m, w, r, s in zip(i, k, c, off, SF[k] + o):
        x = 2 * int(SO[m]) + (0 if w > 0 else 1)
        if abs(w) > .8 and x in there: out[ds[n]].append((r, x, s if w > 0 else pieces[SO[m]][3] - s))
    return {d: [(x, s) for r, x, s in v if r < min(q[0] for q in v) + .8] for d, v in out.items()}, dict(zip(ds, P))
into = [d for d in range(2 * E) if not inner[d >> 1] and not (d & 1 and oneway[d >> 1])]; into_, at_in = tips(into, True); from_, at_out = tips([d for d in range(2 * E) if not (d & 1 and oneway[d >> 1])], False)
def drive(begin, far):
    """Every directed piece of OpenStreetMap that can be reached from begin, and how far off its start is."""
    seen = {}; heap = [(-s, x, 0) for x, s in begin]; heapq.heapify(heap)
    while heap:
        s, x, last = heapq.heappop(heap)      # last: the road before this one, for bans that run through a road
        if x in seen: continue
        seen[x] = s; w, a_, b_, ln, _ = pieces[x >> 1]; n = a_ if x & 1 else b_
        if s + ln > far: continue
        for y in start[n]:
            v = pieces[y >> 1][0]
            if y != (x ^ 1) and (w, n, v) not in no and not ((w, n) in only and v not in only[w, n]) and (last, v) not in across and y not in seen: heapq.heappush(heap, (s + ln, y, w if w != v else last))
    return seen
def reach(begin, goal, far):
    """Whether goal can be driven to on the finished roads within far metres, such as by a slip road beside the junction."""
    heap = [(0., d) for d in begin]; done = set()
    while heap:
        s, d = heapq.heappop(heap)
        if d == goal: return True
        if d in done or s > far: continue
        done.add(d); n = to[d]
        for x in outs[outAt[n]:outAt[n + 1]]:
            x = int(x)
            if x not in done and x != (d ^ 1) and d * 2 * E + x not in bans: heapq.heappush(heap, (s + (float(length[x >> 1]) if x != goal else 0), x))
    return False
total, lost, extra, ends_ = Counter(), Counter(), Counter(), Counter()
for d in into:
    n = to[d]; go = [int(x) for x in outs[outAt[n]:outAt[n + 1]] if int(x) != (d ^ 1)]; open_ = [x for x in go if d * 2 * E + x not in bans]; c = NAME[cls[d >> 1]]
    if d not in into_: continue
    i = pieces[into_[d][0][0] >> 1][4]
    if not open_:
        r = drive(into_[d], 30); more = [x for x in r if r[x] > 0 or len(r) > 1 and r[x] == 0]
        if more and length[d >> 1] > 0: ends_[c] += 1; fault('stops', i, at_in[d], length[d >> 1], road=d >> 1)
        continue
    size = max(np.hypot(*(at_in[d] - at_out[x])) for x in go); r = drive(into_[d], 40 + 2 * size)
    for x in go:
        if x not in from_: continue
        total[c] += 1; far = 24 + 1.6 * np.hypot(*(at_in[d] - at_out[x])); can = any(y in r and r[y] + s <= far for y, s in from_[x]) and not any((pieces[p >> 1][0], pieces[y >> 1][0]) in across for p, _ in into_[d] for y, _ in from_[x]); j = pieces[from_[x][0][0] >> 1][4]; w = min(cls[d >> 1], cls[x >> 1])
        if can and x not in open_ and x != d and not reach([d], x, far + 20): lost[c] += 1; fault('join', i, at_in[d], 1 + w, to=int(L.osm.iloc[j]), to_name=said(T[j]), roads=[d, x])
        elif not can and x in open_: extra[c] += 1; fault('extra', i, at_in[d], 1 + w, to=int(L.osm.iloc[j]), to_name=said(T[j]), roads=[d, x])
print('ways through junctions', dict(total), '| allowed there, not here', dict(lost), '| allowed here, not there', dict(extra), '| roads that stop short', dict(ends_))
rank = {'order': 0, 'low': 1, 'stops': 2, 'join': 3, 'extra': 4, 'missing': 5, 'off': 6, 'lanes': 7}; heavy = {'express': 0, 'major': 1, 'minor': 2}; faults.sort(key=lambda f: (rank[f['kind']], heavy[f['class']], -f['bad'])); json.dump(faults, open(f'{D}/faults.json', 'w'), indent=0)
print('faults', {k: dict(Counter(f['class'] for f in faults if f['kind'] == k)) for k in rank})
