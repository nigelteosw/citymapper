import numpy as np
from .shapes import _beam


def _along(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]


def _path(p, step):
    d = _along(p); s = np.linspace(0, d[-1], max(2, round(d[-1] / step) + 1)); q = np.c_[[np.interp(s, d, p[:, k]) for k in range(3)]].T
    t = np.gradient(q[:, :2], axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; return s, q, t, np.c_[-t[:, 1], t[:, 0]]

def _up(p, n, o, h): return np.r_[p[:2] + n * o, p[2] + h]
def _chain(pts, w): return [t for a, b in zip(pts[:-1], pts[1:]) for t in _beam(a, b, w)]


def runs(p, half, sharp=25.):
    """Cut a centre line at its sharp corners. Each run reaches past its corner, level, so that two of them meet in a full platform. half: half the width, at each point or everywhere."""
    p = np.asarray(p, float); half = np.broadcast_to(half, len(p)); d = np.diff(p[:, :2], axis=0); a = np.arctan2(d[:, 1], d[:, 0]); turn = np.abs((np.diff(a) + np.pi) % (2 * np.pi) - np.pi)
    at = [0, *(np.nonzero(turn > np.radians(sharp))[0] + 1), len(p) - 1]; out = []
    for i, j in zip(at[:-1], at[1:]):
        q, h = p[i:j + 1], half[i:j + 1]
        for k, near, end in ((i, 1, 0), (j, -2, -1)):
            if k in (0, len(p) - 1): continue
            u = q[end, :2] - q[near, :2]; e = np.r_[q[end, :2] + u / np.hypot(*u) * h[end] * min(np.tan(turn[k - 1] / 2), 1.), q[end, 2]]
            q, h = (np.r_[[e], q], np.r_[h[:1], h]) if end == 0 else (np.r_[q, [e]], np.r_[h, h[-1:]])
        out.append((q, h))
    return out


def carried(p, g, over, a, b, clear=3., grade=.06, room=5.3):
    """Deck heights for a walkway on legs: an even climb from one end to the other, kept clear of the land and of the roads below and nowhere steeper than need be.
    p: its centre line, g: the land below, over: (distance, height) of roads, a and b: heights of its ends, None where they stand on the land."""
    d = _along(p); ends = [a if a is not None else g[0] + .15, b if b is not None else g[-1] + .15]; far = np.full(len(d), 1.)
    if a is None: far = np.minimum(far, d / 40)
    if b is None: far = np.minimum(far, (d[-1] - d) / 40)
    low = g + .3 + (clear - .3) * far
    for s, h in over: low = np.maximum(low, np.where(np.abs(d - s) < 7, h + room, -99))
    z = np.maximum((low[None] - grade * np.abs(d[:, None] - d[None])).max(1), np.interp(d, [0, d[-1]], ends))
    k = np.exp(-((d[:, None] - d[None]) / 9) ** 2); z = np.maximum(k @ z / k.sum(1), low)
    lead = np.maximum(ends[0] - z[0], 0) * np.clip(1 - d / 30, 0, 1) + np.maximum(ends[1] - z[-1], 0) * np.clip(1 - (d[-1] - d) / 30, 0, 1)
    most = max(.14, abs(ends[1] - ends[0]) / d[-1])                                  # a short branch may have to be steeper to reach
    return np.minimum(np.minimum(z + lead, ends[0] + most * d), ends[1] + most * (d[-1] - d))
