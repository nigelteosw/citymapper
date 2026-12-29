"""What a driver feels: junctions that lean, steep roads, and kinks and steps where pieces of road meet. Run from pipeline/ as `python -m roads.slopes [network.pkl]`.
Prints how many there are of each kind and where the worst lie."""
import json
import pickle
import sys
from collections import defaultdict

import numpy as np
from common import *

RANK = {'minor': 1, 'major': 2, 'express': 3}; ROUND = 25.                   # metres about a junction that count as part of it
LEAN, STEEP, KINK, STEP = {1: 6., 2: 4., 3: 4.}, {1: 14., 2: 9., 3: 8.}, 7., .15      # per cent, per cent, change of slope in per cent, metres


def show(kind, found, total, unit):
    """found: [(how bad, x, y, rank, name)]"""
    found.sort(key=lambda f: -f[0]); per = {k: sum(f[3] == r for f in found) for k, r in RANK.items()}
    print(f'{kind}: {len(found)} of {total} {unit}, {per}'); seen = []
    for f in found:
        if all(np.hypot(f[1] - q[1], f[2] - q[2]) > 150 for q in seen): seen.append(f); print(f'    {f[0]:6.2f} at {f[1]:.0f},{f[2]:.0f}  {f[4]}')
        if len(seen) == 12: break


def main(file):
    N = {i: w for i, w in pickle.load(open(file, 'rb')).items() if w['cls'] in RANK and len(w['xy']) > 1}; at = defaultdict(list); lean, steep, kink, step, long = [], [], [], [], 0.
    name = lambda w: w['tags'].get('name') or w['tags'].get('destination') or w['tags'].get('highway', '')
    for i, w in N.items():
        for k in (0, -1): at[w['nodes'][k]].append((i, k))
        for k, n in enumerate(w['nodes'][1:-1], 1): at[n].append((i, k))
        d, z, xy = np.asarray(w['d'], float), np.asarray(w['z'], float), np.asarray(w['xy'], float); r = RANK[w['cls']]; long += d[-1]
        if d[-1] < 20: continue
        u = np.arange(0, d[-1], 10.); g = np.diff(np.interp(u, d, z)) * 10
        for m in np.nonzero(np.abs(g) > STEEP[r])[0]: steep.append((abs(g[m]), *[np.interp(u[m] + 5, d, c) for c in xy.T], r, name(w)))
        for m in np.nonzero(np.abs(np.diff(g)) > KINK)[0]: kink.append((abs(g[m + 1] - g[m]), *[np.interp(u[m + 1], d, c) for c in xy.T], r, name(w)))
    joints = 0
    for n, ends in at.items():
        if len(ends) < 2: continue
        joints += 1; Z = [np.interp(N[i]['points'][k], N[i]['d'], N[i]['z']) for i, k in ends]; r = max(RANK[N[i]['cls']] for i, _ in ends); i, k = ends[0]; x, y = [np.interp(N[i]['points'][k], N[i]['d'], c) for c in np.asarray(N[i]['xy'], float).T]; what = ' / '.join(sorted({name(N[i]) for i, _ in ends}))
        if max(Z) - min(Z) > STEP: step.append((max(Z) - min(Z), x, y, r, what))
        arms = sum(1 if k in (0, -1) else 2 for _, k in ends)
        if arms < 3 or any(N[i]['raised'] or N[i]['sunk'] or N[i]['roof'] for i, _ in ends): continue
        s = 0.                                                          # the steepest way out of the middle
        for i, k in ends:
            d, m = N[i]['d'], N[i]['points'][k]
            for u in (m - ROUND, m + ROUND):
                u = np.clip(u, 0, d[-1])
                if abs(u - m) > 12: s = max(s, 100 * abs(np.interp(u, d, N[i]['z']) - Z[0]) / abs(u - m))
        if s > LEAN[r]: lean.append((s, x, y, r, what))
    show('junctions that lean', lean, sum(sum(1 if k in (0, -1) else 2 for _, k in e) >= 3 for e in at.values()), 'junctions (per cent)')
    show('steep', steep, round(long / 10), 'pieces of 10 m (per cent)'); show('kinks', kink, round(long / 10), 'pieces of 10 m (change of slope, per cent)'); show('steps where roads meet', step, joints, 'joints (metres)')


if __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else f'{WORK}/network.pkl')
