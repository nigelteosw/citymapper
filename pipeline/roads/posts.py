"""Keeps whatever stands beside a road off it, and out of the ways in to stations: street lamps and traffic lights. The survey gives where a post is, but the road drawn there may be wider than the
real one, newer than the survey, or a bridge the post passes through. What counts as road is what is drawn: ground.py's surfaces and decks."""
import pickle
import numpy as np
import shapely
from common import *
from roads.decks import TOP
from stations import mouths

NEAR, SAME = 24., 1.6              # how far round a post to look, and how far above or below its foot a surface is still the one it stands on


class Roadside:
    def __init__(s):
        G = pickle.load(open(f'{WORK}/ground.pkl', 'rb')); P = G['polys']; s.T = Terrain()
        flat = np.concatenate([P[k] for k in ('service', 'minor', 'major', 'express')] + [G['holes'], mouths()]); s.flat = shapely.make_valid(flat); s.lanes = len(P['service']); s.ftree = shapely.STRtree(s.flat)
        tops = {v for k, v in TOP.items() if k != 'rail'}; s.tri = np.array([t[1] for t in G['decks'] if t[0] in tops], float); s.deck = shapely.polygons(s.tri[:, :, :2]); s.dtree = shapely.STRtree(s.deck)

    def drive(s, E):
        """Count the middle of the lanes that traffic follows (traffic.py's roads) as road too: here and there it runs beside what is drawn."""
        a, b, w = [np.concatenate(v) for v in zip(*[(p[:-1], p[1:], np.full(len(p) - 1, c[4] / 8 * .55)) for *_, p, c in E])]; v = b[:, :2] - a[:, :2]; l = np.hypot(*v.T); k = l > .05; a, b, w, v = a[k], b[k], w[k], v[k] / l[k, None]; n = np.c_[-v[:, 1], v[:, 0]] * w[:, None]
        s.tri = np.r_[s.tri, np.stack([a, b, (a + b) / 2], 1)]; s.deck = np.r_[s.deck, shapely.polygons(np.stack([a[:, :2] + n, b[:, :2] + n, b[:, :2] - n, a[:, :2] - n], 1))]; s.dtree = shapely.STRtree(s.deck)

    def road(s, p, z, lanes=True):
        """The road around a point at one height, as one shape, with or without service roads."""
        a = shapely.points(p).buffer(NEAR, quad_segs=2); i = s.dtree.query(a, predicate='intersects'); h = s.tri[i, :, 2]; g = s.deck[i[(h.min(1) < z + SAME) & (h.max(1) > z - SAME)]]
        if abs(z - s.T(*p)) < 1.: i = s.ftree.query(a, predicate='intersects'); g = np.r_[g, s.flat[i if lanes else i[i >= s.lanes]]]
        return shapely.union_all(g, grid_size=.01).buffer(0)

    def place(s, p, z, room, reach=(4., 12.)):
        """Where posts with their feet at p and z should stand: at the nearest spot `room` metres clear of any road. Where that is far, a car park or lane may come as close as it likes,
        since a post between it and the main road stands where it should. Returns the places and how far each moved, nan if there is none within reach."""
        out = np.array(p, float); far = np.zeros(len(p)); pt = shapely.points(out); room = np.broadcast_to(room, len(p))
        for k in np.union1d(s.ftree.query(pt, predicate='dwithin', distance=.4)[0], s.dtree.query(pt, predicate='dwithin', distance=.4)[0]):
            for lanes, most in zip((True, False), reach):
                r = s.road(p[k], z[k], lanes).buffer(room[k], quad_segs=4)
                if not shapely.contains_properly(r, pt[k]): out[k] = p[k]; far[k] = 0; break
                q = shapely.get_coordinates(shapely.shortest_line(pt[k], r.boundary))[1]; far[k] = np.hypot(*(q - p[k])); out[k] = q
                if far[k] <= most: break
            else: far[k] = np.nan; out[k] = p[k]
        return out, far

    def roof(s, p, z):
        """How far above their feet the lowest deck over these points is."""
        a, b = s.dtree.query(shapely.points(p), predicate='within'); up = s.tri[b, :, 2].min(1) - np.asarray(z)[a]; k = up > SAME; out = np.full(len(p), np.inf); np.minimum.at(out, a[k], up[k]); return out
