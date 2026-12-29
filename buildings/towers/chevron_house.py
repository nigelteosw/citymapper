"""Chevron House (once Caltex House), 1993: a pale gridded slab whose west end is a round dark glass tower under an open ring, facing Raffles Place.
No night photo of the tower seen. 16 Collyer Quay, the blue glass tower beside it, is in cimb_plaza.py."""
import math
import shapely
from ..catalogue import tower
from ..kit.mall import clean, cut
from ..kit.shapes import _beam
from ..kit.tower import BANDS, DARK, PUNCHED


@tower('w106193388', 270., 162., floors=33, year=1993)
def chevron_house(s, p):
    g = clean(s.geom); x, y = 30059.5, 29622.2; pale, trim = 0xbfc3c4, 0xaeb5b9
    s.clad(cut(g, x, 29590, 30120, 29660), -1, 146, pale, 31, PUNCHED, DARK)
    ring = lambda r: shapely.Polygon([(x + r * math.cos(a * math.pi / 12), y + r * math.sin(a * math.pi / 12)) for a in range(24)])
    s.clad(ring(13.8), -1, 152, trim, 32, BANDS, DARK)
    s.box(ring(9), 152, 158, 0x6f787e)
    for i in range(12):
        a = i * math.pi / 6; c, d = math.cos(a), math.sin(a)
        s.add(trim, _beam((x + 9 * c, y + 9 * d, s.z + 156), (x + 14.6 * c, y + 14.6 * d, s.z + 160), .6), 8.)
    for r, h in ((14.6, 160), (14.6, 156.5), (12, 162)):
        q = shapely.get_coordinates(ring(r))
        for a, b in zip(q[:-1], q[1:]): s.add(0xc6cacc, _beam((*a, s.z + h), (*b, s.z + h), .7), 10.)
    s.mast((x + 6, y + 13.5), 120, 168, .6)
