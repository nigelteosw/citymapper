"""Church of St. Teresa."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import WHITE


@place_of_worship('w172092357', 65, 27.)
def st_teresa(s):
    """1929, Romano-Byzantine: two unequal domed towers, a rose window between them and a ribbed dome over the altar."""
    b = nave(s, 14.5, 13., 4., 0xd9d8d2, WHITE, 8., d=2 * s.D - 6, y=-.04, win='arch', glass=0x5a656c, wide=1.4, gap=2.2); s.front_gable(0, .96, 15.5, 13., 4.6, WHITE, 1.2, dy=-2.6); s.disc(0, .96, 12., 2.4, 0xc9ccca, .7, dy=-2.6); s.disc(0, .96, 12., 1.2, WHITE, .76, dy=-2.6); s.cross(0, .96, 17.6, 2.8, WHITE, .5, dy=-2.6)
    for x, h, k in ((-.72, 17.5, 1.), (.72, 15., .86)):
        s.tower(x, .76, 6.4 * k, [(8.4, 1.), (h, .96)], WHITE, None, 4, WHITE); s.tower(x, .76, 4.7 * k, [(h + 4.4, 1.)], WHITE, None, 8, WHITE, base=h); s.dome(x, .76, 2.5 * k, h + 4.4, 0xdedcd4, H=4.6 * k, moon=False, n=8); s.lathe(s.at(x, .76), [(.3, 0), (.3, 1.), (0, 2.4)], h + 8.6 * k + .6, WHITE, 6)
    s.box(s.square(0, 1, 9., 6., dy=-2.4), -1, 5.6, WHITE); s.gable(0, 1, 9., 6., 5.6, 2., 0xd9d8d2, WHITE, dy=-2.4); s.portico(0, 1, 9.6, 2.4, 5.6, WHITE, 4, dy=.6); s.dome(0, -.62, 6.2, 12.6, 0xe2e1da, 'round', 3.4, WHITE, 5.2, False, n=12); s.cross(0, -.62, 21., 2.4)
