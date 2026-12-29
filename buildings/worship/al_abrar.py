"""Al-Abrar Mosque."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w172904416', 115, 14.)
def al_abrar(s):
    c, y = 0xe9d9a8, 0xd9bf72; g = s.fit(.3); s.box(g, -1, 8., c); s.windows(g, 0, 4.6, 2., 1.2, DARK, 'arch'); s.parapet(g, 5.6, c, .9, 1.4); s.box(shapely.buffer(g, .3, join_style='mitre'), 5., 5.6, y); s.gable(0, -.15, 2 * s.D * .72, 2 * s.A - .8, 8., 3., 0xc06f45, c, 'x'); s.windows(s.square(0, -.02, 2 * s.A - 1, 2 * s.D * .98), 6.2, 7.6, 1.4, 1.2, DARK, 'arch')
    for x in (-.86, .86): p = s.at(x, .97); s.lathe(p, [(.9, -1), (.85, 8), (1.1, 8.2), (.6, 8.6), (.42, 13.), (0, 14)], 0, c, 8); s.crescent(p, 13.8, 1.5)
    s.crescent(s.at(0, 1), 6.6, 1.4)
