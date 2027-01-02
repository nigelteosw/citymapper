"""Signs over the road ahead of every exit in an expressway tunnel, with the names and numbers OSM records."""
import pickle
import numpy as np
import osmium
from roads import bores
from decor import CITY as DECOR
from common import *

AHEAD, LOW, TALL, GAP = 400., 4.65, DECOR['sign']['tall'], 140.      # first sign (m before the exit), height of the lower edge over the road, height of the sign, least distance between two
TOWNS = {'Changi', 'Tuas', 'City', 'Woodlands', 'Jurong', 'Ang Mo Kio', 'Punggol', 'Tampines', 'Marina'}


def wording(t):
    to, ref, way = [[q.strip() for q in t.get(k, '').split(';') if q.strip()] for k in ('destination', 'destination:ref', 'destination:ref:to')]
    if ref and not way and to and to[0] in TOWNS: way, to = to[:1], to[1:]
    return [' '.join([ref[0], f'({way[0]})'] if way else ref[:1])] * bool(ref) + to


def build():
    """[x, y, z of the lower edge's middle, heading of the traffic, width, left of the posts and right of them (0, 0: hangs from the roof), number, lines, metres to go]."""
    N = pickle.load(open(f'{WORK}/network.pkl', 'rb')); T = Terrain(); L, tags, nodes, B = bores.load(WORK); ref = {o.id: dict(o.tags) for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE).with_filter(osmium.filter.KeyFilter('highway')) if o.tags['highway'] == 'motorway_junction'}
    exits = {nodes[i][0]: i for i, (leaving, *_) in B.slips.items() if leaving}; out = []
    for n, i in exits.items():
        names = wording(tags[i]); number = ref.get(n, {}).get('ref', ''); number = number.replace(' ', '')
        if not names: names = [ref[n]['name']] if ref.get(n, {}).get('name') else []
        if not names: print('exit without a name', n, tags[i]); continue
        run, j = [], B.slips[i][1]; far = 0.                                      # the main road back from the exit, as far as the exit before it
        while far < AHEAD + 50 and j in N:
            run.append((j, far)); far += N[j]['d'][-1]; m = nodes[j][0]
            if m in exits or not (c := [q for q in B.stop[m] if not tags[q]['highway'].endswith('_link')]): break
            j = c[0]
        used = []
        for want in (AHEAD, 150., 0.):
            u = min(want, far - 25); u = max(u, 0)
            if want and (u < 60 or used and used[-1] - u < GAP): continue
            j, a = [r for r in run if r[1] <= u][-1]; w = N[j]; d = w['d'][-1] - (u - a); p = [float(np.interp(d, w['d'], w['xy'][:, c])) for c in (0, 1)]; z = float(np.interp(d, w['d'], w['z'])); e = [np.interp(np.clip(d + o, 0, w['d'][-1]), w['d'], w['xy'][:, c]) for o in (-3, 3) for c in (0, 1)]; f = np.array([e[2] - e[0], e[3] - e[1]]); f /= np.hypot(*f); left = np.array([-f[1], f[0]])
            l, r = [float(np.interp(d, w['lane'][0], w['lane'][k])) for k in (1, 2)]; side = 1 if B.shift[B.slips[i][1]][1] >= 0 else -1; wide = 6.4; at = (l - .9 - wide / 2 if side > 0 else -(r - .9 - wide / 2)) if want != AHEAD else (l - r) / 2
            c = np.array(p) + left * at; roof = bool(w['roof']) and T(np.array([c[0]]), np.array([c[1]]))[0] - z > 5.4
            out.append([round(float(c[0]), 2), round(float(c[1]), 2), round(z + LOW, 2), round(float(np.arctan2(f[1], f[0])), 4), wide, 0 if roof else round(l + 1.6 - at, 1), 0 if roof else round(r + 1.2 + at, 1), number, names[:2], int(round(u / 50) * 50) if want else 0]); used.append(u)
    print('signs', len(out), 'for', len(exits), 'exits'); return out


