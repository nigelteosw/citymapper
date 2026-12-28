"""How tunnels run, laid out before anything is built.

OSM draws a tunnel as straight pieces with a corner at every mapped point, and lets an exit start in the middle of the road it leaves. Here the pieces become
one smooth curve through those points; a lane is added or dropped at the side where the road really widens; and an exit starts as a lane of its own beside
the others and stays level with them until there is room for a wall between."""
import json
from collections import Counter, defaultdict
import geopandas as gpd
import numpy as np
import shapely
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu

LANE, STEP = 3.7, 4.
SLOW, FAST = 2.7, 1.6            # from the outer lanes to the walls, by the slow and by the fast lane
EXTRA, OPENS = 180., 70.         # length of a lane added for an exit or entry that OSM shows without one, and over which the wall gives way to it
SETTLE = 250.                    # over which the lanes come back to the middle of the mapped line


def lanes(t):
    try: return max(int(float(t['lanes'])), 1)
    except (KeyError, ValueError): return 3 if t.get('highway') in ('motorway', 'trunk') else 1


ease = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1))
along = lambda p: np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
def at(p, d, u): return np.c_[np.interp(u, d, p[:, 0]), np.interp(u, d, p[:, 1])]
def normals(p): v = np.gradient(p, axis=0); v /= np.maximum(np.hypot(*v.T), 1e-9)[:, None]; return np.c_[-v[:, 1], v[:, 0]]


