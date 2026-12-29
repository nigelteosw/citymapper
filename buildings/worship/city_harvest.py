"""City Harvest Church."""
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _cap


@place_of_worship('w1590359167', 143, 21.)
def city_harvest(s):
    """Titanium-clad drum over a dark base ringed by water."""
    g = s.fit(.8); s.box(g, -1, 4.6, 0x33343a); t = (0x8f8567, 0x998f70, 0x877d61)
    for k in range(3): p = shapely.buffer(s.geom, .2 + .5 * k); s.box(p, 4.4 + 5. * k, 9.2 + 5. * k, t[k]); s.add(0x5e5745, _cap(p, s.z + 4.4 + 5. * k))
    s.box(s.square(.72, -.2, 6.5, 9.), -1, 25., 0x8fb5b4, 0x9fbfbc); s.lit(s.square(-.74, -.3, 6., 2 * s.D * .5), -1, 20.8, 0x8aa7a6, 5)
    for x in (-.4, .1, .5): s.lathe(s.at(x, -.1), [(5.4, 0), (1.8, 1.4), (0, 4.)], 19.3, 0xf2f2ee, 4)
