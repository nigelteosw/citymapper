"""The Pinnacle@Duxton: seven 50-storey HDB towers linked by two skybridge rings."""
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _cap, _edges, _quad, _wall
from ..kit.site import Site

WALL, GLASS, GLASS2, ROOF, BRIDGE, RAIL = 0xeceae4, 0x536b7a, 0x6b8190, 0xb9b6ae, 0xd9d7d0, 0x5f6c75


def _tower(seed):
    def make(geom, z):
        s = Site(geom, z, 0., seed); g = shapely.simplify(s.fit(.25), .25)
        s.box(g, 0, 150., WALL, WALL)
        # vertical stacks of recessed windows and balconies: many slim dark bays between white fins
        for a, b in _edges(g):
            L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]])
            bays = max(2, round(L / 4.0))
            for k in range(bays):
                w = L / bays; p0 = a + t * (k * w + w * .30) + n * .07; p1 = a + t * ((k + 1) * w - w * .30) + n * .07
                col = GLASS if (k + seed) % 3 else GLASS2
                s.add(col, _quad((*p0, z + 3.2), (*p1, z + 3.2), (*p1, z + 145.5), (*p0, z + 145.5)), 12.)
                # vertical balcony fin, a little taller and prouder at every few bays
                if k % 2 == 0:
                    q0 = a + t * (k * w + w * .08) + n * .22; q1 = a + t * (k * w + w * .14) + n * .22
                    s.add(WALL, _quad((*q0, z + 3.0), (*q1, z + 3.0), (*q1, z + 149.5), (*q0, z + 149.5)), 10.)
        # white floor ledges round the slab
        for h in (29.0, 58.5, 88.0, 117.5, 145.0):
            s.add(WALL, _wall(shapely.buffer(g, .22, join_style='mitre'), z + h, z + h + .55), 12.)
        s.parapet(g, 150., WALL, H=1.4)
        s.add(ROOF, _cap(shapely.buffer(g, -1.2, join_style='mitre'), z + 150.0), 20.)
        s.box(shapely.buffer(g, -7.5, join_style='mitre'), 150., 156., WALL, ROOF, 20.)
        return [(rgb, np.array(tr, float), fine) for (rgb, fine), tr in s.part.items() if tr]
    return make


_BLOCKS = [('hdb:1A/085101', '1A', 51), ('hdb:1B/085201', '1B', 52), ('hdb:1C/085301', '1C', 53),
           ('hdb:1D/085401', '1D', 54), ('hdb:1E/085501', '1E', 55), ('hdb:1F/085601', '1F', 56), ('hdb:1G/085701', '1G', 57)]
for _id, _label, _seed in _BLOCKS:
    landmark(_id, name=f'Pinnacle@Duxton Block {_label}', high=156., year=2009, floors=50, solid=-.5)(_tower(_seed))


def _skybridge(geom, z, h):
    g = shapely.make_valid(geom); deck, rail = [], []
    for p in shapely.get_parts(g):
        if p.geom_type != 'Polygon' or p.area < 1: continue
        s = shapely.simplify(p, .15)
        deck += _wall(s, z + h - 1.8, z + h) + _cap(s, z + h)
        rail += _wall(shapely.buffer(s, -.25, join_style='mitre'), z + h, z + h + 1.05)
    return [(BRIDGE, np.array(deck, float), 20.), (RAIL, np.array(rail, float), 12.)]


@landmark('r4714989', name='Pinnacle@Duxton 26th Storey Skybridge', high=76., year=2009, floors=26)
def skybridge_26(geom, z):
    """Skybridge ring linking the towers at the 26th storey."""
    return _skybridge(geom, z, 75.)


@landmark('r4714990', name='Pinnacle@Duxton 50th Storey Skybridge', high=151., year=2009, floors=50)
def skybridge_50(geom, z):
    """Open viewing skybridge ring linking the towers at the 50th storey."""
    return _skybridge(geom, z, 150.)