class Bores:
    """plan[i] = (lanes' middle left of the line at its start and end), extra[i] = room for a lane about to open or just closed at (start, end), left positive;
    beside[i] = (at its start?, length, way it lies beside) for a slip road level with the road it leaves or joins."""
    def __init__(s, L, tags, nodes, tunnel, kind):
        s.tags, s.nodes = tags, nodes; s.xy = [shapely.get_coordinates(g) for g in L.geometry.values]; s.new = -1; s.source = {}; s.shift, s.room, s.beside = defaultdict(lambda: [0., 0.]), defaultdict(lambda: [0., 0.]), {}
        good = lambda i: len(s.xy[i]) == len(nodes[i]) and (k := kind(tags[i])) and k[0] in ('express', 'major', 'minor')
        s.under = {i for i, t in enumerate(tags) if tunnel(t) and good(i)}; s.fast = {i for i in range(len(tags)) if good(i) and kind(tags[i])[0] == 'express' and tags[i].get('oneway') != '-1'}
        s.lanes_beside(); near = s.under | {j for n in {n for i in s.under for n in (nodes[i][0], nodes[i][-1])} for j in s.start[n] + s.stop[n]}
        main = {i for i in near if i not in s.slips}; s.smooth(main, {}); s.part(); s.smooth(near - main, s.want); s.centre()

    def ends(s):
        s.start, s.stop = defaultdict(list), defaultdict(list)
        for i in s.fast | s.under: s.start[s.nodes[i][0]].append(i); s.stop[s.nodes[i][-1]].append(i)

    def split(s, i, u):
        """Cut way i at distance u. The far part becomes a new way, whose number is returned."""
        p = s.xy[i]; d = along(p); j = len(s.tags); k = int(np.searchsorted(d, u)); q = at(p, d, np.array([u])); n = s.nodes[i]; s.xy[i] = np.r_[p[:k], q, p[k:]]; s.nodes[i] = [*n[:k], s.fresh(), *n[k:]]; return s.sever(i, k)

    def sever(s, i, k):
        """Cut way i at its k-th point."""
        j = len(s.tags); p, n = s.xy[i], s.nodes[i]; s.xy.append(p[k:]); s.nodes.append(n[k:]); s.xy[i] = p[:k + 1]; s.nodes[i] = n[:k + 1]; s.tags.append(dict(s.tags[i])); s.source[j] = s.source.get(i, i)
        for g in (s.under, s.fast):
            if i in g: g.add(j)
        s.ends(); return j

    def fresh(s): s.new -= 1; return s.new

    def lanes_beside(s):
        """Find where slip roads leave and join, and see that each has a lane of its own there."""
        s.ends(); s.slips = {}; link = lambda i: s.tags[i]['highway'].endswith('_link'); tips = {n for i in s.fast if link(i) for n in (s.nodes[i][0], s.nodes[i][-1])}
        for i in sorted(s.fast):                                                # some slip roads meet the main road in the middle of a mapped way
            if not link(i) and (i in s.under or any(j in s.under for n in s.nodes[i][1:-1] if n in tips for j in s.start[n] + s.stop[n])):
                while c := [k for k, n in enumerate(s.nodes[i][1:-1], 1) if n in tips]: i = s.sever(i, c[0])
        size = lambda i: along(s.xy[i])[-1]
        for leaving, a, b in ((True, s.stop, s.start), (False, s.start, s.stop)):
            for n in [n for n in b if len(b[n]) == 2 and len(a[n]) == 1]:
                t = s.start[n][0] if not leaving else s.stop[n][0]; pair = (s.start if leaving else s.stop)[n]; slip = [i for i in pair if link(i)]; main = [i for i in pair if not link(i)]
                if link(t) or len(slip) != 1 or len(main) != 1 or not {t, slip[0], main[0]} & s.under: continue
                i, m = slip[0], main[0]; k = lanes(s.tags[t]) - lanes(s.tags[m])
                if k <= 0:
                    k = 1; ln = size(t)
                    if ln > EXTRA + 60: t = s.split(t, ln - EXTRA) if leaving else (s.split(t, EXTRA), t)[1]
                    s.tags[t]['lanes'] = str(lanes(s.tags[m]) + 1)
                if lanes(s.tags[i]) > k and size(i) > 160:                     # its further lanes open once it is on its own
                    if leaving: s.split(i, 90.)
                    else: i = s.split(i, size(i) - 90.)
                s.tags[i]['lanes'] = str(k); s.slips[i] = (leaving, t, m, k)

    def chain(s, i, far, on):
        """The main road from way i on, or back: its points, and which way each stretch belongs to."""
        p = s.xy[i] if on else s.xy[i][::-1]; own = [(i, 0.)]; seen = {i}
        while along(p)[-1] < far:
            n = s.nodes[i][-1 if on else 0]; c = [j for j in (s.start if on else s.stop)[n] if not s.tags[j]['highway'].endswith('_link') and j not in seen]
            if not c: break
            i = c[0]; seen.add(i); own.append((i, along(p)[-1])); p = np.r_[p, (s.xy[i] if on else s.xy[i][::-1])[1:]]
        return p, own

    def part(s):
        """Lay the first stretch of each slip road beside the main road: s.want[i] = points it should pass, with their weights."""
        s.want = {}
        for i, (leaving, t, m, k) in s.slips.items():
            q, own = s.chain(m, 420, leaving); q = at(q, d := along(q), np.arange(0, d[-1], 2.)); d = along(q); nr = normals(q) * (1 if leaving else -1); line = shapely.LineString(q); p = s.xy[i] if leaving else s.xy[i][::-1]
            e = along(p); u = np.arange(0, e[-1] + STEP / 2, STEP); u[-1] = e[-1]; x = at(p, e, u); v = shapely.line_locate_point(line, shapely.points(x)); f = (np.c_[at(q, d, v)]); w = np.c_[np.interp(v, d, nr[:, 0]), np.interp(v, d, nr[:, 1])]; off = ((x - f) * w).sum(1)
            side = 1 if np.median(off[(u > 5) & (u < 90)]) >= 0 else -1; n = lanes(s.tags[m]); first = side * (n + k) * LANE / 2; clear = n * LANE / 2 + (SLOW if side > 0 else FAST) + k * LANE / 2 + (FAST if side > 0 else SLOW) + 1.
            on = np.maximum.accumulate(np.arange(len(u)) * 0 + (np.abs(off) > np.abs(first) + 3) * 1) == 0; o = np.where(on, side * np.maximum(np.abs(off), abs(first)), off); v = np.where(on, np.maximum(v, u * .99), v); f = at(q, d, v); w = np.c_[np.interp(v, d, nr[:, 0]), np.interp(v, d, nr[:, 1])]
            g = np.where(on[:, None], f + w * o[:, None], x); b = np.flatnonzero(np.abs(o) > clear); ln = float(u[b[0]]) if len(b) else float(e[-1])
            s.want[i] = g if leaving else g[::-1]; s.beside[i] = (leaving, ln, own); z = 1 if leaving else 0
            s.shift[t][z] = side * k * LANE / 2                                 # the main road's own lanes run straight on
            before = [j for j in (s.stop if leaving else s.start)[s.nodes[t][0 if leaving else -1]] if j != t]
            if len(before) == 1 and before[0] in s.under and lanes(s.tags[before[0]]) < lanes(s.tags[t]): s.shift[t][1 - z] = side * (lanes(s.tags[t]) - lanes(s.tags[before[0]])) * LANE / 2; s.room[before[0]][z] = side * (lanes(s.tags[t]) - lanes(s.tags[before[0]])) * LANE
        for n in list(s.start):                                                 # elsewhere lanes come and go on the left
            if len(s.start[n]) != 1 or len(s.stop[n]) != 1: continue
            a, b = s.stop[n][0], s.start[n][0]; k = lanes(s.tags[b]) - lanes(s.tags[a])
            if not k or a not in s.under or b not in s.under or a == b: continue
            if k > 0 and not s.shift[b][0]: s.shift[b][0] = k * LANE / 2; s.room[a][1] = k * LANE
            if k < 0 and not s.shift[a][1]: s.shift[a][1] = -k * LANE / 2; s.room[b][0] = -k * LANE

    def smooth(s, use, want):
        """The smoothest curve through the mapped points: it may leave them by a little where that takes a corner out."""
        P, W, tri, own = [], [], [], {}; node = {}; users = Counter(n for i in range(len(s.nodes)) if i not in use and 'highway' in s.tags[i] for n in s.nodes[i])
        for i in sorted(use):
            p = s.xy[i]; d = along(p); g = want.get(i); k = len(s.nodes[i])
            if g is None:
                e = np.arange(STEP, d[-1] - STEP / 2, STEP); e = e[np.abs(e[:, None] - d[None]).min(1) > 1.2] if len(e) else e; u = np.r_[d, e]; o = np.argsort(u, kind='stable'); x = at(p, d, u)[o]; own_n = np.r_[np.arange(k), np.full(len(e), -1)][o]; w = np.where(own_n >= 0, 1., .02 if i in s.under else .5)
                if i not in s.under: w = np.maximum(w, 100 * ease(np.minimum(*(lambda c: (c, c))(s.off(i, u[o]))) / 60))
            else: x = g; own_n = np.full(len(x), -1); own_n[0], own_n[-1] = 0, k - 1; w = np.full(len(x), .3)
            row = []
            for q in range(len(x)):
                n = s.nodes[i][own_n[q]] if own_n[q] >= 0 else None; tip = g is not None and q == (0 if s.beside[i][0] else len(x) - 1)
                if n is not None and not tip and n in node: row.append(node[n]); continue
                row.append(len(P)); P.append(x[q]); held = tip or n is not None and users[n] > 0; W.append(1e4 if held else w[q])
                if n is not None and not tip: node[n] = row[-1]
                if g is not None and (q < 3 if s.beside[i][0] else q > len(x) - 4): W[-1] = 1e4
            own[i] = row, [s.nodes[i][c] if c >= 0 else None for c in own_n]
        P, W = np.array(P), np.array(W); runs = [r for r, _ in own.values()]; a, b = defaultdict(list), defaultdict(list)
        for r in runs: a[r[0]].append(r); b[r[-1]].append(r)
        D3 = []
        def bend(c): D3.extend([tuple(c[k:k + 4]) for k in range(len(c) - 3) if len(set(c[k:k + 4])) == 4])
        for r in runs: bend(r)
        dirn = lambda r, e: (lambda v: v / max(np.hypot(*v), 1e-9))(P[r[min(3, len(r) - 1)]] - P[r[0]] if e == 0 else P[r[-1]] - P[r[max(-4, -len(r))]])
        for n in set(a) & set(b):
            for r in b[n]:
                for q in a[n]:
                    if r is not q and dirn(r, 1) @ dirn(q, 0) > .8: bend(r[-3:] + q[1:3]); bend(r[-2:] + q[1:3]) if len(r) < 3 else None
        x = P.copy(); n = len(P); T = np.array(D3) if D3 else np.zeros((0, 4), int); l = [np.maximum(np.hypot(*(P[T[:, k + 1]] - P[T[:, k]]).T), .3) for k in range(3)]
        # change of curvature: difference of the two second derivatives over uneven steps
        c0 = 2 / (l[0] * (l[0] + l[1])); c1 = -2 / (l[0] * l[1]); c2 = 2 / (l[1] * (l[0] + l[1])); e0 = 2 / (l[1] * (l[1] + l[2])); e1 = -2 / (l[1] * l[2]); e2 = 2 / (l[2] * (l[1] + l[2])); r = np.arange(len(T))
        A = coo_matrix((np.r_[-c0, e0 - c1, e1 - c2, e2], (np.r_[r, r, r, r], T.T.ravel())), (len(T), n)).tocsr(); K = A.T @ diags(np.full(len(T), s.STIFF)) @ A
        for _ in range(3):                                                      # points that would be left far behind pull harder
            f = splu((K + diags(W)).tocsc()); x = np.c_[f.solve(W * P[:, 0]), f.solve(W * P[:, 1])]; far = np.hypot(*(x - P).T); W = W * np.where((W >= .3) & (far > 1.2), (far / 1.2) ** 2, 1.)
        s.moved = getattr(s, 'moved', []) + [far[W >= .3]]
        for i, (row, names) in own.items(): s.xy[i] = x[row]; s.nodes[i] = [m if m is not None else s.fresh() for m in names]
    STIFF = 3e6

    def off(s, i, u):
        """How far points of an open way are from the tunnel it leads to."""
        d = along(s.xy[i])[-1]; a, b = [any(j in s.under for j in s.start[s.nodes[i][e]] + s.stop[s.nodes[i][e]]) for e in (0, -1)]; return np.minimum(u if a else np.inf, d - u if b else np.inf)

    def centre(s):
        s.ends()

    def profile(s, i, u):
        """Of way i at distances u: how far left of its line the middle of its lanes runs, and what more room there is on the left and on the right."""
        d = along(s.xy[i])[-1]; (a, b), (p, q) = s.shift[i], s.room[i]; r = min(SETTLE, d); c = a * ease(1 - u / r) + b * ease(1 - (d - u) / r); o = min(OPENS, d); g = p * np.clip(1 - u / o, 0, 1) + q * np.clip(1 - (d - u) / o, 0, 1)
        return c, np.maximum(g, 0), np.maximum(-g, 0)


