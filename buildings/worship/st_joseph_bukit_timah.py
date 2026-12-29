"""Chapel Of St Joseph."""
from ..catalogue import place_of_worship
from ..kit.shapes import _quad
from ..kit.site import GLASS, WHITE


@place_of_worship('w391076307', 146, 31.)
def st_joseph_bukit_timah(s):
    c = 0xe6d8b4; g = s.fit(.4); s.box(g, -1, 4., 0x9b968c); s.box(g, 4., 9.5, 0xdcd6c6); s.windows(g, 5.4, 8.6, 1.8, 1.3, GLASS, 'square'); s.hip(g, 9.5, 3.6, 0x5f9478, 1.2, .45); p = [(8.2, -1), (5.6, 25)]; k = s.at(0, .72)
    a, b = [[s.P(k, u * w / 2, v * w / 2, h) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, h in p]; s.add(c, [t for i in range(4) for t in _quad(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i])])
    s.box(s.square(0, .72, 5.9), 25, 27.4, 0x5a5148); s.skirt(4.6, 4.6, k, 27.2, 2.4, 2., 0x5f9478, .5, WHITE); s.lathe(k, [(3.4, 0), (0, 1.8)], 29.2, 0x5f9478, 4); s.cross(0, .72, 30.6, 2.2, WHITE, .2); s.cross(0, .72, 13., 8.6, WHITE, .75, dy=3.45); s.gable(0, 1, 5., 1.6, 11.5, 1.6, 0x9e5b42, c, dy=0)
