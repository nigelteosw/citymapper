"""Church of St Alphonsus."""
from ..catalogue import place_of_worship
from ..kit.site import DARK, GLASS, WHITE


@place_of_worship('r2303556', 261, 36.)
def novena(s):
    g = s.fit(.4); s.lit(g, -1, 9.5, 0xdcdcd8, 2, 0xb9b8b0); c = 0xeeefec; w, d = 27., 62.; y = .1; s.box(s.square(0, y, w, d), 9, 19, c); s.windows(s.square(0, y, w, d), 11, 17.6, 2., 3.4, GLASS, 'lancet', trim=WHITE); s.gable(0, y, w, d, 19, 8., 0x9aa1a6, c, verge=WHITE); s.front_gable(0, y, w + 1.4, 19., 8.8, c, 1.2, dy=d / 2)
    s.face(0, y, 0, 13.4, 25.4, 7.6, WHITE, 'lancet', .75, dy=d / 2); s.face(0, y, 0, 14., 24.6, 6.4, GLASS, 'lancet', .85, dy=d / 2); s.disc(0, y, 19.4, 2.5, 0xd8dcdc, 1., dy=d / 2)
    for u in (-9.4, 9.4): s.face(0, y, u, 13.4, 19., 2.8, GLASS, 'lancet', .75, dy=d / 2)
    for u in (-9, 0, 9): s.face(0, y, u, 9.6, 12.6, 4., DARK, 'lancet', .75, dy=d / 2)
    s.tower(0, y, 5.4, [(23, 1.), (29., .9)], c, ('spire', 6., 0x6f6a66, 'cross'), 4, WHITE, 'lancet', dx=w / 2 + 2.2, dy=d / 2 - 3)
    for i in range(12): s.box(s.square(0, y, 11., 1.2, dy=d / 2 + 1.5 + i * 1.2), -1, 9.4 - i * .78, 0xc9c7bf)
