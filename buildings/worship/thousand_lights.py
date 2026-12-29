"""Sakya Muni Buddha Gaya Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.shapes import _beam
from ..kit.site import DARK, GOLD, WHITE


@place_of_worship('w454182411', 310, 17.)
def thousand_lights(s):
    """Sakya Muni Buddha Gaya: a tall white Thai gable with green edges, and a striped spire on a pale dome behind."""
    v = 0x5c9a7c; nave(s, 2 * s.A - 2, 7.5, 5.6, 0xc9a15c, WHITE, win='arch', glass=0x8a6a4a); w = 2 * s.A - 1
    for k in range(3): ww = w * (1 - .26 * k); s.front_gable(0, 1, ww, 7.5 + 1.4 * k, 5.4, WHITE, .5, dy=-.2 + .35 * k); t = s.at(0, 1, 0, .15 + .35 * k); [s.add(v, _beam(s.P(t, e * ww / 2, 0, 7.6 + 1.4 * k), s.P(t, 0, 0, 13. + 1.4 * k), .5), 10.) for e in (-1, 1)]
    for u in (-3.6, 0, 3.6): s.face(0, 1, u, 0, 5.6 if u else 6.4, 2.2, DARK, 'arch', .9)
    s.lathe(s.at(0, -.35), [(3.8, 0), (3.8, 1.4), (3.3, 2.8), (2., 4.), (1.2, 4.6)], 10.5, 0xd9d3c2, 14)
    for k in range(6): s.lathe(s.at(0, -.35), [(1.2 - k * .18, 0), (1.02 - k * .18, .8)], 15.1 + k * .8, GOLD if k % 2 else WHITE, 10)