def boards():
    """The green boards out of doors, in the same form as build()'s: over an expressway before each exit, and on posts on the left before a large junction with lights. There `ahead` is
    -1 and each line starts with its arrow: < to the left, ^ straight on, > to the right. Names are OSM's; where a board stands goes by rule, not by survey."""
    import shapely
    N = pickle.load(open(f'{WORK}/network.pkl', 'rb')); main = {i for i, w in N.items() if w['cls'] in ('major', 'express') and not w['roof']}; T = Terrain(); ref = {o.id: dict(o.tags) for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.NODE).with_filter(osmium.filter.KeyFilter('highway')) if o.tags['highway'] in ('motorway_junction', 'traffic_signals')}
    link = lambda i: N[i]['tags']['highway'].endswith('_link'); start, end, at = {}, {}, {}
    for i in N:
        if N[i]['cls'] not in ('minor', 'major', 'express'): continue
        start.setdefault(N[i]['nodes'][0], []).append(i); end.setdefault(N[i]['nodes'][-1], []).append(i)
        for n in N[i]['nodes']: at.setdefault(n, []).append(i)
    import geopandas as gpd; coast = gpd.read_file(f'{WORK}/coast.gpkg'); G = pickle.load(open(f'{WORK}/ground.pkl', 'rb')); trunks = shapely.STRtree(shapely.points(np.asarray(G['trees'])[:, :2])); streets = shapely.STRtree(np.concatenate([np.asarray(G['polys'][k], dtype=object) for k in ('service', 'minor', 'major', 'express')])); del G
    home = shapely.union_all(coast.geometry[~coast.NAME.fillna('').str.contains('MALAYSIA|INDONESIA')].values).buffer(300); shapely.prepare(home); out = []; grid = {}; why = __import__('collections').Counter()
    def place(run, u, over, number, lines, ahead):
        """Puts a sign u metres back along run, the road that leads to it."""
        j, a = [r for r in run if r[1] <= u][-1]; w = N[j]; d = w['d'][-1] - (u - a); p = np.array([np.interp(d, w['d'], w['xy'][:, c]) for c in (0, 1)]); z = float(np.interp(d, w['d'], w['z'])); e = [np.interp(np.clip(d + o, 0, w['d'][-1]), w['d'], w['xy'][:, c]) for o in (-3, 3) for c in (0, 1)]; f = np.array([e[2] - e[0], e[3] - e[1]]); f /= max(np.hypot(*f), 1e-6); left = np.array([-f[1], f[0]])
        if w['lane'] is None or w['roof']: return
        l, r = [float(np.interp(d, w['lane'][0], w['lane'][k])) for k in (1, 2)]
        if over: wide = 6.4; side = (l - wide / 2 - .4) if ahead == 0 else (l - r) / 2; c = p + left * side; row = [round(float(c[0]), 2), round(float(c[1]), 2), round(z + LOW + .5, 2), round(float(np.arctan2(f[1], f[0])), 4), wide, round(l + 1.6 - side, 1), round(r + 1.2 + side, 1)]
        else:
            wide = 3.4; c = p + left * (l + .9 + wide / 2); g = float(T(c[:1], c[1:])[0])
            if abs(g - z) > .9 or len(trunks.query(shapely.LineString([c - left * 1.2, c - left * .6 - f * 22]), predicate='dwithin', distance=1.5)) or len(streets.query(shapely.LineString([c - left * 1.5, c + left * 1.5]), predicate='dwithin', distance=.4)): return        # a trunk in front of it, or no verge
            row = [round(float(c[0]), 2), round(float(c[1]), 2), round(g + 2.3, 2), round(float(np.arctan2(f[1], f[0])), 4), wide, 0, 0]
        if not shapely.contains_xy(home, *c): return
        k = int(c[0] // 60), int(c[1] // 60)
        for m in range(k[0] - 1, k[0] + 2):
            for n in range(k[1] - 1, k[1] + 2):
                if any(np.hypot(c[0] - q[0], c[1] - q[1]) < 45 and np.cos(q[3] - row[3]) > .5 for q in grid.get((m, n), ())): return
        row += [number, lines[:3], ahead]; grid.setdefault(k, []).append(row); out.append(row); return True
    def back(i, far, stop):
        """The road that leads to the end of way i: [(way, how far its end is from there)]."""
        run, d, j = [], 0., i
        while True:
            run.append((j, d)); d += N[j]['d'][-1]; n = N[j]['nodes'][0]
            if d > far or stop(n): break
            c = [q for q in end.get(n, ()) if q != j and q in main and not link(q) and (q, 0) not in run]
            if not c or any(q == c[0] for q, _ in run): break
            name = N[i]['tags'].get('name'); j = ([q for q in c if N[q]['tags'].get('name') == name] or c)[0]
        return run, d
    exits = [n for n in start if any(link(i) for i in start[n]) and any(i in main and N[i]['cls'] == 'express' and not link(i) for i in end.get(n, ()))]; there = set(exits)
    for n in exits:
        leaving = [i for i in start[n] if link(i) and not N[i]['roof']]; before = [i for i in end[n] if i in main and N[i]['cls'] == 'express' and not link(i)]
        if not leaving or not before: continue
        names = wording(N[leaving[0]]['tags']) or ([ref[n]['name']] if ref.get(n, {}).get('name') else []); number = ref.get(n, {}).get('ref', '').replace(' ', '')
        if not names: continue
        run, far = back(before[0], AHEAD + 60, lambda q: q in there)
        for want in (AHEAD, 0.):
            u = min(want, far - 25)
            if u < (200 if want else 0): continue
            place(run, max(u, 4.), True, number, names[:2], int(round(u / 50) * 50) if want else 0)
    high = len(out); lights = {n for n, t in ref.items() if t['highway'] == 'traffic_signals'}
    # before a large junction: the names of the roads that leave it, by which way they go
    for i in main:
        w = N[i]; name = w['tags'].get('name')
        if link(i) or w['cls'] != 'major' or not name or w['tags'].get('oneway') != 'yes': continue
        n = w['nodes'][-1]; x = w['xy'][-1][:2]; h = w['xy'][-1][:2] - w['xy'][max(len(w['xy']) - 4, 0)][:2]; h = np.arctan2(h[1], h[0]); seen, todo, found = {n}, [(n, 0.)], {}
        if not any(N[j]['tags'].get('name') != name for j in at[n] if j != i): why['no other road'] += 1; continue
        lit = n in lights or any(v in lights for v in w['nodes'][-3:])
        while todo:                                                        # the points that make up the junction, and the roads that leave them
            v, far = todo.pop()
            for j in at[v]:
                q = N[j]; k = q['nodes'].index(v)
                for e in (-1, 1):
                    if not 0 <= k + e < len(q['nodes']) or j == i: continue
                    m = q['nodes'][k + e]; here = q['points'][k]; step = abs(float(q['points'][k + e] - here))
                    if far + step < 32 and m not in seen: seen.add(m); lit |= m in lights; todo.append((m, far + step))
                    t = q['tags']
                    if t.get('name') and not link(j) and (e > 0 or t.get('oneway') != 'yes') and q['cls'] in ('major', 'express', 'minor'):
                        u = np.clip(here + e * 45, 0, q['d'][-1]); p = np.array([np.interp(u, q['d'], q['xy'][:, c]) for c in (0, 1)]) - x
                        if np.hypot(*p) > 24: a = np.degrees((np.arctan2(p[1], p[0]) - h + np.pi) % (2 * np.pi) - np.pi); way = '^' if abs(a) < 32 else '<' if 32 <= a < 150 else '>' if -150 < a <= -32 else ''; found.setdefault(way, {}).setdefault(t['name'], 0); found[way][t['name']] += q['cls'] != 'minor'
        if not lit: why['no lights'] += 1; continue
        lines = [f'{g} {max(found[g], key=lambda v: (found[g][v], -len(v)))}' for g in '<^>' if found.get(g)]; lines = [v for k, v in enumerate(lines) if v[2:] not in [q[2:] for q in lines[:k]]]
        if len({v[2:] for v in lines} - {name}) < 1: why['no names'] += 1; continue
        run, far = back(i, 130, lambda q: q in lights)
        why['far enough' if far > 75 else 'too close to the last'] += 1
        for u in (110., 104., 117., 98., 124., 92., 86., 80., 74., 68., 62.):
            if far > 75 and u < far - 10 and place(run, u, False, '', lines, -1): break
    print('boards over expressways', high, 'before junctions', len(out) - high, dict(why)); return out


if __name__ == '__main__':
    import sys
    for s in (boards() if 'boards' in sys.argv else build())[::37 if 'boards' in sys.argv else 1]: print(s)
