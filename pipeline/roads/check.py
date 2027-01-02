"""Checks that the solved road network in data/work/network.pkl is whole and coherent.

Run from pipeline/ as `python -m roads.check [network.pkl]`. Prints one summary line; exits 1 if any way has lost samples,
starts or ends off its geometry, is non-finite, has an impossible width or height, or if two ways meeting at a node differ in
height by more than 1 m. Finer joint steps (> 0.15 m) are listed by `roads.slopes`; wider faults are reported by `validate.py`.
"""
import pickle
import sys
from pathlib import Path

import numpy as np

DEFAULT = str(Path(__file__).resolve().parents[2] / 'data/work/network.pkl')

MAX_STEP = 1.0          # metres between ways that share an end node
MIN_HALF, MAX_HALF = .5, 60.
MIN_Z, MAX_Z = -30., 200.


def check(ways):
    """ways: dict id -> way dict, as network.pkl stores it. Returns counts, the widest joint step, and a list of faults."""
    bad, ends = [], {}
    km = worst = 0.
    for i, w in ways.items():
        try:
            d = np.asarray(w['d'], float); xy = np.asarray(w['xy'], float); z = np.asarray(w['z'], float); pts = np.asarray(w['points'], float)
        except Exception:
            bad.append(f'{i}: missing arrays'); continue
        if not (np.isfinite(d).all() and np.isfinite(xy).all() and np.isfinite(z).all()):
            bad.append(f'{i}: non-finite values'); continue
        if len(d) < 2:
            bad.append(f'{i}: fewer than two samples'); continue
        if len(xy) != len(d) or len(z) != len(d):
            bad.append(f'{i}: d, xy and z have different lengths'); continue
        if len(w.get('nodes', [])) != len(pts):
            bad.append(f'{i}: nodes and points have different lengths'); continue
        if abs(d[0]) > 1e-6 or np.any(np.diff(d) <= 0):
            bad.append(f'{i}: distances do not start at 0 or do not rise')
        L = float(np.hypot(*np.diff(xy, axis=0).T).sum())
        if abs(L - d[-1]) > max(.75, .005 * d[-1]):
            bad.append(f'{i}: geometry is {L:.2f} m but samples run {d[-1]:.2f} m')
        for end, pt in ((0, pts[0]), (-1, pts[-1])):
            q = xy[end]
            r = (float(np.interp(pt, d, xy[:, 0])), float(np.interp(pt, d, xy[:, 1])))
            if np.hypot(q[0] - r[0], q[1] - r[1]) > .01:
                bad.append(f'{i}: endpoint off its distance array'); break
        half = float(w.get('half', 0))
        if not (MIN_HALF <= half <= MAX_HALF):
            bad.append(f'{i}: half width {half:g} m out of range')
        if z.min() < MIN_Z or z.max() > MAX_Z:
            bad.append(f'{i}: height out of range ({z.min():.1f}..{z.max():.1f} m)')
        lane = w.get('lane')
        if lane is not None:
            try:
                u, l, r = (np.asarray(a, float) for a in lane)
                if not (len(u) == len(l) == len(r) and np.isfinite(u).all() and np.isfinite(l).all() and np.isfinite(r).all()):
                    bad.append(f'{i}: lane arrays are malformed')
                elif np.any(u < 0) or np.any(np.diff(u) < 0) or np.any(l <= 0) or np.any(r <= 0):
                    bad.append(f'{i}: lane distances or widths out of range')
            except Exception:
                bad.append(f'{i}: lane data malformed')
        km += float(d[-1]) / 1000
        n = w['nodes']
        ends.setdefault(n[0], []).append((i, float(z[0])))
        if n[-1] != n[0]: ends.setdefault(n[-1], []).append((i, float(z[-1])))
    for node, E in ends.items():
        if len(E) < 2: continue
        zs = [z for _, z in E]; spread = max(zs) - min(zs)
        worst = max(worst, spread)
        if spread > MAX_STEP:
            bad.append(f'node {node}: {spread:.2f} m step between ways {[i for i, _ in E]}')
    return dict(ways=len(ways), km=km, faults=len(bad), worst=worst, details=bad[:50])


def main(file):
    ways = pickle.load(open(file, 'rb'))
    r = check(ways)
    print(f"{r['ways']} ways, {r['km']:.1f} km: {r['faults']} faults (largest step at a shared node {r['worst']:.2f} m)")
    for line in r['details']: print('   ', line)
    if r['faults']: sys.exit(1)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else DEFAULT)
