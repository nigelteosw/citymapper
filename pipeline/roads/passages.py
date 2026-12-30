"""Where a main road or a railway runs through a building's outline: a station, a link bridge or a checkpoint that really stands over the road.
The building is opened there, so that the road passes through."""
import pickle

import numpy as np
import shapely
from common import WORK

TRACK = 4.0                            # half the width opened about a track: the train and the platform beside it
CLEAR, BESIDE, DECK = 4.7, 1.5, 1.2     # metres from the road to the underside, of pavement kept open on each side, and of a raised road's own thickness


def roads(minor=False, rail=False):
    """Every main road as its lanes run, in short lengths: [middle, half width, places and heights, whether it is covered, the mapped line]."""
    out = []
    for w in pickle.load(open(f'{WORK}/network.pkl', 'rb')).values():
        train = w['cls'] == 'rail'
        if train and not rail or len(w['xy']) < 2 or not train and not minor and w['cls'] not in ('express', 'major') and not w['tags'].get('highway', '').startswith('tertiary'): continue
        at = np.r_[0, np.cumsum(np.hypot(*np.diff(w['xy'], axis=0).T))]; xy, half = w['xy'], TRACK if train else float(np.max(w['half']))
        if not train and w['lane'] is not None:                                        # the lanes do not always lie evenly about the mapped line
            u, l, r = w['lane']; v = np.gradient(xy, axis=0); v /= np.maximum(np.hypot(*v.T), 1e-9)[:, None]; xy = xy + np.c_[-v[:, 1], v[:, 0]] * ((np.interp(at, u, l) - np.interp(at, u, r)) / 2)[:, None]; half = float(np.median(l + r)) / 2
        n = max(1, round(at[-1] / 30))
        for k in range(n):
            u = np.unique(np.r_[at[-1] * k / n, at[(at > at[-1] * k / n) & (at < at[-1] * (k + 1) / n)], at[-1] * (k + 1) / n]); p = np.c_[[np.interp(u, at, v) for v in (*xy.T, w['z'])]].T
            if len(p) < 2: continue
            m = np.c_[[np.interp(u, at, v) for v in w['xy'].T]].T; out.append((shapely.linestrings(p[:, :2]), half, p, bool(w['roof']), shapely.linestrings(m)))
    return out


def longer(line):
    """A line drawn on a little at both ends, so that no wall is left just where the road goes on into a junction."""
    p = shapely.get_coordinates(line); a, b = p[0] - p[1], p[-1] - p[-2]; return shapely.linestrings(np.r_[[p[0] + a / max(np.hypot(*a), 1e-6) * BESIDE], p, [p[-1] + b / max(np.hypot(*b), 1e-6) * BESIDE]])


def openings(g, near, z0, z1, ground, light):
    """What has to be open in a building from z0 to z1: [(where, from, to, whether a road on the ground runs through the middle)]. Roads side by side at one level make one opening."""
    level = []
    for line, half, p, hid, mapped in near:
        on = shapely.intersection(shapely.buffer(line, half - .4, cap_style='flat'), g)
        if on.area < 2.5: continue                                         # the lanes only touch it
        across = shapely.intersection(line, g).length > 3
        c = shapely.get_coordinates(shapely.segmentize(on, 5)); lo, hi = float(p[:, 2].min()), float(p[:, 2].max()); land = ground(c[:, 0], c[:, 1]); low = lo - float(land.max()) < 2.5
        hid = hid and hi < float(land.min()) - CLEAR                       # a tunnel this near the surface is at its mouth, and needs its full headroom
        if hid and hi + CLEAR < z0 or not hid and lo > z1 - .5 and not (light and low): continue                     # in a tunnel well below, or on a flyover above
        level.append((-99. if low else lo - DECK, min(hi + CLEAR, float(land.min()) - .05) if hid else hi + CLEAR, shapely.union_all([shapely.buffer(longer(q), half + BESIDE, cap_style='flat', join_style='mitre') for q in (line, mapped)]), low and not hid, across))      # at junctions the lanes swing back to the mapped line
    groups = []
    for v in sorted(level, key=lambda v: v[1]):
        if groups and v[1] - groups[-1][0][1] < 1.5 and v[3] == groups[-1][0][3]: groups[-1].append(v)
        else: groups.append([v])
    out = []
    for q in groups:
        a = shapely.buffer(shapely.buffer(shapely.union_all([v[2] for v in q]), 3, join_style='mitre'), -3, join_style='mitre'); a = shapely.intersection(g, a)
        out.append((shapely.union_all([a, *[r for r in shapely.get_parts(shapely.difference(g, a)) if r.area < 25]]), min(v[0] for v in q), max(v[1] for v in q), q[0][3] and any(v[4] for v in q)))       # slivers left standing beside the road go too
    return out


