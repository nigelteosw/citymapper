"""Stephen Riady Centre, NUS University Town, 2012 (DP Architects): white curved terraces with lawns on their roofs round an open forum, a great
oval glass canopy over the forum, and five halls behind under champagne aluminium roofs that roll down on the outer side."""
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import Walls, _along, _beam, _cap, _edges, _parts, _post, _quad, _wall
from ..kit.tower import BRONZE, CURTAIN, DARK

L2, L3, TOP, LOW, HALL, DISC = 5.3, 10.6, 15.6, 11.6, 20.5, 21.     # floors, terrace roofs, hall ridge and oval canopy, above the forum floor

# Traced from an aerial view, in metres east of 21160 and north of 31800.
HALLS = [                                                            # inner corner, inner corner, outer corner, outer corner
    ((19.5, 154.8), (19.5, 122.4), (-7.4, 121.8), (-7.4, 154.8)),
    ((21.5, 115.6), (39.9, 91.6), (20.6, 79.), (1.6, 106.5)),
    ((49.3, 82.), (74.9, 67.2), (61.8, 41.), (34.4, 55.9)),
    ((79.1, 63.), (115.5, 44.6), (102.4, 22.6), (65.4, 40.4)),
    ((116.1, 45.8), (139.4, 34.5), (127.4, 7.2), (105.4, 20.2))]
TALL = [(-3.8, 161.), (43.9, 161.), (44.2, 137.2), (48.4, 126.4), (52.3, 124.6), (47.5, 116.), (46., 109.), (50., 98.), (58., 90.5), (69.6, 88.5), (79., 95.),
        (81.9, 108.), (89.5, 111.3), (108.4, 97.6), (112., 92.8), (110.7, 89.2), (88.7, 63.7), (86.9, 63.), (48.7, 84.5), (40.4, 93.), (20., 119.), (20., 155.8), (-3.8, 155.8)]
WEST_LAWN = [(34.8, 160.), (43., 160.), (43.2, 137.), (47., 127.), (45., 116.), (44.2, 108.), (48.5, 96.5), (57.5, 88.8), (70., 86.6), (80.4, 94.), (83.2, 106.5), (89.2, 109.4), (107., 96.4), (107.8, 92.5), (90.8, 67.), (54., 87.), (43., 100.), (34.8, 121.5)]
POOL_DECK = [(43.9, 161.), (58.2, 165.6), (64.2, 166.), (65.4, 138.6), (73.8, 129.), (70.2, 124.4), (52.3, 124.6), (48.4, 126.4), (44.2, 137.2)]
POOL = [(63.4, 162.), (55.9, 158.6), (52.3, 153.), (51.3, 148.), (53.2, 137.), (53.8, 131.), (57.8, 126.8), (62.6, 125.6), (66.6, 127.6), (66.8, 131.4), (61.8, 140.8), (60.9, 151.)]
EAST = [(110.7, 89.2), (113.7, 92.2), (122.7, 88.), (140.6, 70.2), (147.8, 67.8), (150.8, 60.6), (149.6, 55.), (139.4, 36.), (138.2, 44.), (99.4, 62.3), (88.7, 63.7)]
FORUM = (63.5, 107.5, 19.8, 16.4)                                    # the oval canopy: centre, half length, half width
WAY_IN = [(63., 100.), (56., 113.), (24., 86.), (34., 72.)]           # steps from the drop-off up to the forum
PORCH = [(43.3, 86.6), (23., 74.2), (19.1, 68.3), (20.6, 62.3), (26., 60.), (34.4, 60.6), (39.1, 65.9), (36.2, 70.), (47.5, 83.2)]

P = lambda c: shapely.Polygon(np.array(c) + (21160., 31800.))
soft = lambda g, r: g.buffer(-r).buffer(2 * r, quad_segs=3).buffer(-r, quad_segs=3)


def _oval(k=1., n=32):
    x, y, a, b = FORUM; t = np.arange(n) * 2 * np.pi / n; u, v = np.array([.62, -.785]), np.array([.785, .62])
    return np.array([21160. + x, 31800. + y]) + np.outer(np.cos(t) * a * k, u) + np.outer(np.sin(t) * b * k, v)


def _plan():
    """Outlines of the terraces: the tall ones with the forum cut out of them, the pool deck and the low east wing."""
    halls = [P(h) for h in HALLS]; under = shapely.union_all(halls)
    open_ = shapely.union_all([shapely.Polygon(_oval(.74)), P([(60., 118.), (74., 101.), (92., 119.), (76., 134.)])])
    tall = soft(P(TALL), 1.5).difference(under).difference(open_)
    deck = soft(P(POOL_DECK), 1.2).difference(tall).difference(open_); east = soft(P(EAST), 1.5).difference(under).difference(tall)
    return halls, tall, deck, east, open_


