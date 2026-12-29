"""Thian Hock Keng."""
from ..catalogue import place_of_worship

GT = 0x4f7d62


@place_of_worship('w172272611', 119, 16.)
def thian_hock_keng(s):
    """1842 Hokkien temple: entrance hall, main hall and rear hall on one line, side wings, and two octagonal pavilions."""
    r, w = 0xb8b0a0, 0xc9c4b6; g = s.fit(.5); s.box(g, -1, 3.6, w, 0xc4b8a6); s.parapet(g, 3.4, 0x5d6a63, .4); W = 2 * s.A
    s.hall(.12, .8, W * .42, 8.5, 5., GT, r, w, tip=2.2); s.hall(.12, .06, W * .32, 13., 6.6, GT, r, w, tip=2.6, rise=4.8); s.hall(.12, -.66, W * .42, 9., 5.8, GT, r, w, tip=2.)
    for x in (-.33, .57): s.box(s.square(x, .05, 4.6, 2 * s.D * .78), 0, 4.2, w); s.gable(x, .05, 4.6, 2 * s.D * .78, 4.2, 1.6, GT, w, over=.5, verge=r)
    s.pagoda(-.62, .08, 3.6, 3, 4., GT, 0xd9d3c4, r, 8, .84, 4.)
