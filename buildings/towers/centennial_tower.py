"""Centennial Tower, 158 m, 1997: Millenia Tower's lower neighbour, a drum-like granite tower with two bowed faces of small square
windows, glass in the rounded slots between them and an open frame crown."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam
from ..kit.tower import CURTAIN, DARK, GREY, PUNCHED


@tower('w155988210', 208., 158., floors=37, year=1997)
def centennial_tower(s, p):
    stone, pale = 0xaaa59b, 0xc2beb4
    g = clean(s.geom, 1.); s.clad(g, -1, 143, stone, 34, PUNCHED, DARK); s.band(g, 142, 144.5, .4, pale, 30.)
    c = np.array(g.centroid.coords[0])
    for part in sorted(shapely.get_parts(shapely.difference(g.convex_hull, g)), key=lambda x: -x.area)[:2]:    # the two round slots, filled with glass
        m = np.array(part.centroid.coords[0]); s.clad(shapely.Point(m + (c - m) * .08).buffer(4., quad_segs=3), -1, 148, 0x6e7a80, 35, CURTAIN, GREY)
    core = clean(g.buffer(-4, join_style='mitre')); s.clad(core, 143, 149, stone, 35, CURTAIN, GREY)
    ring = clean(g.buffer(-1.2, join_style='mitre'), 1.)
    for a, b, _ in s.run(ring, 6.): s.add(pale, _beam((*a, s.z + 143), (*a, s.z + 158), .6), 14.)
    for a, b, _ in s.run(ring, 40.): s.add(pale, _beam((*a, s.z + 158), (*b, s.z + 158), .9) + _beam((*a, s.z + 152), (*b, s.z + 152), .5), 14.)
