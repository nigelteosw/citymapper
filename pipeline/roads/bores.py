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
    except (KeyError, ValueError): return 3 if t.get('highway') == 'motorway' else 1


ease = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1))
along = lambda p: np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
def at(p, d, u): return np.c_[np.interp(u, d, p[:, 0]), np.interp(u, d, p[:, 1])]
def normals(p): v = np.gradient(p, axis=0); v /= np.maximum(np.hypot(*v.T), 1e-9)[:, None]; return np.c_[-v[:, 1], v[:, 0]]


class Bores:
    """plan[i] = (lanes' middle left of the line at its start and end), room[i] = room for lanes about to open or just closed, (left, right) at its start and at its end;
    beside[i] = (at its start?, length, way it lies beside) for a slip road level with the road it leaves or joins."""
    def __init__(s, L, tags, nodes, tunnel, kind):
        s.rise = set(); s.tags, s.nodes = tags, nodes; s.xy = [shapely.get_coordinates(g) for g in L.geometry.values]; s.new = -1; s.source = {}; s.shift, s.room, s.beside = defaultdict(lambda: [0., 0.]), defaultdict(lambda: [(0., 0.), (0., 0.)]), {}
        good = lambda i: len(s.xy[i]) == len(nodes[i]) and (k := kind(tags[i])) and k[0] in ('express', 'major', 'minor')
        s.under = {i for i, t in enumerate(tags) if tunnel(t) and good(i)}; s.fast = {i for i in range(len(tags)) if good(i) and kind(tags[i])[0] == 'express' and tags[i].get('oneway') != '-1'}
        s.lanes_beside(); near = s.under | {j for n in {n for i in s.under for n in (nodes[i][0], nodes[i][-1])} for j in s.start[n] + s.stop[n]}
        s.slow = {i for i in near if not s.tags[i]['highway'].startswith('motorway') and i not in s.slips}; s.smooth(s.slow, {}); near = near - s.slow      # slow roads keep to the map: the long curves of an expressway, taken again and again, pull a small loop into a point
        main = {i for i in near if i not in s.slips}; s.smooth(main, {}); s.part(); s.smooth(near - main, s.want)
        for turn in range(8): s.smooth(near, {}, s.apart()); print('apart', (lambda q: (np.percentile(q[q > .1], [50, 90, 100]).round(1), int((q > .5).sum() * STEP)))(np.concatenate([np.hypot(*m.T) for m in s.left_over.values()])))
        s.part(); s.ends(); tips = {s.nodes[i][-1 if s.beside[i][0] else 0] for i in s.slips}      # the main roads have moved, so their slip roads are laid beside them anew, and what these lead on to follows
        link = lambda n: {j for j in s.start[n] + s.stop[n] if j in near and s.tags[j]['highway'].endswith('_link')}
        ramps = (near - main).union(*map(link, tips)); s.smooth(ramps, s.want); s.ends(); s.climbs(); ramps = ramps.union(*(link(n) for i in ramps for n in (s.nodes[i][0], s.nodes[i][-1])))
        for turn in range(4): s.smooth(ramps, {}, s.apart()); s.ends()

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
                    if ln > EXTRA + 60: t = s.cut(t, ln - EXTRA) if leaving else (s.cut(t, EXTRA), t)[1]
                    s.tags[t]['lanes'] = str(lanes(s.tags[m]) + 1)
                if lanes(s.tags[i]) > k and size(i) > 160:                     # its further lanes open once it is on its own
                    if leaving: s.split(i, 90.)
                    else: i = s.split(i, size(i) - 90.)
                s.slips[i] = (leaving, t, m, k)
        for i in s.under & s.fast: s.tags[i]['lanes'] = str(lanes(s.tags[i]))
        s.agree(); s.lengthen(); s.agree(); s.one_by_one()

    def agree(s):
        for turn in range(4):                                                   # a stretch between two of them may have gained a lane since
            for i, (leaving, t, m, k) in s.slips.items():
                k = lanes(s.tags[t]) - lanes(s.tags[m])
                if k < 1: k = 1; s.tags[t]['lanes'] = str(lanes(s.tags[m]) + 1)
                s.tags[i]['lanes'] = str(k); s.slips[i] = (leaving, t, m, k)

    def next(s, i, on):
        """The tunnel that way i carries on as, or came from, if nothing joins or leaves there."""
        n = s.nodes[i][-1 if on else 0]; a, b = s.start[n], s.stop[n]
        if len(a) != 1 or len(b) != 1: return None
        j = a[0] if on else b[0]; return j if j != i and j in s.under and j in s.fast and not s.tags[j]['highway'].endswith('_link') else None

    def cut(s, i, u):
        """As split(), and slip roads at the far end of way i go with the far part."""
        j = s.split(i, u)
        for q, (leaving, t, m, k) in s.slips.items():
            if leaving and t == i: s.slips[q] = (leaving, j, m, k)
            if not leaving and m == i: s.slips[q] = (leaving, t, j, k)
        return j

    def lengthen(s):
        """The lane of an exit starts, and that of an entry lasts, for EXTRA metres, also where OSM breaks the road up or shows the lane for a few metres only."""
        for q in list(s.slips):
            leaving, t, m, _ = s.slips[q]; want = lanes(s.tags[t]); have = along(s.xy[t])[-1]; i = t
            while have < EXTRA - 20 and (j := s.next(i, not leaving)) is not None:
                ln = along(s.xy[j])[-1]; more = EXTRA - have
                if lanes(s.tags[j]) < want:
                    if ln > more + 60: far = s.cut(j, ln - more if leaving else more); j = far if leaving else j
                    s.tags[j]['lanes'] = str(want)
                have += along(s.xy[j])[-1]; i = j

    def one_by_one(s, each=80.):
        """Where several lanes come or go at once, they do so one after the other, on the side with fewer lanes."""
        for i in s.under & s.fast:                                              # a ramp is not wider for a few metres only
            a, b = s.stop[s.nodes[i][0]], s.start[s.nodes[i][-1]]
            if s.tags[i]['highway'].endswith('_link') and i not in s.slips and len(a) == len(b) == 1 and along(s.xy[i])[-1] < 120 and lanes(s.tags[a[0]]) == lanes(s.tags[b[0]]) < lanes(s.tags[i]): s.tags[i]['lanes'] = str(lanes(s.tags[a[0]])); print('one width', i, a[0], b[0])
        for i in sorted(s.under & s.fast):
            for on in (True, False):
                if s.tags[i]['highway'].endswith('_link'): break
                a = i
                while (j := s.next(a, on)) is not None and lanes(s.tags[j]) - lanes(s.tags[a]) > 1 and (ln := along(s.xy[a])[-1]) > each + 40:
                    n = lanes(s.tags[j]) - 1; far = s.cut(a, ln - each if on else each)
                    if on: s.tags[far]['lanes'] = str(n)
                    else: s.tags[far]['lanes'] = s.tags[a]['lanes']; s.tags[a]['lanes'] = str(n); a = far

    def climbs(s):
        """Slip roads that go on to cross the main road they lie beside, with the ways up to there: these have to leave its level at once."""
        s.rise = set()
        for i, (leaving, t, m, k) in s.slips.items():
            line = shapely.LineString(s.chain(m, 420, leaving)[0]); run, j, far = [i], i, 0.
            while far < 400:
                far += along(s.xy[j])[-1]; n = s.nodes[j][-1 if leaving else 0]; c = (s.start if leaving else s.stop)[n] or [q for q, e in enumerate(s.nodes) if e and e[0 if leaving else -1] == n and s.tags[q].get('highway', '').endswith('_link')]
                if len(c) != 1 or c[0] in run: break
                j = c[0]; run.append(j)
                if shapely.crosses(shapely.LineString(s.xy[j]), line): s.rise |= set(run); print('climbs over or dives under', i, run); break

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
            on = np.maximum.accumulate(np.arange(len(u)) * 0 + (np.abs(off) > np.abs(first) + 3) * 1) == 0; o = np.where(on, side * np.maximum(np.abs(off) - max(abs(off[0]) - abs(first), 0) * ease(1 - u / 60), abs(first)), off); v = np.where(on, np.maximum(v, u * .99), v); f = at(q, d, v); w = np.c_[np.interp(v, d, nr[:, 0]), np.interp(v, d, nr[:, 1])]
            b = np.flatnonzero(np.abs(o) > clear)
            if not len(b): o = side * np.maximum(np.abs(o), abs(first) + min(clear - abs(first), .07 * max(e[-1] - 30, 0)) * ease((u - 30) / max(e[-1] - 30, 1)))      # at least on its way out
            g = np.where(on[:, None], f + w * o[:, None], x); ln = float(u[b[0]]) if len(b) else min(30., float(e[-1]) / 2)      # one that never gets clear of the main road climbs over it, or dives below
            s.want[i] = g if leaving else g[::-1]; s.beside[i] = (leaving, ln, own); z = 1 if leaving else 0
            s.shift[t][z] = side * k * LANE / 2                                 # the main road's own lanes run straight on
            before = [j for j in (s.stop if leaving else s.start)[s.nodes[t][0 if leaving else -1]] if j != t]
            if len(before) == 1 and before[0] in s.fast and lanes(s.tags[before[0]]) < lanes(s.tags[t]): g = (lanes(s.tags[t]) - lanes(s.tags[before[0]])) * LANE / 2; c = min(g, LANE / 2); s.shift[t][1 - z] = side * c; s.room[before[0]][z] = (g + side * c, g - side * c)
        for n in list(s.start):                                                 # elsewhere lanes come and go on the left
            if len(s.start[n]) != 1 or len(s.stop[n]) != 1: continue
            a, b = s.stop[n][0], s.start[n][0]; k = lanes(s.tags[b]) - lanes(s.tags[a])
            if not k or not {a, b} & s.under or not {a, b} <= s.fast or a == b: continue
            c = min(abs(k), 1) * LANE / 2; g = (abs(k) * LANE / 2 + c, abs(k) * LANE / 2 - c)      # one lane on the left; where several come at once, the others on both sides
            if k > 0 and not s.shift[b][0]: s.shift[b][0] = c; s.room[a][1] = g
            if k < 0 and not s.shift[a][1]: s.shift[a][1] = c; s.room[b][0] = g
        done = set()
        for i in sorted(s.under & s.fast):                                      # OSM's breaks in a road are no reason to come back to the middle sooner
            if i in done or s.tags[i]['highway'].endswith('_link'): continue
            run = [i]; same = lambda j: j is not None and j not in run and lanes(s.tags[j]) == lanes(s.tags[i])
            while same(j := s.next(run[-1], True)): run.append(j)
            while same(j := s.next(run[0], False)): run.insert(0, j)
            done |= set(run); size = np.r_[0, np.cumsum([along(s.xy[j])[-1] for j in run])]; long = size[-1]; a, b = s.shift[run[0]][0], s.shift[run[-1]][1]; r = min(SETTLE, long)
            for p, q, u in zip(run[:-1], run[1:], size[1:-1]): s.shift[p][1] = s.shift[q][0] = float(a * ease(1 - u / r) + b * ease(1 - (long - u) / r))

    def apart(s):
        """How far each point of the expressway tunnels has to move for the walls of those side by side to fit between them. OSM often draws the two directions closer
        together than their lanes are wide. Where a slip road is the neighbour, it gives way."""
        lay = lambda i: float(s.tags[i].get('layer', -1)); ids = [i for i in sorted(s.under & s.fast) if len(s.xy[i]) > 1 and s.tags[i]['highway'].startswith('motorway')]; geo = np.array([shapely.LineString(s.xy[i]) for i in ids]); tree = shapely.STRtree(geo); out = {}; link = [s.tags[i]['highway'].endswith('_link') for i in ids]; side = []
        for i in ids: u = along(s.xy[i]); c, l, r = s.profile(i, u); h = lanes(s.tags[i]) * LANE / 2; side.append((u, h + SLOW + c + l, h + FAST - c + r))
        for k, i in enumerate(ids):
            p = s.xy[i]; nr = normals(p); u = side[k][0]; move = np.zeros((2, len(p))); a, b = tree.query(shapely.points(p), predicate='dwithin', distance=34.); mates = {i, *s.start[s.nodes[i][-1]], *s.stop[s.nodes[i][0]]}
            if i in s.beside: mates |= {j for j, _ in s.beside[i][2]}
            for j in np.unique(b):
                o = ids[j]
                if o in mates or lay(o) != lay(i) or o in s.beside and i in {q for q, _ in s.beside[o][2]}: continue
                q = a[b == j]; v = shapely.line_locate_point(geo[j], shapely.points(p[q])); on = (v > .1) & (v < geo[j].length - .1); q, v = q[on], v[on]
                if not len(q): continue
                n = normals(s.xy[o]); m = np.c_[np.interp(v, side[j][0], n[:, 0]), np.interp(v, side[j][0], n[:, 1])]; d = ((at(s.xy[o], side[j][0], v) - p[q]) * nr[q]).sum(1); same = (m * nr[q]).sum(1); left = d > 0
                need = np.where(left, side[k][1][q], side[k][2][q]) + np.where((same > 0) == left, np.interp(v, side[j][0], side[j][2]), np.interp(v, side[j][0], side[j][1])) + .5
                part = 1. if link[k] and not link[j] or o in s.rise and i not in s.rise else 0. if link[j] and not link[k] or i in s.rise and o not in s.rise else .5; w = np.where(np.abs(same) > .94, np.maximum(need - np.abs(d), 0) * part, 0); np.maximum.at(move[0], q[left], w[left]); np.maximum.at(move[1], q[~left], w[~left])
            out[i] = nr * (move[1] - move[0])[:, None]
        s.left_over = out; return out

    def smooth(s, use, want, move=None):
        """The smoothest curve through the mapped points: it may leave them by a little where that takes a corner out."""
        P, W, tri, own = [], [], [], {}; node = {}; users = Counter(n for i in range(len(s.nodes)) if i not in use and 'highway' in s.tags[i] for n in s.nodes[i])
        for i in sorted(use):
            p = s.xy[i]; d = along(p); g = want.get(i); k = len(s.nodes[i])
            if g is None:
                e = np.arange(STEP, d[-1] - STEP / 2, STEP); e = e[np.abs(e[:, None] - d[None]).min(1) > 1.2] if len(e) else e; u = np.r_[d, e]; o = np.argsort(u, kind='stable'); x = at(p, d, u)[o]; own_n = np.r_[np.arange(k), np.full(len(e), -1)][o]; w = np.where(own_n >= 0, 1., .02 if i in s.under else .5)
                if i not in s.under: w = np.maximum(w, 100 * ease(np.minimum(*(lambda c: (c, c))(s.off(i, u[o]))) / 60))
            else: x = g; own_n = np.full(len(x), -1); own_n[0], own_n[-1] = 0, k - 1; w = np.full(len(x), .3)
            if move is not None:
                free = np.array([q < 0 or users[s.nodes[i][q]] == 0 for q in own_n]); x = x + move[i][o] * free[:, None] if i in move and g is None and len(move[i]) == len(x) else x; w = np.where(w == 1., .15, w)      # where other roads join, it stays
            row = []
            for q in range(len(x)):
                n = s.nodes[i][own_n[q]] if own_n[q] >= 0 else None; tip = (g is not None or move is not None and i in s.beside) and q == (0 if s.beside[i][0] else len(x) - 1)
                if n is not None and not tip and n in node: row.append(node[n]); continue
                row.append(len(P)); P.append(x[q]); held = tip or n is not None and users[n] > 0 or move is not None and i in s.beside and (q < 3 if s.beside[i][0] else q > len(x) - 4); W.append(1e4 if held else w[q])
                if n is not None and not tip: node[n] = row[-1]
                if g is not None and (q < 3 if s.beside[i][0] else q > len(x) - 4): W[-1] = 1e4
            own[i] = row, [s.nodes[i][c] if c >= 0 else None for c in own_n]
        P, W = np.array(P), np.array(W); runs = [r for r, _ in own.values()]; a, b = defaultdict(list), defaultdict(list)
        for r in runs: a[r[0]].append(r); b[r[-1]].append(r)
        D3, G = [], []; stiff = {id(own[i][0]): 30 if s.tags[i]['highway'] == 'motorway' else s.GENTLE if i in s.slow else 1 for i in own}
        def bend(c, g): v = [tuple(c[k:k + 4]) for k in range(len(c) - 3) if len(set(c[k:k + 4])) == 4]; D3.extend(v); G.extend([s.STIFF * g] * len(v))       # the faster a road, the longer its curves
        for r in runs: bend(r, stiff[id(r)])
        dirn = lambda r, e: (lambda v: v / max(np.hypot(*v), 1e-9))(P[r[min(3, len(r) - 1)]] - P[r[0]] if e == 0 else P[r[-1]] - P[r[max(-4, -len(r))]])
        for n in set(a) & set(b):
            for r in b[n]:
                for q in a[n]:
                    if r is not q and dirn(r, 1) @ dirn(q, 0) > .8: bend(r[-3:] + q[1:3], min(stiff[id(r)], stiff[id(q)]))
        x = P.copy(); n = len(P); T = np.array(D3) if D3 else np.zeros((0, 4), int); l = [np.maximum(np.hypot(*(P[T[:, k + 1]] - P[T[:, k]]).T), .3) for k in range(3)]
        # change of curvature: difference of the two second derivatives over uneven steps
        c0 = 2 / (l[0] * (l[0] + l[1])); c1 = -2 / (l[0] * l[1]); c2 = 2 / (l[1] * (l[0] + l[1])); e0 = 2 / (l[1] * (l[1] + l[2])); e1 = -2 / (l[1] * l[2]); e2 = 2 / (l[2] * (l[1] + l[2])); r = np.arange(len(T))
        A = coo_matrix((np.r_[-c0, e0 - c1, e1 - c2, e2], (np.r_[r, r, r, r], T.T.ravel())), (len(T), n)).tocsr(); K = A.T @ diags(np.array(G, float)) @ A
        for _ in range(3):                                                      # points that would be left far behind pull harder
            f = splu((K + diags(W)).tocsc()); x = np.c_[f.solve(W * P[:, 0]), f.solve(W * P[:, 1])]; far = np.hypot(*(x - P).T); W = W * np.where((W >= .3) & (far > 1.2), (far / 1.2) ** 2, 1.)
        s.moved = getattr(s, 'moved', []) + [far[W >= .3]]
        for i, (row, names) in own.items(): s.xy[i] = x[row]; s.nodes[i] = [m if m is not None else s.fresh() for m in names]
    STIFF, GENTLE = 3e6, 1e-3

    def off(s, i, u):
        """How far points of an open way are from the tunnel it leads to."""
        d = along(s.xy[i])[-1]; a, b = [any(j in s.under for j in s.start[s.nodes[i][e]] + s.stop[s.nodes[i][e]]) for e in (0, -1)]; return np.minimum(u if a else np.inf, d - u if b else np.inf)

    def profile(s, i, u):
        """Of way i at distances u: how far left of its line the middle of its lanes runs, and what more room there is on the left and on the right."""
        d = along(s.xy[i])[-1]; (a, b), (p, q) = s.shift[i], s.room[i]; r = min(SETTLE, d); c = a * ease(1 - u / r) + b * ease(1 - (d - u) / r); o = min(OPENS, d); l, r = [p[k] * np.clip(1 - u / o, 0, 1) + q[k] * np.clip(1 - (d - u) / o, 0, 1) for k in (0, 1)]
        return c, l, r


