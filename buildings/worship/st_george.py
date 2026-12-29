"""St George's Church."""
from ..catalogue import place_of_worship
from ..kit.site import DARK, WHITE


@place_of_worship('w170086728', 12, 13.)
def st_george(s):
    b = 0x9b5343; w = 2 * s.A * .62; g = s.fit(.3); s.box(g, -1, 4.6, b); s.windows(g, 0, 3.8, 2.8, 1., DARK, 'arch'); s.hip(g, 4.6, 2., 0xa35a47, .9, .45); s.box(s.square(0, 0, w, 2 * s.D - 1), -1, 8.4, b); s.windows(s.square(0, 0, w, 2 * s.D - 1), 6.8, 8., 1.6, 1.2, 0xe6e4dc, 'square'); s.gable(0, 0, w, 2 * s.D - 1, 8.4, 4.6, 0x7a4a3f, b, over=1.)
    s.face(0, 1, 0, 1., 9.4, 4., WHITE, 'arch', out=-.1)
    for u in (-1, 1): s.face(0, 1, u * 4.4, 1, 4.8, 2.6, WHITE, 'arch', out=-.2); s.disc(0, 1, 9.4, .7, WHITE, -.3, dx=u * 1.9)
    for u in (-1, 0, 1): s.face(0, 1, u * 1.3, 1.3, 7.4, .9, 0xb9b6ad, 'arch', out=0.)
    s.cross(0, 1, 10.4, 1.8, WHITE, .2, dy=-.2)
