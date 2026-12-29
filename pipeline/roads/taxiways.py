"""Changi's two taxiway bridges over Airport Boulevard, with the banks that climb to them, and the paint on taxiways and runways.

Faces and piers are in the format of roads/decks.py. Paint on the ground is in the format of the lane lines in ground.py."""
import math
import numpy as np
import shapely

BRIDGES = (142868915, 204192284)     # OSM ways of taxiways R and S where they cross the road
HALF, TAXI, LINE = 28.5, 11.5, .3    # half widths of a deck, the taxiway on it, and its yellow line
TOE, SHOULDER = 17.5, 60.            # half width of a bank's top once it has narrowed, and how far out from the deck that takes
RAMP, CLEAR, DECK, KERB = 250., 5.5, 1.5, .6
# deck materials, out of those bake.py knows
TOP, PAVING, SIDE, GRASS, PAINTED = 16, 35, 37, 3, 34
MARK, STYLE, SECOND = 25, 7, np.uint32(1 << 26)


def paint(half, yellow):
    """What the shader needs for a solid surveyed line that fills its strip: see style 7 in src/engine/shaders.ts."""
    return np.uint32(int(round(half * 16)) << 12 | STYLE << 20 | int(yellow) << 24 | min(int(round(half * 40)), 15) << 28)


def length(p): return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
def at(p, d, u): return np.c_[np.interp(u, d, p[:, 0]), np.interp(u, d, p[:, 1])]
def left(v): return np.c_[-v[:, 1], v[:, 0]]


def edges(way):
    """Sample points down a road, each with its left and right kerb and height."""
    d = way['d']; u = np.linspace(0, d[-1], int(d[-1]) + 2); p = at(way['xy'], d, u); t = np.gradient(p, axis=0); n = left(t / np.maximum(np.hypot(*t.T), 1e-6)[:, None])
    l, r = (np.interp(u, way['lane'][0], way['lane'][k]) for k in (1, 2)) if way['lane'] is not None else (np.full(len(u), way['half']),) * 2
    return p, p + n * l[:, None], p - n * r[:, None], np.interp(u, d, way['z'])


def surface_roads(T, roads, box):
    """Kerb outlines and heights of every road and track near that is out in the open, a stretch at a time."""
    out = []
    for i, way in roads.items():
        x, y = way['xy'].T
        if x.max() < box[0] or x.min() > box[2] or y.max() < box[1] or y.min() > box[3]: continue
        p, l, r, z = edges(way); up = z - T(p[:, 0], p[:, 1])
        for k in range(len(p) - 1):
            if -2 < up[k] < 3: out.append((i, shapely.MultiPoint([l[k], r[k], l[k + 1], r[k + 1]]).convex_hull, float(max(z[k], z[k + 1]))))
    return out


def joins(path, ways, own):
    """How far out along the path the first other taxiway comes in."""
    line = shapely.LineString(path); best = np.inf
    for osm, t, c in ways:
        if osm in own or t.get('aeroway') != 'taxiway': continue
        for q in c:
            g = shapely.Point(q)
            if line.distance(g) < 1 and line.project(g) > 20: best = min(best, line.project(g))
    return best


