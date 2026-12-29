import numpy as np
from .shapes import _beam


def _path(p, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; s = np.linspace(0, d[-1], max(2, round(d[-1] / step) + 1)); q = np.c_[[np.interp(s, d, p[:, k]) for k in range(3)]].T
    t = np.gradient(q[:, :2], axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; return s, q, t, np.c_[-t[:, 1], t[:, 0]]

def _up(p, n, o, h): return np.r_[p[:2] + n * o, p[2] + h]
def _chain(pts, w): return [t for a, b in zip(pts[:-1], pts[1:]) for t in _beam(a, b, w)]
