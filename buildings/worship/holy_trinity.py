"""Holy Trinity Church."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import WHITE


@place_of_worship('w541976684', 228, 24.)
def holy_trinity(s):
    c, t = 0xe9ddd0, 0x4f8472; g = s.fit(.4); s.box(g, -1, 9.5, c); s.windows(g, 1., 3.6, 1.3, 1.7, 0x5d7a62, 'square'); s.windows(g, 5.4, 8.2, 1.3, 1.7, 0x5d7a62, 'square', trim=WHITE); s.hip(g, 9.5, 3.4, t, 1.1, .5); s.box(shapely.buffer(g, .9, join_style='mitre'), 4.3, 4.6, t); s.gable(-.2, 0, 2 * s.D * .7, 2 * s.A * .7, 11, 3., t, c, 'x')
    s.tower(.52, .72, 6., [(19., 1.)], c, None, 4, None, None); s.face(.52, .72, 0, 5., 17, .9, 0xb59c74, out=.12, dy=3.); s.cross(.52, .72, 11.6, 4.4, 0xb59c74, .3, dy=3.15); k = s.at(.52, .72); s.skirt(5.4, 5.4, k, 18.4, 1.5, 1.8, t, .6, WHITE); s.box(s.square(.52, .72, 4.), 19.6, 21.6, c); s.skirt(3., 3., k, 21.4, 1.4, 1.9, t, .6, WHITE); s.lathe(k, [(2.1, 0), (0, 1.6)], 22.6, t, 4); s.cross(.52, .72, 23.8, 2.4)
    s.skirt(5, 1, s.at(.52, 1), 3.4, 1.2, 1.4, t, .4, WHITE)