def build(T, ways, roads, holes=()):
    """ways: (osm id, tags, xy) of every taxiway and runway. roads: the solved network, as in network.pkl.

    Returns deck faces, piers, the outlines of decks and banks, the ground under the decks, paint on the ground, and facts to check."""
    faces, piers, cover, under, facts = [], [], [], [], {}
    def face(mat, a, b, c, d, w=0): faces.extend(((mat, (a, b, c), w), (mat, (a, c, d), w and w | SECOND)))
    def strips(a, b, ha, hb, za, zb, m, mb):
        """A level cross-section carried from a to b: paving, taxiway, its yellow line, and the same again."""
        ta = (-ha, -TAXI, -LINE, LINE, TAXI, ha); tb = (-hb, -TAXI, -LINE, LINE, TAXI, hb)
        for k, mat in enumerate((PAVING, TOP, PAINTED, TOP, PAVING)):
            P = lambda p, n, t, z: (*(p + n * t), z)
            face(mat, P(a, m, ta[k], za), P(b, mb, tb[k], zb), P(b, mb, tb[k + 1], zb), P(a, m, ta[k + 1], za), paint(LINE, True) if mat == PAINTED else 0)
    by = {osm: c for osm, _, c in ways}; done = []
    for bridge in (b for b in BRIDGES if b in by):
        c = by[bridge]; A, B = c[0], c[-1]; A, B = (A, B) if A[0] < B[0] else (B, A); span = float(np.hypot(*(B - A))); v = (B - A) / span; n = np.array([-v[1], v[0]])
        P = lambda s, t, z: (*(A + v * s + n * t), z)
        deck = shapely.Polygon([P(s, t, 0)[:2] for s, t in ((0, -HALF), (span, -HALF), (span, HALF), (0, HALF))]); under.append(deck); cover.append(deck); done.append(bridge)
        near = surface_roads(T, roads, (min(A[0], B[0]) - 320, min(A[1], B[1]) - 320, max(A[0], B[0]) + 320, max(A[1], B[1]) + 320))
        below = [(i, g, z) for i, g, z in near if g.intersects(deck)]
        base = max([z for *_, z in below] + [float(T(*(A + v * span / 2)))]); zt = base + CLEAR + DECK; zu = zt - DECK
        fact = facts[bridge] = dict(top=zt, under=zu, span=span, A=A, v=v, n=n, below=sorted({i for i, *_ in below}), ramps=[], piers=[])

        # --- the deck: top, underside, and a deep beam along each side that stands up as a low wall
        cuts = np.linspace(0, span, 5); inner = HALF - KERB
        for s0, s1 in zip(cuts[:-1], cuts[1:]):
            strips(A + v * s0, A + v * s1, inner, inner, zt, zt, n, n)
            face(SIDE, P(s0, HALF, zu), P(s1, HALF, zu), P(s1, -HALF, zu), P(s0, -HALF, zu))
            for g in (1, -1):
                a, b = (s0, s1) if g > 0 else (s1, s0); o, i, up = g * HALF, g * inner, zt + KERB
                face(SIDE, P(a, o, up), P(b, o, up), P(b, o, zu), P(a, o, zu))
                face(SIDE, P(b, i, up), P(a, i, up), P(a, i, zt), P(b, i, zt))
                face(SIDE, P(s0, min(o, i), up), P(s1, min(o, i), up), P(s1, max(o, i), up), P(s0, max(o, i), up))
        # never seen, inside the deck: roads/posts.py takes this material for a roof, and so keeps lamps from standing up through the deck
        face(TOP, P(0, -HALF, zu + .02), P(span, -HALF, zu + .02), P(span, HALF, zu + .02), P(0, HALF, zu + .02))
        for g in (1, -1):
            lo, hi = sorted((g * inner, g * HALF)); up = zt + KERB
            face(SIDE, P(0, hi, zt), P(0, lo, zt), P(0, lo, up), P(0, hi, up)); face(SIDE, P(span, lo, zt), P(span, hi, zt), P(span, hi, up), P(span, lo, up))

        # --- a solid bank from each end, along the taxiway that carries on
        for end, out in ((A, -v), (B, v)):
            osm, path = next((o, p if np.hypot(*(p[0] - end)) < 1 else p[::-1]) for o, t, p in ways if o != bridge and t.get('aeroway') == 'taxiway' and min(np.hypot(*(p[0] - end)), np.hypot(*(p[-1] - end))) < 1)
            d = length(path); run = min(RAMP, d[-1]); why = 'full length'
            j = joins(path, ways, (bridge, osm))
            if j < run: run, why = j, 'side taxiway'
            # a road that crosses the taxiway out here does so on the ground: the bank has to be down before it
            strip = shapely.LineString(at(path, d, np.r_[20, d[(d > 20) & (d < run)], run])).buffer(TOE + 1, cap_style='flat')
            line = shapely.LineString(path)
            for i, g, _ in near:
                if g.intersects(strip):
                    s = min(line.project(shapely.Point(q)) for q in shapely.get_coordinates(g.intersection(strip))) - 1
                    if s < run: run, why = s, f'road, network way {i}'
            u = np.unique(np.r_[0, 20, 40, SHOULDER, np.linspace(SHOULDER, run, max(int((run - SHOULDER) / 30), 1) + 1)]); u = u[u <= run]
            p = at(path, d, u); w = np.diff(p, axis=0); w /= np.hypot(*w.T)[:, None]; w = np.r_[[out], w[1:] + w[:-1], w[-1:]]; w /= np.hypot(*w.T)[:, None]; m = left(w)
            h = HALF + (TOE - HALF) * np.clip(u / SHOULDER, 0, 1)
            foot = float(T(*p[-1])) + .1          # just under the painted taxiway, so that there is no step
            z = zt + (foot - zt) * u / run
            batter = 2 * np.clip(u / SHOULDER, 0, 1)          # upright at the deck, where the wide end would spill onto the service roads, then 1 in 2
            def toe(k, g):
                """Where the side of the bank gets just under the ground."""
                r = h[k]
                for _ in range(6): q = p[k] + m[k] * g * r; ground = float(T(*q)) - .3; r = h[k] + batter[k] * max(z[k] - ground, 0)
                return (*(p[k] + m[k] * g * r), float(T(*(p[k] + m[k] * g * r))) - .3)
            L, R = [toe(k, 1) for k in range(len(u))], [toe(k, -1) for k in range(len(u))]; up = lambda k, g: (*(p[k] + m[k] * g * h[k]), z[k])
            for a in range(len(u) - 1):
                b = a + 1; strips(p[a], p[b], h[a], h[b], z[a], z[b], m[a], m[b])
                skin = SIDE if u[b] <= 20 else GRASS          # the first stretch is nearly upright: a wing of the abutment
                face(skin, up(a, 1), up(b, 1), L[b], L[a]); face(skin, up(b, -1), up(a, -1), R[a], R[b])
            face(SIDE, L[0], R[0], up(0, -1), up(0, 1))             # the abutment wall, closing the bank under the deck
            cover.append(shapely.make_valid(shapely.Polygon([q[:2] for q in L] + [q[:2] for q in R[::-1]])))
            fact['ramps'].append(dict(way=osm, run=float(run), why=why, slope=float((zt - foot) / run), u=u, p=p, z=z, h=h, L=np.array(L), R=np.array(R)))

        # --- one row of columns down the planted median, between the two carriageways of the boulevard
        kerbs = [(i, *edges(roads[i])[1:3]) for i in {i for i, *_ in below} if roads[i]['cls'] == 'express']
        for t in (-22., -11., 0., 11., 22.):
            line = shapely.LineString([P(-5, t, 0)[:2], P(span + 5, t, 0)[:2]]); taken = []
            for i, l, r in kerbs:
                road = shapely.union_all([shapely.MultiPoint([l[k], r[k], l[k + 1], r[k + 1]]).convex_hull for k in range(len(l) - 1)])
                for part in shapely.get_parts(road.intersection(line)):
                    if part.length: s = (shapely.get_coordinates(part) - A) @ v; taken.append((s.min(), s.max()))
            taken.sort(); merged = []
            for a, b in taken:
                if merged and a <= merged[-1][1] + .5: merged[-1][1] = max(merged[-1][1], b)
                else: merged.append([a, b])
            gaps = [(a[1], b[0]) for a, b in zip(merged[:-1], merged[1:]) if b[0] - a[1] > 2]
            if not gaps: continue
            a, b = max(gaps, key=lambda g: g[1] - g[0]); r = min(.9, (b - a) / 2 - 1.1)
            if r < .4: continue
            q = A + v * (a + b) / 2 + n * t; zg = float(T(*q)) - .3      # shallow, as a road tunnel passes not far under here
            ring = [q + r * np.array([math.cos(k * math.pi / 4 + .39), math.sin(k * math.pi / 4 + .39)]) for k in range(8)]
            for k in range(8): e, f = ring[k], ring[(k + 1) % 8]; face(SIDE, (*e, zg), (*f, zg), (*f, zu), (*e, zu))
            piers.append((*q, r * .6, zg, zu)); fact['piers'].append((float((a + b) / 2), t, float(r), float(a), float(b)))
    cover = shapely.union_all(cover); under = shapely.union_all(under)
    return faces, piers, cover, under, ground_paint(ways, done, facts, holes), facts


