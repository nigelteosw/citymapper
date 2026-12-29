"""Al-Amin Mosque."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import GLASS


@place_of_worship('w172093878', 115, 23.)
def al_amin(s):
    o, r = 0xc48a4c, 0xa03f45; g = s.fit(.4); s.box(g, -1, 11., o)
    for h in (2., 5.5, 9.): s.box(shapely.buffer(g, .1, join_style='mitre'), h, h + .5, 0xefe8d8, 0xb9a48c)
    s.windows(g, 2.8, 5.2, 1.6, 2.4, GLASS, 'square'); s.windows(g, 6.4, 8.8, 1.6, 2.4, GLASS, 'square'); s.hip(g, 11, 5., r, 1., .5)
    for x in (-.66, 0, .55): s.box(s.square(x, .94, 6.4, 5), -1, 11.6, o); s.gable(x, .94, 6.4, 5, 11.6, 4.8, r, o, over=.7, verge=r); s.face(x, .94, 0, 3., 11., 3.8, 0xefe8d8, 'arch', 2.6); s.face(x, .94, 0, 3.3, 10.6, 3., 0x7c8488, 'arch', 2.7)
    s.box(s.square(.92, .9, 5.), -1, 20, o); [s.box(s.square(.92, .9, 5.2), h, h + .6, 0xefe8d8, o) for h in (4, 9, 14, 18.6)]; [s.gable(.92, .9, 3.4, 6.2, h, 2.4, r, o, a, verge=r) for h, a in ((7, 'y'), (15, 'x'), (20, 'y'), (20, 'x'))]; s.crescent(s.at(.92, .9), 22.4, 2.)
