"""Church of Our Lady of Lourdes."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import DARK, WHITE


@place_of_worship('w191010560', 227, 30.)
def lourdes(s):
    b = nave(s, 2 * s.A * .72, 11., 5.4, 0xa84a43, WHITE, 6.4, glass=0x4d5a62, wide=1.5, gap=2.2); s.front_gable(0, .97, 2 * s.A * .74, 11.5, 6.6, WHITE, 1.); s.disc(0, 1, 11.6, 1.9, DARK, .5, dy=-.3); s.disc(0, 1, 11.6, .5, WHITE, .56, dy=-.3)
    s.front_gable(0, 1, 6., 4.6, 4.6, WHITE, 1.6, dy=.6); s.face(0, 1, 0, 0, 6.4, 3.2, DARK, 'lancet', 1.5); s.pinnacles(s.square(0, 0, 2 * s.A * .98, 2 * s.D * .96), 6.4, 4., WHITE, 6., 1.)
    s.tower(-.74, .86, 4.6, [(9., 1.), (15., .92), (19.5, .84)], WHITE, ('octspire', 10.5, WHITE, 'cross'), 4, WHITE, 'lancet'); s.lathe(s.at(.8, .9), [(1.2, -1), (1.1, 13), (1.4, 13.2), (0, 19)], 0, WHITE, 8)
