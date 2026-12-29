"""Orchard Road Presbyterian Church."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import WHITE


@place_of_worship('w1066693829', 219, 24.)
def orchard_road_presbyterian(s):
    b = nave(s, 2 * s.A - 5, 9.5, 4.6, 0xa5503f, WHITE, 5.6, d=2 * s.D - 3, win='arch', glass=0x5d686f, wide=1.5, gap=2.4, verge=WHITE); s.front_gable(0, .94, 2 * s.A - 4, 9.5, 5., WHITE, 1.); s.face(0, .94, 0, 5.8, 11.6, 5., 0x5d686f, 'arch', .55)
    s.tower(-.72, .84, 5.6, [(10., 1.), (15., .96)], WHITE, None, 4, WHITE)
    for a in (-1, 1):
        for q in (-1, 1): s.lathe(s.at(-.72, .84, a * 2.4, q * 2.4), [(.45, 0), (.45, 1.2), (.75, 1.3), (0, 4.)], 15., WHITE, 6, 12.)
    s.top(s.at(-.72, .84), 15., 4.6, 'lantern', 7.4, 0xdcdcd6, 'cross'); s.portico(-.72, 1, 8.6, 5.4, 6.2, WHITE, 3, dy=2.6)
