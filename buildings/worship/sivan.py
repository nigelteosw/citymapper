"""Sri Sivan Temple."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK, GOLD


@place_of_worship('w683687914', 120, 24.)
def sivan(s):
    """1993: an octagonal hall under four pale carved towers that mix North and South Indian forms."""
    c = 0xe6dcc6; g = s.fit(.5); s.box(g, -1, 7.5, c, 0xcfc6b2); s.windows(g, 3., 6.6, 2.2, 1., DARK, 'square'); s.box(shapely.buffer(g, .6, join_style='mitre'), 7., 7.6, 0xd9a184, 0xcfc6b2); s.box(shapely.buffer(g, .2, join_style='mitre'), 1.4, 2.4, 0xc9805c); R = min(s.A, s.D)
    for x, y, w, h in ((0, 0, 7.4, 24.), (-.45, .4, 5., 18), (.45, .4, 5., 18), (-.45, -.4, 5., 18), (.4, -.45, 5., 18)):
        k = s.at(x, y); n = 11; H = h - 7.6
        for i in range(n): t = i / n; r = lambda q: w * .5 * (1 - q ** 1.9 * .82); s.lathe(k, [(r(t), 0), (r(t) * 1.04, H / n * .5), (r(t) * .94, H / n * .8), (r(t + 1 / n), H / n)], 7.6 + H * t, c if i % 2 else 0xdccfb4, 8)
        s.lathe(k, [(w * .1, 0), (w * .16, .5), (w * .05, 1.), (0, 2.2)], h, GOLD, 8)