def strip(p, half):
    """Quads (right a, right b, left b, left a) along a line, mitred at its bends."""
    d = np.diff(p, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]; a, b = np.r_[d[:1], d], np.r_[d, d[-1:]]
    m = a + b; m /= np.maximum(np.hypot(*m.T), 1e-6)[:, None]; n = left(m) * (half / np.clip((m * a).sum(1), .6, 1))[:, None]; l, r = p + n, p - n
    return np.stack([r[:-1], r[1:], l[1:], l[:-1]], 1)


def ground_paint(ways, done, facts, holes):
    """Yellow centre lines on taxiways, white centre dashes and threshold bars on runways."""
    quads, info = [], []
    # what the decks and banks cover carries its own line. The ground's line runs a few metres onto the foot of each bank, where the bank is still under it.
    hide = [shapely.LineString([f['A'], f['A'] + f['v'] * f['span']]).buffer(2) for f in facts.values()]
    hide += [shapely.LineString(at(r['p'], length(r['p']), np.r_[0, r['u'][r['u'] < r['run'] - 5], r['run'] - 5])).buffer(2, cap_style='flat') for f in facts.values() for r in f['ramps']]
    hide = shapely.union_all(hide + list(holes))
    def put(p, half, yellow):
        d = length(p); u = np.unique(np.r_[d, np.arange(0, d[-1], 40.)]); u = u[np.r_[True, np.diff(u) > .3]]
        if len(u) < 2: return
        q = strip(at(p, d, u), half); quads.extend(q); info.extend([paint(half, yellow)] * len(q))
    for osm, t, c in ways:
        if t.get('area') == 'yes' or t.get('surface') == 'grass' or osm in done: continue
        line = shapely.LineString(c)
        if t.get('aeroway') == 'taxiway':
            for g in shapely.get_parts(shapely.difference(line, hide)):
                if g.geom_type == 'LineString' and g.length > 2: put(shapely.get_coordinates(shapely.simplify(g, .4)), LINE, True)
            continue
        d = length(c); long = d[-1]
        if long < 600: continue
        for a in np.arange(60., long - 90, 50.): put(at(c, d, np.r_[a, d[(d > a) & (d < a + 30)], a + 30]), .375, False)
        try: wide = float(t['width'])
        except (KeyError, ValueError): wide = 60.
        for a, b in ((6., 36.), (long - 36, long - 6)):
            p = at(c, d, [a, b]); n = left(np.diff(p, axis=0))[0]; n /= np.hypot(*n)
            for k in range(1, 5):
                for o in (-1, 1):
                    for half in (-.375, .375): put(p + n * (o * k * wide * .09 + half), .375, False)      # two strips make a bar 1.5 m wide
    q = np.array(quads).reshape(-1, 4, 2)
    return q, np.array(info, 'u4'), np.full(len(q), MARK)
