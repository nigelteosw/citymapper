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


if __name__ == '__main__':
    for s in build(): print(s)