def load(work):
    """OSM's lines with their tags and nodes, tunnels laid out."""
    from network import kind, spikes, tunnel
    L = gpd.read_parquet(f'{work}/lines.parquet'); tags, nodes = [json.loads(t) for t in L.tags], [json.loads(n) for n in L.nodes]; spikes(L, tags, nodes); n = len(tags); B = Bores(L, tags, nodes, tunnel, kind)
    extra = L.iloc[[B.source[j] for j in range(n, len(tags))]]; import pandas as pd
    L = gpd.GeoDataFrame(pd.concat([L, extra], ignore_index=True), crs=L.crs); g = L.geometry.values.copy(); old = [len(shapely.get_coordinates(x)) for x in g]
    for i, p in enumerate(B.xy):
        if len(p) != old[i] or i >= n or i in B.under or i in B.fast: g[i] = shapely.LineString(p)
    L[L.geometry.name] = g; L['tags'] = [json.dumps(t) for t in tags]; L['nodes'] = [json.dumps(m) for m in nodes]; m = np.concatenate(B.moved)
    print('tunnels laid out:', len(B.under), 'ways,', len(B.slips), 'slip roads,', len(tags) - n, 'cuts; mapped points moved by', np.percentile(m, [50, 90, 100]).round(2)); return L, tags, nodes, B
