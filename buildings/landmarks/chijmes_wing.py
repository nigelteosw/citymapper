"""CHIJMES wings, Caldwell House and dormitories around the chapel courtyard."""
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _wall
from ..kit.site import Site

STONE, TRIM, TILE, GLASS, BASE = 0xf2eadb, 0xfaf5ea, 0xb65b3f, 0x3c535b, 0xd9d2c4


def _wing(geom, z, front, seed=1, h=6.0, rows=True):
    """Two-storey white convent wing with a low terracotta hipped roof and rows of dark shuttered windows."""
    s = Site(geom, z, front, seed); g = s.fit(.28)
    s.box(g, 0, .75, BASE, BASE, 14.)
    s.box(g, 0, h, STONE, STONE)
    s.add(TRIM, _wall(shapely.buffer(g, .12, join_style='mitre'), z + h - .32, z + h + .16), 10.)
    s.hip(g, h, 2.8, TILE, over=.55, slope=.58, fascia=.35)
    if rows:
        s.windows(g, 1.15, h - .55, 1.05, 2.35, GLASS, 'square', trim=TRIM)
    return [(rgb, np.array(tr, float), fine) for (rgb, fine), tr in s.part.items() if tr]


@landmark('w97666817', high=11.5, year=1852, solid=-.6, judged=True)
def caldwell_house(geom, z):
    """Two-storey white neoclassical villa on the north-east corner of the CHIJMES courtyard."""
    return _wing(geom, z, 305., 2)


@landmark('w183320721', high=11.5, year=1854, solid=-.6, judged=True)
def former_dormitories(geom, z):
    """Long two-storey white convent wing with a low terracotta roof, enclosing the east side of the cloister."""
    return _wing(geom, z, 305., 3)


@landmark('w183319245', high=11.5, year=1854, solid=-.6, judged=True, name='CHIJMES East Wing')
def convent_east_wing(geom, z):
    """White two-storey wing and covered walk along the Bras Basah Road side of CHIJMES."""
    return _wing(geom, z, 305., 4)


@landmark('w97666815', high=11.5, year=1854, solid=-.5, judged=True, name='CHIJMES West Wing')
def convent_west_wing(geom, z):
    """Low white wing with a terracotta roof along Victoria Street, west of the chapel."""
    return _wing(geom, z, 301., 5)


@landmark('w97666910', high=11.5, year=1854, solid=-.6, judged=True, name='CHIJMES South Wing')
def convent_south_wing(geom, z):
    """Small white two-storey block framing the south-east entrance to the courtyard."""
    return _wing(geom, z, 303., 6)