def load(work):
    """OSM's lines with their tags and nodes, tunnels laid out."""
    from roads.network import kind, spikes, tunnel
    L = gpd.read_parquet(f'{work}/lines.parquet'); tags, nodes = [json.loads(t) for t in L.tags], [json.loads(n) for n in L.nodes]; spikes(L, tags, nodes); n = len(tags); B = Bores(L, tags, nodes, tunnel, kind)
    extra = L.iloc[[B.source[j] for j in range(n, len(tags))]]; import pandas as pd
    L = gpd.GeoDataFrame(pd.concat([L, extra], ignore_index=True), crs=L.crs); g = L.geometry.values.copy(); old = [len(shapely.get_coordinates(x)) for x in g]
    for i, p in enumerate(B.xy):
        if len(p) != old[i] or i >= n or i in B.under or i in B.fast: g[i] = shapely.LineString(p)
    L[L.geometry.name] = g; L['tags'] = [json.dumps(t) for t in tags]; L['nodes'] = [json.dumps(m) for m in nodes]; m = np.concatenate(B.moved)
    print('tunnels laid out:', len(B.under), 'ways,', len(B.slips), 'slip roads,', len(tags) - n, 'cuts; mapped points moved by', np.percentile(m, [50, 90, 100]).round(2)); return L, tags, nodes, B