def clear(posts):
    """Which posts [x, y, half, bottom, top] do not stand in the lanes of a road."""
    R = roads(True); tree = shapely.STRtree([shapely.buffer(r[0], max(r[1] - .3, 1.), cap_style='flat') for r in R]); i, k = tree.query(shapely.points(posts[:, :2]), predicate='intersects'); ok = np.ones(len(posts), bool)
    for a, b in zip(i, k):
        line, _, p = R[b][:3]; at = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; z = np.interp(shapely.line_locate_point(line, shapely.Point(posts[a, :2])), at, p[:, 2])
        if posts[a, 3] < z + 3.5 and posts[a, 4] > z + .5: ok[a] = False
    return ok


def split(g, z0, z1, holes):
    """The blocks left of a building once its openings are cut out: [(outline, from, to)]."""
    blocks = [(g, z0, z1)]
    for a, lo, hi, _ in holes:
        left = []
        for q, b, t in blocks:
            if hi <= b or lo >= t: left.append((q, b, t)); continue
            left.append((shapely.difference(q, a), b, t)); inside = shapely.intersection(q, a)
            if lo > b + .5: left.append((inside, b, lo))
            if hi < t - .3: left.append((inside, hi, t))
        blocks = left
    wide = lambda q: shapely.buffer(shapely.buffer(q, -.4, join_style='mitre'), .4, join_style='mitre')                  # without the thin slices a cut leaves along an edge
    return [(p, b, t) for q, b, t in blocks for p in shapely.get_parts(shapely.make_valid(wide(q))) if p.geom_type == 'Polygon' and p.area > 1]


def find(B, rows, ground):
    """{row: (metres to raise the whole of it, height of its top, its blocks)} for each building that a main road or a railway runs through."""
    R = roads(rail=True); tree = shapely.STRtree([shapely.buffer(r[0], r[1], cap_style='flat') for r in R]); q, k = tree.query(B.geometry.values[rows], predicate='intersects'); at, out = {}, {}
    for a, b in zip(q, k): at.setdefault(rows[a], []).append(R[b])
    for row, near in at.items():
        b = B.iloc[row]; g = shapely.simplify(shapely.make_valid(b.geometry), .12); v = shapely.get_coordinates(b.geometry); z = ground(v[:, 0], v[:, 1]); g0 = float(np.median(z)); roof = b.kind == 'roof'
        z0, z1 = g0 + b.base if b.base > 0 else float(z.min()) - .5, g0 + b.h; holes = openings(g, near, z0, z1, ground, roof or b.base > 0)
        if not holes: continue
        if roof or b.base > 0:                                            # it hangs over the ground already: lift it clear, whole
            under = z1 - .5 if roof and b.base <= 0 else z0; low = [h for _, _, h, land in holes if (land or roof) and h - under < 9]; up = max([0., *[h - under for h in low]])
            if up > .05: out[row] = (up, z1 + up, None)
            continue
        over = [h + 3. for _, _, h, land in holes if land]; top = max([z1, *over]) if over and max(over) - 3 > z1 - 1.5 else z1; blocks = split(g, z0, top, holes)      # a low one gets a storey above the road
        out[row] = (0., top, blocks)                                     # nothing is left of a booth that stands wholly in the lanes
    return out
