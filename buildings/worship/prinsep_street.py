"""Prinsep St. Presbyterian Church."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import DARK, GLASS, WHITE


@place_of_worship('w172596749', 131, 19.)
def prinsep_street(s):
    b = 0x91503f; w = 11.; nave(s, w, 9.5, 5., 0xa8553f, WHITE, d=2 * s.D - 1.5, win='arch', glass=GLASS, trim=b, wide=1.3, gap=2.4); s.box(s.fit(.3), -1, 3.8, b); s.hip(s.fit(.3), 3.8, 1.6, 0xa8553f, .6, .4)
    s.front_gable(0, 1, w + .8, 9.8, 5.6, b, .8, [(1, 0), (1, .1), (.6, .55), (.38, .62), (.3, .95), (.3, 1.)], dy=-.6); s.box(s.square(0, 1, 2.6, 1.8, dy=-.8), 15., 18., b); s.gable(0, 1, 2.6, 1.8, 18, 1., b, b, dy=-.8, over=.3); s.face(0, 1, 0, 15.6, 17.4, 1.2, DARK, 'arch', .15, dy=-.4)
    s.face(0, 1, 0, 5.2, 11., 2.2, WHITE, 'arch', out=-.1); s.face(0, 1, 0, 5.4, 10.8, 1.8, GLASS, 'arch', out=0.); s.face(0, 1, 0, 0, 3.4, 2., DARK, 'arch', .1)
