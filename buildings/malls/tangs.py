"""Tang Plaza."""
import shapely
from ..catalogue import mall
from ..kit.mall import MASONRY, clean, grow
from ..kit.shapes import _beam, _cap, _edges, _quad


@mall('w172518499', 242., 22.4, floors=5, year=1982)
def tangs(s, p):
    """A pale stone block with a grid of panels, under deep green tiled eaves that turn the corner in tiers, with red columns."""
    main = clean(p['w539668175']); tile, red = 0x3f7d68, 0x9a3f36; s.lit(main, 0, 21.4, 0xd6d3c8 | MASONRY, 5, 0xb2a696); s.panels(main, 5.4, 18., 3.4, 3.1, (0xdcd9cf, 0xd3d0c5, 0xe1dfd6), .08, .72, .3); s.band(main, 21., 22.4, .3, 0xd9d6cc)
    def eave(o, top, drop, over=0.):
        g = clean(p[o], .1); g = grow(g, over) if over else g; f = lambda x, y: s.z + top - drop * min(shapely.distance(shapely.Point(x, y), main) / 5.2, 1.3); s.add(tile, _cap(g, f)); s.add(red, _cap(g, lambda x, y: f(x, y) - .7))
        for a, b in _edges(g): s.add(0x356b59, _quad((*a, f(*a) - .75), (*b, f(*b) - .75), (*b, f(*b)), (*a, f(*a))))
        for a, b, _ in s.run(g, 1.3, lambda m, n: shapely.distance(shapely.Point(m), main) > 2): c = shapely.get_coordinates(shapely.shortest_line(shapely.Point(a), main))[1]; s.add(0x5a9a84, _beam((*a, f(*a) + .08), (*c, f(*c) + .08), .22), 6.)
    eave('w539668172', 22.2, 3.4, .6); eave('w539668170', 22.2, 3., .6); eave('w539668171', 22.2, 3., .6); eave('w539668173', 13.4, 2.6); eave('w539668174', 6.6, 2.4); g = clean(p['w539668174'])
    s.cols(g, 0, 5., 5.5, .45, red, .8)
