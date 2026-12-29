"""One Raffles Quay, 2006: two sharp-edged glass towers with fine upright lines, a dark green one of 245 m and a paler green one of 140 m, on a grey louvred podium. At night the lobbies glow
warm yellow."""
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.shapes import _beam
from ..kit.tower import FINS, GREEN, GREY, LEDGE



@tower('w47345006', 55., 245., floors=50, year=2006)
def one_raffles_quay(s, p):
    s.clad(clean(s.geom, .5), -1, 44., 0x8b8884, 9, LEDGE, GREY, 0x9a9893)
    for i, h, floors, wall, parapet in (('w172915345', 245., 50, 0x35584c, 0x4d7266), ('w172915347', 140., 29, 0x84a89a, 0x9abbae)):
        g = clean(p[i], .5); s.clad(g, -1, h - 7, wall, floors - 1, FINS, GREEN, 0x6c7270)
        s.clad(clean(grow(g, -1.8)), h - 7, h - 3, 0x3f514b, floors, FINS, GREEN, 0x6c7270)
        for a, b, o in s.run(g, 60.):                                                  # glass parapet carried above the roof
            s.add(parapet, [((*a, s.z + h - 7), (*b, s.z + h - 7), (*b, s.z + h)), ((*a, s.z + h - 7), (*b, s.z + h), (*a, s.z + h))])
        for a, b, o in s.run(g, 60., lambda m, n: n @ (.55, -.83) > .9 or n @ (-.55, .83) > .9):           # the dark slot up the narrow ends
            m = (a + b) / 2 + o * .15
            if ((b - a) ** 2).sum() > 400: s.add(0x2a3432, _beam((*m, s.z + 44), (*m, s.z + h - 1), 1.6))
    s.clad(clean(p['w852006596'], .5), -1, 146., 0x84a89a, 30, FINS, GREEN, 0x6c7270)
