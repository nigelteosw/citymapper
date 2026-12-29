"""Holy Tree Sri Balasubramaniam."""
from ..catalogue import place_of_worship
from ..kit.temples import steps, wing

WHITEST = (0xe6dfd0, 0xd8cdb8, 0xefeae0, 0xcbbfa8, 0xf2eee6, 0xd9c79c)


@place_of_worship('w468925986', 149)
def holy_tree(s):
    F = 149.; g = s.fit(1.5); s.box(g, -1.5, 1.4, 0xe2dccb, 0xb9a99a); inner = s.fit(7.); s.box(inner, 1.4, 6.2, 0xe2dccb, 0xc9c3b6); s.windows(inner, 2.2, 4.8, 2.4, 2., 0x6a5a50, 'arch'); s.figures(inner, 6.2)
    t = wing(s, 27835.2, 47037.8, 1, 1, F); t.gopuram(0, 0, 9., 6.4, 7., 21., 6, 0x7f95a0, (0xe9e6e0, 0xd9a98c, 0xe6dfd2, 0xc98f7a, 0xeeece6, 0x9fb4bc)); steps(s, 27837, 47034.8, 8, F, 8, .35, 0x8a7f7c)
    for x, y in ((27824.8, 47041.4), (27843., 47050.6)): t = wing(s, x, y, 12, 14, F); [t.box(t.square(a, b, .6), -1.5, 6.4, 0xd9cbb0) for a in (-.9, .9) for b in (-.9, .9)]; t._ring(.6, .6, 12, 14, t.c, 6.4, 4., .8, 0x6f4038, .1, 0x8a5a4c)
    for x, y, w, h in ((27823.4, 47053.6, 6., 13.), (27833., 47057., 4.4, 11.)): t = wing(s, x, y, 1, 1, F); t.vimana(0, 0, w, 6.2, h, WHITEST)
