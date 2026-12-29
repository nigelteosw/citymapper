"""Our Lady of Perpetual Succour."""
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w244650854', 160, 17.)
def perpetual_succour(s):
    r = 0xc06a45; s.box(s.fit(.8), -1, 4., 0xe9dfc8); s.hip(s.fit(.8), 4., 4., r, 1.2, .5); w = 17.; s.box(s.square(0, .1, w - 2, 2 * s.D * .86), -1, 4.6, 0xe9dfc8); s.gable(0, .12, w, 2 * s.D * .88, 4.4, 11.8, r, 0xe4d6b4, over=1.6, verge=0xefe6d2); c = s.at(0, .12, 0, 2 * s.D * .44)
    s.cross(0, .12, 1.5, 12.5, 0xb59a68, .5, dy=2 * s.D * .44 + .3)
    for u in (-4.8, -2.6, 2.6, 4.8): s.face(0, .12, u, .6, 9.6 - abs(u) * 1.2, 1., DARK, 'square', .1, dy=2 * s.D * .44)
