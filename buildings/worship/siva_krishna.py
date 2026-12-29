"""Sri Siva Krishna Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu
from ..kit.site import GOLD

BLUEST = (0x8fa3c4, 0xd98f7a, 0xe0c07a, 0x7fb0a4, 0xe6dccb, 0xb98fae, 0x9fb4d0)
GOLDEN = (0xe0c25a, 0xd98a62, 0xe9d27a, 0xc99a3c, 0xefe2b8, 0xd07a5a)


@place_of_worship('w194260726', 48, 20.)
def siva_krishna(s): hindu(s, 0xcfc7b2, 5., False); s.gopuram(0, 1, 11., 7.4, 5.6, 20., 6, 0x77849a, BLUEST, dy=-3.2); s.gopuram(0, 1, 5.8, 4.2, 18., 20.6, 1, GOLD, GOLDEN, dy=-3.2) if 0 else s.box(s.square(0, 1, 6.2, 4.6, dy=-3.2), 17., 17.9, GOLD); s.vimana(-.1, -.4, 6.6, 5, 13., (0xd9c9a0, 0x9fb4c4))
