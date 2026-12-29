"""Faith Community Baptist Church."""
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import WHITE


@place_of_worship('w173276873', 236)
def faith_baptist(s):
    g = s.fit(.3); s.lit(g, -1, 11., 0xeceae4, 3)
    for x in (-.82, .82): s.box(s.square(x, .9, 2 * s.A * .17, 5.), -1, 14., 0xefeee9)
    s.box(s.square(0, .95, 2 * s.A * .5, 5.), 5.4, 12.6, 0x5d8a5e); s.face(0, .95, 0, 8.4, 11.2, 3., WHITE, out=2.65); s.face(0, .95, 0, 8.9, 10.7, 1.9, 0xb5483e, out=2.75); s.box(s.square(0, .95, 2 * s.A * .52, 5.4), 4.2, 5.5, 0xb98a45)
    for u in (-5, 5): s.add(0x3f7a5c, _beam(s.P(s.at(0, 1), u, 1., -1), s.P(s.at(0, 1), u, 1., 4.3), .8), 10.)