def _solid(_):
    halls, tall, deck, east, _ = _plan()
    return shapely.union_all([*(h.buffer(-3.) for h in halls), *(g.buffer(-2.2) for g in (tall, deck, east))]).buffer(.3).difference(P(WAY_IN))


@landmark('w125774787', high=22.5, floors=4, year=2012, solid=_solid, judged=True)
def stephen_riady_centre(geom, z):
    part = {k: [] for k in ('white', 'soffit', 'metal', 'lip', 'solar', 'lines', 'lawn', 'deck', 'water', 'stone', 'plant', 'rim', 'bronze', 'grid', 'post')}
    halls, tall, deck, east, open_ = _plan(); way = P(WAY_IN); out = []

    def glass(g, h0, h1, floors, tint=DARK, rgb=0x6b645c):
        s = np.array([(*a, *b) for a, b in _edges(g)])
        if len(s): out.append(Walls(rgb, s, np.full(len(s), z + h0), np.full(len(s), z + h1), floors, CURTAIN, tint))

    def slab(g, h0, h1, top='deck'):
        part['white'].extend(_wall(g, z + h0, z + h1)); part['soffit'].extend(_cap(g, z + h0)); part[top].extend(_cap(g, z + h1))

    def rail(g, h, high=1.1, thick=.45):                             # white parapet round a roof
        ring = g.difference(g.buffer(-thick, join_style='mitre')); part['white'].extend(_wall(ring, z + h, z + h + high) + _cap(ring, z + h + high))

    # terraces: glass set back between white bands
    for g, top, cuts in ((tall, TOP, (L2, L3)), (deck, L3, (L2,)), (east, LOW, (L2,))):
        g = shapely.simplify(g, .15); foot = g.buffer(-2.2, join_style='mitre').difference(way); back = g.buffer(-.7, join_style='mitre').difference(way)
        glass(foot, -3.5, L2 - .7, 1)
        for p in _along(g.buffer(-.9, join_style='mitre').difference(way.buffer(1)), 9.): part['post'].extend(_post(p, .35, z - 3., z + L2 - .7, 6))
        for a, b in zip(cuts, (*cuts[1:], top)):
            slab(g, a - .7, a + .9); glass(back if a < L3 - .1 else g.buffer(-.5, join_style='mitre'), a + .9, b - .7, 1, BRONZE)
        slab(g, top - .7, top + .3); rail(g, top + .3, .9 if g is not tall else .7)
    part['lawn'] += _cap(soft(P(WEST_LAWN), 1.).intersection(tall.buffer(-1.2)), z + TOP + .42)
    lawn = east.buffer(-1.3); strip = P([(98.2, 65.), (101., 69.5), (140., 48.5), (138.6, 43.6)]); core = P([(112.5, 92.4), (116.4, 90.), (95.5, 62.), (90.5, 63.8)])
    part['lawn'] += _cap(lawn.difference(shapely.union_all([strip, core])), z + LOW + .42)
    for g, h0, h1 in ((strip, LOW, LOW + 2.2), (core, LOW - .7, TOP + 1.)): part['white'] += _wall(g, z + h0, z + h1) + _cap(g, z + h1)
    for c, h in (([(27., 162.), (33.6, 162.), (33.6, 150.6), (27., 150.6)], 3.), ([(25.4, 147.), (34.2, 147.), (34.2, 118.5), (30.6, 119.2), (25.4, 125.6)], 1.7)):
        g = P(c); part['plant'] += _wall(g, z + TOP, z + TOP + h) + _cap(g, z + TOP + h)
    pool = P(POOL).buffer(-.6); part['water'] += _cap(pool, z + L3 + .5)

    # halls: a flat roof that rolls over and hangs down on the outer side, with a lip folded back under it
    roll = [(0., 9.2), (.5, 11.6), (1.7, 14.4), (3.5, 16.9), (5.9, 18.9), (8.6, 20.), (11.5, HALL)]
    for h in HALLS:
        a, b, c, d = np.array(h) + (21160., 31800.); far = (np.linalg.norm(a - d) + np.linalg.norm(b - c)) / 2
        at = lambda t, s, k: (*((d + (c - d) * s) + ((a + (b - a) * s) - (d + (c - d) * s)) * t / far), z + k)
        prof = [*roll, (far, HALL - .4)]
        for (t0, k0), (t1, k1) in zip(prof[:-1], prof[1:]): part['metal'] += _quad(at(t0, 0, k0), at(t0, 1, k0), at(t1, 1, k1), at(t1, 0, k1))
        part['lip'] += _quad(at(3.6, 0, 7.4), at(3.6, 1, 7.4), at(0, 1, 9.2), at(0, 0, 9.2)) + _quad(at(far, 0, HALL - 1.6), at(far, 1, HALL - 1.6), at(far, 1, HALL - .4), at(far, 0, HALL - .4))
        for s, e in ((0., .035), (1., .965)):                        # gable ends: metal band, white wall under it
            inner = [(t + 1.3 * (1 - t / far), k - 1.5) for t, k in prof]; inner[0] = (3.6, 7.4)
            for (p0, p1), (q0, q1) in zip(zip(prof[:-1], prof[1:]), zip(inner[:-1], inner[1:])): part['lip'] += _quad(at(p0[0], s, p0[1]), at(p1[0], s, p1[1]), at(q1[0], s, q1[1]), at(q0[0], s, q0[1]))
            for (t0, k0), (t1, k1) in zip(inner[:-1], inner[1:]): part['white'] += _quad(at(t0, e, 7.4), at(t1, e, 7.4), at(t1, e, k1), at(t0, e, k0))
        body = shapely.Polygon([at(t, s, 0)[:2] for t, s in ((far - .6, .035), (far - .6, .965), (3.6, .965), (3.6, .035))])
        body = shapely.geometry.polygon.orient(body); part['stone'] += _wall(body, z + 3.2, z + 7.4); part['white'] += _wall(body, z - 3.5, z + .6); glass(body, .6, 3.2, 1)
        side = shapely.LineString([at(far - .6, 0, 0)[:2], at(far - .6, 1, 0)[:2]]).buffer(.8, cap_style='flat')
        glass(shapely.intersection(body, side), 7.4, HALL - 1.6, 2)
        n = 4; lo, hi = 12.6, far - 1.8
        for i in range(n):                                           # solar panels in strips
            t0, t1 = lo + (hi - lo) * (i + .04) / n, lo + (hi - lo) * (i + .93) / n; k = lambda t: HALL + .25 - .4 * (t - 11.5) / (far - 11.5)
            part['solar'] += _quad(at(t0, .07, k(t0)), at(t0, .93, k(t0)), at(t1, .93, k(t1)), at(t1, .07, k(t1)))

    # drop-off porch, a white leaf on tall columns
    g = soft(P(PORCH), 1.); part['white'] += _wall(g, z + 13.4, z + 15.); part['white'] += _cap(g, z + 15.); part['soffit'] += _cap(g, z + 13.4)
    for p in ((25., 66.), (31., 74.), (38., 80.5), (27., 73.)): part['post'] += _post((21160 + p[0], 31800 + p[1]), .5, z - 3., z + 13.4)

    # oval canopy: a thick rim, thinner to the outside, round a glass roof with solar cells on a grid of beams
    rings = [(_oval(.88), DISC - .9), (_oval(1.), DISC + .3), (_oval(.985), DISC + .8), (_oval(.9), DISC + 1.5)]
    for k, ((p, h0), (q, h1)) in enumerate(zip(rings[:-1], rings[1:])):
        for i in range(len(p)): j = (i + 1) % len(p); part['bronze' if k == 0 else 'rim'] += _quad((*p[i], z + h0), (*p[j], z + h0), (*q[j], z + h1), (*q[i], z + h1))
    inside = shapely.Polygon(_oval(.9)); part['solar'] += _cap(inside, z + DISC + 1.4)
    x, y, a, b = FORUM; c = np.array([21160. + x, 31800. + y]); u, v = np.array([.62, -.785]), np.array([.785, .62])
    for w, e, far, near, n in ((u, v, a, b, 9), (v, u, b, a, 12)):
        for s in np.linspace(-.9, .9, n) * near * .9:
            r = far * .9 * np.sqrt(max(0, 1 - (s / (near * .9)) ** 2)); p, q = c + e * s - w * r, c + e * s + w * r
            part['grid'] += _beam((*p, z + DISC), (*q, z + DISC), .45)
            part['lines'] += _quad((*(p - e * .1), z + DISC + 1.5), (*(q - e * .1), z + DISC + 1.5), (*(q + e * .1), z + DISC + 1.5), (*(p + e * .1), z + DISC + 1.5))
    for p in _oval(.84, 10): part['post'] += _post(p, .5, z + (TOP if tall.contains(shapely.Point(p)) else L3 if deck.contains(shapely.Point(p)) else -3.), z + DISC + .3)
    return out + _parts(part, dict(white=0xf0eee9, soffit=0xe2ddd4, metal=0xb7a78f, lip=0xa08d73, solar=0x27324a, lines=0x6d7a8c, lawn=0x6f8f4c, deck=0xcfc6b8, water=0x4fb4cf, stone=0xc9ab8b, plant=0xb9ab99,
                                   rim=0xa9aaa6, bronze=0x7a5b48, grid=0x4b4743, post=0xf2f0eb), dict(post=6., grid=6., lines=8., lip=12., bronze=14.))
